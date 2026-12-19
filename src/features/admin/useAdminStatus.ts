import { useCallback, useEffect, useState } from 'react'
import { describeBackendError } from '../../lib/supabase'
import { useSupabaseSession } from '../../lib/useSupabaseSession'

export type AdminCheckState = 'idle' | 'checking' | 'admin' | 'not-admin' | 'error'

/** is_admin() 是数据库函数，不是前端邮箱或路由判断；这里只负责显示结果。 */
export function useAdminStatus() {
  const session = useSupabaseSession()
  const [adminState, setAdminState] = useState<AdminCheckState>('idle')
  const [adminError, setAdminError] = useState('')

  const checkAdmin = useCallback(async () => {
    if (!session.supabase || !session.user) {
      setAdminState('idle')
      setAdminError('')
      return
    }
    setAdminState('checking')
    setAdminError('')
    const { data, error } = await session.supabase.rpc('is_admin')
    if (error) {
      setAdminError(describeBackendError(error))
      setAdminState('error')
      return
    }
    setAdminState(data === true ? 'admin' : 'not-admin')
  }, [session.supabase, session.user])

  useEffect(() => {
    if (session.loading) return
    void checkAdmin()
  }, [checkAdmin, session.loading])

  return { ...session, adminState, adminError, checkAdmin }
}
