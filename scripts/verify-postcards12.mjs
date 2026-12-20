/**
 * 明信片 12 张插画浏览器专项验收（本地生产预览；读公开页面，不写数据库）。
 * 验证 390 / 1440 的 12 个单选、8 张新 WebP 真实加载、4 张旧 SVG、布局/筛选/键盘与新图选择。
 */
import { chromium } from 'playwright-core'

const baseURL = process.env.BASE_URL ?? 'http://127.0.0.1:4173'
const browserPath = process.env.BROWSER_PATH ?? 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
const expectedKeys = ['orchard_morning', 'lychee_tea', 'rain_window', 'night_lantern', 'firefly_forest', 'seaside_letter', 'hill_train', 'corner_flower_shop', 'ginkgo_autumn', 'rooftop_sunset', 'snowy_window', 'starlit_camp']
const checks = []
const check = (ok, message) => {
  checks.push(Boolean(ok))
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${message}`)
}
const browser = await chromium.launch({ executablePath: browserPath, headless: true })
try {
  for (const viewport of [{ name: '390', width: 390, height: 844, mobile: true }, { name: '1440', width: 1440, height: 900, mobile: false }]) {
    const context = await browser.newContext({ viewport: { width: viewport.width, height: viewport.height }, isMobile: viewport.mobile, hasTouch: viewport.mobile, locale: 'zh-CN', timezoneId: 'Asia/Shanghai' })
    const page = await context.newPage()
    const errors = []
    page.on('pageerror', (error) => errors.push(error.message))
    page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text().slice(0, 140)) })
    await page.goto(`${baseURL}/postcards`, { waitUntil: 'networkidle' })
    await page.getByRole('heading', { level: 1, name: '从你的城市，寄来一句问候。' }).waitFor()
    const radios = page.locator('input[name="postcard-illustration"]')
    check((await radios.count()) === 12, `${viewport.name}px /postcards 有 12 个明信片插画单选项`)
    const keys = await radios.evaluateAll((els) => els.map((el) => el.value))
    check(JSON.stringify(keys) === JSON.stringify(expectedKeys), `${viewport.name}px 12 个选项按旧 4 + 新 8 的 key 顺序出现`)
    check((await page.getByRole('button', { name: /^全部$/ }).count()) === 1 && (await page.getByRole('group', { name: '按明信片插画筛选' }).locator('button').count()) === 13, `${viewport.name}px 筛选条有全部 + 12 张插画，共 13 个按钮`)
    const fieldset = page.locator('fieldset').filter({ has: radios })
    await fieldset.scrollIntoViewIfNeeded()
    await page.waitForTimeout(900)
    const newImages = fieldset.locator('img[src^="/images/postcards/"]')
    const imageState = await newImages.evaluateAll((imgs) => imgs.map((img) => ({ src: img.getAttribute('src'), ok: img.complete, w: img.naturalWidth, h: img.naturalHeight, cls: img.className })))
    check(newImages && (await newImages.count()) === 8 && imageState.every((i) => i.ok && i.w === 1280 && i.h === 720 && /\/images\/postcards\/[a-z_]+\.webp$/.test(i.src)), `${viewport.name}px 8 张新 WebP 全部加载为 1280×720`)
    check(imageState.every((i) => i.cls.includes('object-cover')), `${viewport.name}px 新插画 img 使用 object-cover，缩略图不拉伸`)
    check((await fieldset.locator('svg').count()) === 4, `${viewport.name}px 原 4 张内联 SVG 插画仍在`)
    const pickLabels = await fieldset.locator('label').allTextContents()
    check(pickLabels.length === 12 && pickLabels.every((text) => !text.includes('undefined')) && (await fieldset.getByText('林间萤火', { exact: true }).count()) === 1 && (await fieldset.getByText('星空露营', { exact: true }).count()) === 1, `${viewport.name}px 12 个选项标签/说明可见，无 undefined，新图最前/最后标签正确`)
    // 键盘单选：聚焦一个新 radio，用方向键移动选中态，并验证新 key 选中。
    const fireflyRadio = fieldset.locator('input[value="firefly_forest"]')
    await fireflyRadio.focus()
    await page.keyboard.press('Space')
    await page.waitForTimeout(100)
    check(await fireflyRadio.isChecked(), `${viewport.name}px 键盘 Space 能选中新插图「林间萤火」`)
    check(await fireflyRadio.evaluate((input) => input.closest('label')?.className.includes('border-lychee') ?? false), `${viewport.name}px 选中新插画后 label 有清晰选中边框`)
    await page.getByRole('button', { name: '林间萤火' }).click()
    check((await page.getByRole('button', { name: '林间萤火' }).getAttribute('aria-pressed')) === 'true', `${viewport.name}px 可按新插画「林间萤火」筛选`)
    check(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), `${viewport.name}px /postcards 无整页横向滚动`)
    check(errors.length === 0, `${viewport.name}px /postcards 无 console/page error（${errors.length}）`)
    await page.screenshot({ path: `artifacts/qa/postcards12-${viewport.name}.png`, fullPage: true, animations: 'disabled' })
    await context.close()
  }
} catch (error) {
  console.error(`明信片 12 张验收异常：${error instanceof Error ? error.stack?.split('\n').slice(0, 4).join(' | ') : String(error)}`)
  checks.push(false)
} finally {
  await browser.close().catch(() => {})
}
console.log(`\n${checks.filter(Boolean).length}/${checks.length} postcard 12 browser checks passed`)
if (checks.some((value) => !value)) process.exitCode = 1
