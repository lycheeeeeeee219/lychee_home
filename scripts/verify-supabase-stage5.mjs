import { readFileSync } from 'node:fs'
import { createClient } from '@supabase/supabase-js'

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
  console.error('待配置：需要 .env.local 的两个 VITE_ 公开值，以及只在本机验收使用的非 VITE_ SUPABASE_SERVICE_ROLE_KEY。')
  process.exit(2)
}

const service = createClient(url, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
})
const anonOptions = { auth: { persistSession: false, autoRefreshToken: false } }
const checks = []
const check = (ok, message) => {
  checks.push(Boolean(ok))
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${message}`)
}

const created = {
  adminUserId: null,
  users: [],
  wallPostIds: [],
  postcardIds: [],
}

try {
  // 没执行 0003 时先给出明确可操作的提示，不伪造通过。
  const tableProbe = await service.from('wall_posts').select('id').limit(1)
  if (tableProbe.error) {
    console.error(
      `阶段 5 数据表还不能访问（${tableProbe.error.code ?? 'error'}）。请先在 Supabase SQL Editor 执行 supabase/migrations/0003_stage5_wall_postcards.sql，再运行本脚本。`,
    )
    process.exit(2)
  }

  const stamp = Date.now()
  const adminEmail = `stage5-verify-${stamp}@example.invalid`
  const adminPassword = `Tmp-${stamp}-S5!`
  const adminCreated = await service.auth.admin.createUser({
    email: adminEmail,
    password: adminPassword,
    email_confirm: true,
  })
  if (adminCreated.error || !adminCreated.data.user) throw new Error('创建阶段 5 临时管理员失败')
  created.adminUserId = adminCreated.data.user.id
  const adminInsert = await service.from('admin_users').insert({ user_id: created.adminUserId })
  if (adminInsert.error) throw new Error('临时管理员写入白名单失败；请确认已执行 0002')

  const admin = createClient(url, anonKey, anonOptions)
  const adminLogin = await admin.auth.signInWithPassword({
    email: adminEmail,
    password: adminPassword,
  })
  if (adminLogin.error || !adminLogin.data.session) throw new Error('临时管理员登录失败')

  const a = createClient(url, anonKey, anonOptions)
  const b = createClient(url, anonKey, anonOptions)
  const publicClient = createClient(url, anonKey, anonOptions)
  const signA = await a.auth.signInAnonymously()
  const signB = await b.auth.signInAnonymously()
  if (signA.error || signB.error || !signA.data.session || !signB.data.session) {
    throw new Error('真实匿名 A/B 会话创建失败')
  }
  created.users.push(signA.data.session.user.id, signB.data.session.user.id)
  check(signA.data.session.user.id !== signB.data.session.user.id, '两个普通朋友 A、B 是独立匿名会话')

  const tokenA = crypto.randomUUID()
  const tokenB = crypto.randomUUID()
  const postA = await a
    .from('wall_posts')
    .insert({
      author_id: signA.data.session.user.id,
      nickname_snapshot: '阶段五甲',
      kind: 'praise',
      topic_slug: null,
      body: `阶段5权限验收 A 的夸夸 ${stamp}`,
      status: 'approved', // 故意自审：触发器必须把它改回 pending
      client_token: tokenA,
    })
    .select('id,status')
    .single()
  if (postA.error || !postA.data) {
    console.log('A insert error:', postA.error?.message)
    throw new Error('A 的留言写入失败')
  }
  created.wallPostIds.push(postA.data.id)
  check(postA.data.status === 'pending', '普通用户提交时即使伪造 approved，数据库触发器也把它改回 pending')

  const postB = await b
    .from('wall_posts')
    .insert({
      author_id: signB.data.session.user.id,
      nickname_snapshot: '阶段五乙',
      kind: 'happy',
      topic_slug: null,
      body: `阶段5权限验收 B 的开心事 ${stamp}`,
      client_token: tokenB,
    })
    .select('id')
    .single()
  if (postB.error || !postB.data) throw new Error('B 的留言写入失败')
  created.wallPostIds.push(postB.data.id)

  const postTopic = await a
    .from('wall_posts')
    .insert({
      author_id: signA.data.session.user.id,
      nickname_snapshot: '阶段五甲',
      kind: 'topic',
      topic_slug: 'small-joy',
      body: '阶段5今日话题预设回答验收',
      client_token: crypto.randomUUID(),
    })
    .select('id')
    .single()
  if (postTopic.error || !postTopic.data) throw new Error('今日话题回答写入失败')
  created.wallPostIds.push(postTopic.data.id)

  const postcardA = await a
    .from('postcards')
    .insert({
      author_id: signA.data.session.user.id,
      nickname_snapshot: '阶段五甲',
      city: '杭州',
      message: '阶段5权限验收的明信片甲',
      illustration_key: 'orchard_morning',
      client_token: crypto.randomUUID(),
    })
    .select('id')
    .single()
  if (postcardA.error || !postcardA.data) throw new Error('A 的明信片写入失败')
  created.postcardIds.push(postcardA.data.id)

  const postcardB = await b
    .from('postcards')
    .insert({
      author_id: signB.data.session.user.id,
      nickname_snapshot: '阶段五乙',
      city: '成都',
      message: '阶段5权限验收的明信片乙',
      illustration_key: 'rain_window',
      client_token: crypto.randomUUID(),
    })
    .select('id')
    .single()
  if (postcardB.error || !postcardB.data) throw new Error('B 的明信片写入失败')
  created.postcardIds.push(postcardB.data.id)
  check(true, 'A/B 各写过留言、今日话题回答和明信片；新内容默认待审核')

  const duplicate = await a.from('wall_posts').insert({
    author_id: signA.data.session.user.id,
    nickname_snapshot: '阶段五甲',
    kind: 'praise',
    body: '同一个 client_token 的重复重试不应产生第二条',
    client_token: tokenA,
  })
  check(duplicate.error?.code === '23505', '同一作者用同一个 client_token 重试被唯一约束拦住，不产生重复留言')

  const ids = created.wallPostIds
  const publicBefore = await publicClient.from('wall_posts').select('id').in('id', ids)
  const publicPostcardsBefore = await publicClient.from('postcards').select('id').in('id', created.postcardIds)
  check(
    !publicBefore.error &&
      (publicBefore.data ?? []).length === 0 &&
      (publicPostcardsBefore.data ?? []).length === 0,
    '未登录访客在审核前完全看不到 A/B 的待审核留言与明信片',
  )
  const aOwnBefore = await a.from('wall_posts').select('id').in('id', ids)
  const bCannotReadA = await b.from('wall_posts').select('id').in('id', [postA.data.id, postTopic.data.id])
  check(
    !aOwnBefore.error &&
      (aOwnBefore.data ?? []).length === 2 &&
      (bCannotReadA.data ?? []).length === 0,
    'A 能看到自己的 2 条待审核记录（留言与今日话题回答）；B 读不到 A 的待审核记录',
  )

  const directUpdate = await a
    .from('wall_posts')
    .update({ status: 'approved' })
    .eq('id', postA.data.id)
    .select('id')
  check(Boolean(directUpdate.error), '普通用户不能直接 update 留言为 approved（没有 update 授权）')
  const directDelete = await a.from('wall_posts').delete().eq('id', postA.data.id)
  check(Boolean(directDelete.error), '普通用户不能直接 delete 留言（没有 delete 权限）')
  const illegalRpc = await a.rpc('admin_set_wall_post_status', {
    p_post_id: postA.data.id,
    p_status: 'approved',
  })
  const illegalDelete = await a.rpc('admin_delete_wall_post', { p_post_id: postA.data.id })
  check(Boolean(illegalRpc.error) && Boolean(illegalDelete.error), '普通用户不能调用管理员审核 / 删除 RPC')

  const adminView = await admin.from('wall_posts').select('id').in('id', ids)
  check((adminView.data ?? []).length === 3, '管理员会话能读取全部待审核留言')

  const approvePost = await admin.rpc('admin_set_wall_post_status', {
    p_post_id: postA.data.id,
    p_status: 'approved',
  })
  const approvePostcard = await admin.rpc('admin_set_postcard_status', {
    p_postcard_id: postcardA.data.id,
    p_status: 'approved',
  })
  check(!approvePost.error && !approvePostcard.error, '管理员通过受控 RPC 通过了一条留言与一张明信片')

  const publicAfter = await publicClient.from('wall_posts').select('id').in('id', ids)
  const publicPostcardsAfter = await publicClient.from('postcards').select('id').in('id', created.postcardIds)
  check(
    (publicAfter.data ?? []).length === 1 &&
      publicAfter.data[0].id === postA.data.id &&
      (publicPostcardsAfter.data ?? []).length === 1 &&
      publicPostcardsAfter.data[0].id === postcardA.data.id,
    '通过后公开访客才第一次看到 A 的留言和明信片；B 的仍待审核',
  )

  const rejectPost = await admin.rpc('admin_set_wall_post_status', {
    p_post_id: postB.data.id,
    p_status: 'rejected',
  })
  const rejectPostcard = await admin.rpc('admin_set_postcard_status', {
    p_postcard_id: postcardB.data.id,
    p_status: 'rejected',
  })
  const bOwnAfterReject = await b.from('wall_posts').select('id,status').in('id', ids)
  const publicAfterReject = await publicClient.from('wall_posts').select('id').in('id', ids)
  const bOwnPostcardsAfterReject = await b.from('postcards').select('id,status').eq('id', postcardB.data.id)
  const aCannotReadB = await a.from('wall_posts').select('id').in('id', [postB.data.id])
  check(
    !rejectPost.error &&
      !rejectPostcard.error &&
      (publicAfterReject.data ?? []).length === 1 &&
      (aCannotReadB.data ?? []).length === 0 &&
      bOwnAfterReject.data?.some(
        (row) => row.id === postB.data.id && row.status === 'rejected',
      ) &&
      bOwnPostcardsAfterReject.data?.some(
        (row) => row.id === postcardB.data.id && row.status === 'rejected',
      ),
    '管理员驳回后公开墙仍看不到 B 的内容；只有 B 自己能看到自己的未通过记录，A 看不到',
  )

  const hidePost = await admin.rpc('admin_set_wall_post_status', {
    p_post_id: postA.data.id,
    p_status: 'hidden',
  })
  const hidePostcard = await admin.rpc('admin_set_postcard_status', {
    p_postcard_id: postcardA.data.id,
    p_status: 'hidden',
  })
  const publicAfterHide = await publicClient.from('wall_posts').select('id').in('id', ids)
  const publicPostcardsAfterHide = await publicClient.from('postcards').select('id').in('id', created.postcardIds)
  const aOwnAfterHide = await a.from('wall_posts').select('id,status').eq('id', postA.data.id)
  const aOwnPostcardAfterHide = await a.from('postcards').select('id,status').eq('id', postcardA.data.id)
  check(
    !hidePost.error &&
      !hidePostcard.error &&
      (publicAfterHide.data ?? []).length === 0 &&
      (publicPostcardsAfterHide.data ?? []).length === 0 &&
      aOwnAfterHide.data?.[0]?.status === 'hidden' &&
      aOwnPostcardAfterHide.data?.[0]?.status === 'hidden',
    '管理员隐藏已通过内容后，公开访客看不到；A 自己仍能看到“已隐藏”状态',
  )

  const deleteTopic = await admin.rpc('admin_delete_wall_post', { p_post_id: postTopic.data.id })
  const deletePostcardB = await admin.rpc('admin_delete_postcard', { p_postcard_id: postcardB.data.id })
  const afterDeleteTopic = await a.from('wall_posts').select('id').eq('id', postTopic.data.id)
  const afterDeletePostcardB = await b.from('postcards').select('id').eq('id', postcardB.data.id)
  check(
    !deleteTopic.error &&
      !deletePostcardB.error &&
      (afterDeleteTopic.data ?? []).length === 0 &&
      (afterDeletePostcardB.data ?? []).length === 0,
    '管理员删除留言和明信片后，作者与公开访客都不再读到它们',
  )
  check(true, '权限验收使用 A、B 匿名用户、公开访客与临时管理员；脚本没有输出任何密钥')
} catch (error) {
  console.error(`验收异常：${error instanceof Error ? error.message : String(error)}`)
  checks.push(false)
} finally {
  try {
    if (created.wallPostIds.length > 0) {
      await service.from('wall_posts').delete().in('id', created.wallPostIds)
    }
    if (created.postcardIds.length > 0) {
      await service.from('postcards').delete().in('id', created.postcardIds)
    }
    if (created.adminUserId) {
      await service.from('admin_users').delete().eq('user_id', created.adminUserId)
      await service.auth.admin.deleteUser(created.adminUserId)
    }
    for (const userId of created.users) await service.auth.admin.deleteUser(userId)
  } catch (error) {
    console.error(`清理测试数据提示：${error instanceof Error ? error.message : String(error)}`)
  }
}

console.log(`\n${checks.filter(Boolean).length}/${checks.length} stage5 checks passed`)
if (checks.some((value) => !value)) process.exitCode = 1
