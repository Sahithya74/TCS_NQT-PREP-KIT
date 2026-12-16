import { useEffect } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { AppShell } from './components/layout/AppShell'
import { ForgotPassword, Login, Signup } from './pages/Auth'
import Dashboard from './pages/Dashboard'
import Landing from './pages/Landing'
import Learn from './pages/Learn'
import Placeholder, { NotFound } from './pages/Placeholder'
import SubjectPage from './pages/SubjectPage'
import TopicPage from './pages/TopicPage'
import { applyTheme, useTheme } from './store/theme'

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
          <Route path="/lesson/:id" element={<Placeholder title="Lesson" text="The animated lesson player is next on the build list." />} />
          <Route path="/practice/:subject/:topic" element={<Placeholder title="Practice" text="Topic practice with explanations is coming in Phase 4." />} />
          <Route path="/tests" element={<Placeholder title="Test Centre" text="Topic, subject, sectional and full mock tests are coming in Phase 4." />} />
          <Route path="/coding" element={<Placeholder title="Coding Lab" text="The coding editor and problem library are coming in Phase 6." />} />
          <Route path="/flashcards" element={<Placeholder title="Flashcards" text="Flip-card recall practice is coming in Phase 5." />} />
          <Route path="/revision" element={<Placeholder title="Revision Centre" text="Automatic mistake and weak-topic revision is coming in Phase 5." />} />
          <Route path="/analytics" element={<Placeholder title="Analytics" text="Progress charts and recommendations are coming in Phase 6." />} />
          <Route path="/profile" element={<Placeholder title="Profile" text="Profile settings and learning history are coming in Phase 6." />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
