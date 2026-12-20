/**
 * 1440px 桌面真实灯阵 3×3 完成 → 结算卡主按钮 → 单一弹窗确认 → 真实上传 → 另一浏览器公开榜看到 → 撤回。
 * 使用真实 Supabase，finally 清理本次匿名用户与成绩；不改排名 RPC。
 */
import { readFileSync } from 'node:fs'
import { createClient } from '@supabase/supabase-js'
import { chromium } from 'playwright-core'

const baseURL = process.env.BASE_URL ?? 'http://127.0.0.1:4173'
const browserPath = process.env.BROWSER_PATH ?? 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
const env = {}
for (const line of readFileSync('.env.local', 'utf8').split(/\r?\n/)) {
  const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/)
  if (m) env[m[1]] = m[2].trim().replace(/^["']|["']$/g, '')
}
const service = createClient(env.VITE_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } })
const authKey = `sb-${new URL(env.VITE_SUPABASE_URL).hostname.split('.')[0]}-auth-token`
const stamp = Date.now()
const suffix = String(stamp).slice(-5)
const name = `验收灯阵${suffix}`
const checks = []
const check = (ok, text) => { checks.push(Boolean(ok)); console.log(`${ok ? 'PASS' : 'FAIL'}  ${text}`) }
const errors = []
const created = { userId: null }
let browser
function toggleAt(board, size, index) {
  const row = Math.floor(index / size)
  const col = index % size
  for (const [dr, dc] of [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]]) {
    const r = row + dr
    const c = col + dc
    if (r >= 0 && r < size && c >= 0 && c < size) board[r * size + c] = !board[r * size + c]
  }
}
function solveLanterns(lit, size) {
  for (let mask = 0; mask < (1 << size); mask += 1) {
    const board = [...lit]
    const moves = []
    for (let col = 0; col < size; col += 1) {
      if (mask & (1 << col)) { toggleAt(board, size, col); moves.push(col) }
    }
    for (let row = 0; row < size - 1; row += 1) {
      for (let col = 0; col < size; col += 1) {
        if (!board[row * size + col]) {
          const index = (row + 1) * size + col
          toggleAt(board, size, index)
          moves.push(index)
        }
      }
    }
    if (board.every(Boolean)) return moves
  }
  return null
}
try {
  browser = await chromium.launch({ executablePath: browserPath, headless: true })
  const contextA = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'zh-CN', timezoneId: 'Asia/Shanghai' })
  const a = await contextA.newPage()
  a.on('pageerror', (e) => errors.push(`A pageerror: ${e.message}`))
  a.on('console', (m) => { if (m.type() === 'error') errors.push(`A console: ${m.text().slice(0, 160)}`) })
  let submitRequests = 0
  a.on('request', (request) => { if (request.url().includes('/rest/v1/rpc/submit_game_score')) submitRequests += 1 })
  await a.goto(`${baseURL}/games/lanterns`, { waitUntil: 'networkidle' })
  await a.getByRole('heading', { level: 1, name: '点亮萤火灯' }).waitFor()
  check((await a.getByRole('button', { name: /上传我的最好成绩/ }).count()) === 0, '1440px 灯阵尚未完成时没有上传按钮')
  const group = a.getByRole('group', { name: '3 行 3 列灯阵' })
  const buttons = group.getByRole('button')
  const lit = await buttons.evaluateAll((els) => els.map((el) => el.getAttribute('aria-pressed') === 'true'))
  const moves = solveLanterns(lit, 3)
  if (!moves) throw new Error('没有解出灯阵初始盘面')
  for (const index of moves) { await buttons.nth(index).click(); await a.waitForTimeout(35) }
  await a.getByText('整片灯阵都亮了').waitFor({ state: 'visible', timeout: 5000 })
  check(submitRequests === 0, '真实完成 3×3 后（未点击上传前）没有发出 submit_game_score 请求，不自动上传')
  const trigger = a.getByRole('button', { name: /上传我的最好成绩/ })
  check((await trigger.count()) === 1 && (await trigger.isVisible()) && (await trigger.innerText()).includes(`${moves.length} 步`), `灯阵结算卡内直接出现主按钮，写明本机最好成绩 ${moves.length} 步`)
  await trigger.click()
  const dialog = a.getByRole('dialog', { name: '把这份成绩放上小屋榜' })
  await dialog.waitFor({ state: 'visible' })
  check((await dialog.getByText(/当前榜单：.*点亮萤火灯 · 庭院 3×3/).count()) >= 1 && (await dialog.locator('form').count()) === 1 && submitRequests === 0, '点击主按钮只打开单一上传弹窗，显示当前 3×3 榜单且未发 RPC')
  await dialog.getByLabel(/公开昵称/).fill(name)
  await dialog.getByRole('button', { name: '确认上传' }).click()
  await a.getByText(/已经放上小屋榜/).waitFor({ state: 'visible', timeout: 15000 })
  check(submitRequests === 1 && (await dialog.count()) === 0, '点“确认上传”后只发一次 RPC、弹窗关闭并在结算区显示成功状态')
  let session = null
  try { session = await a.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? 'null'), authKey) } catch {}
  created.userId = session?.user?.id ?? null
  check(Boolean(created.userId), '灯阵上传使用真实 Supabase 匿名会话')

  const viewer = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'zh-CN', timezoneId: 'Asia/Shanghai' })
  const b = await viewer.newPage()
  b.on('pageerror', (e) => errors.push(`B pageerror: ${e.message}`))
  await b.goto(`${baseURL}/games/leaderboard?game=lanterns&difficulty=3x3`, { waitUntil: 'networkidle' })
  await b.getByRole('heading', { level: 1, name: '小屋榜' }).waitFor()
  const list = b.getByRole('list', { name: '小屋榜排行' })
  const row = list.getByRole('listitem').filter({ hasText: name })
  await row.first().waitFor({ state: 'visible', timeout: 15000 }).catch(() => {})
  check((await row.count()) === 1 && (await row.first().innerText()).includes(`${moves.length} 步`), '另一个独立访客在灯阵 3×3 公开榜看到同一昵称、步数与名次')

  await a.goto(`${baseURL}/games/leaderboard?game=lanterns&difficulty=3x3`, { waitUntil: 'networkidle' })
  await a.getByRole('heading', { level: 1, name: '小屋榜' }).waitFor()
  await a.getByRole('button', { name: '撤回我的这条成绩' }).click()
  const confirm = a.getByRole('dialog', { name: '撤回我在这个小屋榜的成绩？' })
  await confirm.waitFor({ state: 'visible' })
  await confirm.getByRole('button', { name: '确认撤回' }).click()
  await a.getByText(/已经从这个小屋榜撤回了你的成绩/).waitFor({ state: 'visible' })
  check(true, 'A 在灯阵 3×3 公开榜撤回自己的成绩成功')
  await b.reload({ waitUntil: 'networkidle' })
  await b.waitForTimeout(400)
  check((await list.getByRole('listitem').filter({ hasText: name }).count()) === 0, '另一浏览器刷新后不再看到撤回的灯阵成绩')
  check(errors.length === 0, `灯阵真实上传 E2E 期间无 pageerror / console error（${errors.length}）`)
  await contextA.close()
  await viewer.close()
} catch (error) {
  console.error(`灯阵真实上传 E2E 异常：${error instanceof Error ? error.stack?.split('\n').slice(0, 4).join(' | ') : String(error)}`)
  checks.push(false)
} finally {
  await browser?.close().catch(() => {})
  await service.from('game_scores').delete().eq('display_name', name).eq('game_key', 'lanterns')
  if (created.userId) {
    await service.from('game_scores').delete().eq('user_id', created.userId)
    await service.auth.admin.deleteUser(created.userId)
  }
  console.log('清理：已删除本次灯阵验收成绩与临时匿名用户')
}
console.log(`\n${checks.filter(Boolean).length}/${checks.length} lanterns upload E2E checks passed`)
if (checks.some((value) => !value)) process.exitCode = 1
