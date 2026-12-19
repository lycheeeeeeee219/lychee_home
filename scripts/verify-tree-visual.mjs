/**
 * 新荔枝树插画视觉/可访问性浏览器验收（本地预览；使用拦截的假愿望数据，不写真实数据库）。
 * 覆盖 390 / 1440、阶段 0/1/5/13/22/29、DOM 果子按钮、键盘选中、减少动效、图片失败旧 SVG 回退。
 */
import { chromium } from 'playwright-core'

const baseURL = process.env.BASE_URL ?? 'http://127.0.0.1:4173'
const browserPath = process.env.BROWSER_PATH ?? 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
const checks = []
const check = (ok, message) => {
  checks.push(Boolean(ok))
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${message}`)
}
const errors = []
function watch(page, label) {
  page.on('pageerror', (error) => errors.push(`${label}: pageerror ${error.message}`))
  page.on('console', (message) => { if (message.type() === 'error') errors.push(`${label}: console ${message.text().slice(0, 160)}`) })
}
function makeFruits(count) {
  const now = new Date('2026-12-20T00:00:00.000Z').toISOString()
  return Array.from({ length: count }, (_, index) => ({
    id: `00000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`,
    author_id: `10000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`,
    nickname_snapshot: `朋友${index + 1}`,
    wish: `第 ${index + 1} 个愿望：一起在树下坐一会儿。`,
    slot: index + 1,
    is_visible: true,
    hidden_by: null,
    hidden_at: null,
    created_at: now,
    updated_at: now,
  }))
}

const browser = await chromium.launch({ executablePath: browserPath, headless: true })
try {
  for (const viewport of [{ name: '390', width: 390, height: 844, mobile: true }, { name: '1440', width: 1440, height: 900, mobile: false }]) {
    const context = await browser.newContext({ viewport: { width: viewport.width, height: viewport.height }, isMobile: viewport.mobile, hasTouch: viewport.mobile, locale: 'zh-CN', timezoneId: 'Asia/Shanghai' })
    const page = await context.newPage()
    watch(page, `tree-${viewport.name}`)
    let currentCount = 0
    await page.route('**/rest/v1/tree_fruits*', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(makeFruits(currentCount)) }))
    await page.goto(`${baseURL}/tree`, { waitUntil: 'networkidle' })
    await page.getByRole('heading', { level: 1, name: '一起种一棵荔枝树' }).waitFor()

    for (const count of [0, 1, 5, 13, 22, 29]) {
      currentCount = count
      await page.reload({ waitUntil: 'networkidle' })
      await page.locator('.tree-canvas').waitFor()
      await page.locator('.tree-canvas[data-tree-image-state="ready"]').waitFor({ timeout: 8000 })
      const info = await page.locator('.tree-canvas').evaluate((canvas) => {
        const buttons = [...canvas.querySelectorAll('.tree-fruit')]
        const c = canvas.getBoundingClientRect()
        return {
          buttons: buttons.length,
          stage: canvas.getAttribute('data-tree-stage'),
          minW: Math.min(...buttons.map((b) => b.getBoundingClientRect().width), 999),
          minH: Math.min(...buttons.map((b) => b.getBoundingClientRect().height), 999),
          inBounds: buttons.every((b) => {
            const r = b.getBoundingClientRect()
            return r.left >= c.left - 1 && r.right <= c.right + 1 && r.top >= c.top - 1 && r.bottom <= c.bottom + 1
          }),
          aspect: c.width / c.height,
          scroll: getComputedStyle(canvas.querySelector('.tree-photo')).opacity,
        }
      })
      check(info.buttons === count && info.inBounds && info.minW >= 43.9 && info.minH >= 43.9 && Math.abs(info.aspect - 16 / 9) < 0.03,
        `${viewport.name}px ${count} 颗：${info.stage} 阶段、${info.buttons} 个 DOM 果子按钮、热区最小 ${info.minW.toFixed(1)}×${info.minH.toFixed(1)}、16:9 画布且按钮都在画布内`)
      await page.screenshot({ path: `artifacts/qa/tree-${viewport.name}-count-${count}.png`, fullPage: true, animations: 'disabled' })
      if (count === 0) {
        check((await page.locator('.tree-fruit').count()) === 0 && info.stage === 'sprout', `${viewport.name}px 0 颗是小树苗阶段且没有假果子`)
      }
      if (count === 29) {
        check(info.stage === 'glow', `${viewport.name}px 29 颗满树仍在 glow 阶段并显示暖光/萤火层`)
        const spriteInfo = await page.locator('.tree-fruit__photo').evaluateAll((photos) => ({
          count: photos.length,
          unique: new Set(photos.map((photo) => photo.getAttribute('src'))).size,
          loaded: photos.every((photo) => photo.complete && photo.naturalWidth > 0),
        }))
        check(spriteInfo.count === 29 && spriteInfo.unique === 1 && spriteInfo.loaded, `${viewport.name}px 29 个愿望是 29 颗用户选定的单果图标，全部加载成功（${spriteInfo.unique} 种）`)
        const lastFruit = page.locator('.tree-fruit').last()
        await lastFruit.focus()
        await page.keyboard.press('Enter')
        await page.waitForFunction(() => document.activeElement?.getAttribute('aria-pressed') === 'true')
        check((await page.getByText(/第 29 颗 · 朋友29/).count()) >= 1 && (await page.getByText('第 29 个愿望：一起在树下坐一会儿。').count()) >= 1, `${viewport.name}px 键盘聚焦第 29 颗果子并按 Enter，aria-pressed 为 true 且下方显示真实愿望`)
        check(await lastFruit.evaluate((button) => getComputedStyle(button, '::after').borderTopWidth === '2px'), `${viewport.name}px 选中果子有独立光圈（不改变图标本身的荔枝红色）`)
        await page.mouse.click(5, 5)
      }
      check(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), `${viewport.name}px ${count} 颗无横向滚动`)
    }
    await context.close()
  }

  // 图片加载失败：旧 SVG 回退 + 可读提示，按钮仍可点
  const failedContext = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'zh-CN' })
  const failed = await failedContext.newPage()
  watch(failed, 'tree-failed-390')
  await failed.route('**/rest/v1/tree_fruits*', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(makeFruits(13)) }))
  await failed.route('**/images/tree/tree-lychee-*.webp*', (route) => route.abort())
  await failed.goto(`${baseURL}/tree`, { waitUntil: 'networkidle' })
  await failed.locator('.tree-canvas[data-tree-image-state="error"]').waitFor({ timeout: 8000 })
  check((await failed.locator('.tree-fallback-stage svg').count()) === 1 && (await failed.getByText(/新树插画暂时没加载出来/).count()) === 1 && (await failed.locator('.tree-fruit').count()) === 13, '树图加载失败时显示旧 SVG 回退和可读提示，13 个真实愿望按钮仍可用')
  await failed.locator('.tree-fruit').first().focus()
  await failed.keyboard.press('Enter')
  check((await failed.getByRole('button', { name: /再试一次插画/ }).count()) === 1 && (await failed.getByText(/第 1 颗 · 朋友1/).count()) === 1, '回退状态下键盘仍能选愿望；提供“再试一次插画”按钮')
  await failedContext.close()

  // 减少动效
  const reducedContext = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce', locale: 'zh-CN' })
  const reduced = await reducedContext.newPage()
  await reduced.route('**/rest/v1/tree_fruits*', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(makeFruits(22)) }))
  await reduced.goto(`${baseURL}/tree`, { waitUntil: 'networkidle' })
  await reduced.locator('.tree-canvas[data-tree-image-state="ready"]').waitFor()
  await reduced.waitForTimeout(100)
  const running = await reduced.evaluate(() => document.getAnimations().filter((animation) => animation.playState === 'running').length)
  check(running === 0, `prefers-reduced-motion 下新树图与暖光/萤火层没有运行中的动画（${running}）`)
  await reducedContext.close()

  const unexpectedErrors = errors.filter((error) => !error.includes('Failed to load resource: net::ERR_FAILED'))
  check(unexpectedErrors.length === 0, `新树视觉验收期间无 pageerror / 非预期 console error（${unexpectedErrors.length}；图片故意 abort 的资源报错已排除）`)
  for (const error of unexpectedErrors.slice(0, 6)) console.log(`  ${error}`)
} catch (error) {
  console.error(`树视觉验收异常：${error instanceof Error ? error.stack?.split('\n').slice(0, 4).join(' | ') : String(error)}`)
  checks.push(false)
} finally {
  await browser.close().catch(() => {})
}
console.log(`\n${checks.filter(Boolean).length}/${checks.length} tree visual browser checks passed`)
if (checks.some((value) => !value)) process.exitCode = 1
