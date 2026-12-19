/**
 * 只读取浏览器端公开配置。Supabase 的 anon key 可以出现在前端；
 * service_role key 绝不能、也不需要放到 Vite 环境变量里。
 */
const rawUrl = (import.meta.env.VITE_SUPABASE_URL ?? '').trim()
const rawAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY ?? '').trim()

export const SUPABASE_URL = rawUrl.replace(/\/+$/, '')
export const SUPABASE_ANON_KEY = rawAnonKey

/**
 * 没有填好两个公开变量时，后端房间保持“待配置”，不尝试连接、不假装发送成功。
 * 单元测试默认不连接真实 Supabase，避免测试消耗匿名账号或碰到真实数据；
 * 真实配置路径由浏览器验收脚本单独覆盖。
 */
export const isBackendConfigured =
  import.meta.env.MODE !== 'test' &&
  /^https?:\/\//i.test(SUPABASE_URL) &&
  rawAnonKey.length >= 20
