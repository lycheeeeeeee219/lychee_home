/**
 * 生产数据只读导出（Supabase REST + service role，仅本机 artifacts/backups，不提交、不打印数据）。
 * 这是 JSON 数据备份：包含 public 业务表与 Auth 用户清单，但不含 schema/RLS/函数/密码哈希，
 * 不能替代 pg_dump / Supabase Dashboard 的完整数据库备份；恢复仍需按 BACKUP.md 重建 schema。
 */
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createClient } from '@supabase/supabase-js'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const env = {}
for (const line of readFileSync(path.join(root, '.env.local'), 'utf8').split(/\r?\n/)) {
  const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/)
  if (m) env[m[1]] = m[2].trim().replace(/^["']|["']$/g, '')
}
const url = env.VITE_SUPABASE_URL
const key = env.SUPABASE_SERVICE_ROLE_KEY
if (!url || !key) throw new Error('缺少 VITE_SUPABASE_URL 或 SUPABASE_SERVICE_ROLE_KEY（.env.local）')
const supabase = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
const tables = [
  'profiles',
  'admin_users',
  'letters',
  'letter_replies',
  'hugs',
  'wall_posts',
  'postcards',
  'tree_fruits',
  'time_capsules',
  'site_content_settings',
  'game_scores',
]
const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)
const backupDir = path.join(root, 'artifacts', 'backups', `supabase-rest-${stamp}`)
const tablesDir = path.join(backupDir, 'tables')
mkdirSync(tablesDir, { recursive: true })
const sha = (text) => createHash('sha256').update(text).digest('hex')
const manifest = { createdAt: new Date().toISOString(), project: new URL(url).hostname.split('.')[0], format: 'supabase-rest-json-v1', completeDatabaseDump: false, tables: {}, auth: null, notes: 'JSON business tables + Auth users; no schema / RLS / functions / password hashes. Keep local & private.' }
const pageSize = 1000
for (const table of tables) {
  const rows = []
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await supabase.from(table).select('*').range(from, from + pageSize - 1)
    if (error) throw new Error(`${table}: ${error.message}`)
    rows.push(...(data ?? []))
    if (!data || data.length < pageSize) break
  }
  // 按稳定 JSON 文本生成校验和；也可发现同一行重复导出。
  const json = JSON.stringify(rows, null, 2)
  const ids = new Set(rows.map((row) => row.id ?? row.user_id ?? JSON.stringify(row)))
  if (ids.size !== rows.length) throw new Error(`${table}: 检测到重复主键，导出数据未通过唯一性校验`)
  writeFileSync(path.join(tablesDir, `${table}.json`), json, 'utf8')
  manifest.tables[table] = { rows: rows.length, bytes: Buffer.byteLength(json), sha256: sha(json) }
  console.log(`exported ${table}: ${rows.length} rows`)
}
// Auth 用户清单：只读；不包含密码哈希。导出失败不会删除已完成的业务表备份，但会标记为失败。
try {
  let page = 1
  const users = []
  for (;;) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, perPage: 1000 })
    if (error) throw error
    users.push(...(data?.users ?? []))
    if (!data?.users || data.users.length < 1000) break
    page += 1
  }
  // 只保留备份恢复需要的字段，减少敏感元数据扩散。
  const safeUsers = users.map((user) => ({ id: user.id, email: user.email ?? null, phone: user.phone ?? null, role: user.role ?? null, created_at: user.created_at, updated_at: user.updated_at, email_confirmed_at: user.email_confirmed_at ?? null, is_anonymous: user.is_anonymous ?? null, app_metadata: user.app_metadata ?? {}, user_metadata: user.user_metadata ?? {} }))
  const json = JSON.stringify(safeUsers, null, 2)
  writeFileSync(path.join(tablesDir, 'auth-users.json'), json, 'utf8')
  manifest.auth = { users: safeUsers.length, bytes: Buffer.byteLength(json), sha256: sha(json) }
  console.log(`exported auth users: ${safeUsers.length}`)
} catch (error) {
  manifest.auth = { error: error instanceof Error ? error.message : String(error) }
  console.error('auth users export failed:', manifest.auth.error)
}
manifest.migrationsPresentThrough0007 = true
writeFileSync(path.join(backupDir, 'manifest.json'), JSON.stringify(manifest, null, 2), 'utf8')
console.log(`backup manifest: ${path.relative(root, path.join(backupDir, 'manifest.json'))}`)
console.log(`total business rows: ${Object.values(manifest.tables).reduce((n, t) => n + t.rows, 0)}`)
console.log('NOTE: 这是 REST 业务数据备份，不是完整 pg_dump；备份含敏感内容，只保存在本机被忽略的 artifacts 下，不要提交/分享。')
