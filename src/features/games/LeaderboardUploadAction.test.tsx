import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { LeaderboardUploadAction, gameLeaderboardHref } from './GamesShared'

const hoisted = vi.hoisted(() => ({
  backendReady: true,
  rpc: vi.fn(),
  ensureAnonymousSession: vi.fn(),
  describeBackendError: vi.fn((error: unknown) =>
    typeof error === 'object' && error && 'message' in error ? String(error.message) : '小屋榜暂时连不上，请稍后再试。',
  ),
  session: { auth: {} },
}))

vi.mock('../../lib/supabase', () => ({
  get isBackendConfigured() {
    return hoisted.backendReady
  },
  ensureAnonymousSession: hoisted.ensureAnonymousSession,
  describeBackendError: hoisted.describeBackendError,
}))
vi.mock('../../lib/useSupabaseSession', () => ({
  useSupabaseSession: () => ({ supabase: { rpc: hoisted.rpc } }),
}))

const success = (overrides: Record<string, unknown> = {}) => ({
  updated: true,
  hidden: false,
  display_name: '小满',
  score: 128,
  max_combo: 7,
  moves: null,
  duration_ms: null,
  achieved_at: '2026-12-20T00:00:00.000Z',
  rank: 2,
  ...overrides,
})

function renderAction(gameKey: 'catch' | 'memory' | 'lanterns', difficulty: 'speed5' | 'standard' | '4x4', candidate: Record<string, number>) {
  return render(
    <MemoryRouter>
      <LeaderboardUploadAction gameKey={gameKey} difficulty={difficulty} candidate={candidate} />
    </MemoryRouter>,
  )
}

beforeEach(() => {
  hoisted.backendReady = true
  hoisted.rpc.mockReset()
  hoisted.ensureAnonymousSession.mockReset()
  hoisted.ensureAnonymousSession.mockResolvedValue({ data: { user: { id: 'test-user' } }, error: null })
  hoisted.describeBackendError.mockClear()
  localStorage.clear()
})
afterEach(() => {
  localStorage.clear()
})

describe('结算卡内的 LeaderboardUploadAction', () => {
  it.each([
    ['catch', 'speed5', { score: 128, maxCombo: 7 }, '128 分 · 最高连击 7', '接住一篮小甜 · 飞快'],
    ['memory', 'standard', { moves: 12, durationMs: 65000 }, '12 步', '翻翻记忆抽屉'],
    ['lanterns', '4x4', { moves: 9, durationMs: 70000 }, '9 步', '点亮萤火灯 · 长廊 4×4'],
  ] as const)('%s：主按钮文字标明本机最好成绩；点击只开弹窗不发 RPC，确认才带正确 game/difficulty 提交一次', async (gameKey, difficulty, candidate, summaryPart, boardPart) => {
    const user = userEvent.setup()
    hoisted.rpc.mockResolvedValue({ data: success({ score: gameKey === 'catch' ? 128 : null, max_combo: gameKey === 'catch' ? 7 : null, moves: gameKey === 'catch' ? null : candidate.moves, duration_ms: gameKey === 'catch' ? null : candidate.durationMs }), error: null })
    renderAction(gameKey, difficulty, candidate)
    const trigger = screen.getByRole('button', { name: new RegExp(`上传我的最好成绩.*${summaryPart}`) })
    expect(trigger).toHaveAttribute('aria-haspopup', 'dialog')
    await user.click(trigger)
    expect(screen.getByRole('dialog', { name: '把这份成绩放上小屋榜' })).toBeInTheDocument()
    expect(screen.getByText(new RegExp(boardPart))).toBeInTheDocument()
    expect(hoisted.rpc).not.toHaveBeenCalled()
    expect(document.querySelectorAll('form')).toHaveLength(1)
    const nameInput = screen.getByLabelText(/公开昵称/)
    await user.type(nameInput, '小满')
    await user.click(screen.getByRole('button', { name: '确认上传' }))
    await waitFor(() => expect(hoisted.rpc).toHaveBeenCalledTimes(1))
    const args = hoisted.rpc.mock.calls[0]?.[1]
    expect(hoisted.rpc.mock.calls[0]?.[0]).toBe('submit_game_score')
    expect(args).toMatchObject({ p_game_key: gameKey, p_difficulty: difficulty, p_display_name: '小满' })
    if (gameKey === 'catch') expect(args).toMatchObject({ p_score: 128, p_max_combo: 7, p_moves: null, p_duration_ms: null })
    else expect(args).toMatchObject({ p_score: null, p_max_combo: null, p_moves: candidate.moves, p_duration_ms: candidate.durationMs })
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    const status = await screen.findByRole('status')
    expect(status).toHaveTextContent('已经放上小屋榜')
    expect(status).toHaveTextContent('小满')
    expect(screen.getByRole('link', { name: '看看小屋榜' })).toHaveAttribute('href', gameLeaderboardHref(gameKey, difficulty))
  })

  it('上传中禁用并显示“正在上传…”，快速重复点击不会重复调用 RPC', async () => {
    const user = userEvent.setup()
    let resolveRpc: (value: unknown) => void = () => {}
    hoisted.rpc.mockReturnValue(new Promise((resolve) => { resolveRpc = resolve }))
    renderAction('catch', 'speed5', { score: 42, maxCombo: 3 })
    await user.click(screen.getByRole('button', { name: /上传我的最好成绩/ }))
    await user.type(screen.getByLabelText(/公开昵称/), '小满')
    const confirm = screen.getByRole('button', { name: '确认上传' })
    await user.click(confirm)
    expect(screen.getByRole('button', { name: '正在上传…' })).toBeDisabled()
    await user.click(screen.getByRole('button', { name: '正在上传…' }))
    expect(hoisted.rpc).toHaveBeenCalledTimes(1)
    resolveRpc({ data: success({ updated: false, score: 99, max_combo: 8, display_name: '小满' }), error: null })
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(/没有超过你在小屋榜上的最好成绩/))
    expect(screen.getByRole('status')).toHaveTextContent(/99 分 · 最高连击 8/)
  })

  it('失败时保留本机记录与错误，关闭后结算区仍可见并可再打开重试', async () => {
    const user = userEvent.setup()
    localStorage.setItem('xlz-house:game-bests', '{"version":2,"marker":"keep"}')
    hoisted.rpc.mockResolvedValue({ data: null, error: { message: '网络开小差了' } })
    renderAction('memory', 'standard', { moves: 16, durationMs: 90000 })
    await user.click(screen.getByRole('button', { name: /上传我的最好成绩/ }))
    await user.type(screen.getByLabelText(/公开昵称/), '小满')
    await user.click(screen.getByRole('button', { name: '确认上传' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/没有上传成功：网络开小差了/)
    expect(screen.getByRole('alert')).toHaveTextContent(/本机记录还在/)
    expect(localStorage.getItem('xlz-house:game-bests')).toBe('{"version":2,"marker":"keep"}')
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: /上传我的最好成绩/ })).toHaveFocus()
    expect(screen.getByRole('alert')).toHaveTextContent(/没有上传成功/)
  })

  it('弹窗打开后焦点进入；Esc 关闭并把焦点还给触发按钮', async () => {
    const user = userEvent.setup()
    renderAction('lanterns', '4x4', { moves: 9, durationMs: 70000 })
    const trigger = screen.getByRole('button', { name: /上传我的最好成绩/ })
    await user.click(trigger)
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '取消上传并关闭弹窗' })).toHaveFocus()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(trigger).toHaveFocus()
  })

  it('后端未配置时显示本机成绩已保存的提示，不出现假上传按钮或表单', () => {
    hoisted.backendReady = false
    renderAction('catch', 'speed5', { score: 42, maxCombo: 3 })
    expect(screen.queryByRole('button', { name: /上传我的最好成绩/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByText(/本机最好成绩已经保存/)).toBeInTheDocument()
  })
})
