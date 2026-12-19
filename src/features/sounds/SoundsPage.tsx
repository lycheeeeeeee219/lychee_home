import { BookhouseBackLink } from '../../components/layout/BookhouseBackLink.tsx'
import { useEffect, useRef, useState } from 'react'
import { BackendUnavailable } from '../../components/backend/BackendUnavailable'
import { buttonClassName } from '../../components/ui'
import { getSupabaseClient, isBackendConfigured } from '../../lib/supabase'
import { DEFAULT_SOUND_COPY, readSoundCopy } from '../../lib/contentOverrides'
import {
  readSoundPreferences,
  writeSoundPreferences,
  type SoundPreferences,
} from '../../lib/sound'
import { usePageTitle } from '../../lib/usePageTitle'

interface RainEngine {
  context: AudioContext
  source: AudioBufferSourceNode
  gain: GainNode
}

function createRainEngine(): RainEngine {
  const AudioContextConstructor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!AudioContextConstructor) throw new Error('unsupported')
  const context = new AudioContextConstructor()
  const seconds = 4
  const buffer = context.createBuffer(1, context.sampleRate * seconds, context.sampleRate)
  const data = buffer.getChannelData(0)
  for (let index = 0; index < data.length; index += 1) {
    data[index] = Math.random() * 2 - 1
  }
  const source = context.createBufferSource()
  source.buffer = buffer
  source.loop = true
  const filter = context.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.value = 820
  const gain = context.createGain()
  gain.gain.value = 0
  source.connect(filter)
  filter.connect(gain)
  gain.connect(context.destination)
  source.start()
  return { context, source, gain }
}

export function SoundsPage() {
  usePageTitle('声音角落')
  const [preferences, setPreferences] = useState<SoundPreferences>(() => readSoundPreferences())
  const [playing, setPlaying] = useState(false)
  const [soundCopy, setSoundCopy] = useState(DEFAULT_SOUND_COPY)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const engineRef = useRef<RainEngine | null>(null)

  useEffect(() => {
    const supabase = getSupabaseClient()
    if (!supabase) return
    let active = true
    supabase
      .from('site_content_settings')
      .select('value')
      .eq('key', 'sound_hub')
      .maybeSingle()
      .then(({ data, error }) => {
        if (active && !error && data) setSoundCopy(readSoundCopy(data.value))
      })
    return () => {
      active = false
    }
  }, [])

  function remember(next: { volume: number; muted: boolean }) {
    setPreferences({ version: 1, ...next })
    writeSoundPreferences(next)
  }

  function applyVolume(volume: number) {
    const clean = Math.min(1, Math.max(0, volume))
    remember({ volume: clean, muted: preferences.muted })
    if (engineRef.current) {
      engineRef.current.gain.gain.setTargetAtTime(
        preferences.muted ? 0 : clean * 0.38,
        engineRef.current.context.currentTime,
        0.08,
      )
    }
  }

  function toggleMute() {
    const nextMuted = !preferences.muted
    remember({ volume: preferences.volume, muted: nextMuted })
    if (engineRef.current) {
      engineRef.current.gain.gain.setTargetAtTime(
        nextMuted ? 0 : preferences.volume * 0.38,
        engineRef.current.context.currentTime,
        0.08,
      )
    }
    setNotice(nextMuted ? '已经静音，偏好会记在这台设备上。' : '已经取消静音。')
  }

  function stopRain(message = '雨声已经停下。') {
    const engine = engineRef.current
    engineRef.current = null
    if (engine) {
      try {
        engine.gain.gain.setTargetAtTime(0, engine.context.currentTime, 0.05)
        engine.source.stop(engine.context.currentTime + 0.12)
        window.setTimeout(() => void engine.context.close(), 250)
      } catch {
        // 节点可能已被浏览器挂起或切页暂停，停不下来时也不让页面报错。
      }
    }
    setPlaying(false)
    setNotice(message)
  }

  async function startRain() {
    setError('')
    setNotice('')
    if (playing) return
    try {
      if (preferences.muted) remember({ volume: preferences.volume, muted: false })
      const engine = createRainEngine()
      engineRef.current = engine
      await engine.context.resume()
      engine.gain.gain.setTargetAtTime(preferences.volume * 0.38, engine.context.currentTime, 0.25)
      setPlaying(true)
      setNotice('小雨落在屋檐上了。它只在这次点击后响，切到别的标签页会自动暂停。')
    } catch {
      setError('这个浏览器暂时不能合成雨声，或者还没有允许播放声音。不是坏了，可以换个浏览器再试；这里不会自动响。')
    }
  }

  useEffect(() => {
    function handleVisibility() {
      if (document.hidden && engineRef.current) {
        stopRain('切到别的标签页时会自动暂停。回来后再点一次“听一会儿雨声”就好。')
      }
    }
    document.addEventListener('visibilitychange', handleVisibility)
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility)
      stopRain('')
    }
  }, [])

  if (!isBackendConfigured) {
    return (
      <BackendUnavailable
        eyebrow="声音角落"
        title="声音角落"
        description="这里会有一个需要你点击才响的雨声和主人声音展示位。没有音频素材时不会出现坏掉的播放器。"
      />
    )
  }

  return (
    <div className="page-shell pt-5 pb-16 sm:pt-7 sm:pb-20 lg:pt-8 lg:pb-24">
      <div className="mx-auto max-w-[52rem]">
        <BookhouseBackLink />
        <header className="mt-3 sm:mt-4">
          <p className="text-sm leading-6 font-medium text-leaf">声音角落</p>
          <h1 className="mt-2 font-display text-[clamp(2rem,7.5vw,3rem)] leading-[1.2] font-semibold text-ink">
            听一会儿雨，或者只是坐一会儿。
          </h1>
          <p className="mt-4 max-w-2xl text-[1.02rem] leading-8 text-muted">
            这里的声音不会自动响。下面的雨声由浏览器在本机合成，没有外部音频文件；点一下才开始，音量、静音偏好会记在这台设备上。
          </p>
        </header>

        <section aria-labelledby="sound-rain-title" className="mt-7 rounded-card border border-line bg-paper p-5 shadow-paper sm:p-8">
          <p className="text-sm leading-6 font-medium text-leaf">小荔枝的雨声</p>
          <h2 id="sound-rain-title" className="mt-1 font-display text-2xl font-semibold text-ink">
            {soundCopy.rainTitle}
          </h2>
          <p className="mt-2 text-sm leading-7 text-muted">
            {soundCopy.rainNote}
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button type="button" onClick={() => void startRain()} disabled={playing} className={buttonClassName({ variant: 'primary' })}>
              {playing ? '雨声正在轻轻落着' : '听一会儿雨声'}
            </button>
            <button type="button" onClick={() => stopRain()} disabled={!playing} className={buttonClassName({ variant: 'secondary' })}>
              暂停雨声
            </button>
            <button type="button" onClick={toggleMute} aria-pressed={preferences.muted} className={buttonClassName({ variant: 'secondary' })}>
              {preferences.muted ? '已静音 · 点此取消' : '静音'}
            </button>
          </div>
          <div className="mt-5">
            <label htmlFor="sound-volume" className="block text-sm leading-6 font-medium text-ink">
              音量：{Math.round(preferences.volume * 100)}%
            </label>
            <input
              id="sound-volume"
              type="range"
              min="0"
              max="100"
              step="1"
              value={Math.round(preferences.volume * 100)}
              onChange={(event) => applyVolume(Number(event.target.value) / 100)}
              className="mt-2 h-11 w-full max-w-sm accent-[var(--xlz-color-primary)]"
            />
          </div>
          <p role="status" className="mt-3 text-sm leading-7 text-ink">
            {notice || (preferences.muted ? '当前是静音偏好；点播放会取消静音。' : playing ? '雨声正在播放。' : '还没有开始播放。')}
          </p>
          {error ? (
            <p role="alert" className="mt-2 text-sm leading-7 text-danger">{error}</p>
          ) : null}
        </section>

        <section aria-label="小荔枝的声音展示位" className="mt-6 rounded-card border border-line bg-paper-deep p-5 shadow-paper sm:p-8">
          <p className="text-sm leading-6 font-medium text-leaf">留给小荔枝的位置</p>
          <h2 className="mt-1 font-display text-2xl font-semibold text-ink">{soundCopy.voiceTitle}</h2>
          <p className="mt-2 text-sm leading-8 text-muted">
            {soundCopy.voiceNote}
          </p>
        </section>

        <p className="mt-5 text-xs leading-6 text-muted">
          雨声完全在本机用 Web Audio 合成，不需要下载音频；浏览器不支持时会显示说明，不会自动播放或卡住页面。
        </p>
      </div>
    </div>
  )
}
