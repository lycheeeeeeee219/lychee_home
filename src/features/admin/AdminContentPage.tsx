import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { BackendUnavailable } from '../../components/backend/BackendUnavailable'
import { Button, buttonClassName } from '../../components/ui'
import { boxItems } from '../../content/box'
import { DEFAULT_SOUND_COPY, defaultBoxOverrides, readSoundCopy } from '../../lib/contentOverrides'
import { describeBackendError, isBackendConfigured } from '../../lib/supabase'
import { usePageTitle } from '../../lib/usePageTitle'
import { useAdminStatus } from './useAdminStatus'

export function AdminContentPage() {
  usePageTitle('内容维护')
  const { supabase, user, loading, adminState, adminError } = useAdminStatus()
  const [boxText, setBoxText] = useState(() => JSON.stringify(defaultBoxOverrides(), null, 2))
  const [soundText, setSoundText] = useState(() => JSON.stringify(DEFAULT_SOUND_COPY, null, 2))
  const [loadingContent, setLoadingContent] = useState(false)
  const [busy, setBusy] = useState('')
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    if (!supabase || adminState !== 'admin') return
    setLoadingContent(true)
    setError('')
    const { data, error: loadError } = await supabase
      .from('site_content_settings')
      .select('key,value')
      .in('key', ['box_items', 'sound_hub'])
    if (loadError) {
      setError(describeBackendError(loadError))
      setLoadingContent(false)
      return
    }
    const rows = (data ?? []) as Array<{ key: string; value: unknown }>
    const boxRow = rows.find((row) => row.key === 'box_items')
    const soundRow = rows.find((row) => row.key === 'sound_hub')
    if (boxRow) setBoxText(JSON.stringify(boxRow.value, null, 2))
    if (soundRow) setSoundText(JSON.stringify(readSoundCopy(soundRow.value), null, 2))
    setLoadingContent(false)
  }, [adminState, supabase])

  useEffect(() => {
    if (adminState === 'admin') void load()
  }, [adminState, load])

  async function save(key: 'box_items' | 'sound_hub') {
    if (!supabase || busy) return
    setNotice('')
    setError('')
    let parsed: unknown
    try {
      parsed = JSON.parse(key === 'box_items' ? boxText : soundText)
    } catch {
      setError('这份 JSON 格式不对，请检查括号、引号和逗号后再保存。')
      return
    }
    if (key === 'box_items') {
      if (!Array.isArray(parsed) || parsed.length > boxItems.length) {
        setError('盲盒内容必须是一个 JSON 数组，长度不能超过内置条目数。')
        return
      }
      const ids = new Set(boxItems.map((item) => item.id))
      if (parsed.some((item) => typeof item !== 'object' || item === null || !ids.has(String((item as { id?: unknown }).id)))) {
        setError('数组里只能包含内置的 9 个条目 id，不能新增、删除或改 id。')
        return
      }
    } else if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
      setError('声音内容必须是一个 JSON 对象（rainTitle、rainNote、voiceTitle、voiceNote）。')
      return
    }
    setBusy(key)
    const { error: saveError } = await supabase.rpc('admin_save_site_content', {
      p_key: key,
      p_value: parsed,
    })
    if (saveError) {
      setError(describeBackendError(saveError))
      setBusy('')
      return
    }
    setNotice(key === 'box_items' ? '盲盒文字已经保存，刷新盲盒页即可看到新文案。' : '声音角落文字已经保存，刷新声音角落即可看到。')
    setBusy('')
  }

  if (!isBackendConfigured) {
    return (
      <BackendUnavailable
        eyebrow="主人后台"
        title="内容维护"
        description="主人可以维护盲盒与声音角落的显示文字；匿名用户只能读取已启用的内容，不能修改。"
      />
    )
  }

  return (
    <div className="page-shell pt-5 pb-16 sm:pt-7 sm:pb-20 lg:pt-8 lg:pb-24">
      <div className="mx-auto max-w-[60rem]">
        <Link to="/admin" className="inline-flex min-h-11 items-center gap-1.5 rounded-md pr-2 text-sm text-muted hover:text-ink">
          <span aria-hidden="true">←</span> 回到主人后台
        </Link>
        <header className="mt-3">
          <p className="text-sm leading-6 font-medium text-leaf">主人后台 · 内容维护</p>
          <h1 className="mt-2 font-display text-[clamp(2rem,7.5vw,3rem)] leading-[1.2] font-semibold text-ink">
            维护盲盒与声音内容
          </h1>
          <p className="mt-4 max-w-2xl text-[1.02rem] leading-8 text-muted">
            这里改的是显示文字，不改条目类型 / 图片 / id，也不新增条目。保存后请在盲盒或声音页刷新查看；未填写或清空的内容回到内置示例。这些内容仍是待替换示例，等你以后统一审阅。
          </p>
        </header>
        {loading || (user && adminState === 'checking') ? (
          <p className="mt-7 text-sm leading-7 text-muted">正在确认主人身份…</p>
        ) : !user ? (
          <section className="mt-7 rounded-card border border-line bg-paper p-5 shadow-paper">
            <h2 className="font-display text-2xl font-semibold text-ink">需要先登录</h2>
            <Link to="/admin/login" className={buttonClassName({ variant: 'primary', className: 'mt-4' })}>去主人登录</Link>
          </section>
        ) : adminState === 'error' ? (
          <p role="alert" className="mt-6 text-sm leading-7 text-danger">{adminError || '暂时无法确认管理员身份。'}</p>
        ) : adminState === 'not-admin' ? (
          <p className="mt-6 text-sm leading-7 text-muted">这个账号不在主人白名单里。</p>
        ) : adminState === 'admin' ? (
          <>
            {loadingContent ? <p className="mt-6 text-sm leading-7 text-muted">正在读取当前设置…</p> : null}
            {notice ? <p role="status" className="mt-5 rounded-[16px] border border-line bg-paper-deep px-4 py-3 text-sm leading-7 text-ink">{notice}</p> : null}
            {error ? <p role="alert" className="mt-5 rounded-[16px] border border-line bg-paper-deep px-4 py-3 text-sm leading-7 text-danger">{error}</p> : null}
            {!loadingContent ? (
              <>
                <section aria-labelledby="admin-content-box-title" className="mt-6 rounded-card border border-line bg-paper p-5 shadow-paper sm:p-7">
            <h2 id="admin-content-box-title" className="font-display text-2xl font-semibold text-ink">盲盒的 {boxItems.length} 条文字</h2>
                  <p className="mt-2 text-sm leading-7 text-muted">保留每个对象的 id 和内置条目类型，只改 title / body / setup / punchline / songTitle / artist / note / caption / placeholder / transcript 等文字字段。图片与类型由程序固定。</p>
                  <label htmlFor="admin-box-content" className="sr-only">盲盒内容 JSON</label>
                  <textarea id="admin-box-content" value={boxText} onChange={(event) => setBoxText(event.target.value)} rows={16} spellCheck={false} className="mt-3 w-full rounded-[16px] border border-line-strong bg-canvas p-3 font-mono text-xs leading-6 text-ink" />
                  <Button type="button" className="mt-3" loading={busy === 'box_items'} disabled={Boolean(busy)} onClick={() => void save('box_items')}>保存盲盒文字</Button>
                </section>
                <section aria-labelledby="admin-content-sound-title" className="mt-6 rounded-card border border-line bg-paper p-5 shadow-paper sm:p-7">
                  <h2 id="admin-content-sound-title" className="font-display text-2xl font-semibold text-ink">声音角落的标题与说明</h2>
                  <p className="mt-2 text-sm leading-7 text-muted">四个文字字段：rainTitle、rainNote、voiceTitle、voiceNote。雨声本体仍是本机合成，当前没有音频上传，也没有主人录音。</p>
                  <label htmlFor="admin-sound-content" className="sr-only">声音内容 JSON</label>
                  <textarea id="admin-sound-content" value={soundText} onChange={(event) => setSoundText(event.target.value)} rows={9} spellCheck={false} className="mt-3 w-full rounded-[16px] border border-line-strong bg-canvas p-3 font-mono text-xs leading-6 text-ink" />
                  <Button type="button" className="mt-3" loading={busy === 'sound_hub'} disabled={Boolean(busy)} onClick={() => void save('sound_hub')}>保存声音文字</Button>
                </section>
              </>
            ) : null}
          </>
        ) : null}
      </div>
    </div>
  )
}
