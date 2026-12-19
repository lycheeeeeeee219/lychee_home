import { describe, expect, it, vi } from 'vitest'
import {
  emptyVisitorMemory,
  getBrowserStorage,
  isValidNickname,
  MAX_NICKNAME_LENGTH,
  normalizeNickname,
  readVisitorMemory,
  VISITOR_SCHEMA_VERSION,
  VISITOR_STORAGE_KEY,
  writeVisitorMemory,
  type VisitorMemory,
} from './storage'

function writeRaw(storage: Storage, value: string) {
  storage.setItem(VISITOR_STORAGE_KEY, value)
}

function storageWithFailure<K extends keyof Storage>(key: K): Storage {
  const methods: Storage = {
    get length() {
      return 0
    },
    clear: vi.fn(),
    getItem: vi.fn(() => null),
    key: vi.fn(() => null),
    removeItem: vi.fn(),
    setItem: vi.fn(),
  }

  methods[key] = vi.fn(() => {
    throw new Error('storage unavailable')
  }) as never

  return methods
}

describe('local visitor memory', () => {
  it('没有记录、没有 storage 或读取失败时返回空状态', () => {
    expect(readVisitorMemory(window.localStorage)).toEqual(emptyVisitorMemory())
    expect(readVisitorMemory(null)).toEqual(emptyVisitorMemory())
    expect(readVisitorMemory(storageWithFailure('getItem'))).toEqual(emptyVisitorMemory())
  })

  it('能记住称呼并保留版本号', () => {
    const memory: VisitorMemory = { nickname: '小满', nicknameSkipped: false }

    expect(writeVisitorMemory(memory, window.localStorage)).toBe(true)
    expect(readVisitorMemory(window.localStorage)).toEqual(memory)

    const stored = JSON.parse(
      window.localStorage.getItem(VISITOR_STORAGE_KEY) ?? '{}',
    ) as Record<string, unknown>
    expect(stored.version).toBe(VISITOR_SCHEMA_VERSION)
  })

  it('能记住“先跳过”，重新填写称呼后会清掉跳过状态', () => {
    writeVisitorMemory({ nickname: null, nicknameSkipped: true }, window.localStorage)
    expect(readVisitorMemory(window.localStorage)).toEqual({
      nickname: null,
      nicknameSkipped: true,
    })

    writeVisitorMemory({ nickname: '阿青', nicknameSkipped: false }, window.localStorage)
    expect(readVisitorMemory(window.localStorage)).toEqual({
      nickname: '阿青',
      nicknameSkipped: false,
    })
  })

  it('损坏、旧版本或字段类型不对的数据都不会让页面崩掉', () => {
    writeRaw(window.localStorage, '{不是 json')
    expect(readVisitorMemory(window.localStorage)).toEqual(emptyVisitorMemory())

    writeRaw(window.localStorage, JSON.stringify({ version: 0, nickname: '旧称呼' }))
    expect(readVisitorMemory(window.localStorage)).toEqual(emptyVisitorMemory())

    writeRaw(
      window.localStorage,
      JSON.stringify({ version: VISITOR_SCHEMA_VERSION, nickname: 42, nicknameSkipped: 'yes' }),
    )
    expect(readVisitorMemory(window.localStorage)).toEqual(emptyVisitorMemory())
  })

  it('忽略超长称呼，并把保存的称呼整理成干净文本', () => {
    writeRaw(
      window.localStorage,
      JSON.stringify({
        version: VISITOR_SCHEMA_VERSION,
        nickname: '很长'.repeat(MAX_NICKNAME_LENGTH),
        nicknameSkipped: true,
      }),
    )
    expect(readVisitorMemory(window.localStorage)).toEqual(emptyVisitorMemory())

    writeRaw(
      window.localStorage,
      JSON.stringify({
        version: VISITOR_SCHEMA_VERSION,
        nickname: '  小   满  ',
        nicknameSkipped: true,
      }),
    )
    expect(readVisitorMemory(window.localStorage)).toEqual({
      nickname: '小 满',
      nicknameSkipped: false,
    })
  })

  it('写入失败时返回 false，不把失败当成保存成功', () => {
    expect(
      writeVisitorMemory(
        { nickname: '小满', nicknameSkipped: false },
        storageWithFailure('setItem'),
      ),
    ).toBe(false)
  })

  it('称呼整理与长度校验', () => {
    expect(normalizeNickname('  小   满  ')).toBe('小 满')
    expect(normalizeNickname('   ')).toBe('')
    expect(isValidNickname('   ')).toBe(false)
    expect(isValidNickname('小满')).toBe(true)
    expect(isValidNickname('满'.repeat(MAX_NICKNAME_LENGTH))).toBe(true)
    expect(isValidNickname('满'.repeat(MAX_NICKNAME_LENGTH + 1))).toBe(false)
  })

  it('在浏览器里取得 localStorage', () => {
    expect(getBrowserStorage()).toBe(window.localStorage)
  })
})
