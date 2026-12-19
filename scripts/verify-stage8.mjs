/**
 * 阶段 8 本地交付预检：上线前文件与 dist 安全扫描 + /about 小屋说明与隐私真实浏览器检查。
 * 不代替真实 Vercel 线上验收 / 生产备份恢复演练。
 */
import { readFileSync, existsSync, readdirSync, statSync, mkdirSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const baseURL = process.env.BASE_URL ?? 'http://127.0.0.1:4173'
const browserPath = process.env.BROWSER_PATH ?? 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
const artifacts = path.join(root, 'artifacts', 'qa')
mkdirSync(artifacts, { recursive: true })
const checks = []
const check = (ok, message) => {
  checks.push(Boolean(ok))
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${message}`)
}

// 上线交付文档
for (const name of ['README.md', 'DEPLOY.md', 'CONTENT.md', 'PRIVACY.md', 'BACKUP.md', 'FINAL_REPORT.md', 'CUSTOMIZE_CHECKLIST.md', 'design/references/bookhouse-interior-12-2026-12-20.jpg']) {
  check(existsSync(path.join(root, name)), `交接文件存在：${name}`)
}
const vercel = JSON.parse(readFileSync(path.join(root, 'vercel.json'), 'utf8'))
check(
  vercel.rewrites?.some((item) => item.source === '/(.*)' && item.destination === '/index.html'),
  'vercel.json 配置了 SPA 深链接 rewrite 到 /index.html',
)

// 最终 dist 安全 / 静态检查
const dist = path.join(root, 'dist')
const files = []
const walk = (dir) => {
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name)
    if (statSync(full).isDirectory()) walk(full)
    else files.push(full)
  }
}
if (existsSync(dist)) walk(dist)
check(files.length > 0, `dist 已构建（${files.length} 个文件）`)
check(!files.some((file) => file.endsWith('.map')), 'dist 不含 source map')
const secrets = []
for (const file of files.filter((file) => /\.(js|css|html|json|txt)$/.test(file))) {
  const content = readFileSync(file, 'utf8')
  if (content.includes('SUPABASE_SERVICE_ROLE_KEY') || /service_role\.[A-Za-z0-9_-]{20,}/.test(content)) {
    secrets.push(path.relative(root, file))
  }
}
check(secrets.length === 0, 'dist 文本资源不含 service_role key / SUPABASE_SERVICE_ROLE_KEY')
check(files.some((file) => file.endsWith('robots.txt')), 'dist 包含 robots.txt')
const index = readFileSync(path.join(dist, 'index.html'), 'utf8')
check(index.includes('rel="preload"') && index.includes('bookhouse-exterior-2000.webp'), 'index.html 保留外景 LCP 图预加载')

// 真实浏览器：/about 页面与页脚入口
const browser = await chromium.launch({ executablePath: browserPath, headless: true })
try {
  for (const viewport of [{ name: '1440', width: 1440, height: 900 }, { name: '390', width: 390, height: 844 }]) {
    const context = await browser.newContext({ viewport: { width: viewport.width, height: viewport.height }, locale: 'zh-CN', timezoneId: 'Asia/Shanghai' })
    const page = await context.newPage()
    const errors = []
    page.on('pageerror', (error) => errors.push(error.message))
    page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text().slice(0, 160)) })
    await page.goto(`${baseURL}/about`, { waitUntil: 'networkidle' })
    await page.getByRole('heading', { level: 1, name: '小屋说明与隐私' }).waitFor()
    const headings = await page.getByRole('heading', { level: 2 }).allTextContents()
    check(headings.length >= 6 && headings.includes('怎样删除内容') && headings.includes('只留在你的浏览器里'), `${viewport.name}px /about 直接打开成功，包含数据用途 / 本机数据 / 删除方式等说明`)
    check((await page.getByText(/不需要邮箱或手机号/).count()) >= 1 && (await page.getByText(/五档速度分别排名/).count()) >= 1, `${viewport.name}px /about 说明匿名身份与五档小屋榜公开规则`)
    check((await page.getByRole('link', { name: '小屋说明与隐私' }).count()) === 1, `${viewport.name}px 页脚“小屋说明与隐私”链接存在且不再是正在布置`)
    check((await page.locator('body').innerText()).includes('正在布置') === false, `${viewport.name}px /about 不再显示“正在布置”`)
    check(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), `${viewport.name}px /about 无横向滚动`)
    check(errors.length === 0, `${viewport.name}px /about 无 console / page error（${errors.length}）`)
    await page.screenshot({ path: path.join(artifacts, `stage8-about-${viewport.name}.png`), fullPage: true, animations: 'disabled' })
    await context.close()
  }
} finally {
  await browser.close().catch(() => {})
}

console.log(`\n${checks.filter(Boolean).length}/${checks.length} stage 8 local preflight checks passed`)
if (checks.some((value) => !value)) process.exitCode = 1
