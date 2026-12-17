import { lazy, Suspense, useEffect, type ReactNode } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { AppShell } from './components/layout/AppShell'
import { ForgotPassword, Login, Signup } from './pages/Auth'
import CodingLab from './pages/CodingLab'
import Dashboard from './pages/Dashboard'
import Flashcards from './pages/Flashcards'
import Revision, { RevisionNotes } from './pages/Revision'
import Landing from './pages/Landing'
import PracticePage from './pages/PracticePage'
import TestCentre from './pages/TestCentre'
import TestResult from './pages/TestResult'
import TestRunner from './pages/TestRunner'
import LessonPage from './pages/LessonPage'
import Learn from './pages/Learn'
import NotFound from './pages/NotFound'
import Profile from './pages/Profile'
import SubjectPage from './pages/SubjectPage'
import TopicPage from './pages/TopicPage'
import { Spinner } from './components/ui/States'
import { applyTheme, useTheme } from './store/theme'

// Monaco is large, so the editor page is loaded only when needed.
const CodingProblem = lazy(() => import('./pages/CodingProblem'))
// Recharts is only needed on the analytics page.
const Analytics = lazy(() => import('./pages/Analytics'))
// The admin CMS is only for admins, so students never download it.
const AdminLayout = lazy(() => import('./pages/admin/AdminLayout'))
const AdminOverview = lazy(() => import('./pages/admin/Overview'))
const AdminSyllabus = lazy(() => import('./pages/admin/Syllabus'))
const AdminLessons = lazy(() => import('./pages/admin/Lessons'))
const AdminQuestions = lazy(() => import('./pages/admin/Questions'))
const AdminMockTemplate = lazy(() => import('./pages/admin/MockTemplate'))
const AdminStudents = lazy(() => import('./pages/admin/Students'))
const lazyPage = (el: ReactNode) => <Suspense fallback={<Spinner />}>{el}</Suspense>

export default function App() {
  const theme = useTheme((s) => s.theme)
  useEffect(() => applyTheme(theme), [theme])

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route element={<AppShell />}>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/learn" element={<Learn />} />
          <Route path="/learn/:subject" element={<SubjectPage />} />
          <Route path="/learn/:subject/:topic" element={<TopicPage />} />
          <Route path="/lesson/:id" element={<LessonPage />} />
          <Route path="/practice/:subject/:topic" element={<PracticePage key="topic" />} />
          <Route path="/tests" element={<TestCentre />} />
          <Route path="/tests/run" element={<TestRunner />} />
          <Route path="/tests/result" element={<TestResult />} />
          <Route path="/tests/result/:id" element={<TestResult />} />
          <Route path="/coding" element={<CodingLab />} />
          <Route path="/coding/:slug" element={<Suspense fallback={<Spinner label="Loading editor…" />}><CodingProblem /></Suspense>} />
          <Route path="/flashcards" element={<Flashcards />} />
          <Route path="/revision" element={<Revision />} />
          <Route path="/revision/notes" element={<RevisionNotes />} />
          <Route path="/revision/mistakes" element={<PracticePage key="mistakes" source="mistakes" />} />
          <Route path="/revision/bookmarks" element={<PracticePage key="bookmarks" source="bookmarks" />} />
          <Route path="/analytics" element={<Suspense fallback={<Spinner label="Loading charts…" />}><Analytics /></Suspense>} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/admin" element={lazyPage(<AdminLayout />)}>
            <Route index element={lazyPage(<AdminOverview />)} />
            <Route path="syllabus" element={lazyPage(<AdminSyllabus />)} />
            <Route path="lessons" element={lazyPage(<AdminLessons />)} />
            <Route path="questions" element={lazyPage(<AdminQuestions />)} />
            <Route path="mock" element={lazyPage(<AdminMockTemplate />)} />
            <Route path="students" element={lazyPage(<AdminStudents />)} />
          </Route>
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
