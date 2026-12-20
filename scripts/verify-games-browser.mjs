/**
 * 真实 Supabase 下的小屋榜浏览器端到端验收：
 * 390px 完成记忆游戏 → 未点击不上传 → 主动上传 → 另一浏览器看到榜和名次 → 撤回 →
 * 重新上传 → 临时管理员在 /admin/games 隐藏 / 恢复 / 删除；另做 1440px 的上传 / 撤回。
 * 使用本地预览（默认 4173）、真实匿名会话与临时管理员；finally 里清理测试数据。
 */
import { readFileSync } from 'node:fs'
import { createClient } from '@supabase/supabase-js'
import { chromium } from 'playwright-core'

const root = process.cwd()
const baseURL = process.env.BASE_URL ?? 'http://127.0.0.1:4173'
const browserPath = process.env.BROWSER_PATH ?? 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
const localEnv = (() => {
  try {
    const result = {}
    for (const line of readFileSync(`${root}/.env.local`, 'utf8').split(/\r?\n/)) {
      const matched = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/)
      if (matched) result[matched[1]] = matched[2].trim().replace(/^["']|["']$/g, '')
    }
    return result
  } catch {
    return {}
  }
})()
const supabaseUrl = localEnv.VITE_SUPABASE_URL
const anonKey = localEnv.VITE_SUPABASE_ANON_KEY
const serviceKey = localEnv.SUPABASE_SERVICE_ROLE_KEY
if (!supabaseUrl || !anonKey || !serviceKey) {
  console.error('缺少 .env.local 的 Supabase 配置，无法运行真实浏览器验收。')
  process.exit(2)
}
const projectRef = new URL(supabaseUrl).hostname.split('.')[0]
const authStorageKey = `sb-${projectRef}-auth-token`
const service = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } })
const anonOptions = { auth: { persistSession: false, autoRefreshToken: false } }
const checks = []
const check = (ok, message) => {
  checks.push(Boolean(ok))
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${message}`)
}
const stamp = Date.now()
const suffix = String(stamp).slice(-5)
const nameA = `验收手机${suffix}`
const nameD = `验收桌面${suffix}`
const created = { adminUserId: null, userIds: [], names: [nameA, nameD] }
const browserErrors = []
let browser

function watch(page, label) {
  page.on('pageerror', (error) => browserErrors.push(`${label}: pageerror ${error.message}`))
  page.on('console', (message) => {
    if (message.type() === 'error') browserErrors.push(`${label}: console ${message.text().slice(0, 200)}`)
  })
}

async function solveMemory(page) {
  await page.getByRole('heading', { level: 1, name: '翻翻记忆抽屉' }).waitFor({ state: 'visible' })
  const group = page.getByRole('group', { name: '十二张记忆卡片' })
  const buttons = group.getByRole('button')
  await buttons.first().waitFor()
  const remembered = new Map()
  const waitReady = async () => {
    await page.waitForFunction(() => {
      const list = [...document.querySelectorAll('[role="group"][aria-label="十二张记忆卡片"] button')]
      return list.length === 12 && list.every((button) => !button.disabled)
    }, undefined, { timeout: 4000 }).catch(() => {})
  }
  const snapshot = () => buttons.evaluateAll((list) =>
    list.map((button, index) => ({
      index,
      pressed: button.getAttribute('aria-pressed') === 'true',
      label: button.getAttribute('aria-label') ?? '',
    })),
  )
  const parseLabel = (aria) => {
    const matched = aria.match(/^第 \d+ 张：(.+?)，(?:已翻开|已配对)$/)
    return matched?.[1] ?? null
  }
  const clickAndRead = async (index) => {
    await buttons.nth(index).click()
    await page.waitForTimeout(60)
    const state = (await snapshot())[index]
    const label = parseLabel(state.label)
    if (label) remembered.set(index, label)
    return label
  }
  for (let guard = 0; guard < 30; guard += 1) {
    if (await page.getByText('六对小插画都回家了').count()) return true
    await waitReady()
    if (await page.getByText('六对小插画都回家了').count()) return true
    const state = await snapshot()
    const down = state.filter((card) => !card.pressed)
    if (down.length === 0) { await page.waitForTimeout(150); continue }
    const byLabel = new Map()
    for (const card of down) {
      const label = remembered.get(card.index)
      if (!label) continue
      if (!byLabel.has(label)) byLabel.set(label, [])
      byLabel.get(label).push(card.index)
    }
    const knownPair = [...byLabel.values()].find((indices) => indices.length >= 2)
    let first
    let second
    if (knownPair) {
      first = knownPair[0]
      second = knownPair[1]
    } else {
      first = down.find((card) => remembered.has(card.index))?.index ?? down[0].index
      const firstLabel = await clickAndRead(first)
      const afterFirst = await snapshot()
      const remaining = afterFirst.filter((card) => !card.pressed && card.index !== first)
      second = remaining.find((card) => remembered.get(card.index) === firstLabel)?.index
        ?? remaining.find((card) => !remembered.has(card.index))?.index
        ?? remaining[0]?.index
      if (second === undefined) break
      await clickAndRead(second)
      await page.waitForTimeout(120)
      continue
    }
    await clickAndRead(first)
    await clickAndRead(second)
    await page.waitForTimeout(120)
  }
  return (await page.getByText('六对小插画都回家了').count()) > 0
}

async function uploadFromMemory(page, nickname) {
  const heading = page.getByRole('heading', { level: 1, name: '翻翻记忆抽屉' })
  await heading.waitFor({ state: 'visible' })
  const trigger = page.getByRole('button', { name: /上传我的最好成绩/ })
  await trigger.waitFor({ state: 'visible' })
  await trigger.click()
  const dialog = page.getByRole('dialog', { name: '把这份成绩放上小屋榜' })
  await dialog.waitFor({ state: 'visible' })
  await dialog.getByLabel(/公开昵称/).fill(nickname)
  await dialog.getByRole('button', { name: '确认上传' }).click()
  await page.getByText(/已经放上小屋榜/).waitFor({ state: 'visible', timeout: 15000 })
  return (await page.getByText(/已经放上小屋榜/).innerText()).slice(0, 160)
}

async function findLeaderboardRow(page, nickname) {
  await page.waitForFunction(() => {
    const text = document.body.innerText
    return Boolean(document.querySelector('ol[aria-label="小屋榜排行"]')) || text.includes('这个榜上还很安静。')
  }, undefined, { timeout: 15000 }).catch(() => {})
  const list = page.getByRole('list', { name: '小屋榜排行' })
  if ((await list.count()) === 0) {
    return { list, row: list.getByRole('listitem').filter({ hasText: nickname }), count: 0, text: '' }
  }
  await list.waitFor({ state: 'visible' })
  const row = list.getByRole('listitem').filter({ hasText: nickname })
  await row.first().waitFor({ state: 'visible' }).catch(() => {})
  return { list, row, count: await row.count(), text: (await row.count()) ? await row.first().innerText() : '' }
}

try {
  browser = await chromium.launch({ executablePath: browserPath, headless: true })
  // ── 390px：A 完成一局，验证“完成 → 主动上传”而不是自动提交 ──────────────────
  const contextA = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'zh-CN', timezoneId: 'Asia/Shanghai' })
  const a = await contextA.newPage()
  watch(a, 'A-390')
  let uploadRequestsA = 0
  a.on('request', (request) => {
    if (request.url().includes('/rest/v1/rpc/submit_game_score')) uploadRequestsA += 1
  })
  await a.goto(`${baseURL}/games/memory`, { waitUntil: 'networkidle' })
  await a.getByRole('heading', { level: 1, name: '翻翻记忆抽屉' }).waitFor()
  check((await a.getByText('我的本机最好记录').count()) === 1 && (await a.getByText('还没有记录').count()) >= 1, '390px 新会话首次进入翻翻记忆抽屉：本机最佳诚实显示尚无记录')
  const solved = await solveMemory(a)
  check(solved, '390px 实际完成翻翻记忆抽屉（6 对全部配对，显示六对小插画都回家了）')
  await a.getByText('六对小插画都回家了').waitFor()
  check(uploadRequestsA === 0, '完成一局后、未点击上传前，没有发出任何 submit_game_score 网络请求（不自动上传）')
  const triggerA = a.getByRole('button', { name: /上传我的最好成绩/ })
  check((await triggerA.count()) === 1 && (await triggerA.isVisible()) && uploadRequestsA === 0, '记忆游戏结算卡里直接出现主按钮“上传我的最好成绩…到小屋榜”，未点击前没有上传请求')
  await triggerA.click()
  const uploadDialogA = a.getByRole('dialog', { name: '把这份成绩放上小屋榜' })
  await uploadDialogA.waitFor({ state: 'visible' })
  check((await uploadDialogA.getByText(/请不要用真名或敏感信息/).count()) === 1 && (await uploadDialogA.getByText(/步数与用时/).count()) === 1 && (await uploadDialogA.getByText(/翻翻记忆抽屉/).count()) >= 1 && uploadRequestsA === 0, '点击主按钮只打开上传弹窗：说明公开内容（昵称、步数与用时、榜单、获得时间）和不要用真名 / 敏感信息，仍未发 RPC')
  check((await a.locator('form').count()) === 1, '弹窗打开时页面只有一份上传表单')
  await uploadDialogA.getByLabel(/公开昵称/).fill(nameA)
  await uploadDialogA.getByRole('button', { name: '确认上传' }).click()
  await a.getByText(/已经放上小屋榜/).waitFor({ state: 'visible', timeout: 15000 })
  const uploadNoticeA = (await a.getByText(/已经放上小屋榜/).innerText()).slice(0, 160)
  check(uploadNoticeA.includes('已经放上小屋榜') && uploadNoticeA.includes(nameA) && (await uploadDialogA.count()) === 0, '390px 点击“确认上传”成功：弹窗关闭，结算区域显示服务端返回的昵称与名次')
  const localStorageKeys = await a.evaluate(() => Object.keys(localStorage))
  const authKey = localStorageKeys.find((key) => key.startsWith('sb-') && key.endsWith('-auth-token')) ?? authStorageKey
  let sessionAfterA = null
  try { sessionAfterA = await a.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? 'null'), authKey) } catch {}
  const aUserId = sessionAfterA?.user?.id ?? null
  if (aUserId) created.userIds.push(aUserId)
  check(Boolean(aUserId), '浏览器通过真实 Supabase 匿名会话完成上传，并保存了当前匿名身份')
  check((await a.evaluate((key) => Boolean(localStorage.getItem(key)), 'xlz-house:game-bests')) === true, '上传成功后本机最佳记录仍保留在 localStorage 的独立游戏键里')

  // 另一个浏览器（独立 context，未登录访客）看榜
  const viewer = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'zh-CN', timezoneId: 'Asia/Shanghai' })
  const b = await viewer.newPage()
  watch(b, 'B-viewer')
  await b.goto(`${baseURL}/games/leaderboard?game=memory&difficulty=standard`, { waitUntil: 'networkidle' })
  await b.getByRole('heading', { level: 1, name: '小屋榜' }).waitFor()
  const seenByB = await findLeaderboardRow(b, nameA)
  check(seenByB.count === 1 && /第 \d+ 名/.test(seenByB.text) && seenByB.text.includes(nameA), '另一个独立浏览器未登录也能在记忆榜看到 A 的公开昵称、成绩和名次')

  // A 在榜单页显示自己的最好成绩/名次，并撤回
  await a.goto(`${baseURL}/games/leaderboard?game=memory&difficulty=standard`, { waitUntil: 'networkidle' })
  await a.getByRole('heading', { level: 1, name: '小屋榜' }).waitFor()
  const beforeWithdraw = await findLeaderboardRow(a, nameA)
  check(beforeWithdraw.count === 1 && (await a.getByText(/我的最好成绩与名次/).count()) === 1 && (await a.getByText(nameA).count()) >= 1, 'A 在小屋榜看到自己的最好成绩与名次（“我的最好成绩与名次”区域）')
  await a.getByRole('button', { name: '撤回我的这条成绩' }).click()
  const withdrawDialog = a.getByRole('dialog', { name: '撤回我在这个小屋榜的成绩？' })
  await withdrawDialog.waitFor({ state: 'visible' })
  check((await withdrawDialog.getByText(/清除站点数据或换设备/).count()) === 1, '撤回前有二次确认弹层，并说明清除站点数据 / 换设备后无法找回旧匿名身份')
  await withdrawDialog.getByRole('button', { name: '确认撤回' }).click()
  await a.getByText(/已经从这个小屋榜撤回了你的成绩/).waitFor({ state: 'visible' })
  const afterWithdrawA = await findLeaderboardRow(a, nameA)
  check(afterWithdrawA.count === 0, 'A 确认撤回后，公开榜里的 A 成绩立即消失')
  check((await a.evaluate((key) => Boolean(localStorage.getItem(key)), 'xlz-house:game-bests')) === true, '撤回后本机最佳记录仍然保留，不被一起删除')
  await b.reload({ waitUntil: 'networkidle' })
  const afterWithdrawB = await findLeaderboardRow(b, nameA)
  check(afterWithdrawB.count === 0, '另一个浏览器刷新后不再看到撤回的成绩')

  // A 再次主动上传，为管理员隐藏 / 恢复 / 删除准备真实成绩
  await a.goto(`${baseURL}/games/memory`, { waitUntil: 'networkidle' })
  await a.getByRole('heading', { level: 1, name: '翻翻记忆抽屉' }).waitFor()
  check((await a.getByRole('button', { name: /上传我的最好成绩/ }).count()) === 0, 'A 返回记忆游戏但尚未完成时没有上传入口（即使本机已有最好记录）')
  check(await solveMemory(a), 'A 重新真实完成一局记忆游戏后，才可再次上传本机最好成绩')
  const uploadNoticeAgain = await uploadFromMemory(a, nameA)
  check(uploadNoticeAgain.includes('已经放上小屋榜') && uploadNoticeAgain.includes(nameA), 'A 可以重新主动上传本机最好成绩（撤回不会清掉本机记录，首次重新上传成功）')
  await b.reload({ waitUntil: 'networkidle' })
  const beforeHide = await findLeaderboardRow(b, nameA)
  check(beforeHide.count === 1, 'A 重新上传后，另一个浏览器再次看到这条公开成绩')

  // 临时真实管理员（走现有 admin_users 白名单），不是前端假按钮
  const adminEmail = `games-browser-${stamp}@example.invalid`
  const adminPassword = `Tmp-${stamp}-Gb!`
  const createdAdmin = await service.auth.admin.createUser({ email: adminEmail, password: adminPassword, email_confirm: true })
  if (createdAdmin.error || !createdAdmin.data.user) throw new Error('创建临时管理员失败')
  created.adminUserId = createdAdmin.data.user.id
  const adminInsert = await service.from('admin_users').insert({ user_id: created.adminUserId })
  if (adminInsert.error) throw new Error('临时管理员写入白名单失败')
  const adminAuthClient = createClient(supabaseUrl, anonKey, anonOptions)
  const adminLogin = await adminAuthClient.auth.signInWithPassword({ email: adminEmail, password: adminPassword })
  if (adminLogin.error || !adminLogin.data.session) throw new Error('临时管理员登录失败')
  const adminContext = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'zh-CN', timezoneId: 'Asia/Shanghai' })
  await adminContext.addInitScript(({ key, session }) => {
    try { window.localStorage.setItem(key, JSON.stringify(session)) } catch {}
  }, { key: authKey, session: adminLogin.data.session })
  const adminPage = await adminContext.newPage()
  watch(adminPage, 'admin-1440')
  await adminPage.goto(`${baseURL}/admin/games`, { waitUntil: 'networkidle' })
  await adminPage.getByRole('heading', { level: 1, name: '小屋榜管理' }).waitFor({ state: 'visible', timeout: 15000 })
  const adminArticle = adminPage.getByRole('article', { name: `小屋榜成绩 ${nameA}` })
  await adminArticle.waitFor({ state: 'visible', timeout: 15000 })
  check((await adminArticle.count()) === 1 && (await adminArticle.getByText(nameA).count()) >= 1, '1440px 临时管理员在 /admin/games 能看到真实的 A 成绩记录')
  await adminArticle.getByRole('button', { name: '隐藏' }).click()
  await adminPage.getByText(/已经隐藏。这条成绩不再出现在公开榜/).waitFor({ state: 'visible', timeout: 15000 })
  const hiddenBadge = adminArticle.getByText('已隐藏', { exact: true })
  await hiddenBadge.waitFor({ state: 'visible', timeout: 8000 }).catch(() => {})
  check((await hiddenBadge.count()) === 1, '管理员在后台点击“隐藏”成功，后台明确标为已隐藏')
  await b.reload({ waitUntil: 'networkidle' })
  const afterHideB = await findLeaderboardRow(b, nameA)
  check(afterHideB.count === 0, '管理员隐藏后，另一个浏览器的公开榜不再显示 A')
  await a.goto(`${baseURL}/games/leaderboard?game=memory&difficulty=standard`, { waitUntil: 'networkidle' })
  await a.getByRole('heading', { level: 1, name: '小屋榜' }).waitFor()
  check((await a.getByText(/小屋主人已隐藏，不计入公开名次/).count()) >= 1, '被隐藏成绩的本人榜页只显示“已被隐藏、不计入公开名次”，不显示假名次')
  await adminArticle.getByRole('button', { name: '恢复显示' }).click()
  await adminPage.getByText(/已经恢复公开显示/).waitFor({ state: 'visible', timeout: 15000 })
  await b.reload({ waitUntil: 'networkidle' })
  const afterRestoreB = await findLeaderboardRow(b, nameA)
  check(afterRestoreB.count === 1, '管理员恢复显示后，另一个浏览器重新看到 A 的成绩')
  await adminArticle.getByRole('button', { name: '删除' }).click()
  const deleteDialog = adminPage.getByRole('dialog', { name: '删掉这条小屋榜成绩？' })
  await deleteDialog.waitFor({ state: 'visible' })
  await deleteDialog.getByRole('button', { name: '确认删除' }).click()
  await adminPage.getByText(/已经永久删除这条小屋榜成绩/).waitFor({ state: 'visible', timeout: 15000 })
  await b.reload({ waitUntil: 'networkidle' })
  const afterDeleteB = await findLeaderboardRow(b, nameA)
  check(afterDeleteB.count === 0, '管理员在二次确认后删除成绩，另一个浏览器的公开榜不再显示 A')

  // ── 1440px 桌面：另一匿名会话再玩一局，上传并从桌面榜单撤回 ─────────────────
  const contextD = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'zh-CN', timezoneId: 'Asia/Shanghai' })
  const d = await contextD.newPage()
  watch(d, 'D-1440')
  await d.goto(`${baseURL}/games/memory`, { waitUntil: 'networkidle' })
  await d.getByRole('heading', { level: 1, name: '翻翻记忆抽屉' }).waitFor()
  const solvedDesktop = await solveMemory(d)
  check(solvedDesktop, '1440px 桌面也实际完成了一局翻翻记忆抽屉')
  const noticeD = await uploadFromMemory(d, nameD)
  check(noticeD.includes('已经放上小屋榜') && noticeD.includes(nameD), '1440px 桌面主动上传本机最好成绩成功，并显示服务端名次')
  let sessionAfterD = null
  try { sessionAfterD = await d.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? 'null'), authKey) } catch {}
  const dUserId = sessionAfterD?.user?.id ?? null
  if (dUserId) created.userIds.push(dUserId)
  check(Boolean(dUserId) && dUserId !== aUserId, '1440px 桌面上传器建立了另一个不同的真实匿名会话')
  await b.reload({ waitUntil: 'networkidle' })
  const seenDesktopByB = await findLeaderboardRow(b, nameD)
  check(seenDesktopByB.count === 1 && /第 \d+ 名/.test(seenDesktopByB.text), '另一个浏览器也能在 390px 榜单看到 1440px 桌面上传的成绩与名次')
  await d.goto(`${baseURL}/games/leaderboard?game=memory&difficulty=standard`, { waitUntil: 'networkidle' })
  await d.getByRole('heading', { level: 1, name: '小屋榜' }).waitFor()
  const beforeDesktopWithdraw = await findLeaderboardRow(d, nameD)
  check(beforeDesktopWithdraw.count === 1 && (await d.getByText(nameD).count()) >= 1, '1440px 桌面榜单页显示自己的公开昵称、成绩和名次')
  await d.getByRole('button', { name: '撤回我的这条成绩' }).click()
  const desktopWithdrawDialog = d.getByRole('dialog', { name: '撤回我在这个小屋榜的成绩？' })
  await desktopWithdrawDialog.waitFor()
  await desktopWithdrawDialog.getByRole('button', { name: '确认撤回' }).click()
  await d.getByText(/已经从这个小屋榜撤回了你的成绩/).waitFor({ state: 'visible' })
  const afterDesktopWithdraw = await findLeaderboardRow(d, nameD)
  check(afterDesktopWithdraw.count === 0, '1440px 桌面撤回成功，自己在这个榜上的公开成绩立即消失')
  await b.reload({ waitUntil: 'networkidle' })
  const afterDesktopWithdrawByB = await findLeaderboardRow(b, nameD)
  check(afterDesktopWithdrawByB.count === 0, '另一个浏览器刷新后也不再看到 1440px 撤回到成绩')

  check(browserErrors.length === 0, `真实浏览器验收期间无 pageerror / console error（${browserErrors.length}）`)
  for (const error of browserErrors.slice(0, 8)) console.log(`  ${error}`)
  await adminContext.close()
  await contextA.close()
  await viewer.close()
  await contextD.close()
} catch (error) {
  console.error(`浏览器验收异常：${error instanceof Error ? error.stack?.split('\n').slice(0, 3).join(' | ') : String(error)}`)
  checks.push(false)
  for (const errorText of browserErrors.slice(-5)) console.log(`  ${errorText}`)
} finally {
  try {
    if (browser) await browser.close()
  } catch {}
  try {
    await service.from('game_scores').delete().in('display_name', created.names)
    if (created.userIds.length > 0) await service.from('game_scores').delete().in('user_id', created.userIds)
    if (created.adminUserId) {
      await service.from('admin_users').delete().eq('user_id', created.adminUserId)
      await service.auth.admin.deleteUser(created.adminUserId)
    }
    for (const userId of [...new Set(created.userIds)]) await service.auth.admin.deleteUser(userId)
    console.log('清理：已删除浏览器验收产生的成绩、临时管理员白名单与临时用户')
  } catch (error) {
    console.error(`清理测试数据提示：${error instanceof Error ? error.message : String(error)}`)
  }
}
console.log(`\n${checks.filter(Boolean).length}/${checks.length} game leaderboard browser checks passed`)
if (checks.some((value) => !value)) process.exitCode = 1
