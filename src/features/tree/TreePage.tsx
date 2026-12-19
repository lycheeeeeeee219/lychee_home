import { BookhouseBackLink } from '../../components/layout/BookhouseBackLink.tsx'
import { useEffect, useState, type FormEvent } from 'react'
import { BackendUnavailable } from '../../components/backend/BackendUnavailable'
import { Button, buttonClassName, Dialog } from '../../components/ui'
import { readVisitorMemory } from '../../lib/storage'
import {
  describeBackendError,
  ensureAnonymousSession,
  isBackendConfigured,
} from '../../lib/supabase'
import { usePageTitle } from '../../lib/usePageTitle'
import { useSupabaseSession } from '../../lib/useSupabaseSession'
import {
  TREE_MAX_FRUITS,
  TREE_WISH_MAX_LENGTH,
  countTreeWishChars,
  getTreeStage,
  normalizeTreeWish,
  treeNickname,
  validateTreeNickname,
  validateTreeWish,
  type TreeFruitRecord,
} from '../../lib/tree'
import { LycheeTree } from './LycheeTree'

export function TreePage() {
  usePageTitle('共同荔枝树')
  const { supabase, user, loading } = useSupabaseSession()
  const [fruits, setFruits] = useState<TreeFruitRecord[]>([])
  const [fetchState, setFetchState] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle')
  const [fetchError, setFetchError] = useState('')
  const [selectedFruitId, setSelectedFruitId] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [ownFruit, setOwnFruit] = useState<TreeFruitRecord | null>(null)
  const [ownState, setOwnState] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle')
  const [ownError, setOwnError] = useState('')
  const [formSeed, setFormSeed] = useState(() => readVisitorMemory().nickname ?? '')
  const [wish, setWish] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState('')
  const [submitNotice, setSubmitNotice] = useState('')
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    if (!supabase) return
    let active = true
    setFetchState('loading')
    setFetchError('')
    supabase
      .from('tree_fruits')
      .select('*')
      .eq('is_visible', true)
      .order('slot', { ascending: true })
      .then(({ data, error }) => {
        if (!active) return
        if (error) {
          setFetchError(describeBackendError(error))
          setFetchState('error')
          return
        }
        setFruits((data ?? []) as TreeFruitRecord[])
        setFetchState('ready')
      })
    return () => {
      active = false
    }
  }, [reloadKey, supabase])

  useEffect(() => {
    if (!supabase || !user) {
      setOwnFruit(null)
      setOwnState('idle')
      setOwnError('')
      return
    }
    let active = true
    setOwnState('loading')
    setOwnError('')
    supabase
      .from('tree_fruits')
      .select('*')
      .eq('author_id', user.id)
      .maybeSingle()
      .then(({ data, error }) => {
        if (!active) return
        if (error) {
          setOwnError(describeBackendError(error))
          setOwnState('error')
          return
        }
        const record = (data as TreeFruitRecord | null) ?? null
        setOwnFruit(record)
        if (record) {
          setFormSeed(record.nickname_snapshot)
          setWish(record.wish)
        }
        setOwnState('ready')
      })
    return () => {
      active = false
    }
  }, [reloadKey, supabase, user])

  useEffect(() => {
    if (selectedFruitId && !fruits.some((fruit) => fruit.id === selectedFruitId)) {
      setSelectedFruitId(null)
    }
  }, [fruits, selectedFruitId])

  function resetFormAfterDelete() {
    setOwnFruit(null)
    setWish('')
    setFormSeed(readVisitorMemory().nickname ?? '')
    setSubmitError('')
    setSubmitNotice('已经把你那颗小荔枝取下来了，树上的位置也空出来了。')
  }

  async function submitFruit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase || submitting) return
    setSubmitError('')
    setSubmitNotice('')
    const nickname = treeNickname(formSeed)
    const nicknameError = validateTreeNickname(nickname)
    const cleanWish = normalizeTreeWish(wish)
    const wishError = validateTreeWish(cleanWish)
    const firstError = nicknameError ?? wishError
    if (firstError) {
      setSubmitError(firstError)
      return
    }

    setSubmitting(true)
    try {
      const session = await ensureAnonymousSession(supabase)
      if (ownFruit) {
        const updated = await supabase
          .from('tree_fruits')
          .update({ nickname_snapshot: nickname, wish: cleanWish })
          .eq('id', ownFruit.id)
          .eq('author_id', session.user.id)
          .select('id')
        if (updated.error) throw updated.error
        if (!updated.data || updated.data.length === 0) {
          throw new Error('这颗小荔枝已经不在树上了，刷新看看。')
        }
        setSubmitNotice('小愿望已经改好，位置和果子数量都没变。')
      } else {
        const inserted = await supabase
          .from('tree_fruits')
          .insert({
            author_id: session.user.id,
            nickname_snapshot: nickname,
            wish: cleanWish,
          })
          .select('id')
          .single()
        if (inserted.error) {
          if (inserted.error.code === '23505') {
            throw new Error('你已经挂过一颗小荔枝了。正在重新打开你的那颗，可以直接修改愿望。')
          }
          throw inserted.error
        }
        setSubmitNotice('小荔枝已经挂上树了。它会在同一个位置，和大家的愿望一起等下一次长叶。')
      }
      setReloadKey((value) => value + 1)
    } catch (error) {
      setSubmitError(describeBackendError(error))
      if (error instanceof Error && error.message.includes('已经挂过')) {
        setReloadKey((value) => value + 1)
      }
    } finally {
      setSubmitting(false)
    }
  }

  async function deleteFruit() {
    if (!supabase || !ownFruit || deleting) return
    setDeleting(true)
    setSubmitError('')
    setSubmitNotice('')
    const { error } = await supabase
      .from('tree_fruits')
      .delete()
      .eq('id', ownFruit.id)
      .eq('author_id', ownFruit.author_id)
    if (error) {
      setSubmitError(describeBackendError(error))
      setDeleting(false)
      setDeleteOpen(false)
      return
    }
    setDeleting(false)
    setDeleteOpen(false)
    resetFormAfterDelete()
    setReloadKey((value) => value + 1)
  }

  if (!isBackendConfigured) {
    return (
      <BackendUnavailable
        eyebrow="共同荔枝树"
        title="共同荔枝树"
        description="每位朋友可以在树上挂一颗属于自己的小荔枝，写一句短愿望。树的成长来自真实的果子数量，管理员可以隐藏或删除不合适的愿望。"
      />
    )
  }

  const stage = getTreeStage(fruits.length)
  const wishCount = countTreeWishChars(normalizeTreeWish(wish))
  const selectedFruit = fruits.find((fruit) => fruit.id === selectedFruitId) ?? null
  const atCapacity = fruits.length >= TREE_MAX_FRUITS
  const loggedIn = Boolean(user)
  const formTitle = ownFruit ? '修改我的小荔枝' : '挂一颗小荔枝'

  return (
    <div className="page-shell pt-5 pb-16 sm:pt-7 sm:pb-20 lg:pt-8 lg:pb-24">
      <div className="mx-auto max-w-[68rem]">
        <BookhouseBackLink />

        <header className="mt-3 sm:mt-4">
          <p className="text-sm leading-6 font-medium text-leaf">共同荔枝树</p>
          <h1 className="mt-2 font-display text-[clamp(2rem,7.5vw,3rem)] leading-[1.2] font-semibold tracking-[0.01em] text-ink">
            一起种一棵荔枝树
          </h1>
          <p className="mt-4 max-w-2xl text-[1.02rem] leading-8 text-muted">
            每个朋友可以挂一颗属于自己的小荔枝，写一句短短的愿望。树上的果子来自真实数据库里的数量；位置由固定的槽位决定，刷新不会乱跑。管理员可以隐藏或删掉不合适的愿望。
          </p>
        </header>

        <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1.02fr)_minmax(21rem,0.98fr)] lg:items-start">
          <section
            aria-label="大家的共同荔枝树"
            className="rounded-card border border-line bg-paper p-4 shadow-paper sm:p-6"
          >
            <div className="flex flex-wrap items-end justify-between gap-3 px-1">
              <div>
                <p className="text-sm leading-6 font-medium text-leaf">树上现在有</p>
                <p className="mt-1 font-display text-2xl leading-snug font-semibold text-ink">
                  {fruits.length} 颗小荔枝
                </p>
              </div>
              <p className="max-w-xs text-right text-sm leading-7 text-muted">
                {stage.label}
                <span className="block text-xs leading-5">{stage.description}</span>
              </p>
            </div>

            {fetchState === 'loading' || fetchState === 'idle' ? (
              <p className="mt-6 rounded-[18px] border border-line bg-paper-deep p-5 text-sm leading-7 text-muted">
                正在看看树上有哪些愿望…
              </p>
            ) : fetchState === 'error' ? (
              <div role="alert" className="mt-6 rounded-[18px] border border-line bg-paper-deep p-5">
                <p className="text-sm leading-7 text-danger">{fetchError}</p>
                <button
                  type="button"
                  onClick={() => setReloadKey((value) => value + 1)}
                  className={buttonClassName({ variant: 'secondary', size: 'sm', className: 'mt-3' })}
                >
                  再试一次
                </button>
              </div>
            ) : (
              <>
                <div className="mt-4">
                  <LycheeTree
                    fruits={fruits}
                    selectedFruitId={selectedFruitId}
                    onSelect={(fruitId) => setSelectedFruitId(fruitId)}
                  />
                </div>
                <p className="mt-2 px-1 text-xs leading-6 text-muted">
                  点树上的果子，可以在下面找到对应的愿望。树只是在原来的位置慢慢长出叶子，不会偷偷换位置。
                </p>
                {selectedFruit ? (
                  <div className="mt-3 rounded-[18px] border border-line bg-paper-deep p-4">
                    <p className="text-sm leading-7 font-medium text-ink">
                      第 {selectedFruit.slot} 颗 · {selectedFruit.nickname_snapshot}
                    </p>
                    <p className="mt-1 text-[1.02rem] leading-8 break-words whitespace-pre-wrap text-ink">
                      {selectedFruit.wish}
                    </p>
                  </div>
                ) : null}
              </>
            )}
          </section>

          <section
            aria-label="我的小荔枝"
            className="rounded-card border border-line bg-paper p-5 shadow-paper sm:p-7"
          >
            <p className="text-sm leading-6 font-medium text-leaf">只属于你的那一颗</p>
            <h2 className="mt-1 font-display text-2xl leading-snug font-semibold text-ink">
              {formTitle}
            </h2>

            {loading ? (
              <p className="mt-5 text-sm leading-7 text-muted">正在确认你的匿名会话…</p>
            ) : !loggedIn ? (
              <p className="mt-2 text-sm leading-7 text-muted">
                第一次挂小荔枝时会自动创建一枚随机匿名身份，不需要邮箱或手机号。留空称呼会用“一位朋友”。
              </p>
            ) : ownState === 'loading' ? (
              <p className="mt-5 text-sm leading-7 text-muted">正在看看树上有没有你的果子…</p>
            ) : ownState === 'error' ? (
              <div role="alert" className="mt-4 rounded-[18px] border border-line bg-paper-deep p-4">
                <p className="text-sm leading-7 text-danger">{ownError}</p>
                <button
                  type="button"
                  onClick={() => setReloadKey((value) => value + 1)}
                  className={buttonClassName({ variant: 'secondary', size: 'sm', className: 'mt-3' })}
                >
                  再试一次
                </button>
              </div>
            ) : null}

            {ownFruit && !ownFruit.is_visible ? (
              <p className="mt-4 rounded-[16px] border border-line bg-honey-soft px-4 py-3 text-sm leading-7 text-on-honey-soft">
                这颗小荔枝被小荔枝先收起来了，暂时不在公开树上。你仍可以修改愿望或取下它。
              </p>
            ) : null}

            {(loggedIn && ownState !== 'ready') || loading ? null : atCapacity && !ownFruit ? (
              <p className="mt-4 rounded-[16px] border border-line bg-paper-deep px-4 py-3 text-sm leading-7 text-muted">
                树上的 29 个位置都挂满了。等小荔枝修剪或有人取下自己的果子，再给它留一个位置。
              </p>
            ) : (
              <form onSubmit={submitFruit} noValidate className="mt-4">
                <label htmlFor="tree-nickname" className="block text-sm leading-6 font-medium text-ink">
                  称呼
                </label>
                <input
                  id="tree-nickname"
                  value={formSeed}
                  onChange={(event) => setFormSeed(event.target.value)}
                  autoComplete="nickname"
                  placeholder="一位朋友"
                  className="mt-1.5 min-h-11 w-full rounded-[14px] border border-line-strong bg-canvas px-3.5 text-base text-ink placeholder:text-muted"
                />
                <p className="mt-1 text-xs leading-5 text-muted">1～20 字，留空会用“一位朋友”。</p>

                <div className="mt-4 flex items-end justify-between gap-2">
                  <label htmlFor="tree-wish" className="text-sm leading-6 font-medium text-ink">
                    一句短愿望
                  </label>
                  <span
                    id="tree-wish-count"
                    className={`text-xs leading-5 ${wishCount > TREE_WISH_MAX_LENGTH ? 'text-danger' : 'text-muted'}`}
                  >
                    {wishCount} / {TREE_WISH_MAX_LENGTH}
                  </span>
                </div>
                <textarea
                  id="tree-wish"
                  value={wish}
                  onChange={(event) => setWish(event.target.value)}
                  rows={3}
                  aria-describedby="tree-wish-count"
                  placeholder="比如：希望今年夏天能去看一次海。"
                  className="mt-1.5 w-full rounded-[16px] border border-line-strong bg-canvas px-3.5 py-2.5 text-base leading-7 text-ink placeholder:text-muted"
                />

                {submitError ? (
                  <p role="alert" className="mt-3 text-sm leading-7 text-danger">
                    {submitError}
                  </p>
                ) : null}
                {submitNotice ? (
                  <p
                    role="status"
                    className="mt-3 rounded-[14px] border border-line bg-paper-deep px-3.5 py-2.5 text-sm leading-7 text-ink"
                  >
                    {submitNotice}
                  </p>
                ) : null}
                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <button
                    type="submit"
                    disabled={submitting}
                    className={buttonClassName({ variant: 'primary', className: 'w-full sm:w-auto' })}
                  >
                    {submitting
                      ? '正在把愿望挂上树…'
                      : ownFruit
                        ? '保存修改'
                        : '挂上我的小荔枝'}
                  </button>
                  {ownFruit ? (
                    <Button
                      type="button"
                      variant="danger"
                      onClick={() => setDeleteOpen(true)}
                      disabled={submitting || deleting}
                    >
                      取下这一颗
                    </Button>
                  ) : null}
                </div>
              </form>
            )}

            <p className="mt-4 text-xs leading-6 text-muted">
              愿望会公开显示昵称和文字，请不要写密码、身份证号等敏感信息。一个人只能挂一颗；修改不会改变位置。
            </p>
          </section>
        </div>

        <section aria-labelledby="tree-wishes-title" className="mt-8">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="text-sm leading-6 font-medium text-leaf">树下的小纸条</p>
              <h2 id="tree-wishes-title" className="mt-1 font-display text-2xl font-semibold text-ink">
                大家的愿望
              </h2>
            </div>
            <p className="text-sm leading-7 text-muted">按小荔枝的位置从左到右排好，不会因为刷新换位置。</p>
          </div>

          {fetchState === 'loading' || fetchState === 'idle' ? (
            <p className="mt-4 rounded-card border border-line bg-paper p-5 text-sm leading-7 text-muted shadow-paper">
              正在翻看树下的纸条…
            </p>
          ) : fetchState === 'error' ? null : fruits.length === 0 ? (
            <div className="mt-4 rounded-card border border-line bg-paper p-5 shadow-paper sm:p-8">
              <h3 className="font-display text-2xl leading-snug font-semibold text-ink">
                树上还没有愿望。
              </h3>
              <p className="mt-2 text-sm leading-7 text-muted">
                第一颗小荔枝可以先从你开始。写一句短短的话，给它留个位置。
              </p>
            </div>
          ) : (
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {[...fruits]
                .sort((left, right) => left.slot - right.slot)
                .map((fruit) => (
                  <article
                    key={fruit.id}
                    className={`rounded-[18px] border bg-paper p-4 shadow-paper transition-colors ${
                      selectedFruitId === fruit.id ? 'border-lychee' : 'border-line'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span
                        aria-hidden="true"
                        className="inline-flex h-7 min-w-7 items-center justify-center rounded-tag bg-lychee-soft px-1.5 font-display text-xs text-ink"
                      >
                        {fruit.slot}
                      </span>
                      <p className="text-sm leading-6 font-medium text-ink">
                        {fruit.nickname_snapshot}
                      </p>
                    </div>
                    <p className="mt-2 text-[1.02rem] leading-8 break-words whitespace-pre-wrap text-ink">
                      {fruit.wish}
                    </p>
                  </article>
                ))}
            </div>
          )}
        </section>

        <Dialog
          open={deleteOpen}
          onClose={() => {
            if (!deleting) setDeleteOpen(false)
          }}
          title="取下这棵小荔枝？"
          description="这一颗会从公开树上消失，位置空出来，不能恢复。你的匿名身份还在，之后可以重新挂一颗新的。"
          size="compact"
          footer={
            <>
              <Button
                type="button"
                variant="secondary"
                disabled={deleting}
                onClick={() => setDeleteOpen(false)}
              >
                先留着
              </Button>
              <Button
                type="button"
                variant="danger"
                loading={deleting}
                onClick={() => void deleteFruit()}
              >
                确认取下
              </Button>
            </>
          }
        >
          <p className="text-sm leading-7 text-muted">
            如果只是被别人看到了不开心，也可以先改一改愿望。
          </p>
        </Dialog>
      </div>
    </div>
  )
}
