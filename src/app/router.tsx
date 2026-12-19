import { lazy, Suspense, type ReactNode } from 'react'
import { Route, Routes } from 'react-router-dom'
import { AppShell } from '../components/layout/AppShell'
import { placeholderPages } from '../content/placeholders'
import { BoxPage } from '../features/box/BoxPage'
import { HomePage } from '../features/home/HomePage'
import { MoodPage } from '../features/mood/MoodPage'
import { QuietPage } from '../features/quiet/QuietPage'
import { ComingSoonPage } from '../pages/ComingSoonPage'
import { NotFoundPage } from '../pages/NotFoundPage'

const LettersPage = lazy(() =>
  import('../features/letters/LettersPage').then((module) => ({ default: module.LettersPage })),
)
const NewLetterPage = lazy(() =>
  import('../features/letters/NewLetterPage').then((module) => ({ default: module.NewLetterPage })),
)
const LetterDetailPage = lazy(() =>
  import('../features/letters/LetterDetailPage').then((module) => ({
    default: module.LetterDetailPage,
  })),
)
const TodayTopicPage = lazy(() =>
  import('../features/wall/TodayTopicPage').then((module) => ({
    default: module.TodayTopicPage,
  })),
)
const WallPage = lazy(() =>
  import('../features/wall/WallPage').then((module) => ({ default: module.WallPage })),
)
const PostcardsPage = lazy(() =>
  import('../features/postcards/PostcardsPage').then((module) => ({
    default: module.PostcardsPage,
  })),
)
const TreePage = lazy(() =>
  import('../features/tree/TreePage').then((module) => ({ default: module.TreePage })),
)
const MyCapsulesPage = lazy(() =>
  import('../features/capsules/CapsulesPages').then((module) => ({
    default: module.MyCapsulesPage,
  })),
)
const NewCapsulePage = lazy(() =>
  import('../features/capsules/CapsulesPages').then((module) => ({
    default: module.NewCapsulePage,
  })),
)
const CapsuleDetailPage = lazy(() =>
  import('../features/capsules/CapsulesPages').then((module) => ({
    default: module.CapsuleDetailPage,
  })),
)
const SoundsPage = lazy(() =>
  import('../features/sounds/SoundsPage').then((module) => ({ default: module.SoundsPage })),
)
const VisitCardPage = lazy(() =>
  import('../features/card/VisitCardPage').then((module) => ({
    default: module.VisitCardPage,
  })),
)
const GamesHomePage = lazy(() =>
  import('../features/games/GamesHomePage').then((module) => ({
    default: module.GamesHomePage,
  })),
)
const CatchGamePage = lazy(() =>
  import('../features/games/CatchGamePage').then((module) => ({
    default: module.CatchGamePage,
  })),
)
const MemoryGamePage = lazy(() =>
  import('../features/games/MemoryGamePage').then((module) => ({
    default: module.MemoryGamePage,
  })),
)
const LanternsGamePage = lazy(() =>
  import('../features/games/LanternsGamePage').then((module) => ({
    default: module.LanternsGamePage,
  })),
)
const GamesLeaderboardPage = lazy(() =>
  import('../features/games/GamesLeaderboardPage').then((module) => ({
    default: module.GamesLeaderboardPage,
  })),
)
const AdminLoginPage = lazy(() =>
  import('../features/admin/AdminPages').then((module) => ({ default: module.AdminLoginPage })),
)
const AdminHomePage = lazy(() =>
  import('../features/admin/AdminPages').then((module) => ({ default: module.AdminHomePage })),
)
const AdminInboxPage = lazy(() =>
  import('../features/admin/AdminPages').then((module) => ({ default: module.AdminInboxPage })),
)
const AdminWallPage = lazy(() =>
  import('../features/admin/AdminWallPage').then((module) => ({
    default: module.AdminWallPage,
  })),
)
const AdminTreePage = lazy(() =>
  import('../features/admin/AdminStage6Pages').then((module) => ({
    default: module.AdminTreePage,
  })),
)
const AdminCapsulesPage = lazy(() =>
  import('../features/admin/AdminStage6Pages').then((module) => ({
    default: module.AdminCapsulesPage,
  })),
)
const AdminContentPage = lazy(() =>
  import('../features/admin/AdminContentPage').then((module) => ({
    default: module.AdminContentPage,
  })),
)
const AdminGamesPage = lazy(() =>
  import('../features/admin/AdminGamesPage').then((module) => ({
    default: module.AdminGamesPage,
  })),
)
const AboutPage = lazy(() =>
  import('../features/about/AboutPage').then((module) => ({
    default: module.AboutPage,
  })),
)

function LazyRoute({ children }: { children: ReactNode }) {
  return (
    <Suspense
      fallback={
        <div className="page-shell pt-8 pb-16">
          <p role="status" className="text-sm leading-7 text-muted">
            正在打开这间屋子…
          </p>
        </div>
      }
    >
      {children}
    </Suspense>
  )
}

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route index element={<HomePage />} />
        <Route path="mood" element={<MoodPage />} />
        <Route path="quiet" element={<QuietPage />} />
        <Route path="box" element={<BoxPage />} />
        <Route
          path="letters"
          element={
            <LazyRoute>
              <LettersPage />
            </LazyRoute>
          }
        />
        <Route
          path="letters/new"
          element={
            <LazyRoute>
              <NewLetterPage />
            </LazyRoute>
          }
        />
        <Route
          path="letters/:id"
          element={
            <LazyRoute>
              <LetterDetailPage />
            </LazyRoute>
          }
        />
        <Route
          path="topics"
          element={
            <LazyRoute>
              <TodayTopicPage />
            </LazyRoute>
          }
        />
        <Route
          path="wall"
          element={
            <LazyRoute>
              <WallPage />
            </LazyRoute>
          }
        />
        <Route
          path="postcards"
          element={
            <LazyRoute>
              <PostcardsPage />
            </LazyRoute>
          }
        />
        <Route
          path="tree"
          element={
            <LazyRoute>
              <TreePage />
            </LazyRoute>
          }
        />
        <Route
          path="capsules"
          element={
            <LazyRoute>
              <MyCapsulesPage />
            </LazyRoute>
          }
        />
        <Route
          path="capsules/new"
          element={
            <LazyRoute>
              <NewCapsulePage />
            </LazyRoute>
          }
        />
        <Route
          path="capsules/:id"
          element={
            <LazyRoute>
              <CapsuleDetailPage />
            </LazyRoute>
          }
        />
        <Route
          path="sounds"
          element={
            <LazyRoute>
              <SoundsPage />
            </LazyRoute>
          }
        />
        <Route
          path="card"
          element={
            <LazyRoute>
              <VisitCardPage />
            </LazyRoute>
          }
        />
        <Route
          path="games"
          element={
            <LazyRoute>
              <GamesHomePage />
            </LazyRoute>
          }
        />
        <Route
          path="games/catch"
          element={
            <LazyRoute>
              <CatchGamePage />
            </LazyRoute>
          }
        />
        <Route
          path="games/memory"
          element={
            <LazyRoute>
              <MemoryGamePage />
            </LazyRoute>
          }
        />
        <Route
          path="games/lanterns"
          element={
            <LazyRoute>
              <LanternsGamePage />
            </LazyRoute>
          }
        />
        <Route
          path="games/leaderboard"
          element={
            <LazyRoute>
              <GamesLeaderboardPage />
            </LazyRoute>
          }
        />
        <Route
          path="about"
          element={
            <LazyRoute>
              <AboutPage />
            </LazyRoute>
          }
        />
        <Route
          path="admin/login"
          element={
            <LazyRoute>
              <AdminLoginPage />
            </LazyRoute>
          }
        />
        <Route
          path="admin"
          element={
            <LazyRoute>
              <AdminHomePage />
            </LazyRoute>
          }
        />
        <Route
          path="admin/inbox"
          element={
            <LazyRoute>
              <AdminInboxPage />
            </LazyRoute>
          }
        />
        <Route
          path="admin/wall"
          element={
            <LazyRoute>
              <AdminWallPage />
            </LazyRoute>
          }
        />
        <Route
          path="admin/tree"
          element={
            <LazyRoute>
              <AdminTreePage />
            </LazyRoute>
          }
        />
        <Route
          path="admin/capsules"
          element={
            <LazyRoute>
              <AdminCapsulesPage />
            </LazyRoute>
          }
        />
        <Route
          path="admin/content"
          element={
            <LazyRoute>
              <AdminContentPage />
            </LazyRoute>
          }
        />
        <Route
          path="admin/games"
          element={
            <LazyRoute>
              <AdminGamesPage />
            </LazyRoute>
          }
        />
        {placeholderPages.map((page) => (
          <Route
            key={page.path}
            path={page.path.replace(/^\//, '')}
            element={<ComingSoonPage page={page} />}
          />
        ))}
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  )
}
