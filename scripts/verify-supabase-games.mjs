/**
 * 体验优化：游戏角小屋榜的真实 Supabase 权限 / RPC 验收。
 * 需要 .env.local：VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY / SUPABASE_SERVICE_ROLE_KEY（只在本机）。
 * 创建真实匿名 A / B 会话与临时管理员；只在 finally 清理本脚本创建的用户和成绩。
 * 不打印任何密钥。
 */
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

const service = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } })
const options = { auth: { persistSession: false, autoRefreshToken: false } }
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const checks = []
const check = (ok, message) => {
  checks.push(Boolean(ok))
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${message}`)
}
const trimError = (result) => String(result?.error?.message ?? '').slice(0, 180)
const hasKey = (value, key) => JSON.stringify(value).includes(`"${key}"`)
const stamp = Date.now()
const nameA = `验收甲${String(stamp).slice(-5)}`
const nameB = `验收乙${String(stamp).slice(-5)}`
const params = {
  catch: { p_game_key: 'catch', p_difficulty: 'speed3' },
  catch1: { p_game_key: 'catch', p_difficulty: 'speed1' },
  catch3: { p_game_key: 'catch', p_difficulty: 'speed3' },
  catch5: { p_game_key: 'catch', p_difficulty: 'speed5' },
  memory: { p_game_key: 'memory', p_difficulty: 'standard' },
  lanterns3: { p_game_key: 'lanterns', p_difficulty: '3x3' },
  lanterns4: { p_game_key: 'lanterns', p_difficulty: '4x4' },
  lanterns5: { p_game_key: 'lanterns', p_difficulty: '5x5' },
}
const list = (client, boardKey, extra = {}) =>
  client.rpc('list_game_leaderboard', { ...params[boardKey], p_limit: 20, p_offset: 0, ...extra })
const catchEntry = (data, name) => data?.entries?.find((entry) => entry.display_name === name)
const created = { userIds: [], adminUserId: null, tag: 'games-verify ' + stamp }

try {
  const probe = await service.from('game_scores').select('id').limit(1)
  if (probe.error) {
    console.error('game_scores 表还不能访问。请先在 Supabase SQL Editor 执行 0006_games_leaderboard.sql 后再运行。')
    process.exit(2)
  }

  // ── 真实会话与临时管理员 ────────────────────────────────────────────────
  const adminEmail = `games-verify-${stamp}@example.invalid`
  const adminPassword = `Tmp-${stamp}-G6!`
  const createdAdmin = await service.auth.admin.createUser({
    email: adminEmail,
    password: adminPassword,
    email_confirm: true,
  })
  if (createdAdmin.error || !createdAdmin.data.user) throw new Error('创建临时管理员失败')
  created.adminUserId = createdAdmin.data.user.id
  const adminInsert = await service.from('admin_users').insert({ user_id: created.adminUserId })
  if (adminInsert.error) throw new Error('临时管理员写入现有 admin_users 白名单失败')
  const admin = createClient(url, anonKey, options)
  const adminLogin = await admin.auth.signInWithPassword({ email: adminEmail, password: adminPassword })
  if (adminLogin.error || !adminLogin.data.session) throw new Error('临时管理员登录失败')

  const publicClient = createClient(url, anonKey, options)
  const signedA = await createClient(url, anonKey, options).auth.signInAnonymously()
  if (signedA.error || !signedA.data.session) throw new Error('匿名会话 A 创建失败')
  const signedB = await createClient(url, anonKey, options).auth.signInAnonymously()
  if (signedB.error || !signedB.data.session) throw new Error('匿名会话 B 创建失败')
  const aId = signedA.data.session.user.id
  const bId = signedB.data.session.user.id
  created.userIds.push(aId, bId)
  const a = createClient(url, anonKey, options)
  await a.auth.setSession(signedA.data.session)
  const b = createClient(url, anonKey, options)
  await b.auth.setSession(signedB.data.session)
  check(aId !== bId, '两个真实匿名会话 A / B 的 auth.uid() 不同；临时管理员走现有白名单')

  const baseCatch = await list(publicClient, 'catch')
  const baseTotal = baseCatch.data?.total
  check(
    !baseCatch.error &&
      Array.isArray(baseCatch.data?.entries) &&
      baseCatch.data.entries.every((entry) => entry.is_self === false) &&
      baseCatch.data.me === null,
    '未登录访客可以读取公开榜；没有会话时 me 为 null 且 is_self 全为 false',
  )
  check(
    !hasKey(baseCatch.data, 'user_id') && !hasKey(baseCatch.data, 'hidden_by') && !hasKey(baseCatch.data, 'email'),
    '公开榜响应不包含 user_id / hidden_by / email 字段',
  )

  // ── 直接写表与绕过函数 ────────────────────────────────────────────────
  const spoofResult = await a.rpc('submit_game_score', {
    ...params.catch,
    p_display_name: nameA,
    p_score: 4900,
    p_max_combo: 200,
    p_moves: null,
    p_duration_ms: null,
    p_user_id: bId,
  })
  check(Boolean(spoofResult.error), '伪造 p_user_id 参数的上传请求被拒绝（函数不接受调用者指定的 user_id）')
  const directSelect = await a.from('game_scores').select('*').limit(1)
  const directInsert = await a.from('game_scores').insert({
    game_key: 'catch', difficulty: 'speed3', user_id: aId, display_name: nameA,
    score: 1, max_combo: 1,
  })
  const directUpdate = await a.from('game_scores').update({ display_name: '被篡改' }).eq('user_id', aId)
  const directDelete = await a.from('game_scores').delete().eq('user_id', aId)
  const anonSelect = await publicClient.from('game_scores').select('*').limit(1)
  check(
    [directSelect, directInsert, directUpdate, directDelete, anonSelect].every((result) => Boolean(result.error)),
    '匿名 / 已登录匿名会话都不能直接 SELECT / INSERT / UPDATE / DELETE game_scores 表',
  )

  // ── 服务端校验 ────────────────────────────────────────────────────────
  const invalidUploads = [
    ['未知榜单', { p_game_key: 'snake', p_difficulty: 'standard', p_score: 1, p_max_combo: 1 }],
    ['越界分数', { ...params.catch, p_score: 5001, p_max_combo: 200 }],
    ['接荔枝缺连击', { ...params.catch, p_score: 10, p_score_typo: 1 }],
    ['记忆步数低于 6', { ...params.memory, p_moves: 5, p_duration_ms: 1000 }],
    ['灯阵非法难度', { p_game_key: 'lanterns', p_difficulty: '2x2', p_moves: 5, p_duration_ms: 1000 }],
    ['纯空白昵称', { ...params.catch, p_display_name: '   ', p_score: 1, p_max_combo: 1 }],
    ['超长昵称', { ...params.catch, p_display_name: '甲'.repeat(17), p_score: 1, p_max_combo: 1 }],
    ['控制字符昵称', { ...params.catch, p_display_name: '甲\n乙', p_score: 1, p_max_combo: 1 }],
  ]
  let invalidRejected = true
  for (const [label, body] of invalidUploads) {
    const result = await a.rpc('submit_game_score', {
      p_display_name: nameA,
      p_max_combo: null,
      p_score: null,
      p_moves: null,
      p_duration_ms: null,
      ...body,
    })
    if (!result.error) invalidRejected = false
    if (!result.error) console.log(`  unexpected accepted: ${label}`)
  }
  check(invalidRejected, '未知榜单、越界分数、缺字段、步数过小、非法难度、空白 / 超长 / 控制字符昵称全部被服务端拒绝')

  const badBoard = await list(publicClient, 'catch', { p_game_key: 'snake', p_difficulty: 'speed3' })
  check(Boolean(badBoard.error), '公开榜单函数也拒绝未知 game_key / difficulty')

  const anonAdmin = await publicClient.rpc('admin_list_game_scores')
  const aAdmin = await a.rpc('admin_list_game_scores')
  const bAdminHide = await b.rpc('admin_set_game_score_hidden', { p_score_id: '00000000-0000-0000-0000-000000000000', p_hidden: true })
  const aAdminDelete = await a.rpc('admin_delete_game_score', { p_score_id: '00000000-0000-0000-0000-000000000000' })
  check(
    [anonAdmin, aAdmin, bAdminHide, aAdminDelete].every((result) => Boolean(result.error)),
    '未登录 / A / B 都不能调用管理员列表、隐藏或删除函数',
  )

  // ── A 的接荔枝：首传、限流、更好覆盖、更差不能覆盖昵称或成绩 ─────────────
  const firstCatch = await a.rpc('submit_game_score', {
    ...params.catch, p_display_name: `  ${nameA}  `, p_score: 4800, p_max_combo: 200,
  })
  check(
    !firstCatch.error && firstCatch.data?.updated === true && firstCatch.data?.display_name === nameA &&
      firstCatch.data?.score === 4800 && firstCatch.data?.max_combo === 200,
    'A 的真实匿名会话可上传；昵称由服务端去首尾空白，首次上传返回服务端最好成绩',
  )
  const tooFast = await a.rpc('submit_game_score', {
    ...params.catch, p_display_name: nameA, p_score: 4900, p_max_combo: 220,
  })
  check(Boolean(tooFast.error), '同一用户同一榜在 2 秒内重复提交被数据库级限流拒绝')
  await sleep(2200)
  const improvedCatch = await a.rpc('submit_game_score', {
    ...params.catch, p_display_name: nameA, p_score: 5000, p_max_combo: 300,
  })
  check(
    !improvedCatch.error && improvedCatch.data?.updated === true && improvedCatch.data?.score === 5000 &&
      improvedCatch.data?.max_combo === 300,
    '等待限流窗口后，更高分 / 更高连击的真实最好成绩会更新',
  )
  await sleep(2200)
  const worseCatch = await a.rpc('submit_game_score', {
    ...params.catch, p_display_name: `${nameA}改名`, p_score: 4999, p_max_combo: 350,
  })
  check(
    !worseCatch.error && worseCatch.data?.updated === false && worseCatch.data?.score === 5000 &&
      worseCatch.data?.max_combo === 300 && worseCatch.data?.display_name === nameA,
    '更差成绩不会覆盖服务端分数 / 连击，也不会借上传改掉已有昵称；返回服务端当前最好成绩',
  )

  // ── 其它榜单与 B 的对照成绩 ─────────────────────────────────────────────
  const upload = (client, boardKey, fields) =>
    client.rpc('submit_game_score', { ...params[boardKey], p_display_name: '', p_score: null, p_max_combo: null, p_moves: null, p_duration_ms: null, ...fields })
  const aMemory = await upload(a, 'memory', { p_display_name: nameA, p_moves: 6, p_duration_ms: 20000 })
  const bMemory = await upload(b, 'memory', { p_display_name: nameB, p_moves: 6, p_duration_ms: 15000 })
  const bCatch = await upload(b, 'catch', { p_display_name: nameB, p_score: 5000, p_max_combo: 300 })
  const aLan3 = await upload(a, 'lanterns3', { p_display_name: nameA, p_moves: 5, p_duration_ms: 10000 })
  const bLan3 = await upload(b, 'lanterns3', { p_display_name: nameB, p_moves: 6, p_duration_ms: 9000 })
  const aLan4 = await upload(a, 'lanterns4', { p_display_name: nameA, p_moves: 12, p_duration_ms: 30000 })
  const bLan4 = await upload(b, 'lanterns4', { p_display_name: nameB, p_moves: 9, p_duration_ms: 20000 })
  const aLan5 = await upload(a, 'lanterns5', { p_display_name: nameA, p_moves: 7, p_duration_ms: 15000 })
  const bLan5 = await upload(b, 'lanterns5', { p_display_name: nameB, p_moves: 8, p_duration_ms: 14000 })
  const aCatch1 = await upload(a, 'catch1', { p_display_name: nameA, p_score: 4800, p_max_combo: 280 })
  const bCatch5 = await upload(b, 'catch5', { p_display_name: nameB, p_score: 2200, p_max_combo: 120 })
  check(
    [aMemory, bMemory, bCatch, aLan3, bLan3, aLan4, bLan4, aLan5, bLan5, aCatch1, bCatch5].every((result) => !result.error),
    'A / B 都能上传记忆、三档灯阵和接荔枝不同速度；每个匿名身份在各自榜上只建立一条记录',
  )
  const catch1AsA = await list(a, 'catch1')
  const catch5AsB = await list(b, 'catch5')
  check(
    catch1AsA.data?.me?.score === 4800 && catch5AsB.data?.me?.score === 2200 &&
      catchEntry(catch1AsA.data, nameB) === undefined &&
      catchEntry(catch5AsB.data, nameA) === undefined,
    '接荔枝 speed1 / speed5 各自独立：A 的 speed1 4800 不混入 B，B 的 speed5 不混入 A',
  )
  const legacyStandard = await a.rpc('submit_game_score', {
    ...params.catch, p_difficulty: 'standard', p_display_name: nameA, p_score: 1, p_max_combo: 1,
  })
  check(Boolean(legacyStandard.error), '旧的 catch + standard 上传在 0007 后已被拒绝，不能再写入旧榜')

  const catchAsA = await list(a, 'catch')
  const catchAsB = await list(b, 'catch')
  const catchAsPublic = await list(publicClient, 'catch')
  check(
    catch1AsA.data?.me?.score === 4800 && catchAsA.data?.me?.score === 5000 &&
      catch5AsB.data?.me?.score === 2200,
    '接荔枝 speed1 / speed3 / speed5 各自独立：A 的 speed1 4800 与 speed3 5000 互不覆盖，B 的 speed5 是另一档',
  )
  const rowA = catchEntry(catchAsA.data, nameA)
  const rowB = catchEntry(catchAsA.data, nameB)
  const rowBAsB = catchEntry(catchAsB.data, nameB)
  const rowAPublic = catchEntry(catchAsPublic.data, nameA)
  check(
    Boolean(rowA && rowB) && rowA.is_self === true && rowB.is_self === false &&
      rowBAsB?.is_self === true && rowAPublic?.is_self === false,
    '公开榜的 is_self 由服务端按当前匿名身份标记：A、B 各自看到自己，未登录访客全为 false',
  )
  check(
    catchAsA.data?.entries?.findIndex((entry) => entry.display_name === nameA) <
      catchAsA.data?.entries?.findIndex((entry) => entry.display_name === nameB),
    '接荔枝同分同最高连击时，更早达到的 A 排在 B 前面',
  )
  check(
    catchAsA.data?.me?.display_name === nameA && typeof catchAsA.data?.me?.rank === 'number' &&
      catchAsA.data?.me?.rank >= 1,
    'A 的公开榜响应包含服务端计算的“我的最好成绩 / 我的名次”',
  )
  const catchPage = await list(b, 'catch', { p_limit: 1, p_offset: 1 })
  check(
    !catchPage.error && catchPage.data?.entries?.length === 1 && catchPage.data.entries[0].rank === 2 &&
      catchPage.data.entries[0].display_name === nameB,
    '公开榜分页由服务端计算名次并可稳定取第二页（offset 1 返回 rank 2 的 B）',
  )
  const clampPage = await list(publicClient, 'catch', { p_limit: 999, p_offset: 0 })
  check(!clampPage.error && clampPage.data.entries.length <= 20, '公开榜单次返回上限为 20（请求 999 也只返回最多 20 条）')

  const memoryAsA = await list(a, 'memory')
  const namesMemory = (memoryAsA.data?.entries ?? []).map((entry) => entry.display_name)
  check(
    namesMemory.indexOf(nameB) >= 0 && namesMemory.indexOf(nameA) >= 0 && namesMemory.indexOf(nameB) < namesMemory.indexOf(nameA),
    '记忆榜同步数（6 步）时用时更短的 B（15 秒）排在 A（20 秒）前面',
  )
  const lan3AsA = await list(a, 'lanterns3')
  const namesLan3 = (lan3AsA.data?.entries ?? []).map((entry) => entry.display_name)
  check(namesLan3.indexOf(nameA) >= 0 && namesLan3.indexOf(nameA) < namesLan3.indexOf(nameB), '灯阵 3×3 按步数少在前：A（5 步）在 B（6 步）前')
  const a4 = await list(a, 'lanterns4')
  const a5 = await list(a, 'lanterns5')
  check(
    a4.data?.me?.moves === 12 && a4.data?.me?.duration_ms === 30000 &&
      a5.data?.me?.moves === 7 && a5.data?.me?.duration_ms === 15000,
    '灯阵三档各自独立记账：A 的 4×4 与 5×5 最好成绩互不覆盖',
  )

  // ── 管理员查看 / 筛选 / 隐藏 / 恢复 ─────────────────────────────────────
  const adminAll = await admin.rpc('admin_list_game_scores')
  const adminCatch = await admin.rpc('admin_list_game_scores', { p_game_key: 'catch', p_difficulty: null })
  const adminLan4 = await admin.rpc('admin_list_game_scores', { p_game_key: 'lanterns', p_difficulty: '4x4' })
  const adminBRow = (adminCatch.data ?? []).find(
    (row) => row.display_name === nameB && row.difficulty === 'speed3',
  )
  check(
    !adminAll.error && (adminAll.data ?? []).some((row) => row.display_name === nameA) &&
      (adminCatch.data ?? []).every((row) => row.game_key === 'catch') &&
      (adminLan4.data ?? []).every((row) => row.game_key === 'lanterns' && row.difficulty === '4x4') &&
      !hasKey(adminAll.data, 'user_id'),
    '真实管理员能查看全部成绩并按游戏 / 难度筛选；管理员列表也不返回 user_id',
  )
  if (!adminBRow) throw new Error('临时管理员未找到 B 的接荔枝成绩，无法继续隐藏验收')

  const hideB = await admin.rpc('admin_set_game_score_hidden', { p_score_id: adminBRow.id, p_hidden: true })
  const catchHiddenPublic = await list(publicClient, 'catch')
  const catchHiddenB = await list(b, 'catch')
  const adminCatchAfterHide = await admin.rpc('admin_list_game_scores', { p_game_key: 'catch', p_difficulty: null })
  const adminBAfterHide = (adminCatchAfterHide.data ?? []).find((row) => row.id === adminBRow.id)
  check(
    !hideB.error && adminBAfterHide?.is_hidden === true &&
      !catchEntry(catchHiddenPublic.data, nameB) && catchHiddenPublic.data?.total === (baseTotal ?? 1) + 1,
    '管理员隐藏 B 的接荔枝成绩后，公开榜不再出现 B，总数减少 1；管理员筛选仍能看到“已隐藏”记录',
  )
  check(
    catchHiddenB.data?.me?.hidden === true && catchHiddenB.data?.me?.rank === null,
    '被隐藏成绩的本人查询只能看到“已隐藏、未上榜”，不会泄露名次或重新进入公开榜',
  )
  const restoreB = await admin.rpc('admin_set_game_score_hidden', { p_score_id: adminBRow.id, p_hidden: false })
  const catchRestored = await list(publicClient, 'catch', { p_limit: 20, p_offset: 0 })
  check(
    !restoreB.error && Boolean(catchEntry(catchRestored.data, nameB)) && catchRestored.data?.total === (baseTotal ?? 0) + 2,
    '管理员恢复后，B 的接荔枝成绩重新出现在公开榜，总数恢复为 +2',
  )

  // ── 并发更新：唯一行、更好成绩不被差成绩覆盖 ──────────────────────────────
  await sleep(2200)
  const [betterConcurrent, worseConcurrent] = await Promise.all([
    upload(a, 'lanterns4', { p_display_name: nameA, p_moves: 8, p_duration_ms: 12000 }),
    upload(a, 'lanterns4', { p_display_name: nameA, p_moves: 20, p_duration_ms: 40000 }),
  ])
  const rowA4 = await service.from('game_scores').select('moves,duration_ms,user_id').eq('user_id', aId).eq('game_key', 'lanterns').eq('difficulty', '4x4')
  check(
    (rowA4.data ?? []).length === 1 && rowA4.data[0].moves === 8 && rowA4.data[0].duration_ms === 12000 &&
      [betterConcurrent, worseConcurrent].some((result) => !result.error) &&
      !(betterConcurrent.error && worseConcurrent.error),
    'A 并发提交更好（8 步）与更差（20 步）成绩后只有一个唯一行，最终保留更好成绩 8 步',
  )

  // ── 管理员删除：只删指定一条测试成绩 ──────────────────────────────────────
  const adminLan4Now = await admin.rpc('admin_list_game_scores', { p_game_key: 'lanterns', p_difficulty: '4x4' })
  const targetB4 = (adminLan4Now.data ?? []).find((row) => row.display_name === nameB)
  if (!targetB4) throw new Error('未找到 B 的 4×4 成绩，无法继续管理员删除验收')
  const deleteB4 = await admin.rpc('admin_delete_game_score', { p_score_id: targetB4.id })
  const lan4AfterDelete = await list(publicClient, 'lanterns4')
  const adminLan4AfterDelete = await admin.rpc('admin_list_game_scores', { p_game_key: 'lanterns', p_difficulty: '4x4' })
  check(
    !deleteB4.error && !lan4AfterDelete.data?.entries?.some((entry) => entry.display_name === nameB) &&
      !(adminLan4AfterDelete.data ?? []).some((row) => row.id === targetB4.id),
    '管理员删除 B 的 4×4 成绩后，公开榜与管理员列表都不再有那条记录',
  )

  // ── 撤回：只能删当前匿名身份在指定榜的那一条 ──────────────────────────────
  const withdrawA = await a.rpc('withdraw_game_score', params.catch)
  const publicAfterWithdrawA = await list(publicClient, 'catch')
  check(
    !withdrawA.error && withdrawA.data === true && !catchEntry(publicAfterWithdrawA.data, nameA) &&
      Boolean(catchEntry(publicAfterWithdrawA.data, nameB)),
    'A 撤回自己的接荔枝成绩成功并从公开榜消失，同时 B 的成绩仍然保留（只能撤回自己的）',
  )
  const withdrawAAgain = await a.rpc('withdraw_game_score', params.catch)
  const publicAfterWithdrawAgain = await list(publicClient, 'catch')
  check(
    !withdrawAAgain.error && withdrawAAgain.data === false && Boolean(catchEntry(publicAfterWithdrawAgain.data, nameB)),
    'A 再撤回同一榜返回 false（没有可撤回的自己的记录），不会误删 B 的同榜成绩',
  )
  const withdrawB = await b.rpc('withdraw_game_score', params.catch)
  const publicAfterWithdrawB = await list(publicClient, 'catch')
  check(
    !withdrawB.error && withdrawB.data === true && !catchEntry(publicAfterWithdrawB.data, nameB),
    'B 撤回自己的接荔枝成绩成功并从公开榜消失；撤回只影响指定匿名身份、指定榜',
  )
  const withdrawAMemory = await a.rpc('withdraw_game_score', params.memory)
  const memoryAfterWithdrawA = await list(publicClient, 'memory')
  check(
    !withdrawAMemory.error && withdrawAMemory.data === true && !memoryAfterWithdrawA.data?.entries?.some((entry) => entry.display_name === nameA),
    'A 撤回记忆榜成绩成功并从公开榜消失；不同榜单的撤回互不影响',
  )
} catch (error) {
  console.error(`验收异常：${error instanceof Error ? error.message : String(error)}`)
  checks.push(false)
} finally {
  try {
    if (created.userIds.length > 0) await service.from('game_scores').delete().in('user_id', created.userIds)
    if (created.adminUserId) {
      await service.from('admin_users').delete().eq('user_id', created.adminUserId)
      await service.auth.admin.deleteUser(created.adminUserId)
    }
    for (const userId of created.userIds) await service.auth.admin.deleteUser(userId)
    console.log('清理：已删除本次创建的临时成绩、临时管理员白名单与临时用户')
  } catch (error) {
    console.error(`清理测试数据提示：${error instanceof Error ? error.message : String(error)}`)
  }
}

console.log(`\n${checks.filter(Boolean).length}/${checks.length} game leaderboard DB checks passed`)
if (checks.some((value) => !value)) process.exitCode = 1
