-- 体验优化：游戏角小屋榜。普通客户端没有表权限，只能调用受控 RPC；
-- 公开榜从不返回 user_id / 邮箱 / 隐藏项，管理员只能通过 is_admin() 校验的 RPC 操作。
create table public.game_scores (
  id uuid primary key default gen_random_uuid(),
  game_key text not null,
  difficulty text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  display_name text not null,
  score integer,
  max_combo integer,
  moves integer,
  duration_ms integer,
  achieved_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_hidden boolean not null default false,
  hidden_by uuid references auth.users(id) on delete set null,
  hidden_at timestamptz,
  constraint game_scores_user_board_key unique (user_id, game_key, difficulty),
  constraint game_scores_board_check check (
    (game_key = 'catch' and difficulty = 'standard')
    or (game_key = 'memory' and difficulty = 'standard')
    or (game_key = 'lanterns' and difficulty in ('3x3', '4x4', '5x5'))
  ),
  constraint game_scores_display_name_check check (
    char_length(display_name) between 1 and 16
    and display_name = btrim(display_name)
    and display_name !~ '[[:cntrl:]]'
  ),
  constraint game_scores_metric_check check (
    (
      game_key = 'catch'
      and score between 0 and 5000
      and max_combo between 0 and 5000
      and moves is null
      and duration_ms is null
    )
    or (
      game_key = 'memory'
      and moves between 6 and 200
      and duration_ms between 0 and 86400000
      and score is null
      and max_combo is null
    )
    or (
      game_key = 'lanterns'
      and moves between 1 and 500
      and duration_ms between 0 and 86400000
      and score is null
      and max_combo is null
    )
  ),
  constraint game_scores_hidden_check check (
    (is_hidden and hidden_at is not null)
    or (not is_hidden and hidden_by is null and hidden_at is null)
  )
);

create index game_scores_catch_rank_idx
  on public.game_scores (game_key, difficulty, is_hidden, score desc, max_combo desc, achieved_at asc, id asc);
create index game_scores_steps_rank_idx
  on public.game_scores (game_key, difficulty, is_hidden, moves asc, duration_ms asc, achieved_at asc, id asc);

alter table public.game_scores enable row level security;
revoke all on table public.game_scores from public, anon, authenticated;
grant select, insert, update, delete on table public.game_scores to service_role;

create or replace function public.submit_game_score(
  p_game_key text,
  p_difficulty text,
  p_display_name text,
  p_score integer default null,
  p_max_combo integer default null,
  p_moves integer default null,
  p_duration_ms integer default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_name text;
  v_existing public.game_scores%rowtype;
  v_row public.game_scores%rowtype;
  v_better boolean;
  v_updated boolean := false;
  v_rank integer;
begin
  if v_uid is null then
    raise exception '需要一个匿名会话才能上传小屋榜' using errcode = '42501';
  end if;
  if not (
    (p_game_key = 'catch' and p_difficulty = 'standard' and p_score between 0 and 5000
      and p_max_combo between 0 and 5000 and p_moves is null and p_duration_ms is null)
    or (p_game_key = 'memory' and p_difficulty = 'standard' and p_moves between 6 and 200
      and p_duration_ms between 0 and 86400000 and p_score is null and p_max_combo is null)
    or (p_game_key = 'lanterns' and p_difficulty in ('3x3', '4x4', '5x5')
      and p_moves between 1 and 500 and p_duration_ms between 0 and 86400000
      and p_score is null and p_max_combo is null)
  ) then
    raise exception '榜单或成绩数值不合法' using errcode = '22023';
  end if;
  v_name := btrim(coalesce(p_display_name, ''));
  if char_length(v_name) < 1 or char_length(v_name) > 16 or v_name ~ '[[:cntrl:]]' then
    raise exception '昵称必须是 1～16 个字符，且不能包含控制字符' using errcode = '22023';
  end if;
  -- 同一个用户的同一个榜单串行处理，唯一约束做最后一道保险。
  perform pg_advisory_xact_lock(hashtextextended(v_uid::text || ':' || p_game_key || ':' || p_difficulty, 0));
  select * into v_existing
  from public.game_scores
  where user_id = v_uid and game_key = p_game_key and difficulty = p_difficulty
  for update;
  if found then
    if now() - v_existing.updated_at < interval '2 seconds' then
      raise exception '提交得有点频繁，稍等两秒再试。' using errcode = '54000';
    end if;
    if p_game_key = 'catch' then
      v_better := p_score > v_existing.score
        or (p_score = v_existing.score and p_max_combo > v_existing.max_combo);
    else
      v_better := p_moves < v_existing.moves
        or (p_moves = v_existing.moves and p_duration_ms < v_existing.duration_ms);
    end if;
    if v_better then
      update public.game_scores
      set display_name = v_name, score = p_score, max_combo = p_max_combo,
          moves = p_moves, duration_ms = p_duration_ms,
          achieved_at = now(), updated_at = now()
      where id = v_existing.id;
      v_updated := true;
    end if;
    select * into v_row from public.game_scores where id = v_existing.id;
  else
    insert into public.game_scores (
      game_key, difficulty, user_id, display_name, score, max_combo, moves, duration_ms,
      achieved_at, created_at, updated_at
    ) values (
      p_game_key, p_difficulty, v_uid, v_name, p_score, p_max_combo, p_moves, p_duration_ms,
      now(), now(), now()
    ) returning * into v_row;
    v_updated := true;
  end if;
  if v_row.is_hidden then
    v_rank := null;
  elsif p_game_key = 'catch' then
    select count(*) + 1 into v_rank
    from public.game_scores g
    where g.game_key = p_game_key and g.difficulty = p_difficulty and not g.is_hidden
      and (
        g.score > v_row.score
        or (g.score = v_row.score and g.max_combo > v_row.max_combo)
        or (g.score = v_row.score and g.max_combo = v_row.max_combo
          and (g.achieved_at < v_row.achieved_at
            or (g.achieved_at = v_row.achieved_at and g.id < v_row.id)))
      );
  else
    select count(*) + 1 into v_rank
    from public.game_scores g
    where g.game_key = p_game_key and g.difficulty = p_difficulty and not g.is_hidden
      and (
        g.moves < v_row.moves
        or (g.moves = v_row.moves and g.duration_ms < v_row.duration_ms)
        or (g.moves = v_row.moves and g.duration_ms = v_row.duration_ms
          and (g.achieved_at < v_row.achieved_at
            or (g.achieved_at = v_row.achieved_at and g.id < v_row.id)))
      );
  end if;
  return jsonb_build_object(
    'updated', v_updated,
    'hidden', v_row.is_hidden,
    'display_name', v_row.display_name,
    'score', v_row.score,
    'max_combo', v_row.max_combo,
    'moves', v_row.moves,
    'duration_ms', v_row.duration_ms,
    'achieved_at', v_row.achieved_at,
    'rank', v_rank
  );
end;
$$;

create or replace function public.list_game_leaderboard(
  p_game_key text,
  p_difficulty text,
  p_limit integer default 20,
  p_offset integer default 0
)
returns jsonb
language plpgsql
security definer
set search_path = public
stable
as $$
declare
  v_limit integer := greatest(1, least(coalesce(p_limit, 20), 20));
  v_offset integer := greatest(0, least(coalesce(p_offset, 0), 80));
  v_uid uuid := auth.uid();
  v_result jsonb;
begin
  if not (
    (p_game_key = 'catch' and p_difficulty = 'standard')
    or (p_game_key = 'memory' and p_difficulty = 'standard')
    or (p_game_key = 'lanterns' and p_difficulty in ('3x3', '4x4', '5x5'))
  ) then
    raise exception '未知的榜单' using errcode = '22023';
  end if;
  if p_game_key = 'catch' then
    with ordered as (
      select id, user_id, display_name, score, max_combo, moves, duration_ms, achieved_at,
        row_number() over (order by score desc, max_combo desc, achieved_at asc, id asc) as rank
      from public.game_scores
      where game_key = p_game_key and difficulty = p_difficulty and not is_hidden
    ), page as (
      select * from ordered order by rank offset v_offset limit v_limit
    )
    select jsonb_build_object(
      'entries', coalesce((
        select jsonb_agg(jsonb_build_object(
          'rank', rank, 'display_name', display_name, 'score', score,
          'max_combo', max_combo, 'moves', moves, 'duration_ms', duration_ms,
          'achieved_at', achieved_at, 'is_self', (v_uid is not null and user_id = v_uid)
        ) order by rank) from page
      ), '[]'::jsonb),
      'total', (select count(*) from ordered),
      'me', (
        select jsonb_build_object(
          'rank', o.rank, 'display_name', g.display_name, 'score', g.score,
          'max_combo', g.max_combo, 'moves', g.moves, 'duration_ms', g.duration_ms,
          'achieved_at', g.achieved_at, 'hidden', g.is_hidden
        )
        from public.game_scores g
        left join ordered o on o.id = g.id
        where g.user_id = v_uid and g.game_key = p_game_key and g.difficulty = p_difficulty
      )
    ) into v_result;
  else
    with ordered as (
      select id, user_id, display_name, score, max_combo, moves, duration_ms, achieved_at,
        row_number() over (order by moves asc, duration_ms asc, achieved_at asc, id asc) as rank
      from public.game_scores
      where game_key = p_game_key and difficulty = p_difficulty and not is_hidden
    ), page as (
      select * from ordered order by rank offset v_offset limit v_limit
    )
    select jsonb_build_object(
      'entries', coalesce((
        select jsonb_agg(jsonb_build_object(
          'rank', rank, 'display_name', display_name, 'score', score,
          'max_combo', max_combo, 'moves', moves, 'duration_ms', duration_ms,
          'achieved_at', achieved_at, 'is_self', (v_uid is not null and user_id = v_uid)
        ) order by rank) from page
      ), '[]'::jsonb),
      'total', (select count(*) from ordered),
      'me', (
        select jsonb_build_object(
          'rank', o.rank, 'display_name', g.display_name, 'score', g.score,
          'max_combo', g.max_combo, 'moves', g.moves, 'duration_ms', g.duration_ms,
          'achieved_at', g.achieved_at, 'hidden', g.is_hidden
        )
        from public.game_scores g
        left join ordered o on o.id = g.id
        where g.user_id = v_uid and g.game_key = p_game_key and g.difficulty = p_difficulty
      )
    ) into v_result;
  end if;
  return coalesce(v_result, jsonb_build_object('entries', '[]'::jsonb, 'total', 0, 'me', null));
end;
$$;

create or replace function public.withdraw_game_score(p_game_key text, p_difficulty text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception '需要一个匿名会话才能撤回成绩' using errcode = '42501';
  end if;
  if not (
    (p_game_key = 'catch' and p_difficulty = 'standard')
    or (p_game_key = 'memory' and p_difficulty = 'standard')
    or (p_game_key = 'lanterns' and p_difficulty in ('3x3', '4x4', '5x5'))
  ) then
    raise exception '未知的榜单' using errcode = '22023';
  end if;
  delete from public.game_scores
  where user_id = v_uid and game_key = p_game_key and difficulty = p_difficulty;
  return found;
end;
$$;

create or replace function public.admin_list_game_scores(
  p_game_key text default null,
  p_difficulty text default null
)
returns table (
  id uuid,
  game_key text,
  difficulty text,
  display_name text,
  score integer,
  max_combo integer,
  moves integer,
  duration_ms integer,
  achieved_at timestamptz,
  is_hidden boolean,
  hidden_at timestamptz
)
language plpgsql
security definer
set search_path = public
stable
as $$
begin
  if not public.is_admin() then
    raise exception '只有主人可以管理小屋榜' using errcode = '42501';
  end if;
  return query
  select g.id, g.game_key, g.difficulty, g.display_name, g.score, g.max_combo,
    g.moves, g.duration_ms, g.achieved_at, g.is_hidden, g.hidden_at
  from public.game_scores g
  where (p_game_key is null or g.game_key = p_game_key)
    and (p_difficulty is null or g.difficulty = p_difficulty)
  order by g.game_key, g.difficulty, g.is_hidden asc, g.achieved_at desc;
end;
$$;

create or replace function public.admin_set_game_score_hidden(p_score_id uuid, p_hidden boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception '只有主人可以隐藏或恢复小屋榜成绩' using errcode = '42501';
  end if;
  update public.game_scores
  set is_hidden = p_hidden,
      hidden_by = case when p_hidden then auth.uid() else null end,
      hidden_at = case when p_hidden then now() else null end,
      updated_at = now()
  where id = p_score_id;
  if not found then
    raise exception '找不到这条小屋榜成绩' using errcode = 'P0002';
  end if;
end;
$$;

create or replace function public.admin_delete_game_score(p_score_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception '只有主人可以删除小屋榜成绩' using errcode = '42501';
  end if;
  delete from public.game_scores where id = p_score_id;
  if not found then
    raise exception '找不到这条小屋榜成绩' using errcode = 'P0002';
  end if;
end;
$$;

revoke all on function public.submit_game_score(text, text, text, integer, integer, integer, integer) from public;
revoke all on function public.list_game_leaderboard(text, text, integer, integer) from public;
revoke all on function public.withdraw_game_score(text, text) from public;
revoke all on function public.admin_list_game_scores(text, text) from public;
revoke all on function public.admin_set_game_score_hidden(uuid, boolean) from public;
revoke all on function public.admin_delete_game_score(uuid) from public;
grant execute on function public.submit_game_score(text, text, text, integer, integer, integer, integer) to authenticated;
grant execute on function public.list_game_leaderboard(text, text, integer, integer) to anon, authenticated;
grant execute on function public.withdraw_game_score(text, text) to authenticated;
grant execute on function public.admin_list_game_scores(text, text) to authenticated;
grant execute on function public.admin_set_game_score_hidden(uuid, boolean) to authenticated;
grant execute on function public.admin_delete_game_score(uuid) to authenticated;
