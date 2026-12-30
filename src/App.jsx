import { Link, Navigate, Route, Routes } from 'react-router-dom'
import Layout from './components/Layout.jsx'
import ProtectedRoute from './components/ProtectedRoute.jsx'
import Home from './pages/Home.jsx'
import Browse from './pages/Browse.jsx'
import Matches from './pages/Matches.jsx'
import Chat from './pages/Chat.jsx'
import Profile from './pages/Profile.jsx'
import Login from './pages/Login.jsx'
import Signup from './pages/Signup.jsx'

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        {/* Public pages */}
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />

        {/* Protected pages (login required) */}
        <Route
          path="/browse"
          element={
            <ProtectedRoute>
              <Browse />
            </ProtectedRoute>
          }
        />
        <Route
          path="/matches"
          element={
            <ProtectedRoute>
              <Matches />
            </ProtectedRoute>
          }
        />
        <Route
          path="/chat"
          element={
            <ProtectedRoute>
              <Chat />
            </ProtectedRoute>
          }
        />
        <Route
          path="/profile"
          element={
            <ProtectedRoute>
              <Profile />
            </ProtectedRoute>
          }
        />

        <Route
          path="*"
          element={
            <div className="mx-auto flex max-w-md flex-col items-center justify-center px-4 py-24 text-center">
              <p className="text-sm font-medium text-indigo-600">404</p>
              <h1 className="mt-2 text-2xl font-semibold text-zinc-900">Page not found</h1>
              <p className="mt-2 text-sm text-zinc-500">
                The page you are looking for does not exist.
              </p>
              <Link
                to="/"
                className="mt-6 inline-flex items-center rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-indigo-700"
              >
                Back to Home
              </Link>
            </div>
          }
        />
      </Route>
      <Route path="/home" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
