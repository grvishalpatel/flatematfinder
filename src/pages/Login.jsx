import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { Eye, EyeOff, Loader2, Lock } from 'lucide-react'
import { useAuth } from '../context/AuthContext.jsx'
import SupabaseSetupNotice from '../components/SupabaseSetupNotice.jsx'

export default function Login() {
  const { user, signIn, isConfigured } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const redirectTo = location.state?.from?.pathname || '/browse'

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  if (user) {
    return <Navigate to={redirectTo} replace />
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')

    const cleanEmail = email.trim()
    if (!cleanEmail || !password) {
      setError('Please enter both your email and password.')
      return
    }

    setSubmitting(true)
    const { error: signInError } = await signIn({ email: cleanEmail, password })
    setSubmitting(false)

    if (signInError) {
      setError(signInError.message || 'Could not log you in. Please try again.')
      return
    }

    navigate(redirectTo, { replace: true })
  }

  const inputClasses =
    'mt-1.5 w-full rounded-lg border border-zinc-200 bg-white px-3.5 py-2.5 text-sm text-zinc-900 outline-none transition placeholder:text-zinc-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100'

  return (
    <section className="mx-auto max-w-sm px-4 py-14 sm:py-20">
      <div className="mb-7 text-center">
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">
          Welcome back
        </h1>
        <p className="mt-1.5 text-sm text-zinc-500">
          Log in to continue to Flatmate Finder.
        </p>
      </div>

      <div className="rounded-2xl border border-zinc-200/90 bg-white p-6 sm:p-7">
        {!isConfigured && <SupabaseSetupNotice />}

        {error && (
          <div
            role="alert"
            className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div>
            <label htmlFor="login-email" className="block text-xs font-medium text-zinc-700">
              Email
            </label>
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className={inputClasses}
              required
            />
          </div>

          <div>
            <label
              htmlFor="login-password"
              className="block text-xs font-medium text-zinc-700"
            >
              Password
            </label>
            <div className="relative">
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className={`${inputClasses} pr-10`}
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute top-[calc(50%+3px)] right-3 -translate-y-1/2 text-zinc-400 transition hover:text-zinc-700"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting || !isConfigured}
            className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Logging in...
              </>
            ) : (
              'Log in'
            )}
          </button>
        </form>
      </div>

      <p className="mt-5 text-center text-sm text-zinc-500">
        New here?{' '}
        <Link to="/signup" className="font-medium text-indigo-600 hover:text-indigo-700">
          Create an account
        </Link>
      </p>

      <p className="mt-4 flex items-center justify-center gap-1.5 text-xs text-zinc-400">
        <Lock className="h-3 w-3" />
        Your email stays private and is never shown to others.
      </p>
    </section>
  )
}
