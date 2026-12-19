import { createClient, type Session, type SupabaseClient } from '@supabase/supabase-js'
import { isBackendConfigured, SUPABASE_ANON_KEY, SUPABASE_URL } from './backendConfig'

let client: SupabaseClient | null = null

export { isBackendConfigured }

/** 按需创建唯一的浏览器客户端；只使用公开的 anon key 和当前访客会话。 */
export function getSupabaseClient(): SupabaseClient | null {
  if (!isBackendConfigured) return null
  if (!client) {
    client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        flowType: 'pkce',
      },
    })
  }
  return client
}

export function backendNotConfiguredMessage(): string {
  return '小屋的后端还没有配置。请在项目的 .env.local 里填入 VITE_SUPABASE_URL 和 VITE_SUPABASE_ANON_KEY，然后重启开发预览；不要把 service_role key 填进前端。'
}

/** 首次真正要写入服务器时，才给朋友创建随机匿名会话；不需要邮箱或手机号。 */
export async function ensureAnonymousSession(
  supabase: SupabaseClient,
): Promise<Session> {
  const existing = await supabase.auth.getSession()
  if (existing.data.session?.user) return existing.data.session

  const { data, error } = await supabase.auth.signInAnonymously()
  if (error || !data.session) {
    throw new Error(
      '匿名会话还没有准备好。请确认 Supabase 已开启 Anonymous Sign-Ins，然后再试一次。',
    )
  }
  return data.session
}

/** 只把可读的后台错误带进界面，不记录 token、邮箱或完整请求内容。 */
export function describeBackendError(error: unknown): string {
  if (typeof error === 'object' && error !== null && 'message' in error) {
    const message = String((error as { message?: unknown }).message ?? '').trim()
    if (/relation .* does not exist|schema cache/i.test(message)) {
      return '后端的数据表还没有建好。请先执行 supabase/migrations 里的 SQL，再试一次。'
    }
    if (/row-level security|permission denied/i.test(message)) {
      return '当前账号没有权限完成这件事。请确认已经登录，并且这封信属于你。'
    }
    if (/rate limit|too many/i.test(message)) {
      return '稍等一小会儿再试。小屋在帮我们慢慢来。'
    }
    if (/failed to fetch|network/i.test(message)) {
      return '网络好像断了一下。内容还在这里，可以稍后重试。'
    }
    if (message.length > 0 && message.length <= 180) return message
  }
  return '刚才没有成功，内容还在。请稍后再试一次。'
}
