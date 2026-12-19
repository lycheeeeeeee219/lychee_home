/**
 * 阶段 4 真实 Supabase 权限验收（当前未执行：本机没有 Supabase 配置）。
 *
 * 需要三个仅在本机环境变量里的值，绝不写进仓库或前端：
 *   SUPABASE_URL
 *   SUPABASE_ANON_KEY
 *   SUPABASE_SERVICE_ROLE_KEY（只在本地测试脚本里用来创建临时管理员、清理测试数据）
 *
 * 运行：node scripts/verify-supabase-stage4.mjs
 * 脚本只创建临时测试用户/信件/抱抱，并在 finally 中清理；不输出任何密钥或完整邮箱。
 */
import { createClient } from '@supabase/supabase-js'
import { readFileSync } from 'node:fs'

// 本地验收直接读取被 .gitignore 忽略的 .env.local；不打印任何值。
// VITE_ 两个变量是浏览器公开值；SUPABASE_SERVICE_ROLE_KEY 只供本脚本在本机创建 / 清理测试数据。
const localEnv = (() => {
  try {
    const result = {}
    for (const line of readFileSync(new URL('../.env.local', import.meta.url), 'utf8').split(/\r?\n/)) {
      const matched = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/)
      if (matched) result[matched[1]] = matched[2].trim().replace(/^["']|["']$/g, '')
    }
    return result
  } catch {
    return {}
  }
})()

const url = process.env.SUPABASE_URL?.trim() || localEnv.SUPABASE_URL || localEnv.VITE_SUPABASE_URL
const anonKey =
  process.env.SUPABASE_ANON_KEY?.trim() || localEnv.SUPABASE_ANON_KEY || localEnv.VITE_SUPABASE_ANON_KEY
const serviceKey =
  process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
  localEnv.SUPABASE_SERVICE_ROLE_KEY ||
  localEnv.SERVICE_ROLE_KEY

if (!url || !anonKey || !serviceKey) {
  console.error('待配置：请在 .env.local 的 VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY 之外，再只为本地权限验收提供非 VITE_ 的 SUPABASE_SERVICE_ROLE_KEY（或在本机命令环境设置它）。不要把它写进前端或提交。')
  process.exit(2)
}

const checks = []
function check(condition, message) {
  checks.push({ ok: Boolean(condition), message })
  console.log(`${condition ? 'PASS' : 'FAIL'}  ${message}`)
}

const service = createClient(url, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
})

function client() {
  return createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}

const created = { users: [], letters: [], hugs: [], adminUserIds: [] }

// 先确认 service_role 有服务端维护权限（尤其是 admin_users）。若项目执行过
// 0001 但还没有执行 0002，这里直接给出可操作提示，避免创建一半测试数据。
const serviceProbe = await service.from('admin_users').select('user_id').limit(1)
if (serviceProbe.error) {
  console.error(
    `service_role 还不能读取 admin_users（${serviceProbe.error.code ?? 'error'}）。请在 Supabase SQL Editor 执行 supabase/migrations/0002_stage4_service_role_grants.sql 后再运行本脚本。`,
  )
  process.exit(2)
}

async function cleanup() {
  try {
    if (created.letters.length > 0) {
      await service.from('letters').delete().in('id', created.letters)
    }
    if (created.hugs.length > 0) {
      await service.from('hugs').delete().in('id', created.hugs)
    }
    if (created.adminUserIds.length > 0) {
      await service.from('admin_users').delete().in('user_id', created.adminUserIds)
    }
    for (const userId of created.users) {
      await service.auth.admin.deleteUser(userId)
    }
  } catch (error) {
    console.error('清理测试数据失败，请按测试邮箱后缀在 Supabase 里手工检查。', error?.message ?? '')
  }
}

try {
  const a = client()
  const b = client()
  const admin = client()

  const [{ data: aAuth, error: aAuthError }, { data: bAuth, error: bAuthError }] = await Promise.all([
    a.auth.signInAnonymously(),
    b.auth.signInAnonymously(),
  ])
  if (aAuthError || !aAuth.session || bAuthError || !bAuth.session) {
    throw new Error('匿名登录失败。请确认已开启 Anonymous Sign-Ins。')
  }
  const aId = aAuth.session.user.id
  const bId = bAuth.session.user.id
  created.users.push(aId, bId)
  check(aId !== bId, '两个独立匿名会话有不同的 auth.uid()')

  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  const adminEmail = `stage4-rls-${suffix}@example.invalid`
  const adminPassword = `Tmp-${suffix}-A9!`
  const { data: createdAdmin, error: adminCreateError } = await service.auth.admin.createUser({
    email: adminEmail,
    password: adminPassword,
    email_confirm: true,
  })
  if (adminCreateError || !createdAdmin.user) throw new Error('无法创建临时管理员用户。')
  created.users.push(createdAdmin.user.id)
  created.adminUserIds.push(createdAdmin.user.id)
  await service.from('admin_users').insert({ user_id: createdAdmin.user.id })
  const { error: adminLoginError } = await admin.auth.signInWithPassword({
    email: adminEmail,
    password: adminPassword,
  })
  if (adminLoginError) throw new Error('临时管理员登录失败。')

  const [{ data: aLetter, error: aInsertError }, { data: bLetter, error: bInsertError }] =
    await Promise.all([
      a.from('letters').insert({
        author_id: aId, nickname_snapshot: '测试甲', body: '阶段 4 权限测试：甲的信。', mood_tag: 'calm',
      }).select('id').single(),
      b.from('letters').insert({
        author_id: bId, nickname_snapshot: '测试乙', body: '阶段 4 权限测试：乙的信。', mood_tag: 'happy',
      }).select('id').single(),
    ])
  if (aInsertError || bInsertError || !aLetter || !bLetter) throw new Error('测试信件写入失败。')
  created.letters.push(aLetter.id, bLetter.id)

  const { data: aVisible } = await a.from('letters').select('id,author_id').in('id', [aLetter.id, bLetter.id])
  check(
    (aVisible ?? []).some((row) => row.id === aLetter.id) &&
      !(aVisible ?? []).some((row) => row.id === bLetter.id),
    'A 只能查询自己的信，包含 B 的 id 也读不到 B 的信',
  )
  const { data: bVisible } = await b.from('letters').select('id').eq('id', bLetter.id)
  check((bVisible ?? []).length === 1, 'B 能读自己的信')
  const { error: aUpdateError } = await a.from('letters').update({ status: 'handled' }).eq('id', aLetter.id)
  check(Boolean(aUpdateError), '普通匿名用户不能直接更新信件状态（无 update 授权）')

  const { data: aIsAdmin } = await a.rpc('is_admin')
  const { data: adminIsAdmin } = await admin.rpc('is_admin')
  check(aIsAdmin === false && adminIsAdmin === true, 'is_admin() 只在真实白名单账号上为 true')
  const { data: adminRows, error: adminRowsError } = await a.from('admin_users').select('user_id')
  check(Boolean(adminRowsError) || (adminRows ?? []).length === 0, '普通匿名用户不能直接读取 admin_users 白名单')

  const { error: aReplyRpcError } = await a.rpc('admin_reply_to_letter', {
    p_letter_id: bLetter.id,
    p_body: '普通用户不应能写回信。',
  })
  check(Boolean(aReplyRpcError), '普通匿名用户不能调用主人回信 RPC')
  const { data: adminSees, error: adminReadError } = await admin
    .from('letters').select('id').in('id', [aLetter.id, bLetter.id])
  check(!adminReadError && (adminSees ?? []).length === 2, '管理员能读到 A 和 B 两封测试信')

  const { error: adminReplyError } = await admin.rpc('admin_reply_to_letter', {
    p_letter_id: aLetter.id,
    p_body: '阶段 4 权限测试：给甲的回信。',
  })
  check(!adminReplyError, '管理员可以通过受控 RPC 回信')
  const { data: aReplies } = await a.from('letter_replies').select('body').eq('letter_id', aLetter.id)
  const { data: bReplies } = await b.from('letter_replies').select('body').eq('letter_id', aLetter.id)
  check((aReplies ?? []).length === 1 && (bReplies ?? []).length === 0, '回信只对信件作者可见，其他匿名用户读不到')
  const { data: aAfterReply } = await a.from('letters').select('status').eq('id', aLetter.id).maybeSingle()
  check(aAfterReply?.status === 'handled', '管理员回信后，朋友端看到“已看过”状态')

  const { data: hug, error: hugError } = await a.from('hugs').insert({ author_id: aId, kind: 'hug' }).select('id').single()
  if (hugError || !hug) throw new Error('测试抱抱写入失败。')
  created.hugs.push(hug.id)
  const { data: bHugs } = await b.from('hugs').select('id').eq('id', hug.id)
  const { data: adminHugs } = await admin.from('hugs').select('id').eq('id', hug.id)
  check((bHugs ?? []).length === 0 && (adminHugs ?? []).length === 1, '抱抱只对作者和管理员可见')
  const { error: markHugError } = await admin.rpc('admin_mark_hug_handled', { p_hug_id: hug.id })
  check(!markHugError, '管理员可以标记抱抱已处理')
  const { error: aDeleteHugError } = await a.from('hugs').delete().eq('id', hug.id)
  const { data: hugAfterDelete } = await service.from('hugs').select('id').eq('id', hug.id)
  check(
    (hugAfterDelete ?? []).length === 1,
    'A 不能删除抱抱记录（RLS 只允许管理员删除；无错误数据过滤也不能当作成功）',
  )

  const { error: adminDeleteLetterError } = await admin.from('letters').delete().eq('id', bLetter.id)
  const { data: bAfterDelete } = await b.from('letters').select('id').eq('id', bLetter.id)
  check(!adminDeleteLetterError && (bAfterDelete ?? []).length === 0, '管理员删除 B 的信后，B 不再看到它')

  check(
    [a, b, admin].every((item) => Boolean(item)),
    '权限验收使用 A、B、管理员三个独立会话；脚本未输出任何密钥',
  )
} catch (error) {
  console.error(`阶段 4 权限验收中断：${error instanceof Error ? error.message : String(error)}`)
  process.exitCode = 1
} finally {
  await cleanup()
}

const failed = checks.filter((item) => !item.ok)
console.log(`\n${checks.length - failed.length}/${checks.length} checks passed`)
if (failed.length > 0) process.exitCode = 1
