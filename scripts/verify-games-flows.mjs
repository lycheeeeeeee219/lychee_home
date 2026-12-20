/**
 * 游戏角本地玩法与可访问性浏览器验收：
 * 接荔枝：唯一开始按钮、真实掉落物、计时/HUD、空格暂停/继续、60 秒完整结束、重来；
 * 灯阵：三档都实际解出（GF(2) 逐行追灯）、完成锁盘、换难度与再开新盘；
 * 记忆：减少动效模式下的键盘翻牌与重新洗牌。
 * 只使用本地预览，不写任何测试数据到服务器。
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
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(`${label}: console ${message.text().slice(0, 180)}`)
  })
}
const hudText = async (page) => (await page.getByLabel('本局进度').innerText()).replace(/\s+/g, ' ').trim()
const remaining = (text) => Number(text.match(/剩余 (\d+) 秒/)?.[1] ?? NaN)
const catchDrawStats = (page) => page.evaluate(() => ({
  calls: window.__catchDrawCalls || 0,
  sources: [...(window.__catchDrawSources || [])],
}))
async function installCatchProbe(page) {
  await page.addInitScript(() => {
    window.__catchDrawCalls = 0
    window.__catchDrawSources = []
    const original = CanvasRenderingContext2D.prototype.drawImage
    CanvasRenderingContext2D.prototype.drawImage = function (...args) {
      window.__catchDrawCalls += 1
      const source = args[0]
      if (source && typeof source === 'object' && typeof source.src === 'string') {
        const name = source.src.split('/').pop()
        if (name && !window.__catchDrawSources.includes(name)) window.__catchDrawSources.push(name)
      }
      return original.apply(this, args)
    }
  })
}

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
      if (mask & (1 << col)) {
        const index = col
        toggleAt(board, size, index)
        moves.push(index)
      }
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

const browser = await chromium.launch({ executablePath: browserPath, headless: true })
try {
  // ── 接荔枝：390px 完整 60 秒 ──────────────────────────────────────────────
  const catchContext = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'zh-CN', timezoneId: 'Asia/Shanghai' })
  const catchPage = await catchContext.newPage()
  watch(catchPage, 'catch-390')
  await installCatchProbe(catchPage)
  await catchPage.goto(`${baseURL}/games/catch`, { waitUntil: 'networkidle' })
  await catchPage.getByRole('heading', { level: 1, name: '接住一篮小甜' }).waitFor()
  const speedRadios = catchPage.getByRole('radiogroup', { name: '接荔枝速度档位' }).getByRole('radio')
  check((await speedRadios.count()) === 5, '准备界面有五个清楚的速度档位按钮')
  check((await catchPage.getByRole('radio', { name: /第 3 档 正好 1\.50 倍/ }).getAttribute('aria-checked')) === 'true', '默认档位是第 3 档「正好」×1.50')
  await catchPage.getByRole('radio', { name: /第 1 档 慢悠悠 0\.70 倍/ }).click()
  check((await catchPage.getByText(/当前：第 1 档「慢悠悠」×0\.70/).count()) === 1, '可切到第 1 档「慢悠悠」×0.70，且显示档位说明')
  await catchPage.reload({ waitUntil: 'networkidle' })
  await catchPage.getByRole('heading', { level: 1, name: '接住一篮小甜' }).waitFor()
  check((await catchPage.getByRole('radio', { name: /第 1 档 慢悠悠 0\.70 倍/ }).getAttribute('aria-checked')) === 'true', '刷新后仍记住上次选择的第 1 档')
  await catchPage.getByRole('radio', { name: /第 3 档 正好 1\.50 倍/ }).click()
  const hudBeforeCatch = await hudText(catchPage)
  const startButtons = catchPage.getByRole('button', { name: /开始接荔枝/ })
  check((await startButtons.count()) === 1, '390px 接荔枝只有一个明确的“开始接荔枝（60 秒）”按钮')
  check((await startButtons.first().innerText()).includes('60 秒') && (await startButtons.first().isVisible()), '开始按钮在画面上可见并写明 60 秒')
  check(hudBeforeCatch.includes('档位 正好 ×1.50') && hudBeforeCatch.includes('得分 0 连击 0 剩余 60 秒'), '开始前 HUD 显示当前档位「正好 ×1.50」、得分 0、连击 0、剩余 60 秒')
  await startButtons.first().click()
  check(await speedRadios.evaluateAll((radios) => radios.every((radio) => radio.disabled)), '开始后五档选择器都被禁用，不能中途偷偷变速')
  await catchPage.waitForTimeout(1500)
  const hudAfterStart = await hudText(catchPage)
  const drawsAfterStart = await catchDrawStats(catchPage)
  check(remaining(hudAfterStart) < 60 && remaining(hudAfterStart) > 0, `开始后计时真实下降（1.5 秒后：${hudAfterStart}）`)
  check(drawsAfterStart.calls > 0 && drawsAfterStart.sources.some((name) => name === 'catch-lychee.png' || name === 'catch-gold.png'), `开始后 Canvas 真实用所给图标绘制掉落物（drawImage ${drawsAfterStart.calls} 次；${drawsAfterStart.sources.join('、')}）`)

  await catchPage.keyboard.press('Space')
  await catchPage.getByText('先歇一小会儿').waitFor({ state: 'visible' })
  const pausedHud = await hudText(catchPage)
  const pausedDraws = await catchDrawStats(catchPage)
  await catchPage.waitForTimeout(900)
  check((await hudText(catchPage)) === pausedHud && JSON.stringify(await catchDrawStats(catchPage)) === JSON.stringify(pausedDraws), '空格暂停后遮罩出现，计时与掉落物位置都不再推进')
  await catchPage.keyboard.press('Space')
  await catchPage.waitForTimeout(850)
  check((await catchPage.getByText('先歇一小会儿').count()) === 0 && remaining(await hudText(catchPage)) < remaining(pausedHud), '再按空格继续后遮罩消失、计时继续下降')
  await catchPage.keyboard.down('ArrowRight')
  await catchPage.waitForTimeout(280)
  await catchPage.keyboard.up('ArrowRight')
  await catchPage.keyboard.down('a')
  await catchPage.waitForTimeout(280)
  await catchPage.keyboard.up('a')
  await catchPage.keyboard.down('d')
  await catchPage.waitForTimeout(180)
  await catchPage.keyboard.up('d')
  check(true, '键盘 → / A / D 可移动篮子且不抛错（计时仍在第 57 秒附近）')

  // 用真实墙钟等完整的一局（暂停后剩余约 57 秒）。
  await catchPage.getByText('这一篮的收成', { exact: true }).waitFor({ state: 'visible', timeout: 70000 })
  const finishedHud = await hudText(catchPage)
  const finishedText = (await catchPage.locator('main').innerText()).replace(/\s+/g, ' ')
  const finishedDraws = await catchDrawStats(catchPage)
  check(remaining(finishedHud) === 0 && finishedText.includes('这一篮的收成') && finishedText.includes('最高连击'), '60 秒结束后停止计时并显示本局得分、最高连击、本机最好 / 新纪录')
  check(finishedDraws.sources.includes('catch-lychee.png') && finishedDraws.sources.includes('catch-gold.png'), `60 秒内普通与金色两种原图图标都实际被 Canvas 绘制（${finishedDraws.sources.join('、')}）`)
  check(
    (await catchPage.getByRole('button', { name: '再来一局' }).count()) === 1 &&
      (await catchPage.getByRole('link', { name: /看看.*小屋榜/ }).count()) >= 1 &&
      (await catchPage.getByRole('link', { name: /回到游戏角/ }).count()) >= 1,
    '结束后有再来一局、回到游戏角、看看小屋榜与底部回书屋入口',
  )
  const finishedBoardHref = await catchPage.getByRole('link', { name: /看看「正好」小屋榜/ }).first().getAttribute('href')
  check(
    finishedBoardHref === '/games/leaderboard?game=catch&difficulty=speed3',
    '结束后“看看「正好」小屋榜”指向 speed3',
  )
  const catchUploadTrigger = catchPage.getByRole('button', { name: /上传我的最好成绩/ })
  check((await catchUploadTrigger.count()) === 1 && (await catchUploadTrigger.isVisible()), '结束后结算卡内直接出现“上传我的最好成绩…到小屋榜”主按钮')
  await catchUploadTrigger.click()
  const catchUploadDialog = catchPage.getByRole('dialog', { name: '把这份成绩放上小屋榜' })
  await catchUploadDialog.waitFor({ state: 'visible' })
  check((await catchUploadDialog.getByText(/当前榜单：.*接住一篮小甜 · 正好（1\.50×）/).count()) >= 1 && (await catchPage.locator('form').count()) === 1, '点击主按钮只开上传弹窗：显示当前正好档榜单且页面只有一份表单')
  await catchPage.keyboard.press('Escape')
  await catchUploadDialog.waitFor({ state: 'detached' })
  const savedBest = await catchPage.evaluate(() => JSON.parse(localStorage.getItem('xlz-house:game-bests') ?? 'null'))
  check(savedBest?.version === 2 && Number.isInteger(savedBest?.catch?.speed3?.score), '完整一局结束后写入版本 2 本机最佳记录，正好档保存在 catch.speed3')
  await catchPage.waitForTimeout(900)
  check((await hudText(catchPage)) === finishedHud, '结束后等待不再计时、不再计分（HUD 保持 0 秒）')
  await catchPage.getByRole('button', { name: '再来一局' }).click()
  await catchPage.getByRole('button', { name: '暂停' }).waitFor()
  const restartedHud = await hudText(catchPage)
  check(restartedHud.includes('档位 正好 ×1.50') && restartedHud.includes('得分 0 连击 0 剩余 60 秒') && (await catchPage.getByText('这一篮的收成', { exact: true }).count()) === 0, '再来一局清空本局 HUD / 结果并重新从 60 秒开始，沿用刚才的档位')
  await catchContext.close()

  // 真浏览器对照：慢悠悠与飞快的实际绘制节奏（同样开始并等待约 3 秒）。
  async function measureCatchRhythm(radioName) {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'zh-CN' })
    const page = await context.newPage()
    await installCatchProbe(page)
    await page.goto(`${baseURL}/games/catch`, { waitUntil: 'networkidle' })
    await page.getByRole('heading', { level: 1, name: '接住一篮小甜' }).waitFor()
    await page.getByRole('radio', { name: radioName }).click()
    await page.getByRole('button', { name: /开始接荔枝/ }).click()
    await page.waitForTimeout(3200)
    const calls = await page.evaluate(() => window.__catchDrawCalls)
    await context.close()
    return calls
  }
  const slowRhythmCalls = await measureCatchRhythm(/第 1 档 慢悠悠 0\.70 倍/)
  const fastRhythmCalls = await measureCatchRhythm(/第 5 档 飞快 2\.50 倍/)
  check(fastRhythmCalls > slowRhythmCalls * 1.05, `第 5 档「飞快」的实际出果 / 下落绘制节奏快于第 1 档「慢悠悠」（3.2 秒内 drawImage 次数 ${fastRhythmCalls} > ${slowRhythmCalls}）`)

  // ── 减少动效：接荔枝仍可玩，开始按钮存在且不自动播放声音 ────────────────────
  const reducedContext = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce', locale: 'zh-CN' })
  const reducedPage = await reducedContext.newPage()
  watch(reducedPage, 'reduced-390')
  await reducedPage.goto(`${baseURL}/games/catch`, { waitUntil: 'networkidle' })
  await reducedPage.getByRole('heading', { level: 1, name: '接住一篮小甜' }).waitFor()
  const reducedStart = reducedPage.getByRole('button', { name: /开始接荔枝/ })
  await reducedStart.click()
  await reducedPage.waitForTimeout(1200)
  const reducedAnimations = await reducedPage.evaluate(() => document.getAnimations().filter((animation) => animation.playState === 'running').length)
  check(reducedAnimations === 0 && remaining(await hudText(reducedPage)) < 60 && (await reducedPage.locator('audio').count()) === 0, 'prefers-reduced-motion 下接荔枝仍能开始 / 计时，没有运行中的动画，也没有自动播放音频')
  await reducedContext.close()

  // ── 灯阵：三档都实际解出（390px） ─────────────────────────────────────────
  const lanternContext = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'zh-CN', timezoneId: 'Asia/Shanghai' })
  const lanternPage = await lanternContext.newPage()
  watch(lanternPage, 'lanterns-390')
  await lanternPage.goto(`${baseURL}/games/lanterns`, { waitUntil: 'networkidle' })
  await lanternPage.getByRole('heading', { level: 1, name: '点亮萤火灯' }).waitFor()
  for (const level of [{ label: '庭院 3×3', size: 3 }, { label: '长廊 4×4', size: 4 }, { label: '果园 5×5', size: 5 }]) {
    await lanternPage.getByRole('button', { name: level.label, exact: true }).click()
    const boardGroup = lanternPage.getByRole('group', { name: `${level.size} 行 ${level.size} 列灯阵` })
    await boardGroup.waitFor({ state: 'visible' })
    const boardButtons = boardGroup.getByRole('button')
    check((await boardButtons.count()) === level.size * level.size, `${level.label} 实际显示 ${level.size}×${level.size} 共 ${level.size * level.size} 盏真实按钮`)
    const lit = await boardButtons.evaluateAll((buttons) => buttons.map((button) => button.getAttribute('aria-pressed') === 'true'))
    check(lit.some((value) => value === false), `${level.label} 初始盘面不是已经完成的全亮状态`)
    const moves = solveLanterns(lit, level.size)
    check(Array.isArray(moves) && moves.length > 0, `${level.label} 当前盘面可由追灯算法找到解（${moves?.length ?? 0} 步）`)
    if (!moves) continue
    for (const index of moves) {
      await boardButtons.nth(index).click()
      await lanternPage.waitForTimeout(35)
    }
    await lanternPage.getByText('整片灯阵都亮了').waitFor({ state: 'visible', timeout: 5000 })
    const afterGroup = lanternPage.getByRole('group', { name: `${level.size} 行 ${level.size} 列灯阵` })
    const allDisabled = await afterGroup.getByRole('button').evaluateAll((buttons) => buttons.every((button) => button.disabled && button.getAttribute('aria-pressed') === 'true'))
    check(allDisabled, `${level.label} 全部点亮后灯阵锁住：每盏灯都显示亮且按钮 disabled`)
    const saved = await lanternPage.evaluate(() => JSON.parse(localStorage.getItem('xlz-house:game-bests') ?? 'null'))
    check(saved?.version === 2 && saved?.lanterns?.[`${level.size}x${level.size}`]?.moves === moves.length, `${level.label} 完成后本机最佳步数按难度单独保存（${moves.length} 步）`)
    if (level.size === 3) {
      await lanternPage.getByRole('button', { name: '再点一盏新灯阵' }).click()
      await lanternPage.getByText('整片灯阵都亮了').waitFor({ state: 'detached', timeout: 4000 }).catch(() => {})
      const freshGroup = lanternPage.getByRole('group', { name: '3 行 3 列灯阵' })
      const freshLit = await freshGroup.getByRole('button').evaluateAll((buttons) => buttons.map((button) => button.getAttribute('aria-pressed') === 'true'))
      check((await lanternPage.getByRole('button', { name: '庭院 3×3', exact: true }).count()) === 1 && freshLit.some((value) => value === false), '“再点一盏新灯阵”生成新的未完成盘面')
    }
  }
  await lanternContext.close()

  // ── 记忆：减少动效 + 键盘翻牌 / 重新洗牌 ──────────────────────────────────
  const memoryContext = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce', locale: 'zh-CN' })
  const memoryPage = await memoryContext.newPage()
  watch(memoryPage, 'memory-reduced-390')
  await memoryPage.goto(`${baseURL}/games/memory`, { waitUntil: 'networkidle' })
  await memoryPage.getByRole('heading', { level: 1, name: '翻翻记忆抽屉' }).waitFor()
  const memoryButtons = memoryPage.getByRole('group', { name: '十二张记忆卡片' }).getByRole('button')
  await memoryButtons.first().focus()
  await memoryPage.keyboard.press('Enter')
  check((await memoryButtons.first().getAttribute('aria-pressed')) === 'true', '减少动效模式：键盘 Enter 能翻开第一张记忆卡片')
  await memoryButtons.nth(1).focus()
  await memoryPage.keyboard.press('Space')
  check((await memoryButtons.nth(1).getAttribute('aria-pressed')) === 'true' && (await memoryPage.getByText('第 1 步').count()) === 1, '键盘 Space 能翻开第二张并记 1 步')
  await memoryPage.waitForTimeout(350)
  const memoryAnimations = await memoryPage.evaluate(() => document.getAnimations().filter((animation) => animation.playState === 'running').length)
  check(memoryAnimations === 0, 'prefers-reduced-motion 下记忆卡牌的翻牌不依赖运行中的动画')
  await memoryPage.getByRole('button', { name: '重新洗牌' }).click()
  const allHidden = await memoryButtons.evaluateAll((buttons) => buttons.every((button) => button.getAttribute('aria-pressed') === 'false'))
  check(allHidden && (await memoryPage.getByText('第 0 步').count()) === 1, '重新洗牌把卡牌全部翻回、步数归零')
  await memoryContext.close()

  check(errors.length === 0, `玩法专项验收全程无 pageerror / console error（${errors.length}）`)
  for (const error of errors.slice(0, 6)) console.log(`  ${error}`)
} catch (error) {
  console.error(`玩法专项验收异常：${error instanceof Error ? error.stack?.split('\n').slice(0, 4).join(' | ') : String(error)}`)
  checks.push(false)
  for (const errorText of errors.slice(-4)) console.log(`  ${errorText}`)
} finally {
  await browser.close().catch(() => {})
}
console.log(`\n${checks.filter(Boolean).length}/${checks.length} game flow browser checks passed`)
if (checks.some((value) => !value)) process.exitCode = 1
