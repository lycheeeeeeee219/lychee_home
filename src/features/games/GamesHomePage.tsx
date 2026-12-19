import { useState } from 'react'
import { Link } from 'react-router-dom'
import { BookhouseBackLink } from '../../components/layout/BookhouseBackLink'
import { Button, buttonClassName, Dialog } from '../../components/ui'
import { catchSpeedLevels, gameConfigs, lanternDifficultyConfig, type GameKey } from '../../content/games'
import { clearGameBests, readCatchSpeed, readGameBests, type GameBests } from '../../lib/games'
import { formatDuration } from '../../lib/leaderboard'
import { usePageTitle } from '../../lib/usePageTitle'
import { gameLeaderboardHref } from './GamesShared'

const toneFrame: Record<GameKey, string> = {
  catch: 'from-[#f7d7bf] via-[#f9e8cf] to-[#e8b4a2]',
  memory: 'from-[#dbe7cb] via-[#f1e5c4] to-[#e3c9a5]',
  lanterns: 'from-[#263b57] via-[#3d4d5d] to-[#c99c5d]',
}

function GameStandArt({ gameKey }: { gameKey: GameKey }) {
  return (
    <svg viewBox="0 0 260 150" className="h-auto w-full" role="img" aria-label={
      gameKey === 'catch' ? '夕阳下的荔枝树和小篮子' : gameKey === 'memory' ? '摊开的记忆卡片和几本小书' : '夏夜里亮起的一排暖黄小灯'
    }>
      {gameKey === 'catch' ? (
        <>
          <rect width="260" height="150" rx="20" fill="#f8dfc0" />
          <circle cx="208" cy="36" r="22" fill="#f4bd69" />
          <path d="M0 128c48-17 88-19 130-2 44-20 83-17 130 2v22H0z" fill="#8faa76" />
          <path d="M53 137V78m0 19 25-22m-25 31 27-16" stroke="#87614a" strokeWidth="7" strokeLinecap="round" fill="none" />
          <circle cx="47" cy="63" r="28" fill="#6d9865" /><circle cx="77" cy="55" r="27" fill="#7fa86e" />
          <circle cx="42" cy="66" r="5" fill="#cf5e63" /><circle cx="74" cy="47" r="5" fill="#cf5e63" />
          <g><circle cx="130" cy="62" r="10" fill="#d26367" /><circle cx="177" cy="93" r="11" fill="#d26367" /><circle cx="147" cy="110" r="9" fill="#e8b147" /><path d="M104 127q34 27 85 0l-12 17q-31 17-62 0z" fill="#8b634c" /></g>
        </>
      ) : gameKey === 'memory' ? (
        <>
          <rect width="260" height="150" rx="20" fill="#e1e9d2" />
          <rect x="29" y="82" width="63" height="48" rx="9" fill="#7da277" transform="rotate(-8 60 106)" />
          <rect x="125" y="22" width="63" height="92" rx="12" fill="#a9c497" />
          <rect x="139" y="39" width="35" height="57" rx="8" fill="#f6efd6" /><circle cx="156" cy="69" r="11" fill="#d66b68" />
          <rect x="178" y="76" width="61" height="50" rx="10" fill="#d6b18c" transform="rotate(7 208 101)" />
          <circle cx="211" cy="103" r="14" fill="#f6efd6" /><text x="206" y="109" fontSize="17" fill="#58735a" textAnchor="middle">记</text>
          <path d="M88 26l8 11m54 97 8 11m65-22 10 8" stroke="#92a17d" strokeWidth="3" strokeLinecap="round" />
        </>
      ) : (
        <>
          <rect width="260" height="150" rx="20" fill="#283a55" />
          <circle cx="214" cy="34" r="21" fill="#f7e3af" /><circle cx="222" cy="28" r="20" fill="#283a55" />
          <path d="M0 126c49-22 84-23 131-4 41-18 80-19 129-5v33H0z" fill="#1d2d43" />
          {[92, 120, 148, 176].map((x, index) => (
            <g key={x}><circle cx={x} cy={74 - (index % 2) * 8} r="24" fill="#f0bf68" opacity="0.14" /><rect x={x - 12} y={56 - (index % 2) * 8} width="24" height="32" rx="8" fill="#efad5d" /><rect x={x - 12} y={56 - (index % 2) * 8} width="24" height="6" rx="3" fill="#ad7541" /></g>
          ))}
          <circle cx="46" cy="42" r="2" fill="#fff1c5" /><circle cx="85" cy="32" r="1.7" fill="#fff1c5" /><circle cx="201" cy="63" r="2" fill="#fff1c5" /><circle cx="162" cy="28" r="1.5" fill="#fff1c5" />
        </>
      )}
    </svg>
  )
}

function localBestLine(key: GameKey, bests: GameBests): string {
  if (key === 'catch') {
    const parts = catchSpeedLevels
      .map((speed) => bests.catch[speed.key] ? `${speed.name} ${bests.catch[speed.key]!.score} 分` : null)
      .filter(Boolean)
    return parts.length > 0 ? parts.join(' · ') : '本机还没有记录'
  }
  if (key === 'memory') return bests.memory ? `${bests.memory.moves} 步 · ${formatDuration(bests.memory.durationMs)}` : '本机还没有记录'
  const parts = lanternDifficultyConfig
    .map((level) => bests.lanterns[level.key] ? `${level.place} ${bests.lanterns[level.key]!.moves} 步` : null)
    .filter(Boolean)
  return parts.length > 0 ? parts.join(' · ') : '本机还没有记录'
}

export function GamesHomePage() {
  usePageTitle('游戏角')
  const [bests, setBests] = useState<GameBests>(() => readGameBests())
  const [clearOpen, setClearOpen] = useState(false)
  const [notice, setNotice] = useState('')

  function confirmClear() {
    clearGameBests()
    setBests(readGameBests())
    setClearOpen(false)
    setNotice('本机游戏记录已清空。已经公开的小屋榜成绩不会自动撤回；如果要撤回，请到小屋榜对应榜单操作。心情、测验、盲盒等其他本机数据没有被碰。')
  }

  return (
    <div className="page-shell pt-5 pb-16 sm:pt-7 sm:pb-20 lg:pt-8 lg:pb-24">
      <div className="mx-auto max-w-[68rem]">
        <BookhouseBackLink />
        <header className="mt-3 sm:mt-4">
          <p className="text-sm leading-6 font-medium text-leaf">书屋里的游戏角</p>
          <h1 className="mt-2 font-display text-[clamp(2rem,7.5vw,3rem)] leading-[1.2] font-semibold text-ink">游戏角</h1>
          <p className="mt-4 max-w-3xl text-[1.02rem] leading-8 text-muted">
            三个一两分钟就能玩一局的小游戏：练反应、练记忆、练逻辑。游戏不联网也能玩，本机最佳记录只留在当前设备。愿意的话，完成后可以把最好的一份成绩自愿放上公开的小屋榜，让朋友之间看看彼此的小进步。
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Link to="/games/leaderboard" className={buttonClassName({ variant: 'secondary' })}>看看小屋榜</Link>
            <span className="self-center text-xs leading-6 text-muted">公开榜所有访客都能看；不上传也完全没关系。</span>
          </div>
        </header>

        {notice ? (
          <p role="status" className="mt-5 rounded-[16px] border border-line bg-paper-deep px-4 py-3 text-sm leading-7 text-ink">{notice}</p>
        ) : null}

        <section aria-label="三个小游戏展台" className="mt-7 grid gap-6 lg:grid-cols-3">
          {gameConfigs.map((game, index) => {
            const boardHref = game.key === 'catch'
              ? gameLeaderboardHref('catch', readCatchSpeed())
              : game.key === 'lanterns'
                ? gameLeaderboardHref('lanterns', '3x3')
                : gameLeaderboardHref(game.key, 'standard')
            return (
              <article key={game.key} className={`flex flex-col overflow-hidden rounded-card border border-line bg-paper shadow-paper ${index === 1 ? 'lg:mt-5' : ''}`}>
                <div className={`bg-gradient-to-br p-4 ${toneFrame[game.key]}`}>
                  <GameStandArt gameKey={game.key} />
                </div>
                <div className="flex flex-1 flex-col p-5">
                  <p className="text-xs leading-5 font-medium text-leaf">{game.minutes}</p>
                  <h2 className="mt-1 font-display text-2xl leading-snug font-semibold text-ink">{game.title}</h2>
                  <p className="mt-2 text-sm leading-7 text-muted">{game.tagline}</p>
                  <div className="mt-4 rounded-[16px] bg-paper-deep px-3.5 py-2.5">
                    <p className="text-xs leading-5 font-medium text-muted">我的本机最佳记录（这台设备）</p>
                    <p className="mt-0.5 text-sm leading-6 font-medium text-ink">{localBestLine(game.key, bests)}</p>
                  </div>
                  <div className="mt-4 flex flex-wrap gap-2.5">
                    <Link to={`/games/${game.key}`} className={buttonClassName({ variant: 'primary', size: 'sm' })}>开始玩</Link>
                    <Link to={boardHref} className={buttonClassName({ variant: 'secondary', size: 'sm' })}>看看小屋榜</Link>
                  </div>
                </div>
              </article>
            )
          })}
        </section>

        <section aria-labelledby="games-records-title" className="mt-8 rounded-card border border-line bg-paper p-5 shadow-paper sm:p-7">
          <h2 id="games-records-title" className="font-display text-2xl font-semibold text-ink">我的本机游戏记录</h2>
          <p className="mt-2 max-w-3xl text-sm leading-7 text-muted">
            这里只保存三个游戏的最佳记录，不会碰心情、测验、盲盒和聊天。清空本机记录不会自动撤回已经公开的小屋榜成绩；需要时可先到对应榜单撤回，或清空后本机不再记得上传过什么。
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <Button type="button" variant="secondary" onClick={() => setClearOpen(true)}>清空我的游戏记录</Button>
            <Link to="/games/leaderboard" className="text-sm text-muted underline underline-offset-4">去小屋榜撤回已公开成绩</Link>
          </div>
        </section>

        <Dialog
          open={clearOpen}
          onClose={() => setClearOpen(false)}
          title="清空我的游戏记录？"
          description="只清空这台设备上的三个游戏最佳记录，不能恢复；不会动心情、测验、盲盒等其他本地数据。小屋榜上已经公开的成绩默认保留，不会自动撤回。"
          size="compact"
          footer={
            <>
              <Button type="button" variant="secondary" onClick={() => setClearOpen(false)}>先留着</Button>
              <Button type="button" variant="danger" onClick={confirmClear}>确认清空本机游戏记录</Button>
            </>
          }
        >
          <p className="text-sm leading-7 text-muted">如果也想让榜上不再显示你的成绩，请先去小屋榜对应榜单点“撤回我的这条成绩”。</p>
        </Dialog>
      </div>
    </div>
  )
}
