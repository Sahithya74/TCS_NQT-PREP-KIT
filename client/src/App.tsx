import { lazy, Suspense, useEffect, type ComponentType, type ReactNode } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { AppShell } from './components/layout/AppShell'
import Dashboard from './pages/Dashboard'
import Landing from './pages/Landing'
import Learn from './pages/Learn'
import NotFound from './pages/NotFound'
import { Spinner } from './components/ui/States'
import { applyTheme, useTheme } from './store/theme'

// Only the first screens (landing, dashboard, learn) ship in the main bundle.
// Every other page is its own chunk, so a first visit downloads as little as possible.
const named = <K extends string>(load: () => Promise<Record<K, ComponentType>>, name: K) =>
  lazy(() => load().then((m) => ({ default: m[name] })))

const Login = named(() => import('./pages/Auth'), 'Login')
const Signup = named(() => import('./pages/Auth'), 'Signup')
const ForgotPassword = named(() => import('./pages/Auth'), 'ForgotPassword')
const SubjectPage = lazy(() => import('./pages/SubjectPage'))
const TopicPage = lazy(() => import('./pages/TopicPage'))
const LessonPage = lazy(() => import('./pages/LessonPage'))
const PracticePage = lazy(() => import('./pages/PracticePage'))
const TestCentre = lazy(() => import('./pages/TestCentre'))
const TestRunner = lazy(() => import('./pages/TestRunner'))
const TestResult = lazy(() => import('./pages/TestResult'))
const CodingLab = lazy(() => import('./pages/CodingLab'))
// Monaco is large, so the editor page is loaded only when needed.
const CodingProblem = lazy(() => import('./pages/CodingProblem'))
const Flashcards = lazy(() => import('./pages/Flashcards'))
const Revision = lazy(() => import('./pages/Revision'))
const RevisionNotes = named(() => import('./pages/Revision'), 'RevisionNotes')
// Recharts is only needed on the analytics page.
const Analytics = lazy(() => import('./pages/Analytics'))
const Profile = lazy(() => import('./pages/Profile'))
// The admin CMS is only for admins, so students never download it.
const AdminLayout = lazy(() => import('./pages/admin/AdminLayout'))
const AdminOverview = lazy(() => import('./pages/admin/Overview'))
const AdminSyllabus = lazy(() => import('./pages/admin/Syllabus'))
const AdminLessons = lazy(() => import('./pages/admin/Lessons'))
const AdminQuestions = lazy(() => import('./pages/admin/Questions'))
const AdminMockTemplate = lazy(() => import('./pages/admin/MockTemplate'))
const AdminStudents = lazy(() => import('./pages/admin/Students'))

const page = (el: ReactNode, label?: string) => <Suspense fallback={<Spinner label={label} />}>{el}</Suspense>

export default function App() {
  const theme = useTheme((s) => s.theme)
  useEffect(() => applyTheme(theme), [theme])

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={page(<Login />)} />
        <Route path="/signup" element={page(<Signup />)} />
        <Route path="/forgot-password" element={page(<ForgotPassword />)} />
        <Route element={<AppShell />}>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/learn" element={<Learn />} />
          <Route path="/learn/:subject" element={page(<SubjectPage />)} />
          <Route path="/learn/:subject/:topic" element={page(<TopicPage />)} />
          <Route path="/lesson/:id" element={page(<LessonPage />)} />
          <Route path="/practice/:subject/:topic" element={page(<PracticePage key="topic" />)} />
          <Route path="/tests" element={page(<TestCentre />)} />
          <Route path="/tests/run" element={page(<TestRunner />)} />
          <Route path="/tests/result" element={page(<TestResult />)} />
          <Route path="/tests/result/:id" element={page(<TestResult />)} />
          <Route path="/coding" element={page(<CodingLab />)} />
          <Route path="/coding/:slug" element={page(<CodingProblem />, 'Loading editor…')} />
          <Route path="/flashcards" element={page(<Flashcards />)} />
          <Route path="/revision" element={page(<Revision />)} />
          <Route path="/revision/notes" element={page(<RevisionNotes />)} />
          <Route path="/revision/mistakes" element={page(<PracticePage key="mistakes" source="mistakes" />)} />
          <Route path="/revision/bookmarks" element={page(<PracticePage key="bookmarks" source="bookmarks" />)} />
          <Route path="/analytics" element={page(<Analytics />, 'Loading charts…')} />
          <Route path="/profile" element={page(<Profile />)} />
          <Route path="/admin" element={page(<AdminLayout />)}>
            <Route index element={page(<AdminOverview />)} />
            <Route path="syllabus" element={page(<AdminSyllabus />)} />
            <Route path="lessons" element={page(<AdminLessons />)} />
            <Route path="questions" element={page(<AdminQuestions />)} />
            <Route path="mock" element={page(<AdminMockTemplate />)} />
            <Route path="students" element={page(<AdminStudents />)} />
          </Route>
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
