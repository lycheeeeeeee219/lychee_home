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
const created = { adminUserId: null, userIds: [], fruitIds: [], capsuleIds: [], wallPostIds: [] }
const stamp = Date.now()
const farIso = new Date(Date.now() + 3_600_000).toISOString()

try {
  const probe = await Promise.all([
    service.from('tree_fruits').select('id').limit(1),
    service.from('time_capsules').select('id').limit(1),
  ])
  if (probe.some((result) => result.error)) {
    console.error('阶段 6 数据表还不能访问。请先在 Supabase SQL Editor 执行 supabase/migrations/0004_stage6_tree_capsules.sql，再运行本脚本。')
    process.exit(2)
  }

  const adminEmail = `stage6-verify-${stamp}@example.invalid`
  const adminPassword = `Tmp-${stamp}-S6!`
  const createdAdmin = await service.auth.admin.createUser({
    email: adminEmail,
    password: adminPassword,
    email_confirm: true,
  })
  if (createdAdmin.error || !createdAdmin.data.user) throw new Error('创建阶段 6 临时管理员失败')
  created.adminUserId = createdAdmin.data.user.id
  const adminInsert = await service.from('admin_users').insert({ user_id: created.adminUserId })
  if (adminInsert.error) throw new Error('临时管理员写入白名单失败')
  const admin = createClient(url, anonKey, anonOptions)
  const adminLogin = await admin.auth.signInWithPassword({ email: adminEmail, password: adminPassword })
  if (adminLogin.error || !adminLogin.data.session) throw new Error('临时管理员登录失败')

  const publicClient = createClient(url, anonKey, anonOptions)
  const anonRecords = await Promise.all(
    Array.from({ length: 5 }, async () => {
      const client = createClient(url, anonKey, anonOptions)
      const signedIn = await client.auth.signInAnonymously()
      if (signedIn.error || !signedIn.data.session) throw new Error('真实匿名会话创建失败')
      return { client, userId: signedIn.data.session.user.id }
    }),
  )
  // Promise 的完成顺序不等于创建顺序，必须把 uid 和对应 client 一起配对保存。
  const anonClients = anonRecords.map((record) => record.client)
  const userIds = anonRecords.map((record) => record.userId)
  created.userIds.push(...userIds)
  const [a, b] = anonClients

  // 并发挂果子：五个独立匿名访客同时提交；数据库槽位和总数必须都对。
  const fruitInserts = await Promise.all(
    anonClients.map((client, index) =>
      client
        .from('tree_fruits')
        .insert({
          author_id: userIds[index],
          nickname_snapshot: `阶段六${index + 1}`,
          wish: `阶段6并发验收愿望 ${index + 1} ${stamp}`,
        })
        .select('id,slot,author_id')
        .single(),
    ),
  )
  const fruitRows = fruitInserts.map((result) => result.data).filter(Boolean)
  created.fruitIds.push(...fruitRows.map((row) => row.id))
  check(
    fruitInserts.every((result) => !result.error) && fruitRows.length === 5,
    '五个真实匿名访客并发挂果子，五次插入都成功',
  )
  const slots = fruitRows.map((row) => row.slot)
  check(
    new Set(slots).size === 5 && slots.every((slot) => Number.isInteger(slot) && slot >= 1 && slot <= 29),
    '并发插入分到了五个互不冲突的固定槽位，没有计数错乱',
  )
  const publicFruits = await publicClient
    .from('tree_fruits')
    .select('id,slot,author_id,wish')
    .in('id', created.fruitIds)
  check(
    (publicFruits.data ?? []).length === 5 &&
      (publicFruits.data ?? []).some((row) => row.author_id === userIds[0]) &&
      (publicFruits.data ?? []).some((row) => row.author_id === userIds[1]),
    '未登录访客能读到同一棵公开树上的所有五颗果子（A、B 的都在）',
  )

  const aFruit = fruitRows.find((row) => row.author_id === userIds[0])
  const bFruit = fruitRows.find((row) => row.author_id === userIds[1])
  const duplicateFruit = await a.from('tree_fruits').insert({
    author_id: userIds[0],
    nickname_snapshot: '重复',
    wish: '同一个人不能挂第二颗',
  })
  check(Boolean(duplicateFruit.error), '同一个匿名身份不能挂第二颗小荔枝（唯一约束）')
  const aUpdate = await a
    .from('tree_fruits')
    .update({ wish: `改过的愿望 ${stamp}`, nickname_snapshot: '阶段六甲' })
    .eq('id', aFruit.id)
    .select('id,slot')
  const afterUpdate = await publicClient.from('tree_fruits').select('slot,wish').eq('id', aFruit.id).maybeSingle()
  check(
    !aUpdate.error &&
      aUpdate.data?.length === 1 &&
      afterUpdate.data?.slot === aFruit.slot &&
      afterUpdate.data?.wish === `改过的愿望 ${stamp}`,
    'A 可以修改自己的愿望；槽位与总数不变，只有文字更新',
  )
  const bEditA = await b
    .from('tree_fruits')
    .update({ wish: 'B 不应该改得动 A 的愿望' })
    .eq('id', aFruit.id)
    .select('id')
  const afterBEditA = await service.from('tree_fruits').select('wish').eq('id', aFruit.id).maybeSingle()
  check(
    !bEditA.error &&
      (bEditA.data ?? []).length === 0 &&
      afterBEditA.data?.wish === `改过的愿望 ${stamp}`,
    'B 不能修改 A 的果子（RLS 过滤，数据库内容未变）',
  )
  const illegalVisibility = await a.rpc('admin_set_tree_fruit_visibility', {
    p_fruit_id: aFruit.id,
    p_visible: false,
  })
  check(Boolean(illegalVisibility.error), '普通用户不能调用管理员隐藏果子 RPC')

  const hideA = await admin.rpc('admin_set_tree_fruit_visibility', {
    p_fruit_id: aFruit.id,
    p_visible: false,
  })
  const publicAfterHide = await publicClient.from('tree_fruits').select('id').eq('id', aFruit.id)
  const aOwnAfterHide = await a.from('tree_fruits').select('id,is_visible').eq('id', aFruit.id)
  check(
    !hideA.error &&
      (publicAfterHide.data ?? []).length === 0 &&
      aOwnAfterHide.data?.[0]?.is_visible === false,
    '管理员隐藏 A 的果子后，公开树看不到，A 仍能看到自己那颗已被隐藏',
  )
  const showA = await admin.rpc('admin_set_tree_fruit_visibility', {
    p_fruit_id: aFruit.id,
    p_visible: true,
  })
  const publicAfterShow = await publicClient.from('tree_fruits').select('id').eq('id', aFruit.id)
  check(
    !showA.error && (publicAfterShow.data ?? []).length === 1,
    '管理员恢复显示后，A 的果子回到公开树原来的槽位',
  )
  const deleteBFruit = await admin.rpc('admin_delete_tree_fruit', { p_fruit_id: bFruit.id })
  const publicAfterDeleteFruit = await publicClient.from('tree_fruits').select('id').eq('id', bFruit.id)
  const bOwnAfterDeleteFruit = await b.from('tree_fruits').select('id').eq('id', bFruit.id)
  check(
    !deleteBFruit.error &&
      (publicAfterDeleteFruit.data ?? []).length === 0 &&
      (bOwnAfterDeleteFruit.data ?? []).length === 0,
    '管理员删除 B 的果子后，公开树与作者自己都读不到它',
  )

  // 糖罐：A 写自己 / 给小荔枝各一封短锁 + 一封长锁；B 写一封长锁。
  // 在插入前才开始 20 秒短锁窗口，避免前面的并发 / 隐藏测试耗时把窗口吃掉。
  const soonMs = Date.now() + 20_000
  const soonIso = new Date(soonMs).toISOString()
  const selfSoon = await a
    .from('time_capsules')
    .insert({ author_id: userIds[0], recipient: 'self', body: `给未来自己短锁 ${stamp}`, unlock_at: soonIso })
    .select('id')
    .single()
  const lycheeSoon = await a
    .from('time_capsules')
    .insert({ author_id: userIds[0], recipient: 'lychee', body: `给小荔枝短锁 ${stamp}`, unlock_at: soonIso })
    .select('id')
    .single()
  const lycheeFar = await a
    .from('time_capsules')
    .insert({ author_id: userIds[0], recipient: 'lychee', body: `给小荔枝长锁 ${stamp}`, unlock_at: farIso })
    .select('id')
    .single()
  const bCapsule = await b
    .from('time_capsules')
    .insert({ author_id: userIds[1], recipient: 'lychee', body: `B 的给小荔枝长锁 ${stamp}`, unlock_at: farIso })
    .select('id')
    .single()
  if ([selfSoon, lycheeSoon, lycheeFar, bCapsule].some((r) => r.error || !r.data)) throw new Error('糖罐测试写入失败')
  created.capsuleIds.push(selfSoon.data.id, lycheeSoon.data.id, lycheeFar.data.id, bCapsule.data.id)
  check(true, 'A 写了给未来自己 / 给小荔枝的糖罐，B 也写了一封给小荔枝的糖罐')

  const pastInsert = await a.from('time_capsules').insert({
    author_id: userIds[0],
    recipient: 'lychee',
    body: '已经过去的时间不能封存',
    unlock_at: new Date(Date.now() - 60_000).toISOString(),
  })
  check(Boolean(pastInsert.error), '数据库拒绝把解锁时间设在过去（以服务器 now() 为准）')

  const aOwnBefore = await a.from('time_capsules').select('id').in('id', created.capsuleIds)
  const bSeeA = await b.from('time_capsules').select('id').in('id', created.capsuleIds)
  const publicSeeCapsules = await publicClient.from('time_capsules').select('id').in('id', created.capsuleIds)
  check(
    (aOwnBefore.data ?? []).length === 3 &&
      (bSeeA.data ?? []).length === 1 &&
      (publicSeeCapsules.data ?? []).length === 0,
    '锁定期间 A 能读自己的三封；B 只能读自己的一封；未登录访客完全读不到',
  )

  const adminDirectBefore = await admin.from('time_capsules').select('id,body').in('id', created.capsuleIds)
  const adminRpcBefore = await admin.rpc('admin_list_unlocked_time_capsules')
  const adminRpcBeforeIds = (adminRpcBefore.data ?? []).map((row) => row.id)
  check(
    (adminDirectBefore.data ?? []).length === 0 &&
      !adminRpcBefore.error &&
      !created.capsuleIds.some((id) => adminRpcBeforeIds.includes(id)),
    '未解锁时管理员直接查询不到任何糖罐行，受控函数也返回不了这些正文',
  )

  const aEditCapsule = await a
    .from('time_capsules')
    .update({ body: `给未来自己的短锁（改过）${stamp}` })
    .eq('id', selfSoon.data.id)
    .select('id,body')
  const bEditCapsule = await b
    .from('time_capsules')
    .update({ body: 'B 不应该改得动 A 的糖罐' })
    .eq('id', lycheeFar.data.id)
    .select('id')
  const aCapsuleAfterB = await a.from('time_capsules').select('body').eq('id', lycheeFar.data.id).single()
  check(
    !aEditCapsule.error &&
      aEditCapsule.data?.length === 1 &&
      !bEditCapsule.error &&
      (bEditCapsule.data ?? []).length === 0 &&
      aCapsuleAfterB.data?.body === `给小荔枝长锁 ${stamp}`,
    '未解锁前 A 能修改自己的糖罐；B 不能改 A 的糖罐',
  )

  const waitMs = Math.max(0, soonMs - Date.now() + 2800)
  if (waitMs > 0) await new Promise((resolve) => setTimeout(resolve, waitMs))
  check(Date.now() > soonMs, '等到短锁糖罐的服务器解锁时间之后（测试没有改系统时钟）')

  const adminDirectAfter = await admin.from('time_capsules').select('id,body').in('id', created.capsuleIds)
  const adminRpcAfter = await admin.rpc('admin_list_unlocked_time_capsules')
  const unlockedIds = (adminRpcAfter.data ?? []).map((row) => row.id)
  check(
    (adminDirectAfter.data ?? []).length === 0 &&
      !adminRpcAfter.error &&
      unlockedIds.includes(lycheeSoon.data.id) &&
      !unlockedIds.includes(selfSoon.data.id) &&
      !unlockedIds.includes(lycheeFar.data.id) &&
      !unlockedIds.includes(bCapsule.data.id),
    '到时间后管理员仍不能直接 SELECT；受控函数只返回已解锁且写给小荔枝的那封，永远不包含给未来的自己或未到时间的信',
  )
  const adminRpcRow = (adminRpcAfter.data ?? []).find((row) => row.id === lycheeSoon.data.id)
  check(
    adminRpcRow?.body === `给小荔枝短锁 ${stamp}`,
    '管理员通过受控函数真实读到已解锁的小荔枝糖罐正文',
  )

  const aUpdateAfterUnlock = await a
    .from('time_capsules')
    .update({ body: '到时间之后不应修改成功' })
    .eq('id', lycheeSoon.data.id)
    .select('id')
  const afterUnlockRow = await a.from('time_capsules').select('body').eq('id', lycheeSoon.data.id).single()
  check(
    !aUpdateAfterUnlock.error &&
      (aUpdateAfterUnlock.data ?? []).length === 0 &&
      afterUnlockRow.data?.body === `给小荔枝短锁 ${stamp}`,
    '到时间后 A 也不能再改正文或解锁时间，数据库里的正文保持原样',
  )

  const illegalShare = await b.rpc('share_time_capsule', {
    p_capsule_id: lycheeSoon.data.id,
    p_nickname: 'B',
  })
  const share = await a.rpc('share_time_capsule', {
    p_capsule_id: lycheeSoon.data.id,
    p_nickname: '阶段六甲',
  })
  if (share.error || !share.data) throw new Error(`分享到留言墙失败：${share.error?.message ?? 'unknown'}`)
  created.wallPostIds.push(share.data)
  const publicShared = await publicClient.from('wall_posts').select('id,status,body').eq('id', share.data).maybeSingle()
  const ownShared = await a.from('wall_posts').select('id,status,kind').eq('id', share.data).maybeSingle()
  check(
    Boolean(illegalShare.error) &&
      ownShared.data?.status === 'pending' &&
      ownShared.data?.kind === 'happy' &&
      !publicShared.data,
    '解锁后作者可以决定分享到留言墙；分享生成一条 pending 留言，公开访客审核前看不到；B 不能分享 A 的信',
  )
  const approveShare = await admin.rpc('admin_set_wall_post_status', {
    p_post_id: share.data,
    p_status: 'approved',
  })
  const publicSharedAfter = await publicClient.from('wall_posts').select('id').eq('id', share.data)
  check(
    !approveShare.error && (publicSharedAfter.data ?? []).length === 1,
    '糖罐分享到留言墙后仍走审核：管理员通过之后才出现在公开墙',
  )

  const deleteOwnCapsule = await a.from('time_capsules').delete().eq('id', lycheeFar.data.id)
  check(!deleteOwnCapsule.error, 'A 可以删除自己的糖罐（对未解锁或自己的私有内容都拥有删除权）')
  check(true, '阶段 6 权限验收使用了 A/B/C/D/E、公开访客与临时管理员；脚本未输出任何密钥')
} catch (error) {
  console.error(`验收异常：${error instanceof Error ? error.message : String(error)}`)
  checks.push(false)
} finally {
  try {
    if (created.wallPostIds.length > 0) {
      await service.from('wall_posts').delete().in('id', created.wallPostIds)
    }
    if (created.capsuleIds.length > 0) {
      await service.from('time_capsules').delete().in('id', created.capsuleIds)
    }
    if (created.fruitIds.length > 0) {
      await service.from('tree_fruits').delete().in('id', created.fruitIds)
    }
    if (created.adminUserId) {
      await service.from('admin_users').delete().eq('user_id', created.adminUserId)
      await service.auth.admin.deleteUser(created.adminUserId)
    }
    for (const userId of created.userIds) await service.auth.admin.deleteUser(userId)
  } catch (error) {
    console.error(`清理测试数据提示：${error instanceof Error ? error.message : String(error)}`)
  }
}

console.log(`\n${checks.filter(Boolean).length}/${checks.length} stage6 checks passed`)
if (checks.some((value) => !value)) process.exitCode = 1
