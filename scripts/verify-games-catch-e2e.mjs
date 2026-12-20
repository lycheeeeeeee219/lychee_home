/**
 * 0007 后的五档接荔枝公开榜真实浏览器验收：
 * 390px 选第 5 档「飞快」实际完成 60 秒 → 主动上传 → 另一个浏览器在 speed5 榜看到、
 * speed3 榜看不到 → A 撤回 → 另一浏览器刷新消失。使用真实 Supabase，finally 清理。
 */
import { readFileSync } from 'node:fs'
import { createClient } from '@supabase/supabase-js'
import { chromium } from 'playwright-core'

const baseURL = process.env.BASE_URL ?? 'http://127.0.0.1:4173'
const browserPath = process.env.BROWSER_PATH ?? 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
const env = {}
for (const line of readFileSync('.env.local', 'utf8').split(/\r?\n/)) {
  const matched = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/)
  if (matched) env[matched[1]] = matched[2].trim().replace(/^["']|["']$/g, '')
}
const url = env.VITE_SUPABASE_URL
const anonKey = env.VITE_SUPABASE_ANON_KEY
const service = createClient(url, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } })
const checks = []
const check = (ok, message) => {
  checks.push(Boolean(ok))
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${message}`)
}
const errors = []
const stamp = Date.now()
const suffix = String(stamp).slice(-5)
const name = `验收飞快${suffix}`
const storageKey = `sb-${new URL(url).hostname.split('.')[0]}-auth-token`
const created = { userId: null }
let browser

async function waitLeaderboard(page) {
  await page.waitForFunction(() => {
    const text = document.body.innerText
    return Boolean(document.querySelector('ol[aria-label="小屋榜排行"]')) || text.includes('这个榜上还很安静。')
  }, undefined, { timeout: 15000 }).catch(() => {})
}
async function rowFor(page, nickname) {
  await waitLeaderboard(page)
  const list = page.getByRole('list', { name: '小屋榜排行' })
  if ((await list.count()) === 0) return { count: 0, text: '' }
  const row = list.getByRole('listitem').filter({ hasText: nickname })
  await row.first().waitFor({ state: 'visible', timeout: 4000 }).catch(() => {})
  return { count: await row.count(), text: (await row.count()) ? await row.first().innerText() : '' }
}

try {
  browser = await chromium.launch({ executablePath: browserPath, headless: true })
  const contextA = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'zh-CN', timezoneId: 'Asia/Shanghai' })
  const a = await contextA.newPage()
  a.on('pageerror', (error) => errors.push(`A pageerror: ${error.message}`))
  a.on('console', (message) => { if (message.type() === 'error') errors.push(`A console: ${message.text().slice(0, 160)}`) })
  await a.goto(`${baseURL}/games/catch`, { waitUntil: 'networkidle' })
  await a.getByRole('heading', { level: 1, name: '接住一篮小甜' }).waitFor()
  await a.getByRole('radio', { name: /第 5 档 飞快 2\.50 倍/ }).click()
  check((await a.getByText(/当前：第 5 档「飞快」×2\.50/).count()) === 1, '390px 浏览器选择第 5 档「飞快」×2.50')
  await a.getByRole('button', { name: /开始接荔枝/ }).click()
  await a.getByText('这一篮的收成', { exact: true }).waitFor({ state: 'visible', timeout: 70000 })
  check((await a.getByText(/飞快 ×2\.50 本档最好/).count()) >= 1, '飞快档真实完成 60 秒后，结算区明确显示当前是飞快 ×2.50 的本档最好')
  const uploadTrigger = a.getByRole('button', { name: /上传我的最好成绩/ })
  check((await uploadTrigger.count()) === 1 && (await uploadTrigger.isVisible()), '飞快档结算卡内直接显示“上传我的最好成绩…到小屋榜”主按钮')
  await uploadTrigger.click()
  const uploadDialog = a.getByRole('dialog', { name: '把这份成绩放上小屋榜' })
  await uploadDialog.waitFor({ state: 'visible' })
  const boardLabelVisible = await uploadDialog.getByText(/当前榜单：.*接住一篮小甜 · 飞快（2\.50×）/).count()
  check(boardLabelVisible >= 1 && (await uploadDialog.locator('form').count()) === 1, '点击主按钮只打开单一上传弹窗，显示当前榜单是「接住一篮小甜 · 飞快（2.50×）」')
  await uploadDialog.getByLabel(/公开昵称/).fill(name)
  try {
    await uploadDialog.getByRole('button', { name: '确认上传' }).click({ timeout: 8000 })
  } catch (clickError) {
    console.log('DEBUG dialog count after fill:', await a.getByRole('dialog').count())
    console.log('DEBUG named dialog count:', await uploadDialog.count())
    console.log('DEBUG named buttons:', await uploadDialog.locator('button').allInnerTexts())
    console.log('DEBUG confirm count:', await uploadDialog.getByRole('button', { name: '确认上传' }).count())
    console.log('DEBUG confirm disabled:', await uploadDialog.getByRole('button', { name: '确认上传' }).isDisabled().catch((e) => String(e)))
    console.log('DEBUG confirm box:', await uploadDialog.getByRole('button', { name: '确认上传' }).boundingBox().catch((e) => String(e)))
    console.log('DEBUG dialog text:', (await a.getByRole('dialog').allInnerTexts()).join(' | ').slice(0, 600))
    console.log('DEBUG buttons:', await a.locator('button').allInnerTexts())
    await a.screenshot({ path: 'artifacts/qa/catch-upload-dialog-debug.png', fullPage: true })
    throw clickError
  }
  await a.getByText(/已经放上小屋榜/).waitFor({ state: 'visible', timeout: 15000 })
  check((await a.getByText(/已经放上小屋榜/).innerText()).includes(name), '完成飞快档一局后主动上传成功，服务端返回昵称与名次')
  let session = null
  try { session = await a.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? 'null'), storageKey) } catch {}
  created.userId = session?.user?.id ?? null
  check(Boolean(created.userId), '浏览器使用真实 Supabase 匿名会话上传')

  const contextB = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'zh-CN', timezoneId: 'Asia/Shanghai' })
  const b = await contextB.newPage()
  b.on('pageerror', (error) => errors.push(`B pageerror: ${error.message}`))
  await b.goto(`${baseURL}/games/leaderboard?game=catch&difficulty=speed5`, { waitUntil: 'networkidle' })
  await b.getByRole('heading', { level: 1, name: '小屋榜' }).waitFor()
  const seenSpeed5 = await rowFor(b, name)
  check(seenSpeed5.count === 1 && /第 \d+ 名/.test(seenSpeed5.text), '另一个独立浏览器在 speed5 飞快榜看到 A 的公开昵称、成绩和名次')
  await b.goto(`${baseURL}/games/leaderboard?game=catch&difficulty=speed3`, { waitUntil: 'networkidle' })
  await b.getByRole('heading', { level: 1, name: '小屋榜' }).waitFor()
  const seenSpeed3 = await rowFor(b, name)
  check(seenSpeed3.count === 0, '同一成绩不出现在 speed3 正好榜（不同速度档位不混排）')
  await b.goto(`${baseURL}/games/leaderboard?game=catch&difficulty=speed1`, { waitUntil: 'networkidle' })
  await b.getByRole('heading', { level: 1, name: '小屋榜' }).waitFor()
  check((await rowFor(b, name)).count === 0, '同一成绩也不出现在 speed1 慢悠悠榜')

  await a.goto(`${baseURL}/games/leaderboard?game=catch&difficulty=speed5`, { waitUntil: 'networkidle' })
  await a.getByRole('heading', { level: 1, name: '小屋榜' }).waitFor()
  await a.getByRole('button', { name: '撤回我的这条成绩' }).click()
  const dialog = a.getByRole('dialog', { name: '撤回我在这个小屋榜的成绩？' })
  await dialog.waitFor({ state: 'visible' })
  await dialog.getByRole('button', { name: '确认撤回' }).click()
  await a.getByText(/已经从这个小屋榜撤回了你的成绩/).waitFor({ state: 'visible' })
  check((await rowFor(a, name)).count === 0, 'A 在 speed5 飞快榜撤回成功，公开榜立即消失')
  await b.reload({ waitUntil: 'networkidle' })
  check((await rowFor(b, name)).count === 0, '另一个浏览器刷新后不再看到撤回的飞快档成绩')
  check(errors.length === 0, `五档接荔枝浏览器端到端期间无 pageerror / console error（${errors.length}）`)
  for (const error of errors.slice(0, 5)) console.log(`  ${error}`)
  await contextA.close()
  await contextB.close()
} catch (error) {
  console.error(`五档接荔枝浏览器验收异常：${error instanceof Error ? error.stack?.split('\n').slice(0, 3).join(' | ') : String(error)}`)
  checks.push(false)
} finally {
  await browser?.close().catch(() => {})
  try {
    await service.from('game_scores').delete().eq('display_name', name).eq('game_key', 'catch')
    if (created.userId) {
      await service.from('game_scores').delete().eq('user_id', created.userId)
      await service.auth.admin.deleteUser(created.userId)
    }
    console.log('清理：已删除本次飞快档验收成绩和临时匿名用户')
  } catch (error) {
    console.error(`清理测试数据提示：${error instanceof Error ? error.message : String(error)}`)
  }
}
console.log(`\n${checks.filter(Boolean).length}/${checks.length} catch speed browser checks passed`)
if (checks.some((value) => !value)) process.exitCode = 1
