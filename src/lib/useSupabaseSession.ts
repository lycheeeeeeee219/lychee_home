import type { Session } from '@supabase/supabase-js'
import { useEffect, useState } from 'react'
import { getSupabaseClient } from './supabase'

export interface SupabaseSessionState {
  supabase: ReturnType<typeof getSupabaseClient>
  session: Session | null
  loading: boolean
  user: Session['user'] | null
}

/** 只读取当前会话；不在这里自动创建匿名用户，避免打开页面就写库。 */
export function useSupabaseSession(): SupabaseSessionState {
  const supabase = getSupabaseClient()
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(Boolean(supabase))

  useEffect(() => {
    if (!supabase) {
      setLoading(false)
      return
    }

    let active = true
    supabase.auth.getSession().then(({ data }) => {
      if (!active) return
      setSession(data.session)
      setLoading(false)
    })

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!active) return
      setSession(nextSession)
      setLoading(false)
    })

    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [supabase])

  return {
    supabase,
    session,
    loading,
    user: session?.user ?? null,
  }
}
