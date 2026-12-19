import { readFileSync } from 'node:fs'
import { mkdir, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const artifactsDir = path.join(root, 'artifacts', 'qa')
const baseURL = process.env.BASE_URL ?? 'http://127.0.0.1:5173'
const browserPath =
  process.env.BROWSER_PATH ?? 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
const require = createRequire(import.meta.url)
const axePath = require.resolve('axe-core/axe.min.js')

const ALL_ROOM_PATHS = [
  '/mood',
  '/quiet',
  '/chat',
  '/quiz',
  '/box',
  '/letters',
  '/topics',
  '/wall',
  '/postcards',
  '/tree',
  '/capsules',
  '/sounds',
  '/card',
  '/games',
].sort()
const PENDING_PATHS = ['/letters', '/topics', '/wall', '/postcards', '/tree', '/capsules', '/sounds', '/card'].sort()

// 与 Vite 一样，进程环境变量优先于 .env.local；只用于判断运行模式，不打印任何值。
const localEnv = (() => {
  try {
    const result = {}
    for (const line of readFileSync(path.join(root, '.env.local'), 'utf8').split(/\r?\n/)) {
      const matched = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/)
      if (matched) result[matched[1]] = matched[2].trim().replace(/^["']|["']$/g, '')
    }
    return result
  } catch {
    return {}
  }
})()
const supabaseUrl = process.env.VITE_SUPABASE_URL ?? localEnv.VITE_SUPABASE_URL ?? ''
const supabaseAnonKey = process.env.VITE_SUPABASE_ANON_KEY ?? localEnv.VITE_SUPABASE_ANON_KEY ?? ''
const BACKEND_READY = /^https?:\/\//i.test(supabaseUrl) && supabaseAnonKey.length >= 20
// 阶段 4～7 的全部 8 个后端房间在配置好 Supabase 后均已实现并开放；
// 没有待布置的后端入口，但未配置时它们仍不会被提前点亮。
const BACKEND_OPEN_PATHS = [
  '/letters',
  '/topics',
  '/wall',
  '/postcards',
  '/tree',
  '/capsules',
  '/sounds',
  '/card',
]
const BACKEND_PENDING_PATHS = BACKEND_READY
  ? PENDING_PATHS.filter((item) => !BACKEND_OPEN_PATHS.includes(item))
  : PENDING_PATHS
const BACKEND_PENDING_COUNT = BACKEND_PENDING_PATHS.length
console.log(`backend mode: ${BACKEND_READY ? 'configured (stage 4–5 rooms open)' : 'unconfigured'} | pending rooms: ${BACKEND_PENDING_COUNT}`)

const results = []

function check(condition, message) {
  const ok = Boolean(condition)
  results.push({ ok, message })
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${message}`)
}

function observePage(page, errors) {
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(`console: ${message.text()}`)
  })
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`))
  page.on('requestfailed', (request) => {
    const failure = request.failure()?.errorText ?? ''
    if (!request.url().startsWith(baseURL) || failure === 'net::ERR_ABORTED') return
    errors.push(`requestfailed: ${request.url()} ${failure}`)
  })
}

async function overflowInfo(page) {
  return page.evaluate(() => {
    const offenders = Array.from(document.querySelectorAll('body *'))
      .filter((element) => {
        if (element.closest('[aria-hidden="true"]')) return false
        const rect = element.getBoundingClientRect()
        const style = getComputedStyle(element)
        return (
          rect.width > 0 &&
          style.position !== 'fixed' &&
          (rect.right > window.innerWidth + 1 || rect.left < -1)
        )
      })
      .slice(0, 5)
      .map((element) => `${element.tagName}.${String(element.className).slice(0, 80)}`)

    return {
      viewportWidth: window.innerWidth,
      documentWidth: document.documentElement.scrollWidth,
      bodyWidth: document.body.scrollWidth,
      offenders,
    }
  })
}

async function checkNoOverflow(page, label) {
  const info = await overflowInfo(page)
  check(
    info.documentWidth <= info.viewportWidth && info.bodyWidth <= info.viewportWidth,
    `${label} 没有整页横向滚动（视口 ${info.viewportWidth}px，文档 ${info.documentWidth}px）`,
  )
  if (info.offenders.length > 0) {
    console.log(`  overflow candidates: ${info.offenders.join(' | ')}`)
  }
}

async function scanAxe(page, label) {
  await page.addScriptTag({ path: axePath })
  const violations = await page.evaluate(async () => {
    const result = await window.axe.run(document, {
      runOnly: {
        type: 'tag',
        values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'],
      },
    })
    return result.violations.map((violation) => ({
      id: violation.id,
      impact: violation.impact,
      help: violation.help,
      nodes: violation.nodes.map((node) => node.target.join(' ')),
    }))
  })

  check(violations.length === 0, `${label} axe WCAG 2.2 AA 扫描无违规`)
  for (const violation of violations) {
    console.log(
      `  axe: ${violation.id} (${violation.impact}) ${violation.help} — ${violation.nodes.join(', ')}`,
    )
  }
}

async function expectedGreetingLabel(page) {
  return page.evaluate(() => {
    const hour = new Date().getHours()
    if (hour >= 5 && hour < 11) return '早安'
    if (hour >= 11 && hour < 17) return '午安'
    if (hour >= 17 && hour < 19) return '傍晚好'
    return '晚安'
  })
}

async function autoThemeAtPage(page) {
  return page.evaluate(() => {
    const hour = new Date().getHours()
    return hour >= 19 || hour < 5 ? 'night' : 'day'
  })
}

async function readThemeState(page) {
  return page.evaluate(() => ({
    theme: document.documentElement.dataset.theme,
    meta: document.querySelector('meta[name="theme-color"]')?.getAttribute('content') ?? '',
  }))
}

async function chooseTheme(page, label) {
  await page.getByRole('button', { name: /打开小屋的光线设置/ }).click()
  const dialog = page.getByRole('dialog', { name: '小屋的光线' })
  await dialog.getByRole('radio', { name: label, exact: true }).check()
  await dialog.getByRole('button', { name: '好了' }).click()
  await dialog.waitFor({ state: 'hidden' })
  await page.waitForTimeout(350)
}

async function stageGeometry(page, selector) {
  return page.locator(selector).evaluate((element) => {
    const rect = element.getBoundingClientRect()
    return {
      x: rect.x,
      y: rect.y,
      width: rect.width,
      height: rect.height,
      aspect: rect.width / rect.height,
      bottom: rect.bottom,
      right: rect.right,
    }
  })
}

async function waitForInterior(page) {
  await page.locator('#rooms[data-bookhouse-view="interior"]').waitFor({ timeout: 3500 })
  await page.locator('.bookhouse-interior-curtain').waitFor({ state: 'detached', timeout: 3500 }).catch(() => {})
  await page.waitForTimeout(180)
}

async function openDoor(page) {
  await page.getByRole('button', { name: /轻推木门/ }).click()
  await waitForInterior(page)
}

async function goHomeInterior(page) {
  await page.goBack()
  await page.locator('#rooms[data-bookhouse-view="interior"]').waitFor({ state: 'visible' })
}

async function verifyBookhouseReturns(browser) {
  const returnedCta = /回书屋，挑下一个角落/
  const makeContext = async (width, height) => {
    const context = await browser.newContext({
      viewport: { width, height },
      isMobile: width < 500,
      hasTouch: width < 500,
      locale: 'zh-CN',
      timezoneId: 'Asia/Shanghai',
    })
    const page = await context.newPage()
    await page.goto(`${baseURL}/`, { waitUntil: 'networkidle' })
    return { context, page }
  }
  const assertInteriorWithoutDoor = async (page, label) => {
    await page.locator('#rooms[data-bookhouse-view="interior"]').waitFor({ state: 'visible', timeout: 5000 })
    check(
      (await page.getByRole('button', { name: /轻推木门/ }).count()) === 0 &&
        (await page.locator('#rooms[data-bookhouse-view="exterior"]').count()) === 0,
      `${label}：直接显示书屋室内，没有外景木门或再次开门`,
    )
  }

  const mobile = await makeContext(390, 844)
  try {
    await openDoor(mobile.page)
    await mobile.page.locator('[data-bookhouse-directory] a[href="/mood"]').click()
    await mobile.page.waitForURL('**/mood')
    await mobile.page.getByRole('heading', { level: 1 }).waitFor()
    check(
      (await mobile.page.getByRole('link', { name: /回到书屋/ }).count()) === 1 &&
        (await mobile.page.getByRole('link', { name: returnedCta }).count()) === 1,
      '手机从室内点心情签到后，页面有“回到书屋”与底部“回书屋，挑下一个角落”按钮',
    )
    await mobile.page.getByRole('link', { name: returnedCta }).click()
    await assertInteriorWithoutDoor(mobile.page, '手机心情页返回')
    const mobileReturnFocus = await mobile.page.evaluate(() => {
      const active = document.activeElement
      return Boolean(
        active &&
          (active.classList.contains('bookhouse-hotspot') || active.closest('[data-bookhouse-directory]')),
      )
    })
    check(mobileReturnFocus, '手机返回室内后焦点交给第一个房间入口')

    await mobile.page.locator('[data-bookhouse-directory] a[href="/quiz"]').click()
    await mobile.page.waitForURL('**/quiz')
    await mobile.page.getByRole('heading', { level: 1 }).waitFor()
    check((await mobile.page.getByRole('link', { name: /回到书屋/ }).count()) === 1, '手机从室内点第二个功能（测验）保留书屋返回意图')
    await mobile.page.getByRole('link', { name: returnedCta }).click()
    await assertInteriorWithoutDoor(mobile.page, '手机第二个功能返回')
    await mobile.page.locator('[data-bookhouse-directory] a[href="/letters"]').click()
    await mobile.page.waitForURL('**/letters')
    await mobile.page.locator('a[href="/letters/new"]').first().click()
    await mobile.page.waitForURL('**/letters/new')
    await mobile.page.getByRole('heading', { level: 1, name: '写一封信' }).waitFor()
    check(
      (await mobile.page.getByRole('link', { name: /回到书屋/ }).count()) === 1 &&
        (await mobile.page.getByRole('link', { name: returnedCta }).count()) === 1,
      '手机二级页面写信页（信箱列表 → 写信）仍保留书屋返回意图与收尾按钮',
    )
    await mobile.page.getByRole('link', { name: returnedCta }).click()
    await assertInteriorWithoutDoor(mobile.page, '手机二级写信页返回')
    await mobile.page.goBack()
    await mobile.page.waitForURL('**/letters/new')
    await mobile.page.goForward()
    await mobile.page.waitForURL((url) => url.pathname === '/')
    await assertInteriorWithoutDoor(mobile.page, '手机浏览器后退再前进')
    await mobile.page.reload({ waitUntil: 'networkidle' })
    await assertInteriorWithoutDoor(mobile.page, '手机返回室内后刷新')

    for (const path of ALL_ROOM_PATHS) {
      await mobile.page.goto(`${baseURL}${path}`, { waitUntil: 'networkidle' })
      await mobile.page.getByRole('heading', { level: 1 }).waitFor()
      const back = mobile.page.getByRole('link', { name: /回到书屋/ }).first()
      const hasBack = (await back.count()) === 1
      const hasCta = (await mobile.page.getByRole('link', { name: returnedCta }).count()) === 1
      if (hasBack) await back.click()
      let interior = false
      try {
        await mobile.page.locator('#rooms[data-bookhouse-view="interior"]').waitFor({ state: 'visible', timeout: 3000 })
        interior = (await mobile.page.getByRole('button', { name: /轻推木门/ }).count()) === 0
      } catch {}
      check(hasBack && hasCta && interior, `手机功能页 ${path} 的返回链接直接回到室内（不重新开门）`)
    }

    await mobile.page.getByRole('button', { name: '回到林间' }).click()
    await mobile.page.locator('#rooms[data-bookhouse-view="exterior"]').waitFor({ state: 'visible' })
    check((await mobile.page.evaluate(() => sessionStorage.getItem('xlz-house:from-bookhouse'))) === null, '“回到林间”清除了从书屋进入的会话意图')
    await mobile.page.goto(`${baseURL}/mood`, { waitUntil: 'networkidle' })
    check((await mobile.page.getByRole('link', { name: /回到小屋/ }).count()) === 1, '清掉意图后直接打开功能页显示“回到小屋”而不是“回到书屋”')
    await mobile.page.getByRole('link', { name: /回到小屋/ }).click()
    await mobile.page.locator('#rooms[data-bookhouse-view="exterior"]').waitFor({ state: 'visible' })
    check((await mobile.page.getByRole('button', { name: /轻推木门/ }).count()) === 1, '从未从书屋进入 / 清掉意图后返回，仍到外景木门')
  } finally {
    await mobile.context.close()
  }

  const direct = await makeContext(390, 844)
  try {
    await direct.page.goto(`${baseURL}/quiz`, { waitUntil: 'networkidle' })
    check((await direct.page.getByRole('link', { name: /回到小屋/ }).count()) === 1, '新会话直接打开功能页没有“回到书屋”意图，链接仍叫“回到小屋”')
    await direct.page.getByRole('link', { name: /回到小屋/ }).click()
    await direct.page.locator('#rooms[data-bookhouse-view="exterior"]').waitFor({ state: 'visible' })
    check((await direct.page.getByRole('button', { name: /轻推木门/ }).count()) === 1, '新会话直接打开功能页后返回仍是外景，不假装进过屋子')
  } finally {
    await direct.context.close()
  }

  const desktop = await makeContext(1440, 900)
  try {
    await openDoor(desktop.page)
    await desktop.page.locator('.bookhouse-extra-rooms a[href="/letters"]').click()
    await desktop.page.waitForURL('**/letters')
    await desktop.page.getByRole('heading', { level: 1, name: '小荔枝信箱' }).waitFor()
    await desktop.page.getByRole('link', { name: /小荔枝的夏日小屋，回到首页/ }).click()
    await desktop.page.waitForURL((url) => url.pathname === '/')
    await assertInteriorWithoutDoor(desktop.page, '桌面从功能页点页头品牌')
    await desktop.page.keyboard.press('Tab')
    await desktop.page.waitForTimeout(150)
    const focused = await desktop.page.evaluate(() => ({
      hotspot: document.activeElement?.classList.contains('bookhouse-hotspot') ?? false,
    }))
    check(focused.hotspot, '桌面从页头回到室内后按 Tab 能立刻聚焦下一个书屋入口')
    await desktop.page.locator('.bookhouse-extra-rooms a[href="/topics"]').click()
    await desktop.page.waitForURL('**/topics')
    await desktop.page.getByRole('link', { name: returnedCta }).click()
    await assertInteriorWithoutDoor(desktop.page, '桌面 1440 功能页底部收尾返回')
  } finally {
    await desktop.context.close()
  }
}

async function main() {
  await mkdir(artifactsDir, { recursive: true })
  const browser = await chromium.launch({ executablePath: browserPath, headless: true })

  try {
    // ───────────────────────── 手机 390×844：9:16 外景、房间导览和阶段 2 回归 ─────────────────────────
    const mobile = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
      locale: 'zh-CN',
      timezoneId: 'Asia/Shanghai',
    })
    await mobile.grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {})
    const mobilePage = await mobile.newPage()
    const mobileErrors = []
    observePage(mobilePage, mobileErrors)

    await mobilePage.goto(`${baseURL}/`, { waitUntil: 'networkidle' })
    await mobilePage.evaluate(() => document.fonts.ready)

    check((await mobilePage.title()).includes('小荔枝的夏日小屋'), '页面标题是小屋名称')
    const greetingLabel = await expectedGreetingLabel(mobilePage)
    check(
      (await mobilePage.getByRole('heading', { level: 1 }).textContent())?.includes(greetingLabel) ??
        false,
      `手机首页按设备本地时间显示 ${greetingLabel}`,
    )
    const expectedAuto = await autoThemeAtPage(mobilePage)
    const autoState = await readThemeState(mobilePage)
    check(
      autoState.theme === expectedAuto &&
        autoState.meta === (expectedAuto === 'night' ? '#10221B' : '#FFF8EC'),
      `首次打开按本地时间自动采用${expectedAuto === 'night' ? '夏夜果园' : '白天'}色彩`,
    )

    const mobileExteriorStage = await stageGeometry(mobilePage, '.bookhouse-stage')
    check(
      Math.abs(mobileExteriorStage.aspect - 9 / 16) < 0.01,
      `390×844 外景舞台是 9:16 竖图（实际 ${mobileExteriorStage.width.toFixed(1)}×${mobileExteriorStage.height.toFixed(1)}）`,
    )
    const mobileDoorBox = await mobilePage.getByRole('button', { name: /轻推木门/ }).boundingBox()
    const mobileTitleBox = await mobilePage.getByRole('heading', { level: 1 }).boundingBox()
    check(
      mobileExteriorStage.y >= 0 &&
        mobileExteriorStage.bottom <= 844 &&
        mobileDoorBox !== null &&
        mobileDoorBox.y + mobileDoorBox.height <= 844 &&
        mobileTitleBox !== null &&
        mobileTitleBox.y + mobileTitleBox.height <= 844,
      '手机首屏完整显示 9:16 外景、标题和“轻推木门”',
    )
    const mobileExteriorSrc = await mobilePage
      .locator('.bookhouse-art img')
      .evaluate((image) => image.currentSrc)
    check(
      mobileExteriorSrc.includes('bookhouse-exterior-mobile'),
      '手机实际取用独立的 9:16 竖图资源',
    )
    check(
      (await mobilePage.locator('#rooms a[href]').count()) === 0 &&
        (await mobilePage.locator('[data-bookhouse-directory]').count()) === 0,
      '手机外景首屏没有提前铺开房间入口网格或清单',
    )
    await checkNoOverflow(mobilePage, '390px 书屋外景')
    await scanAxe(mobilePage, '390px 书屋外景（自动光线）')
    await mobilePage.screenshot({
      path: path.join(artifactsDir, 'mobile-home-auto-390.png'),
      animations: 'disabled',
    })

    await chooseTheme(mobilePage, '夏夜')
    const nightState = await readThemeState(mobilePage)
    check(
      nightState.theme === 'night' && nightState.meta === '#10221B',
      '手动选夏夜后立即切换色彩与 theme-color',
    )
    await scanAxe(mobilePage, '390px 书屋外景（夏夜）')
    await mobilePage.screenshot({
      path: path.join(artifactsDir, 'mobile-home-night-390.png'),
      animations: 'disabled',
    })

    await chooseTheme(mobilePage, '白天')
    const dayState = await readThemeState(mobilePage)
    check(
      dayState.theme === 'day' && dayState.meta === '#FFF8EC',
      '手动选白天后立即切换色彩与 theme-color',
    )
    await mobilePage.reload({ waitUntil: 'networkidle' })
    check(
      (await readThemeState(mobilePage)).theme === 'day',
      '手动光线选择刷新后还记得，不被自动规则覆盖',
    )
    await scanAxe(mobilePage, '390px 书屋外景（白天）')
    await mobilePage.screenshot({
      path: path.join(artifactsDir, 'mobile-home-390.png'),
      animations: 'disabled',
    })

    await mobilePage.getByRole('button', { name: '先跳过' }).click()
    await mobilePage.reload({ waitUntil: 'networkidle' })
    check(
      (await mobilePage.getByRole('button', { name: '想留个称呼' }).count()) === 1,
      '跳过称呼后刷新，仍记得“不填称呼”',
    )
    await mobilePage.getByRole('button', { name: '想留个称呼' }).click()
    await mobilePage.getByRole('textbox', { name: '称呼' }).fill('小满')
    await mobilePage.getByRole('button', { name: '记住' }).click()
    await mobilePage.reload({ waitUntil: 'networkidle' })
    check(
      (await mobilePage.getByRole('heading', { level: 1 }).textContent())?.includes('小满，') ??
        false,
      '保存称呼后刷新，外景标题仍叫“小满”',
    )
    await mobilePage.screenshot({
      path: path.join(artifactsDir, 'mobile-home-exterior-390.png'),
      animations: 'disabled',
    })

    const mascot = mobilePage.getByRole('button', { name: '小荔枝，点一下打个招呼' })
    const liveRegion = mobilePage.getByRole('status')
    await mascot.click()
    await mobilePage.waitForTimeout(150)
    check(
      (await liveRegion.textContent())?.includes('枝梗晃了晃') ?? false,
      '门廊上的小荔枝点击后给出第一句固定回应',
    )
    await mascot.focus()
    await mobilePage.keyboard.press('Enter')
    await mobilePage.waitForTimeout(150)
    check(
      (await liveRegion.textContent())?.includes('我在呢。想坐一会儿，还是四处看看？') ?? false,
      '门廊上的小荔枝可用键盘 Enter 触发下一句回应',
    )

    await mobilePage.goto(`${baseURL}/`, { waitUntil: 'networkidle' })
    await mobilePage.keyboard.press('Tab')
    const firstTab = await mobilePage.evaluate(() => ({
      className: String(document.activeElement?.className ?? ''),
      text: document.activeElement?.textContent?.trim() ?? '',
    }))
    check(
      firstTab.className.includes('skip-link'),
      `手机首页第一个 Tab 焦点落在“跳到主要内容”（实际：${firstTab.text}）`,
    )
    await mobilePage.keyboard.press('Enter')
    check(
      (await mobilePage.evaluate(() => document.activeElement?.id)) === 'main-content',
      '跳过链接会把焦点移到主内容区',
    )
    const footerText = await mobilePage.locator('footer').textContent()
    check(
      footerText?.includes('这是朋友之间的小屋') === true &&
        footerText.includes('请不要填写密码、身份证号等敏感信息') &&
        footerText.includes('想安静一会儿'),
      '页脚保留隐私提醒与不显眼的安静模式入口',
    )

    await mobilePage.getByRole('button', { name: /轻推木门/ }).click()
    const veilSeen = await mobilePage
      .waitForFunction(() => Boolean(document.querySelector('.bookhouse-opening-veil')), undefined, {
        timeout: 600,
      })
      .then(() => true)
      .catch(() => false)
    check(veilSeen, '点击轻推木门后先出现门缝暖光过渡层，而不是生硬地整页切换')
    await waitForInterior(mobilePage)

    const mobileInteriorStage = await stageGeometry(mobilePage, '.bookhouse-stage--interior')
    check(
      Math.abs(mobileInteriorStage.aspect - 9 / 16) < 0.01,
      '手机室内全景也是 9:16 竖图',
    )
    const mobileInteriorSrc = await mobilePage
      .locator('.bookhouse-art img')
      .evaluate((image) => image.currentSrc)
    check(
      mobileInteriorSrc.includes('bookhouse-interior-mobile'),
      '手机室内实际取用独立的 9:16 竖图资源',
    )
    check(
      (await mobilePage.locator('.bookhouse-hotspot').count()) === 0 &&
        (await mobilePage.locator('[data-bookhouse-directory]').count()) === 1,
      '手机室内不缩成难点的小热点，而是场景主视觉 + 房间导览清单',
    )
    await mobilePage.evaluate(() => window.scrollTo(0, 0))
    await mobilePage.screenshot({
      path: path.join(artifactsDir, 'mobile-interior-390.png'),
      animations: 'disabled',
    })
    await checkNoOverflow(mobilePage, '390px 室内场景与导览')
    await scanAxe(mobilePage, '390px 书屋内景与导览（白天）')

    const directory = mobilePage.locator('[data-bookhouse-directory]')
    const featuredDirectoryLinks = directory.locator('ul').first().locator('a')
    check((await featuredDirectoryLinks.count()) === 5, '手机房间导览先把五个角落列成清晰可点的清单')
    const directoryPaths = await directory.locator('a[href]').evaluateAll((links) =>
      links.map((link) => link.getAttribute('href')).sort(),
    )
    check(
      JSON.stringify(directoryPaths) === JSON.stringify(ALL_ROOM_PATHS),
      '手机房间导览保留全部原始路由，没有多造入口',
    )
    const featuredText = await featuredDirectoryLinks.allTextContents()
    check(
      featuredText.filter((text) => text.includes('可以进去')).length === 5 &&
        featuredText.filter((text) => text.includes('正在布置')).length === 0,
      '阶段 3 开门后，五个角落都如实标为“可以进去”',
    )
    if (BACKEND_PENDING_COUNT > 0) {
      const pendingDetails = directory.locator('details').first()
      const pendingSummaryText = `还有 ${BACKEND_PENDING_COUNT} 间正在布置`
      check(
        await pendingDetails.evaluate((element) => element.open),
        `手机房间导览默认把 ${BACKEND_PENDING_COUNT} 个未开放入口也直接展示出来，不用 hover 或猜测`,
      )
      await directory.getByText(pendingSummaryText).click()
      const collapsedAfterClick = await pendingDetails.evaluate((element) => element.open)
      await directory.getByText(pendingSummaryText).click()
      const reopenedAfterClick = await pendingDetails.evaluate((element) => element.open)
      check(
        collapsedAfterClick === false && reopenedAfterClick === true,
        `手机导览的“${pendingSummaryText}”可以折叠后再次展开`,
      )
      const pendingLinks = directory.locator('details a[href]')
      const pendingText = await pendingLinks.allTextContents()
      const pendingHrefs = await pendingLinks.evaluateAll((links) =>
        links.map((link) => link.getAttribute('href')).sort(),
      )
      check(
        (await pendingLinks.count()) === BACKEND_PENDING_COUNT &&
          JSON.stringify(pendingHrefs) === JSON.stringify(BACKEND_PENDING_PATHS) &&
          pendingText.every((text) => text.includes('正在布置')),
        `展开后的 ${BACKEND_PENDING_COUNT} 个未开放入口都带“正在布置”，并指向原路由`,
      )
    } else {
      check(
        (await directory.locator('details').count()) === 0 &&
          (await directory.getByText('正在布置', { exact: true }).count()) === 0 &&
          (await directory.locator('a[href]').count()) === ALL_ROOM_PATHS.length,
        '配置到阶段 7 后全部房间都是真实页面，手机导览不再有待布置入口',
      )
    }
    const directoryBox = await directory.boundingBox()
    await directory.scrollIntoViewIfNeeded()
    await mobilePage.screenshot({
      path: path.join(artifactsDir, 'mobile-directory-390.png'),
      animations: 'disabled',
    })

    await mobilePage.getByRole('button', { name: '回到林间' }).click()
    await mobilePage.locator('#rooms[data-bookhouse-view="exterior"]').waitFor()
    check(
      (await mobilePage.getByRole('button', { name: /轻推木门/ }).isEnabled()) &&
        (await mobilePage.locator('#rooms[data-bookhouse-view="exterior"]').count()) === 1,
      '“回到林间”能退出室内，回到外景与木门按钮',
    )
    await openDoor(mobilePage)

    await mobilePage.locator('[data-bookhouse-directory] a[href="/mood"]').click()
    await mobilePage.waitForURL('**/mood')
    await mobilePage
      .getByRole('heading', { level: 1, name: '今天，心里是什么天气？' })
      .waitFor({ state: 'visible' })
    check((await readThemeState(mobilePage)).theme === 'day', '从书屋进入心情页后仍保持手动白天光线')
    await checkNoOverflow(mobilePage, '390px 心情页')
    await scanAxe(mobilePage, '390px 心情页（白天）')
    check(
      (await mobilePage.getByText('今天还没记').count()) === 1,
      '从手机房间导览进入心情签到，初始显示“今天还没记”',
    )
    await mobilePage.getByRole('button', { name: /^平静/ }).click()
    await mobilePage.waitForTimeout(150)
    check(
      (await mobilePage.getByRole('status').textContent())?.includes(
        '平静也很好。那我们今天就这样，安安稳稳地待一会儿。',
      ) ?? false,
      '选“平静”后小荔枝给出对应回应',
    )
    const moodAfterCalm = await mobilePage.evaluate(() =>
      JSON.parse(localStorage.getItem('xlz-house:mood') || 'null'),
    )
    check(
      moodAfterCalm?.version === 1 &&
        moodAfterCalm?.entries?.length === 1 &&
        moodAfterCalm?.entries?.[0]?.mood === 'calm',
      '心情写入带版本号的本地记录',
    )
    await mobilePage.getByRole('button', { name: /^有点累/ }).click()
    const moodAfterTired = await mobilePage.evaluate(() =>
      JSON.parse(localStorage.getItem('xlz-house:mood') || 'null'),
    )
    check(
      (await mobilePage.getByRole('status').textContent())?.includes('先歇一小会儿吧') ?? false,
      '当天改选“有点累”后小荔枝表情与回应随之变化',
    )
    check(
      moodAfterTired?.entries?.length === 1 && moodAfterTired?.entries?.[0]?.mood === 'tired',
      '同一天改选心情只替换当天记录，不增加一天',
    )
    await mobilePage.evaluate(() => window.scrollTo(0, 0))
    await mobilePage.screenshot({
      path: path.join(artifactsDir, 'mobile-mood-selected-390.png'),
      fullPage: true,
      animations: 'disabled',
    })
    await mobilePage.reload({ waitUntil: 'networkidle' })
    check(
      (await mobilePage.getByRole('button', { name: /^有点累/ }).getAttribute('aria-pressed')) ===
        'true' &&
        ((await mobilePage.getByRole('status').textContent())?.includes('先歇一小会儿吧') ??
          false),
      '刷新心情页后仍记得当天选择和对应回应',
    )
    check(
      (await mobilePage.locator('ol[aria-label="最近七天的心情记录"] > li').count()) === 7 &&
        ((await mobilePage.getByText(/这七天记了/).textContent())?.includes('1') ?? false),
      '最近七天固定显示七格，并真实统计记过的天数',
    )

    await goHomeInterior(mobilePage)
    check(
      (await mobilePage.locator('[data-bookhouse-directory]').count()) === 1 &&
        (await mobilePage.locator('[data-bookhouse-directory] a[href]').count()) === ALL_ROOM_PATHS.length,
      '从房间使用浏览器后退，回到首页仍是已推开的室内与房间导览',
    )

    await mobilePage.locator('[data-bookhouse-directory] a[href="/quiet"]').click()
    await mobilePage.waitForURL('**/quiet')
    await mobilePage
      .getByRole('heading', { level: 1, name: '不想说话，也没关系。' })
      .waitFor({ state: 'visible' })
    await checkNoOverflow(mobilePage, '390px 安静模式')
    await scanAxe(mobilePage, '390px 安静模式（白天）')
    check(
      await mobilePage.locator('.quiet-breath').evaluate((element) =>
        element.classList.contains('quiet-breath--active'),
      ),
      '安静模式的缓慢呼吸动效默认开启',
    )
    if (BACKEND_READY) {
      check(
        (await mobilePage.getByRole('button', { name: '送一个抱抱' }).isEnabled()) &&
          (await mobilePage.getByRole('button', { name: '送一颗小荔枝' }).isEnabled()) &&
          (await mobilePage.getByRole('button', { name: '领一个抱抱' }).count()) === 0 &&
          (await mobilePage.getByText(/真实进入小荔枝的收件箱/).count()) >= 1,
        '配置 Supabase 后安静模式切换为真实的“送一个抱抱 / 送一颗小荔枝”，不再声称只是装进口袋',
      )
      await mobilePage.evaluate(() => window.scrollTo(0, 0))
      await mobilePage.screenshot({
        path: path.join(artifactsDir, 'mobile-quiet-send-390.png'),
        fullPage: true,
        animations: 'disabled',
      })
    } else {
      await mobilePage.getByRole('button', { name: '领一个抱抱' }).click()
      const hugText = (await mobilePage.getByRole('status').textContent()) ?? ''
      check(
        hugText.includes('先装进你的口袋') &&
          hugText.includes('还没有发给小荔枝') &&
          !hugText.includes('已经发给小荔枝') &&
          (await mobilePage.locator('.quiet-token').count()) === 1,
        '领抱抱时明确说是先装进口袋，没有假称已经送出',
      )
      await mobilePage.getByRole('button', { name: '给自己一颗小荔枝' }).click()
      check(
        ((await mobilePage.getByRole('status').textContent()) ?? '').includes('还没有送到小荔枝那里') &&
          (await mobilePage.locator('.quiet-token').count()) === 2,
        '给自己一颗小荔枝也会诚实说明只是留在本地',
      )
      await mobilePage.evaluate(() => window.scrollTo(0, 0))
      await mobilePage.screenshot({
        path: path.join(artifactsDir, 'mobile-quiet-pocket-390.png'),
        fullPage: true,
        animations: 'disabled',
      })
    }
    await mobilePage.getByRole('button', { name: '暂停呼吸动效' }).click()
    const paused = await mobilePage.locator('.quiet-breath').evaluate((element) =>
      element.classList.contains('quiet-breath--active'),
    )
    check(
      paused === false &&
        (await mobilePage.getByRole('button', { name: '打开呼吸动效' }).count()) === 1,
      '呼吸动效可以手动暂停',
    )
    await mobilePage.getByRole('button', { name: '打开呼吸动效' }).click()
    check(
      await mobilePage.locator('.quiet-breath').evaluate((element) =>
        element.classList.contains('quiet-breath--active'),
      ),
      '暂停后的呼吸动效可以重新打开',
    )

    await goHomeInterior(mobilePage)
    await mobilePage.locator('[data-bookhouse-directory] a[href="/chat"]').click()
    await mobilePage.waitForURL('**/chat')
    await mobilePage
      .getByRole('heading', { level: 1, name: '聊两句，不用想太多。' })
      .waitFor({ state: 'visible' })
    const noteText = (await mobilePage.getByRole('note').textContent()) ?? ''
    check(
      ['预设回复', '不联网', '不是真人', '不是通用 AI', '换页后不会记得'].every((text) =>
        noteText.includes(text),
      ),
      '轻聊天在页首写明是预设回复、不联网、不是真人 / 通用 AI',
    )
    check(
      (await mobilePage.getByText('示例脚本 · 待小荔枝替换').count()) === 1,
      '轻聊天示例脚本清楚标为待替换',
    )
    await checkNoOverflow(mobilePage, '390px 轻聊天')
    await scanAxe(mobilePage, '390px 轻聊天（白天）')

    const promptBefore = (await mobilePage.getByRole('heading', { level: 2 }).textContent()) ?? ''
    const initialOptions = mobilePage.getByRole('group', { name: '可选回答' }).getByRole('button')
    const initialCount = await initialOptions.count()
    check(initialCount >= 2 && initialCount <= 4, `轻聊天初始有 ${initialCount} 个预设回答`)
    await initialOptions.first().click()
    await mobilePage.getByRole('log').getByText('小屋的预设回复：').first().waitFor()
    const followUpCount = await mobilePage
      .getByRole('group', { name: '可选回答' })
      .getByRole('button')
      .count()
    check(
      followUpCount >= 2 && followUpCount <= 4,
      '选完第一轮后会给出回应与一轮追问选项（2～4 个）',
    )
    await mobilePage.getByRole('group', { name: '可选回答' }).getByRole('button').first().click()
    await mobilePage.getByRole('button', { name: '再聊一次' }).waitFor()
    check(
      (await mobilePage.getByRole('group', { name: '可选回答' }).count()) === 0 &&
        (await mobilePage.getByRole('button', { name: '下一张话题' }).count()) === 1,
      '追问一轮后对话结束，可以停下或再来一次',
    )
    await mobilePage.evaluate(() => window.scrollTo(0, 0))
    await mobilePage.screenshot({
      path: path.join(artifactsDir, 'mobile-chat-done-390.png'),
      fullPage: true,
      animations: 'disabled',
    })
    await mobilePage.getByRole('button', { name: '再聊一次' }).click()
    await mobilePage.getByRole('group', { name: '可选回答' }).waitFor()
    check(
      (await mobilePage.getByRole('log').textContent())?.trim() === '' &&
        (await mobilePage.getByRole('group', { name: '可选回答' }).getByRole('button').count()) ===
          initialCount,
      '“再聊一次”会清空对话并回到同一张话题卡',
    )
    await mobilePage.getByRole('group', { name: '可选回答' }).getByRole('button').first().click()
    await mobilePage.getByRole('log').getByText('小屋的预设回复：').first().waitFor()
    await mobilePage.getByRole('button', { name: /换一张话题/ }).click()
    await mobilePage.getByRole('group', { name: '可选回答' }).waitFor()
    const promptAfter = (await mobilePage.getByRole('heading', { level: 2 }).textContent()) ?? ''
    check(
      promptAfter !== promptBefore && (await mobilePage.getByRole('log').textContent())?.trim() === '',
      '“换一张话题”会换到下一张卡并清空刚才的对话',
    )

    // ───────────────────────── 阶段 3：默契测验 ─────────────────────────
    const quizPrompts = [
      '初夏傍晚，小荔枝最想怎么待着？',
      '如果给小荔枝留一把椅子，你会放在哪儿？',
      '小荔枝的小书屋里，哪一样东西最不能少？',
      '你说“今天有点累”的时候，小荔枝最可能怎么回？',
      '想给小荔枝带一份小礼物，你觉得哪一份最合它心意？',
      '夜深了，你觉得小荔枝会用什么方式说晚安？',
    ]
    const boxTitles = [
      '雨停之前的小纸条',
      '一颗关于荔枝的冷笑话',
      '一首适合傍晚散步的歌',
      '窗边的一小格光',
      '一句还没录好的晚安',
      '一张还在显影的照片',
      '一张允许偷懒的小票',
      '一颗有点甜的冷笑话',
      '一首不用很厉害也能听的歌',
    ]

    await mobilePage.goto(`${baseURL}/quiz`, { waitUntil: 'networkidle' })
    await mobilePage
      .getByRole('heading', { level: 1, name: '来猜猜小荔枝的小习惯。' })
      .waitFor({ state: 'visible' })
    const quizIntroNote = await mobilePage.getByRole('note').first().innerText()
    check(
      quizIntroNote.includes('题目、解析和“小荔枝的悄悄话”都是示例，待小荔枝替换') &&
        quizIntroNote.includes('不冒充真实经历'),
      '默契测验在页首标明题目、解析、称号和悄悄话都是待替换示例',
    )
    const quizProgress = mobilePage.getByRole('progressbar', { name: '答题进度' })
    check(
      (await quizProgress.getAttribute('aria-valuenow')) === '1' &&
        (await quizProgress.getAttribute('aria-valuemax')) === '6' &&
        (await quizProgress.getAttribute('aria-valuetext')) === '第 1 题，共 6 题',
      '默契测验一次一题，进度条真实显示第 1 题 / 共 6 题',
    )
    check(
      (await mobilePage.getByRole('button', { name: /上一题/ }).isDisabled()) &&
        (await mobilePage.getByRole('button', { name: /下一题/ }).isDisabled()),
      '第一题的“上一题”和还没选答案的“下一题”都正确禁用',
    )
    check(
      (await mobilePage.locator('audio').count()) === 0 &&
        (await mobilePage.getByText('还没有').count()) === 1,
      '默契测验没有音频，初始最高分如实显示“还没有”',
    )
    await checkNoOverflow(mobilePage, '390px 默契测验初始页')
    await scanAxe(mobilePage, '390px 默契测验初始页（白天）')
    await mobilePage.screenshot({
      path: path.join(artifactsDir, 'mobile-quiz-initial-390.png'),
      animations: 'disabled',
    })

    const quizGroup = mobilePage.getByRole('group', { name: '这道题的选择' })
    const firstQuizOption = quizGroup.getByRole('button').first()
    await firstQuizOption.focus()
    await mobilePage.keyboard.press('Space')
    check(
      (await firstQuizOption.getAttribute('aria-pressed')) === 'true' &&
        (await mobilePage.getByRole('button', { name: /下一题/ }).isEnabled()),
      '键盘 Space 能选中当前题目，并解锁“下一题”',
    )
    let quizNextReachedByTab = false
    for (let tabCount = 0; tabCount < 8; tabCount += 1) {
      await mobilePage.keyboard.press('Tab')
      const activeText = await mobilePage.evaluate(() =>
        (document.activeElement?.textContent ?? '').replace(/\s+/g, ' ').trim(),
      )
      if (activeText.includes('下一题') || activeText.includes('看看结果')) {
        quizNextReachedByTab = true
        break
      }
    }
    check(quizNextReachedByTab, '键盘选好答案后可用 Tab 走到“下一题”按钮')
    await mobilePage.keyboard.press('Enter')
    await mobilePage.waitForFunction(() => document.activeElement?.id === 'quiz-question-title', undefined, {
      timeout: 3000,
    })
    const quizQuestionTwoFocused = await mobilePage
      .getByRole('heading', { level: 2, name: quizPrompts[1] })
      .evaluate((element) => element === document.activeElement)
    check(
      quizQuestionTwoFocused &&
        (await quizProgress.getAttribute('aria-valuenow')) === '2',
      '键盘 Enter 进入下一题，并把焦点移到新题目',
    )
    await mobilePage.getByRole('button', { name: /上一题/ }).click()
    await mobilePage.waitForFunction(
      (prompt) =>
        document.activeElement?.textContent?.trim() === prompt,
      quizPrompts[0],
      { timeout: 3000 },
    )
    check(
      (await mobilePage
        .getByRole('group', { name: '这道题的选择' })
        .getByRole('button')
        .first()
        .getAttribute('aria-pressed')) === 'true',
      '“上一题”能回到上一题，并保留已选答案',
    )
    await mobilePage.getByRole('button', { name: /下一题/ }).click()
    await mobilePage.waitForFunction(() => document.activeElement?.id === 'quiz-question-title', undefined, {
      timeout: 3000,
    })

    for (let questionIndex = 1; questionIndex < quizPrompts.length; questionIndex += 1) {
      await mobilePage
        .getByRole('group', { name: '这道题的选择' })
        .getByRole('button')
        .first()
        .click()
      await mobilePage
        .getByRole('button', {
          name: questionIndex === quizPrompts.length - 1 ? /看看结果/ : /下一题/,
        })
        .click()
      if (questionIndex < quizPrompts.length - 1) {
        await mobilePage.waitForFunction(() => document.activeElement?.id === 'quiz-question-title', undefined, {
          timeout: 3000,
        })
      }
    }

    const quizResultHeading = mobilePage.getByRole('heading', {
      level: 2,
      name: '这一轮，同坐一会儿的默契。',
    })
    await quizResultHeading.waitFor({ state: 'visible' })
    await mobilePage.waitForFunction(() => document.activeElement?.id === 'quiz-result-title', undefined, {
      timeout: 3000,
    })
    const quizResultSection = mobilePage.locator('section[aria-labelledby="quiz-result-title"]')
    const quizResultText = await quizResultSection.innerText()
    const quizStoredAfterFirst = await mobilePage.evaluate(() =>
      JSON.parse(localStorage.getItem('xlz-house:quiz') || 'null'),
    )
    check(
      quizResultText.includes('同坐一会儿的默契') &&
        quizResultText.includes('12 / 12') &&
        quizResultText.includes('新解锁了一种默契') &&
        quizResultText.includes('小荔枝的悄悄话 · 示例，待小荔枝替换') &&
        quizResultText.includes('和你坐在一起，不用一直找话题'),
      '完成页显示这一轮得分、称号、温和解析与标为示例的“小荔枝的悄悄话”',
    )
    check(
      quizStoredAfterFirst?.version === 1 &&
        quizStoredAfterFirst?.attempts === 1 &&
        quizStoredAfterFirst?.bestScore === 12 &&
        JSON.stringify(quizStoredAfterFirst?.unlockedTierIds) === JSON.stringify(['same-page']),
      '第一轮最高分 12 和已解锁称号真实写入本地记录',
    )
    await checkNoOverflow(mobilePage, '390px 默契测验结果页')
    await scanAxe(mobilePage, '390px 默契测验结果页（白天）')
    await mobilePage.screenshot({
      path: path.join(artifactsDir, 'mobile-quiz-result-390.png'),
      animations: 'disabled',
    })

    await mobilePage.getByRole('button', { name: /复制结果文字/ }).click()
    let quizClipboardNotice = false
    try {
      await mobilePage
        .getByText('已复制纯文字结果，可以贴到你想贴的地方。')
        .waitFor({ timeout: 3000 })
      quizClipboardNotice = true
    } catch (error) {}
    let quizClipboardText = ''
    try {
      quizClipboardText = await mobilePage.evaluate(() => navigator.clipboard.readText())
    } catch (error) {}
    check(
      quizClipboardNotice &&
        quizClipboardText.includes('这一轮默契分：12 / 12') &&
        quizClipboardText.includes('示例，待小荔枝替换'),
      '“复制结果文字”把纯文字结果放进剪贴板，不调用系统分享',
    )

    await mobilePage.getByRole('button', { name: '再玩一次' }).click()
    await mobilePage.waitForFunction(() => document.activeElement?.id === 'quiz-question-title', undefined, {
      timeout: 3000,
    })
    const quizStoredAfterReplay = await mobilePage.evaluate(() =>
      JSON.parse(localStorage.getItem('xlz-house:quiz') || 'null'),
    )
    check(
      (await mobilePage.getByRole('progressbar', { name: '答题进度' }).getAttribute('aria-valuenow')) === '1' &&
        (await mobilePage
          .getByRole('group', { name: '这道题的选择' })
          .getByRole('button')
          .first()
          .getAttribute('aria-pressed')) === 'false' &&
        quizStoredAfterReplay?.attempts === 1 &&
        quizStoredAfterReplay?.bestScore === 12,
      '“再玩一次”清空当前这一轮的答案，但最高分和本地解锁记录不丢',
    )

    // ───────────────────────── 阶段 3：随机盲盒 ─────────────────────────
    await mobilePage.goto(`${baseURL}/box`, { waitUntil: 'networkidle' })
    await mobilePage
      .getByRole('heading', { level: 1, name: '小荔枝的口袋，今天摸到什么？' })
      .waitFor({ state: 'visible' })
    const boxIntro = await mobilePage.getByRole('note').innerText()
    check(
      boxIntro.includes('内容都是示例，待小荔枝替换') &&
        boxIntro.includes('不联网、不自动播放声音') &&
        boxIntro.includes('缺素材时会如实说“还在准备”'),
      '随机盲盒在页首标明示例、本地与素材缺失时的诚实降级',
    )
    check(
      (await mobilePage.getByRole('button', { name: '从口袋里摸一份' }).isEnabled()) &&
        (await mobilePage.getByText('口袋里还有 9 份没摸过').count()) === 1 &&
        (await mobilePage.locator('audio').count()) === 0 &&
        (await mobilePage.getByRole('button', { name: /播放|试听|录音/ }).count()) === 0,
      '盲盒初始是空口袋、真实 0 份收集，没有音频、空播放器或假播放按钮',
    )
    await checkNoOverflow(mobilePage, '390px 随机盲盒初始页')
    await scanAxe(mobilePage, '390px 随机盲盒初始页（白天）')
    await mobilePage.screenshot({
      path: path.join(artifactsDir, 'mobile-box-initial-390.png'),
      animations: 'disabled',
    })

    await mobilePage.evaluate(() => {
      Math.random = () => 0
    })
    await mobilePage.getByRole('button', { name: '从口袋里摸一份' }).focus()
    await mobilePage.keyboard.press('Enter')
    await mobilePage.getByRole('heading', { level: 3, name: boxTitles[0] }).waitFor()
    check(
      (await mobilePage.getByRole('status').innerText()).includes('摸到了第 1 份：雨停之前的小纸条'),
      '键盘 Enter 能从口袋里摸出第一份，状态区同时播报结果',
    )
    await mobilePage.reload({ waitUntil: 'networkidle' })
    const boxAfterReload = await mobilePage.evaluate(() =>
      JSON.parse(localStorage.getItem('xlz-house:box') || 'null'),
    )
    const boxFirstRoundStat = await mobilePage
      .getByText('这一轮已摸过')
      .evaluate((element) => (element.parentElement?.textContent ?? '').replace(/\s+/g, ' ').trim())
    check(
      boxAfterReload?.version === 1 &&
        boxAfterReload?.seenInRound?.length === 1 &&
        boxAfterReload?.seenInRound?.[0] === 'rainy-window-note' &&
        boxAfterReload?.lastItemId === 'rainy-window-note' &&
        boxFirstRoundStat.includes('1 / 9') &&
        (await mobilePage.getByRole('heading', { level: 3 }).count()) === 0,
      '刷新盲盒后仍记得这一轮摸过 1 / 9，结果卡收起但收集数真实保留',
    )
    await mobilePage.evaluate(() => {
      Math.random = () => 0
    })

    for (let itemIndex = 1; itemIndex < boxTitles.length; itemIndex += 1) {
      await mobilePage.getByRole('button', { name: '再摸一份' }).click()
      await mobilePage.getByRole('heading', { level: 3, name: boxTitles[itemIndex] }).waitFor()
      const boxStatus = await mobilePage.getByRole('status').innerText()
      check(
        boxStatus.includes(`摸到了第 ${itemIndex + 1} 份：${boxTitles[itemIndex]}`) &&
          (await mobilePage.locator('audio').count()) === 0,
        `第 ${itemIndex + 1} 份是“${boxTitles[itemIndex]}”，本轮不重复且没有自动播放音频`,
      )
      if (itemIndex === 3) {
        const boxPhoto = mobilePage.getByRole('img', { name: /窗边的木桌上放着一杯热茶/ })
        await boxPhoto.scrollIntoViewIfNeeded()
        await mobilePage.waitForFunction(() => {
          const image = document.querySelector('article img')
          return Boolean(image && image.complete && image.naturalWidth > 0)
        })
        await mobilePage.screenshot({
          path: path.join(artifactsDir, 'mobile-box-photo-390.png'),
          animations: 'disabled',
        })
      }
      if (itemIndex === 4) {
        check(
          (await mobilePage.getByText('语音还在准备', { exact: true }).count()) === 1 &&
            (await mobilePage.getByRole('button', { name: /播放|试听/ }).count()) === 0 &&
            (await mobilePage.getByText(/先把这句话放在这里/).count()) === 1,
          '语音条目只给占位与文字稿，不放空播放器、不自动播放',
        )
        await mobilePage.locator('article').scrollIntoViewIfNeeded()
        await mobilePage.screenshot({
          path: path.join(artifactsDir, 'mobile-box-voice-390.png'),
          animations: 'disabled',
        })
      }
      if (itemIndex === 5) {
        check(
          (await mobilePage.locator('article img').count()) === 0 &&
            (await mobilePage.getByText('这张照片还在准备').count()) === 1,
          '缺照片的条目显示“还在准备”和文字替代，不出现裂图',
        )
      }
    }

    const boxStoredAfterRound = await mobilePage.evaluate(() =>
      JSON.parse(localStorage.getItem('xlz-house:box') || 'null'),
    )
    check(
      (await mobilePage.getByRole('button', { name: '这一轮摸完了' }).isDisabled()) &&
        (await mobilePage.getByText(/这一轮已经全部摸过啦/).count()) === 1 &&
        boxStoredAfterRound?.totalDraws === 9 &&
        boxStoredAfterRound?.seenInRound?.length === 9 &&
        boxStoredAfterRound?.allTimeSeen?.length === 9,
      '抽完 9 份后本轮按钮正确禁用，本地记录是 9 次抽取、9 份本轮已见、9 份累计认识',
    )
    await checkNoOverflow(mobilePage, '390px 随机盲盒一轮完成')
    await scanAxe(mobilePage, '390px 随机盲盒一轮完成（白天）')
    await mobilePage.evaluate(() => window.scrollTo(0, 0))
    await mobilePage.screenshot({
      path: path.join(artifactsDir, 'mobile-box-complete-390.png'),
      animations: 'disabled',
    })

    await mobilePage.getByRole('button', { name: '重新准备一轮' }).click()
    const boxAfterReset = await mobilePage.evaluate(() =>
      JSON.parse(localStorage.getItem('xlz-house:box') || 'null'),
    )
    check(
      (await mobilePage.getByRole('button', { name: '从口袋里摸一份' }).isEnabled()) &&
        (await mobilePage.getByText('口袋里还有 9 份没摸过').count()) === 1 &&
        boxAfterReset?.round === 2 &&
        boxAfterReset?.seenInRound?.length === 0 &&
        boxAfterReset?.totalDraws === 9 &&
        boxAfterReset?.allTimeSeen?.length === 9,
      '“重新准备一轮”只清空本轮清单并开启第 2 轮，累计 9 次 / 9 份和最高记录不被清空',
    )

    if (BACKEND_READY) {
      await mobilePage.goto(`${baseURL}/letters`, { waitUntil: 'networkidle' })
      await mobilePage
        .getByRole('heading', { level: 1, name: '小荔枝信箱' })
        .waitFor({ state: 'visible' })
      check(
        (await mobilePage.getByText('正在布置', { exact: true }).count()) === 0 &&
          (await mobilePage.getByText('还没写下第一封信').count()) === 1 &&
          (await mobilePage.locator('a[href="/letters/new"]').count()) >= 1,
        '配置 Supabase 后 /letters 显示真实信箱页（无匿名会话时是“还没写下第一封信”），不再是待配置页',
      )
      await mobilePage.locator('a[href="/letters/new"]').first().click()
      await mobilePage.waitForURL('**/letters/new')
      await mobilePage
        .getByRole('heading', { level: 1, name: '写一封信' })
        .waitFor({ state: 'visible' })
      check(
        (await mobilePage.getByRole('textbox').count()) >= 2 &&
          (await mobilePage.getByRole('button', { name: /寄出这封信/ }).isEnabled()) &&
          (await mobilePage.getByLabel('信里怎么称呼你').count()) === 1,
        '配置后写信页显示真实的称呼、心情、正文表单与 500 字上限提示，不是假表单占位',
      )
      await mobilePage.goto(`${baseURL}/admin/login`, { waitUntil: 'networkidle' })
      await mobilePage
        .getByRole('heading', { level: 1, name: '主人登录' })
        .waitFor({ state: 'visible' })
      check(
        (await mobilePage.getByLabel('小荔枝的邮箱').count()) === 1 &&
          (await mobilePage.getByRole('button', { name: '发送登录链接' }).count()) === 1,
        '配置后主人登录页显示真实邮箱魔法链接表单',
      )
      await mobilePage.goto(`${baseURL}/admin`, { waitUntil: 'networkidle' })
      await mobilePage
        .getByRole('heading', { level: 1, name: '主人后台' })
        .waitFor({ state: 'visible' })
      check(
        (await mobilePage.getByRole('heading', { name: '需要先登录' }).count()) === 1 &&
          (await mobilePage.locator('a[href="/admin/login"]').count()) >= 1 &&
          (await mobilePage.getByText('正在布置', { exact: true }).count()) === 0,
        '配置后后台总览在未登录时要求先登录主人邮箱，没有后台数据或待配置占位',
      )

      await mobilePage.goto(`${baseURL}/topics`, { waitUntil: 'networkidle' })
      await mobilePage
        .getByRole('heading', { level: 1, name: '今天，想聊点什么？' })
        .waitFor({ state: 'visible' })
      check(
        (await mobilePage.getByText('正在布置', { exact: true }).count()) === 0 &&
          (await mobilePage.locator('textarea').count()) === 1 &&
          (await mobilePage.getByRole('button', { name: '把回答送去审核' }).count()) === 1 &&
          (await mobilePage.getByText('示例话题 · 待小荔枝替换').count()) >= 1,
        '配置后 /topics 是真实的今日话题页：有可展开的回答与自写输入，不是待配置占位，也不是假公开结果',
      )
      await mobilePage.goto(`${baseURL}/wall`, { waitUntil: 'networkidle' })
      await mobilePage
        .getByRole('heading', { level: 1, name: '把想说的话，轻轻挂在这里。' })
        .waitFor({ state: 'visible' })
      check(
        (await mobilePage.getByText('正在布置', { exact: true }).count()) === 0 &&
          (await mobilePage.getByRole('group', { name: '按留言类型筛选' }).count()) === 1 &&
          (await mobilePage.getByRole('button', { name: /把留言送去审核/ }).count()) === 1,
        '配置后 /wall 是真实的留言墙与提交表单，有文字类型筛选，没有待配置占位',
      )
      await mobilePage.goto(`${baseURL}/postcards`, { waitUntil: 'networkidle' })
      await mobilePage
        .getByRole('heading', { level: 1, name: '从你的城市，寄来一句问候。' })
        .waitFor({ state: 'visible' })
      check(
        (await mobilePage.getByText('正在布置', { exact: true }).count()) === 0 &&
          (await mobilePage.getByRole('group', { name: '按明信片插画筛选' }).count()) === 1 &&
          (await mobilePage.getByRole('button', { name: /把明信片送去审核/ }).count()) === 1 &&
          (await mobilePage.getByRole('radio').count()) === 4,
        '配置后 /postcards 是真实的明信片墙：四种内置插画可选，手填城市与短问候，不含图片上传或定位输入',
      )
      await mobilePage.goto(`${baseURL}/admin/wall`, { waitUntil: 'networkidle' })
      await mobilePage
        .getByRole('heading', { level: 1, name: '公开内容审核' })
        .waitFor({ state: 'visible' })
      check(
        (await mobilePage.getByRole('heading', { name: '需要先登录' }).count()) === 1 &&
          (await mobilePage.getByText('正在布置', { exact: true }).count()) === 0 &&
          (await mobilePage.getByRole('button', { name: '通过' }).count()) === 0,
        '配置后未登录的 /admin/wall 只显示主人登录要求，不泄露审核队列或假按钮',
      )
      await mobilePage.goto(`${baseURL}/tree`, { waitUntil: 'networkidle' })
      await mobilePage
        .getByRole('heading', { level: 1, name: '一起种一棵荔枝树' })
        .waitFor({ state: 'visible' })
      check(
        (await mobilePage.locator('.tree-canvas').count()) === 1 &&
          (await mobilePage.getByRole('button', { name: '挂上我的小荔枝' }).count()) === 1 &&
          (await mobilePage.getByText('正在布置', { exact: true }).count()) === 0 &&
          (await mobilePage.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)),
        '配置后 /tree 是真实的共同荔枝树页：有树、有写愿望入口、390px 无整页横向滚动，没有待配置占位',
      )
      await mobilePage.goto(`${baseURL}/capsules`, { waitUntil: 'networkidle' })
      await mobilePage
        .getByRole('heading', { level: 1, name: '我的时空糖罐' })
        .waitFor({ state: 'visible' })
      check(
        (await mobilePage.getByText('还没封存过糖罐').count()) === 1 &&
          (await mobilePage.locator('a[href="/capsules/new"]').count()) >= 1 &&
          (await mobilePage.getByText('正在布置', { exact: true }).count()) === 0,
        '配置后未登录的 /capsules 是真实糖罐空状态，并有写第一封信入口，不出现假信或待配置占位',
      )
      await mobilePage.goto(`${baseURL}/capsules/new`, { waitUntil: 'networkidle' })
      await mobilePage
        .getByRole('heading', { level: 1, name: '写一封给未来的信' })
        .waitFor({ state: 'visible' })
      check(
        (await mobilePage.getByRole('radio').count()) === 2 &&
          (await mobilePage.locator('#capsule-date').count()) === 1 &&
          (await mobilePage.locator('#capsule-time').count()) === 1 &&
          (await mobilePage.locator('#capsule-body').count()) === 1 &&
          (await mobilePage.getByRole('button', { name: /封存进时空糖罐/ }).count()) === 1,
        '配置后 /capsules/new 是真实糖罐表单：收件人、北京时间日期 / 时间、正文与封存按钮都在',
      )
      await mobilePage.goto(`${baseURL}/sounds`, { waitUntil: 'networkidle' })
      await mobilePage
        .getByRole('heading', { level: 1, name: '听一会儿雨，或者只是坐一会儿。' })
        .waitFor({ state: 'visible' })
      check(
        (await mobilePage.getByRole('button', { name: '听一会儿雨声' }).count()) === 1 &&
          (await mobilePage.getByRole('button', { name: '暂停雨声' }).isDisabled()) &&
          (await mobilePage.getByText('还没有开始播放。').count()) === 1 &&
          (await mobilePage.getByText(/没有可用的主人录音或歌曲素材/).count()) === 1,
        '配置后 /sounds 有本机合成的雨声入口：默认未播放、暂停按钮禁用，主人声音位诚实留空不放坏播放器',
      )
      await mobilePage.goto(`${baseURL}/card`, { waitUntil: 'networkidle' })
      await mobilePage
        .getByRole('heading', { level: 1, name: '把今天带走一张小卡片。' })
        .waitFor({ state: 'visible' })
      check(
        (await mobilePage.getByRole('button', { name: '下载 PNG 纪念卡' }).count()) === 1 &&
          (await mobilePage.getByRole('button', { name: '复制文字' }).count()) === 1 &&
          (await mobilePage.locator('pre').textContent())?.includes('小荔枝的夏日小屋 · 来访纪念卡') &&
          !((await mobilePage.locator('pre').textContent()) ?? '').includes('第 1 位'),
        '配置后 /card 有 PNG 下载与文字复制降级，内容只来自本地称呼、日期和今天的心情，不编造排名',
      )
    }

    await mobilePage.goto(`${baseURL}/no-such-room`, { waitUntil: 'networkidle' })
    check(
      (await mobilePage.getByRole('heading', { level: 1 }).textContent())?.includes(
        '这条小路没有通向任何房间',
      ) ?? false,
      '未知地址显示 404 页面',
    )
    check(mobileErrors.length === 0, `390px 流程无控制台或页面错误（${mobileErrors.length}）`)
    for (const error of mobileErrors) console.log(`  error: ${error}`)
    await mobile.close()

    // ───────────────────────── 桌面 1440×900：16:9 首屏、门后五角落与其余入口 ─────────────────────────
    const desktop = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      locale: 'zh-CN',
      timezoneId: 'Asia/Shanghai',
    })
    const desktopPage = await desktop.newPage()
    const desktopErrors = []
    observePage(desktopPage, desktopErrors)

    await desktopPage.goto(`${baseURL}/`, { waitUntil: 'networkidle' })
    await desktopPage.evaluate(() => document.fonts.ready)

    const desktopExteriorStage = await stageGeometry(desktopPage, '.bookhouse-stage')
    check(
      Math.abs(desktopExteriorStage.aspect - 16 / 9) < 0.01,
      `1440×900 外景舞台是 16:9 横图（实际 ${desktopExteriorStage.width.toFixed(1)}×${desktopExteriorStage.height.toFixed(1)}）`,
    )
    const desktopDoorBox = await desktopPage.getByRole('button', { name: /轻推木门/ }).boundingBox()
    const desktopTitleBox = await desktopPage.getByRole('heading', { level: 1 }).boundingBox()
    check(
      desktopExteriorStage.y >= 0 &&
        desktopExteriorStage.bottom <= 900 &&
        desktopDoorBox !== null &&
        desktopDoorBox.y + desktopDoorBox.height <= 900 &&
        desktopTitleBox !== null &&
        desktopTitleBox.y + desktopTitleBox.height <= 900,
      '1440×900 首屏完整呈现森林书屋外景、标题与“轻推木门”',
    )
    const desktopExteriorSrc = await desktopPage
      .locator('.bookhouse-art img')
      .evaluate((image) => image.currentSrc)
    check(
      desktopExteriorSrc.includes('bookhouse-exterior-2000'),
      '桌面实际取用 16:9 横图资源',
    )
    check(
      (await desktopPage.locator('#rooms a[href]').count()) === 0 &&
        (await desktopPage.locator('.bookhouse-hotspot').count()) === 0 &&
        (await desktopPage.locator('.bookhouse-directory').count()) === 0,
      '外景首屏没有旧的白卡片网格，也没有提前露出的室内入口',
    )
    await checkNoOverflow(desktopPage, '1440px 书屋外景')
    await scanAxe(desktopPage, '1440px 书屋外景（自动光线）')

    await chooseTheme(desktopPage, '夏夜')
    await scanAxe(desktopPage, '1440px 书屋外景（夏夜）')
    await desktopPage.screenshot({
      path: path.join(artifactsDir, 'desktop-home-night-1440.png'),
      animations: 'disabled',
    })
    await chooseTheme(desktopPage, '白天')
    await scanAxe(desktopPage, '1440px 书屋外景（白天）')
    await desktopPage.screenshot({
      path: path.join(artifactsDir, 'desktop-home-1440.png'),
      animations: 'disabled',
    })

    await desktopPage.getByRole('button', { name: /轻推木门/ }).click()
    const desktopVeilSeen = await desktopPage
      .waitForFunction(() => Boolean(document.querySelector('.bookhouse-opening-veil')), undefined, {
        timeout: 600,
      })
      .then(() => true)
      .catch(() => false)
    check(desktopVeilSeen, '桌面点击轻推木门后也有门缝暖光与镜头推进的过渡')
    await waitForInterior(desktopPage)

    const desktopInteriorStage = await stageGeometry(desktopPage, '.bookhouse-stage--interior')
    const desktopInteriorSrc = await desktopPage
      .locator('.bookhouse-art img')
      .evaluate((image) => image.currentSrc)
    check(
      Math.abs(desktopInteriorStage.aspect - 16 / 9) < 0.01 &&
        desktopInteriorStage.bottom <= 900 &&
        desktopInteriorSrc.includes('bookhouse-interior-2000'),
      '桌面室内全景保持 16:9，并在当前首屏容器内展示',
    )
    check(
      (await desktopPage.getByRole('heading', { level: 1, name: '森林里的荔枝书屋' }).count()) ===
        1 &&
        (await desktopPage.getByRole('button', { name: '回到林间' }).count()) === 1,
      '进入室内后有可读的一级标题和“回到林间”出口',
    )
    await scanAxe(desktopPage, '1440px 书屋室内（白天）')
    await desktopPage.screenshot({
      path: path.join(artifactsDir, 'desktop-interior-1440.png'),
      animations: 'disabled',
    })

    const hotspots = desktopPage.locator('.bookhouse-hotspot')
    check((await hotspots.count()) === 5, '桌面室内舞台恰好有五个角落入口')
    const hotspotGeometry = await desktopPage.evaluate(() => {
      const stage = document.querySelector('.bookhouse-stage--interior')?.getBoundingClientRect()
      if (!stage) return null
      const boxes = Array.from(document.querySelectorAll('.bookhouse-hotspot')).map((element) => {
        const rect = element.getBoundingClientRect()
        return {
          left: rect.left,
          top: rect.top,
          right: rect.right,
          bottom: rect.bottom,
          x: ((rect.left + rect.right) / 2 - stage.left) / stage.width,
          y: ((rect.top + rect.bottom) / 2 - stage.top) / stage.height,
          topPct: (rect.top - stage.top) / stage.height,
        }
      })
      return { stage: { left: stage.left, top: stage.top, right: stage.right, bottom: stage.bottom }, boxes }
    })
    check(Boolean(hotspotGeometry), '能读取室内舞台和五个热点的位置')
    if (hotspotGeometry) {
      const { stage, boxes } = hotspotGeometry
      const inside = boxes.every(
        (box) =>
          box.left >= stage.left + 8 &&
          box.right <= stage.right - 8 &&
          box.top >= stage.top + 8 &&
          box.bottom <= stage.bottom - 8,
      )
      let overlaps = 0
      for (let i = 0; i < boxes.length; i += 1) {
        for (let j = i + 1; j < boxes.length; j += 1) {
          const x = Math.min(boxes[i].right, boxes[j].right) - Math.max(boxes[i].left, boxes[j].left)
          const y = Math.min(boxes[i].bottom, boxes[j].bottom) - Math.max(boxes[i].top, boxes[j].top)
          if (x > 0.5 && y > 0.5) overlaps += 1
        }
      }
      check(inside && overlaps === 0, '五个角落锚点都在 16:9 舞台内、不贴边且彼此不重叠')
      check(
        new Set(boxes.map((box) => Math.round(box.top))).size >= 4 &&
          boxes.filter((box) => box.x < 0.45).length >= 2 &&
          boxes.filter((box) => box.x > 0.6).length >= 2,
        '五个角落分布在不同高度，左二、中一、右二均有入口',
      )
    }

    const hotspotPaths = await hotspots.evaluateAll((links) =>
      links.map((link) => link.getAttribute('href')),
    )
    const hotspotStatuses = await hotspots.locator('.bookhouse-status').allTextContents()
    check(
        JSON.stringify(hotspotPaths) ===
        JSON.stringify(['/mood', '/quiet', '/chat', '/quiz', '/box']) &&
        hotspotStatuses.filter((text) => text === '可以进去').length === 5 &&
        hotspotStatuses.filter((text) => text === '正在布置').length === 0,
      '五个角落保留原路由，阶段 3 开门后都显示“可以进去”',
    )

    await hotspots.first().hover()
    await desktopPage.waitForTimeout(400)
    const hoverGlow = await hotspots.first().locator('.bookhouse-hotspot__glow').evaluate((element) =>
      Number(getComputedStyle(element).opacity),
    )
    const hoverDetailsHeight = (await hotspots.first().locator('.bookhouse-hotspot__details').boundingBox())
      ?.height
    check(
      hoverGlow > 0.5 && (hoverDetailsHeight ?? 0) > 20,
      '悬停一个角落会亮起暖光，并展开包含功能名、说明和状态的纸签',
    )
    await desktopPage.mouse.move(4, 4)

    if (BACKEND_PENDING_COUNT > 0) {
    await desktopPage
      .getByRole('button', { name: new RegExp(`还有 ${BACKEND_PENDING_COUNT} 间正在布置`) })
      .click()
    const pendingDialog = desktopPage.getByRole('dialog', { name: '书屋还在添置的房间' })
    await pendingDialog.waitFor({ state: 'visible' })
    const dialogLinks = pendingDialog.getByRole('link')
    const dialogTexts = await dialogLinks.allTextContents()
    const dialogHrefs = await dialogLinks.evaluateAll((links) =>
      links.map((link) => link.getAttribute('href')).sort(),
    )
    check(
      (await dialogLinks.count()) === BACKEND_PENDING_COUNT &&
        JSON.stringify(dialogHrefs) === JSON.stringify(BACKEND_PENDING_PATHS) &&
        dialogTexts.every((text) => text.includes('正在布置')),
      `室内左下纸签打开后列出其余 ${BACKEND_PENDING_COUNT} 个原路由，全部标明“正在布置”`,
    )
    await dialogLinks.first().click()
    if (BACKEND_READY) {
      await desktopPage.waitForURL('**/sounds')
      await desktopPage
        .getByRole('heading', { level: 1, name: '声音角落' })
        .waitFor({ state: 'visible' })
      check(
        (await desktopPage.getByText('正在布置', { exact: true }).count()) === 1,
        '配置后端后，尚未实现的声音角落仍明确标注“正在布置”，不会被提前开放',
      )
    } else {
      await desktopPage.waitForURL('**/letters')
      await desktopPage
        .getByRole('heading', { level: 1, name: '小荔枝信箱' })
        .waitFor({ state: 'visible' })
      check(
        (await desktopPage.getByText('正在布置', { exact: true }).count()) === 1 &&
          (await desktopPage.getByText('这间屋子还在等后端配置').count()) === 1 &&
          (await desktopPage.getByText('SETUP.md').count()) === 1 &&
          (await desktopPage.locator('textarea').count()) === 0,
        '未配置 Supabase 时进入信件路由会看到诚实的待配置页，不会出现假表单或假信件',
      )
    }
    await desktopPage.goBack()
    await desktopPage.locator('#rooms[data-bookhouse-view="interior"]').waitFor({ state: 'visible' })
    check(
      (await desktopPage.locator('.bookhouse-hotspot').count()) === 5,
      '从房间返回后仍停在已推开的室内',
    )
    } else {
      check(
        (await desktopPage.getByRole('button', { name: /还有 \d+ 间正在布置/ }).count()) === 0 &&
          (await desktopPage.locator('.bookhouse-extra-rooms a[href]').count()) === ALL_ROOM_PATHS.length - 5,
        '配置到阶段 7 后桌面书屋的全部非角落房间（含游戏角）都开放，左下不再有“正在布置”纸签',
      )
    }

    await desktopPage.getByRole('button', { name: '回到林间' }).focus()
    await desktopPage.keyboard.press('Tab')
    await desktopPage.waitForTimeout(450)
    const focusedHotspot = await desktopPage.evaluate(() => ({
      isHotspot: document.activeElement?.classList.contains('bookhouse-hotspot') ?? false,
      isMood: document.activeElement?.classList.contains('bookhouse-hotspot--mood') ?? false,
    }))
    const focusDetailsHeight = (
      await desktopPage.locator('.bookhouse-hotspot--mood .bookhouse-hotspot__details').boundingBox()
    )?.height
    check(
      focusedHotspot.isHotspot &&
        focusedHotspot.isMood &&
        (focusDetailsHeight ?? 0) > 20,
      '键盘 Tab 能聚焦到第一个角落，焦点会展开纸签说明',
    )
    await desktopPage.keyboard.press('Enter')
    await desktopPage.waitForURL('**/mood')
    await desktopPage
      .getByRole('heading', { level: 1, name: '今天，心里是什么天气？' })
      .waitFor({ state: 'visible' })
    check(true, '键盘在角落入口按 Enter 能进入原心情签到路由')
    await desktopPage.goBack()
    await desktopPage.locator('#rooms[data-bookhouse-view="interior"]').waitFor({ state: 'visible' })

    await chooseTheme(desktopPage, '夏夜')
    await desktopPage.goto(`${baseURL}/mood`, { waitUntil: 'networkidle' })
    await desktopPage
      .getByRole('heading', { level: 1, name: '今天，心里是什么天气？' })
      .waitFor({ state: 'visible' })
    await checkNoOverflow(desktopPage, '1440px 心情页（夏夜）')
    await scanAxe(desktopPage, '1440px 心情页（夏夜）')
    await desktopPage.goto(`${baseURL}/quiet`, { waitUntil: 'networkidle' })
    await desktopPage
      .getByRole('heading', { level: 1, name: '不想说话，也没关系。' })
      .waitFor({ state: 'visible' })
    await checkNoOverflow(desktopPage, '1440px 安静模式（夏夜）')
    await scanAxe(desktopPage, '1440px 安静模式（夏夜）')
    await desktopPage.goto(`${baseURL}/chat`, { waitUntil: 'networkidle' })
    await desktopPage
      .getByRole('heading', { level: 1, name: '聊两句，不用想太多。' })
      .waitFor({ state: 'visible' })
    await checkNoOverflow(desktopPage, '1440px 轻聊天（夏夜）')
    await scanAxe(desktopPage, '1440px 轻聊天（夏夜）')
    await desktopPage.goto(`${baseURL}/quiz`, { waitUntil: 'networkidle' })
    await desktopPage
      .getByRole('heading', { level: 1, name: '来猜猜小荔枝的小习惯。' })
      .waitFor({ state: 'visible' })
    await checkNoOverflow(desktopPage, '1440px 默契测验（夏夜）')
    await scanAxe(desktopPage, '1440px 默契测验（夏夜）')
    await desktopPage.goto(`${baseURL}/box`, { waitUntil: 'networkidle' })
    await desktopPage
      .getByRole('heading', { level: 1, name: '小荔枝的口袋，今天摸到什么？' })
      .waitFor({ state: 'visible' })
    await checkNoOverflow(desktopPage, '1440px 随机盲盒（夏夜）')
    await scanAxe(desktopPage, '1440px 随机盲盒（夏夜）')

    check(desktopErrors.length === 0, `1440px 流程无控制台或页面错误（${desktopErrors.length}）`)
    for (const error of desktopErrors) console.log(`  error: ${error}`)
    await desktop.close()

    // ───────────────────────── 减少动效：开门直接进入，呼吸和滚动动效降级 ─────────────────────────
    const reduced = await browser.newContext({
      viewport: { width: 390, height: 844 },
      reducedMotion: 'reduce',
      locale: 'zh-CN',
      timezoneId: 'Asia/Shanghai',
    })
    const reducedPage = await reduced.newPage()
    const reducedErrors = []
    observePage(reducedPage, reducedErrors)
    await reducedPage.goto(`${baseURL}/`, { waitUntil: 'networkidle' })
    const reducedAnimation = await reducedPage.evaluate(() => ({
      breath: getComputedStyle(document.querySelector('.mascot__breath')).animationName,
      blink: getComputedStyle(document.querySelector('.mascot__eye')).animationName,
    }))
    check(
      reducedAnimation.breath === 'none' && reducedAnimation.blink === 'none',
      'prefers-reduced-motion 下小荔枝呼吸和眨眼动画关闭',
    )
    await reducedPage.getByRole('button', { name: /轻推木门/ }).click()
    const reducedEnteredFast = await reducedPage
      .locator('#rooms[data-bookhouse-view="interior"]')
      .waitFor({ timeout: 500 })
      .then(() => true)
      .catch(() => false)
    check(
      reducedEnteredFast && (await reducedPage.locator('.bookhouse-opening-veil').count()) === 0,
      'prefers-reduced-motion 下点门直接进入室内，不播放暖光推进的大幅动画',
    )
    await waitForInterior(reducedPage)
    await reducedPage.goto(`${baseURL}/quiet`, { waitUntil: 'networkidle' })
    const reducedQuiet = await reducedPage.evaluate(() => ({
      active: document.querySelector('.quiet-breath')?.classList.contains('quiet-breath--active'),
      animation: getComputedStyle(document.querySelector('.quiet-breath__orb')).animationName,
    }))
    check(
      reducedQuiet.active === false &&
        reducedQuiet.animation === 'none' &&
        (await reducedPage.getByRole('button', { name: '暂停呼吸动效' }).count()) === 0,
      'prefers-reduced-motion 下安静模式默认静止，不提供无效的暂停按钮',
    )
    await reducedPage.goto(`${baseURL}/quiz`, { waitUntil: 'networkidle' })
    await reducedPage
      .getByRole('group', { name: '这道题的选择' })
      .getByRole('button')
      .first()
      .click()
    await reducedPage.waitForTimeout(80)
    const reducedQuizAnimations = await reducedPage.evaluate(
      () => document.getAnimations().filter((animation) => animation.playState === 'running').length,
    )
    check(reducedQuizAnimations === 0, 'prefers-reduced-motion 下默契测验没有持续运行的动画')
    await reducedPage.goto(`${baseURL}/box`, { waitUntil: 'networkidle' })
    await reducedPage.getByRole('button', { name: '从口袋里摸一份' }).click()
    await reducedPage.getByRole('heading', { level: 3 }).waitFor()
    await reducedPage.waitForTimeout(80)
    const reducedBox = await reducedPage.evaluate(() => ({
      animations: document.getAnimations().filter((animation) => animation.playState === 'running').length,
      audio: document.querySelectorAll('audio').length,
    }))
    check(
      reducedBox.animations === 0 && reducedBox.audio === 0,
      'prefers-reduced-motion 下随机盲盒没有运行中的动画，也没有自动播放音频',
    )
    check(reducedErrors.length === 0, '减少动效模式下没有页面错误')
    await reduced.close()

    // ───────────────────────── 320px：窄屏外景、室内导览和三个房间 ─────────────────────────
    const narrow = await browser.newContext({
      viewport: { width: 320, height: 720 },
      locale: 'zh-CN',
      timezoneId: 'Asia/Shanghai',
    })
    const narrowPage = await narrow.newPage()
    const narrowErrors = []
    observePage(narrowPage, narrowErrors)
    await narrowPage.goto(`${baseURL}/`, { waitUntil: 'networkidle' })
    await checkNoOverflow(narrowPage, '320px 书屋外景')
    await scanAxe(narrowPage, '320px 书屋外景')
    await narrowPage.screenshot({
      path: path.join(artifactsDir, 'mobile-home-exterior-320.png'),
      animations: 'disabled',
    })
    await openDoor(narrowPage)
    await checkNoOverflow(narrowPage, '320px 书屋室内与导览')
    await scanAxe(narrowPage, '320px 书屋室内与导览')
    const narrowDirectoryLinks = await narrowPage.locator('[data-bookhouse-directory] a[href]').count()
    check(narrowDirectoryLinks === ALL_ROOM_PATHS.length, '320px 室内导览仍完整保留全部入口')
    for (const [pathname, label] of [
      ['/mood', '320px 心情页'],
      ['/quiet', '320px 安静模式'],
      ['/chat', '320px 轻聊天'],
      ['/quiz', '320px 默契测验'],
      ['/box', '320px 随机盲盒'],
    ]) {
      await narrowPage.goto(`${baseURL}${pathname}`, { waitUntil: 'networkidle' })
      await checkNoOverflow(narrowPage, label)
      await scanAxe(narrowPage, label)
    }
    check(narrowErrors.length === 0, '320px 的书屋与五个房间没有控制台或页面错误')
    await narrow.close()

    // ───────────────────────── 本地数据损坏：仍能开外景和进入室内 ─────────────────────────
    const corrupt = await browser.newContext({
      viewport: { width: 390, height: 844 },
      locale: 'zh-CN',
      timezoneId: 'Asia/Shanghai',
    })
    const corruptPage = await corrupt.newPage()
    await corruptPage.addInitScript(() => {
      try {
        localStorage.setItem('xlz-house:visitor', '{broken')
        localStorage.setItem('xlz-house:mood', '{broken')
        localStorage.setItem('xlz-house:theme', '{broken')
        localStorage.setItem('xlz-house:quiz', '{broken')
        localStorage.setItem('xlz-house:box', '{broken')
      } catch (error) {}
    })
    await corruptPage.goto(`${baseURL}/`, { waitUntil: 'networkidle' })
    check(
      ((await corruptPage.getByRole('heading', { level: 1 }).textContent()) ?? '').length > 0 &&
        (await corruptPage.getByRole('textbox', { name: '称呼' }).count()) === 1 &&
        (await corruptPage.getByRole('button', { name: /轻推木门/ }).count()) === 1,
      '称呼、心情、光线、测验与盲盒五个本地键都损坏时，书屋外景与默认首次到访状态仍可用',
    )
    await corruptPage.getByRole('button', { name: /轻推木门/ }).click()
    await waitForInterior(corruptPage)
    check(
      (await corruptPage.locator('[data-bookhouse-directory] a[href]').count()) === ALL_ROOM_PATHS.length,
      '本地数据损坏时仍能开门并看到全部房间导览',
    )
    await corruptPage.goto(`${baseURL}/mood`, { waitUntil: 'networkidle' })
    check(
      (await corruptPage.getByText('今天还没记').count()) === 1,
      '心情本地数据损坏时显示空状态，不白屏',
    )
    await corruptPage.goto(`${baseURL}/quiz`, { waitUntil: 'networkidle' })
    check(
      (await corruptPage.getByRole('heading', { level: 1 }).textContent()) ===
        '来猜猜小荔枝的小习惯。' &&
        (await corruptPage.getByText('还没有').count()) === 1 &&
        (await corruptPage.getByRole('button', { name: /下一题/ }).isDisabled()),
      '测验本地记录损坏时回到未答过的空记分牌，仍可开始',
    )
    await corruptPage.goto(`${baseURL}/box`, { waitUntil: 'networkidle' })
    check(
      (await corruptPage.getByRole('heading', { level: 1 }).textContent()) ===
        '小荔枝的口袋，今天摸到什么？' &&
        (await corruptPage.getByText('口袋里还有 9 份没摸过').count()) === 1,
      '盲盒本地记录损坏时回到空口袋，仍可开始摸第一份',
    )
    await corrupt.close()

    // ───────────────────────── 断网：外景先加载，之后只靠客户端跳转走完五个本地房间 ─────────────────────────
    const offline = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
      locale: 'zh-CN',
      timezoneId: 'Asia/Shanghai',
    })
    const offlinePage = await offline.newPage()
    await offlinePage.goto(`${baseURL}/`, { waitUntil: 'networkidle' })
    await offline.setOffline(true)
    await openDoor(offlinePage)
    await offlinePage.locator('[data-bookhouse-directory] a[href="/mood"]').click()
    await offlinePage.waitForURL('**/mood')
    await offlinePage
      .getByRole('heading', { level: 1, name: '今天，心里是什么天气？' })
      .waitFor({ state: 'visible' })
    await offlinePage.getByRole('button', { name: /^平静/ }).click()
    check(
      ((await offlinePage.getByRole('status').textContent()) ?? '').includes('平静也很好'),
      '断网时从室内导览进入心情页，签到仍可用',
    )
    await goHomeInterior(offlinePage)
    await offlinePage.locator('[data-bookhouse-directory] a[href="/quiet"]').click()
    await offlinePage.waitForURL('**/quiet')
    await offlinePage
      .getByRole('heading', { level: 1, name: '不想说话，也没关系。' })
      .waitFor({ state: 'visible' })
    if (BACKEND_READY) {
      check(
        (await offlinePage.getByRole('button', { name: '送一个抱抱' }).count()) === 1 &&
          (await offlinePage.getByRole('button', { name: '领一个抱抱' }).count()) === 0 &&
          (await offlinePage.getByText(/真实进入小荔枝的收件箱/).count()) >= 1,
        '配置后安静模式不再显示本地口袋的“已送出”；断网时页面可用，但没有点发送去制造失败记录',
      )
    } else {
      await offlinePage.getByRole('button', { name: '领一个抱抱' }).click()
      check(
        ((await offlinePage.getByRole('status').textContent()) ?? '').includes('先装进你的口袋'),
        '断网时安静模式仍可领抱抱',
      )
    }
    await goHomeInterior(offlinePage)
    await offlinePage.locator('[data-bookhouse-directory] a[href="/chat"]').click()
    await offlinePage.waitForURL('**/chat')
    await offlinePage
      .getByRole('heading', { level: 1, name: '聊两句，不用想太多。' })
      .waitFor({ state: 'visible' })
    await offlinePage
      .getByRole('group', { name: '可选回答' })
      .getByRole('button')
      .first()
      .click()
    await offlinePage.getByRole('log').getByText('小屋的预设回复：').first().waitFor()
    check(
      ((await offlinePage.getByRole('log').textContent()) ?? '').includes('小屋的预设回复'),
      '断网时轻聊天仍能按预设脚本完成第一轮回应',
    )
    await goHomeInterior(offlinePage)
    await offlinePage.locator('[data-bookhouse-directory] a[href="/quiz"]').click()
    await offlinePage.waitForURL('**/quiz')
    await offlinePage
      .getByRole('heading', { level: 1, name: '来猜猜小荔枝的小习惯。' })
      .waitFor({ state: 'visible' })
    await offlinePage
      .getByRole('group', { name: '这道题的选择' })
      .getByRole('button')
      .first()
      .click()
    check(
      await offlinePage.getByRole('button', { name: /下一题/ }).isEnabled(),
      '断网时默契测验仍可答题并解锁下一题',
    )
    await goHomeInterior(offlinePage)
    await offlinePage.locator('[data-bookhouse-directory] a[href="/box"]').click()
    await offlinePage.waitForURL('**/box')
    await offlinePage
      .getByRole('heading', { level: 1, name: '小荔枝的口袋，今天摸到什么？' })
      .waitFor({ state: 'visible' })
    await offlinePage.getByRole('button', { name: '从口袋里摸一份' }).click()
    await offlinePage.getByRole('heading', { level: 3 }).waitFor()
    check(
      (await offlinePage.locator('audio').count()) === 0 &&
        (await offlinePage.getByText('总共摸过').count()) === 1,
      '断网时随机盲盒仍能摸出本地条目，仍然不会自动播放音频',
    )
    await offline.setOffline(false)
    await offline.close()

    // ───────────────────────── 慢网与图片失败：可读兜底、入口仍可使用 ─────────────────────────
    const slow = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
      locale: 'zh-CN',
      timezoneId: 'Asia/Shanghai',
    })
    await slow.route('**/bookhouse-*.webp', async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 1600))
      await route.continue()
    })
    const slowPage = await slow.newPage()
    await slowPage.goto(`${baseURL}/`, { waitUntil: 'domcontentloaded' })
    await slowPage.getByRole('button', { name: /轻推木门/ }).waitFor({ state: 'visible' })
    const slowLoadingState = await slowPage.evaluate(() => ({
      status: document.querySelector('.bookhouse-art')?.getAttribute('data-image-status'),
      loadingNote: document.querySelector('.bookhouse-image-note')?.textContent ?? '',
    }))
    check(
      slowLoadingState.status === 'loading' &&
        slowLoadingState.loadingNote.includes('正在点亮书屋里的灯') &&
        (await slowPage.getByRole('button', { name: /轻推木门/ }).isEnabled()),
      '图片还在路上时先显示可读的场景兜底、加载文字和可用的木门按钮',
    )
    await slowPage
      .waitForFunction(
        () => document.querySelector('.bookhouse-art')?.getAttribute('data-image-status') === 'loaded',
        undefined,
        { timeout: 8000 },
      )
      .catch(() => {})
    check(
      (await slowPage.locator('.bookhouse-art').getAttribute('data-image-status')) === 'loaded' &&
        (await slowPage.locator('.bookhouse-image-note').count()) === 0,
      '图片到达后正常替换兜底，加载文字收起',
    )
    await slow.close()

    const failedImages = await browser.newContext({
      viewport: { width: 390, height: 844 },
      reducedMotion: 'reduce',
      isMobile: true,
      hasTouch: true,
      locale: 'zh-CN',
      timezoneId: 'Asia/Shanghai',
    })
    await failedImages.route('**/bookhouse-*.webp', (route) => route.abort())
    const failedPage = await failedImages.newPage()
    await failedPage.goto(`${baseURL}/`, { waitUntil: 'networkidle' })
    await failedPage
      .getByText('书屋的插画暂时没加载出来，入口和房间导览仍然可以用。')
      .waitFor({ state: 'visible' })
    check(
      (await failedPage.locator('.bookhouse-art img').count()) === 0 &&
        (await failedPage.getByRole('button', { name: /轻推木门/ }).isEnabled()),
      '图片加载失败时不出现裂图，画面换成矢量兜底并给出可读提示',
    )
    await failedPage.getByRole('button', { name: /轻推木门/ }).click()
    await failedPage.locator('[data-bookhouse-directory]').waitFor({ state: 'visible' })
    check(
      (await failedPage.locator('[data-bookhouse-directory] a[href]').count()) === ALL_ROOM_PATHS.length,
      '图片失败时仍能开门并从手机房间导览进入全部原入口',
    )
    await failedImages.close()

    const failedBoxPhoto = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
      locale: 'zh-CN',
      timezoneId: 'Asia/Shanghai',
    })
    await failedBoxPhoto.route('**/box-window-light.svg', (route) => route.abort())
    const failedBoxPage = await failedBoxPhoto.newPage()
    await failedBoxPage.goto(`${baseURL}/box`, { waitUntil: 'networkidle' })
    await failedBoxPage.evaluate(() => {
      Math.random = () => 0
    })
    for (let drawIndex = 0; drawIndex < 4; drawIndex += 1) {
      await failedBoxPage
        .getByRole('button', { name: drawIndex === 0 ? '从口袋里摸一份' : '再摸一份' })
        .click()
      await failedBoxPage
        .getByRole('heading', { level: 3, name: boxTitles[drawIndex] })
        .waitFor()
    }
    await failedBoxPage.getByText(/这张照片还在准备/).waitFor({ state: 'visible' })
    check(
      (await failedBoxPage.locator('article img').count()) === 0 &&
        (await failedBoxPage.getByText('还在准备', { exact: true }).count()) === 1 &&
        (await failedBoxPage.locator('article').innerText()).includes('窗边的一小格光'),
      '盲盒照片加载失败时会移除裂图，改用“还在准备”和文字说明接住',
    )
    await failedBoxPhoto.close()
    await verifyBookhouseReturns(browser)
  } finally {
    await browser.close()
  }

  const failed = results.filter((result) => !result.ok)
  const report = {
    checkedAt: new Date().toISOString(),
    baseURL,
    browserPath,
    total: results.length,
    passed: results.length - failed.length,
    failed: failed.length,
    results,
  }
  await writeFile(
    path.join(artifactsDir, 'browser-check-report.json'),
    `${JSON.stringify(report, null, 2)}\n`,
    'utf8',
  )
  console.log(`\n${report.passed}/${report.total} browser checks passed`)
  if (failed.length > 0) process.exitCode = 1
}

await main()
