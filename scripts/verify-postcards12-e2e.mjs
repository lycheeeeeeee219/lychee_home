/**
 * 0008 执行后的真实明信片新 key 端到端验收：
 * 390px 真实匿名用户选 seaside_letter → 提交待审核（公开墙看不到）→ 1440 临时管理员 /admin/wall 通过 →
 * 独立公开浏览器看到同一张新 WebP → 按新插画筛选；finally 清理临时明信片、管理员与用户。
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
const url = env.VITE_SUPABASE_URL
const service = createClient(url, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } })
const anonOptions = { auth: { persistSession: false, autoRefreshToken: false } }
const projectRef = new URL(url).hostname.split('.')[0]
const authKeyFallback = `sb-${projectRef}-auth-token`
const stamp = Date.now()
const suffix = String(stamp).slice(-5)
const name = `验收海边${suffix}`
const city = '验收海岸'
const message = '海风替我把这句问候带来。'
const expectedImage = '/images/postcards/seaside_letter.webp'
const checks = []
const check = (ok, text) => {
  checks.push(Boolean(ok))
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${text}`)
}
const errors = []
const watch = (page, label) => {
  page.on('pageerror', (error) => errors.push(`${label}: pageerror ${error.message}`))
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`${label}: console ${m.text().slice(0, 180)}`) })
}
const created = { adminUserId: null, postcardId: null, userId: null }
let browser
try {
  browser = await chromium.launch({ executablePath: browserPath, headless: true })
  const authorContext = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'zh-CN', timezoneId: 'Asia/Shanghai' })
  const author = await authorContext.newPage()
  watch(author, 'author-390')
  await author.goto(`${baseURL}/postcards`, { waitUntil: 'networkidle' })
  await author.getByRole('heading', { level: 1, name: '从你的城市，寄来一句问候。' }).waitFor()
  const seasideRadio = author.locator('input[name="postcard-illustration"][value="seaside_letter"]')
  await seasideRadio.focus()
  await author.keyboard.press('Space')
  if (!(await seasideRadio.isChecked())) throw new Error('新插画单选没有选中')
  await author.locator('#postcard-nickname').fill(name)
  await author.locator('#postcard-city').fill(city)
  await author.locator('#postcard-message').fill(message)
  await author.getByRole('button', { name: '把明信片送去审核' }).click()
  await author.getByText('已经放进待审核的明信片叠。等小荔枝看到后，就会挂出来。').waitFor({ state: 'visible', timeout: 15000 })
  check(true, '390px 匿名朋友选新插画「海边来信」，真实提交成功并提示已放进待审核')
  const rowRes = await service.from('postcards').select('id,status,author_id,illustration_key').eq('nickname_snapshot', name).eq('message', message).single()
  if (rowRes.error || !rowRes.data) throw new Error(`查不到提交的明信片：${rowRes.error?.message}`)
  created.postcardId = rowRes.data.id
  created.userId = rowRes.data.author_id
  check(rowRes.data.status === 'pending' && rowRes.data.illustration_key === 'seaside_letter', '真实数据库记录：status=pending、illustration_key=seaside_letter（0008 CHECK 已允许新 key）')
  const authorOwnImage = author.locator(`article[aria-label="我寄出的明信片：${city}"] img[src$="/images/postcards/seaside_letter.webp"]`).first()
  await authorOwnImage.waitFor({ state: 'visible', timeout: 15000 }).catch(() => {})
  check((await authorOwnImage.count()) === 1, '提交后作者自己的“我寄出的明信片”显示同一张新插画缩略图')

  // 独立访客审核前看不到待审核明信片
  const publicContext = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'zh-CN', timezoneId: 'Asia/Shanghai' })
  const publicPage = await publicContext.newPage()
  watch(publicPage, 'public-1440')
  await publicPage.goto(`${baseURL}/postcards`, { waitUntil: 'networkidle' })
  await publicPage.getByRole('heading', { level: 1, name: '从你的城市，寄来一句问候。' }).waitFor()
  check((await publicPage.getByText(message, { exact: true }).count()) === 0, '独立公开访客在审核前看不到这条待审核明信片')

  // 临时真实管理员走 /admin/wall 审核 UI
  const adminEmail = `postcards12-e2e-${stamp}@example.invalid`
  const adminPassword = `Tmp-${stamp}-Pc!`
  const adminCreated = await service.auth.admin.createUser({ email: adminEmail, password: adminPassword, email_confirm: true })
  if (adminCreated.error || !adminCreated.data.user) throw new Error(`创建临时管理员失败：${adminCreated.error?.message}`)
  created.adminUserId = adminCreated.data.user.id
  const adminInsert = await service.from('admin_users').insert({ user_id: created.adminUserId })
  if (adminInsert.error) throw new Error(`临时管理员写白名单失败：${adminInsert.error.message}`)
  const adminAuth = createClient(url, env.VITE_SUPABASE_ANON_KEY, anonOptions)
  const adminLogin = await adminAuth.auth.signInWithPassword({ email: adminEmail, password: adminPassword })
  if (adminLogin.error || !adminLogin.data.session) throw new Error('临时管理员登录失败')
  const adminContext = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'zh-CN', timezoneId: 'Asia/Shanghai' })
  await adminContext.addInitScript(({ key, session }) => {
    try { window.localStorage.setItem(key, JSON.stringify(session)) } catch {}
  }, { key: authKeyFallback, session: adminLogin.data.session })
  const adminPage = await adminContext.newPage()
  watch(adminPage, 'admin-1440')
  await adminPage.goto(`${baseURL}/admin/wall`, { waitUntil: 'networkidle' })
  await adminPage.getByRole('heading', { level: 1, name: '公开内容审核' }).waitFor({ state: 'visible', timeout: 15000 })
  const adminArticle = adminPage.getByRole('article', { name: `审核明信片：${name} 来自 ${city}` })
  await adminArticle.waitFor({ state: 'visible', timeout: 15000 })
  const adminImg = adminArticle.locator(`img[src="${expectedImage}"]`)
  await adminImg.scrollIntoViewIfNeeded().catch(() => {})
  await adminPage.waitForTimeout(400)
  check((await adminImg.count()) === 1 && (await adminImg.evaluate((img) => img.complete && img.naturalWidth === 1280 && img.naturalHeight === 720)), '1440px 管理员审核列表显示同一张新 WebP，且图片已加载')
  await adminArticle.getByRole('button', { name: '通过', exact: true }).click()
  await adminPage.getByText('已经通过，这条内容会出现在公开墙上。').waitFor({ state: 'visible', timeout: 15000 })
  const approvedRow = await service.from('postcards').select('status').eq('id', created.postcardId).single()
  check(approvedRow.data?.status === 'approved', '管理员在 /admin/wall 点击通过，数据库状态变为 approved')

  await publicPage.reload({ waitUntil: 'networkidle' })
  await publicPage.getByRole('heading', { level: 1, name: '从你的城市，寄来一句问候。' }).waitFor()
  const publicArticle = publicPage.getByRole('article', { name: `${name} 从${city}寄来的明信片` })
  await publicArticle.waitFor({ state: 'visible', timeout: 15000 })
  const publicImg = publicArticle.locator(`img[src="${expectedImage}"]`)
  check((await publicImg.count()) === 1 && (await publicImg.evaluate((img) => img.complete && img.naturalWidth === 1280 && img.naturalHeight === 720)), '审核通过后独立公开访客看到这条明信片，并显示同一张「海边来信」新插画')
  await publicPage.getByRole('button', { name: '海边来信', exact: true }).click()
  await publicPage.waitForFunction(() => {
    const button = [...document.querySelectorAll('button')].find((el) => el.textContent?.trim() === '海边来信')
    return button?.getAttribute('aria-pressed') === 'true'
  })
  await publicArticle.waitFor({ state: 'visible', timeout: 15000 }).catch(() => {})
  check((await publicArticle.count()) === 1 && (await publicPage.getByRole('button', { name: '海边来信', exact: true }).getAttribute('aria-pressed')) === 'true', '按新插画「海边来信」筛选能筛出这条明信片')
  await publicPage.getByRole('button', { name: '林间萤火', exact: true }).click()
  await publicPage.waitForTimeout(200)
  check((await publicPage.locator(`article[aria-label="${name} 从${city}寄来的明信片"]`).count()) === 0, '切到另一新插画「林间萤火」筛选时不会错误包含「海边来信」的明信片')
  check(errors.length === 0, `新 key 真实 E2E 期间无 pageerror / console error（${errors.length}）`)
  if (errors.length) console.log(errors.slice(0, 4).join('\n'))
  await authorContext.close()
  await adminContext.close()
  await publicContext.close()
} catch (error) {
  console.error(`明信片新 key E2E 异常：${error instanceof Error ? error.stack?.split('\n').slice(0, 4).join(' | ') : String(error)}`)
  checks.push(false)
} finally {
  await browser?.close().catch(() => {})
  if (created.postcardId) await service.from('postcards').delete().eq('id', created.postcardId)
  if (created.adminUserId) {
    await service.from('admin_users').delete().eq('user_id', created.adminUserId)
    await service.auth.admin.deleteUser(created.adminUserId)
  }
  if (created.userId) await service.auth.admin.deleteUser(created.userId)
  console.log('清理：已删除本次明信片验收记录、临时管理员与临时用户')
}
console.log(`\n${checks.filter(Boolean).length}/${checks.length} postcard new-key E2E checks passed`)
if (checks.some((value) => !value)) process.exitCode = 1
