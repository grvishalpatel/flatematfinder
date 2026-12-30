import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { CheckCircle2, Eye, EyeOff, Loader2, Lock } from 'lucide-react'
import { useAuth } from '../context/AuthContext.jsx'
import SupabaseSetupNotice from '../components/SupabaseSetupNotice.jsx'

export default function Signup() {
  const { user, signUp, isConfigured } = useAuth()
  const navigate = useNavigate()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [checkEmailSent, setCheckEmailSent] = useState(false)

  if (user) {
    return <Navigate to="/profile" replace />
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')

    const cleanEmail = email.trim()
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setError('Please enter a valid email address.')
      return
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters long.')
      return
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.')
      return
    }

    setSubmitting(true)
    const { data, error: signUpError } = await signUp({ email: cleanEmail, password })
    setSubmitting(false)

    if (signUpError) {
      setError(signUpError.message || 'Could not create your account. Please try again.')
      return
    }

    if (data?.session) {
      navigate('/profile', { replace: true })
      return
    }

    setCheckEmailSent(true)
  }

  if (checkEmailSent) {
    return (
      <section className="mx-auto max-w-sm px-4 py-16 sm:py-20">
        <div className="rounded-2xl border border-zinc-200/90 bg-white p-8 text-center">
          <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" />
          <h1 className="mt-4 text-xl font-semibold text-zinc-900">Check your inbox</h1>
          <p className="mt-2 text-sm leading-relaxed text-zinc-500">
            We sent a confirmation link to{' '}
            <span className="font-medium text-zinc-900">{email.trim()}</span>. Open it,
            then come back to log in.
          </p>
          <Link
            to="/login"
            className="mt-6 inline-flex w-full items-center justify-center rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-indigo-700"
          >
            Go to Log in
          </Link>
        </div>
      </section>
    )
  }

  const inputClasses =
    'mt-1.5 w-full rounded-lg border border-zinc-200 bg-white px-3.5 py-2.5 text-sm text-zinc-900 outline-none transition placeholder:text-zinc-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100'

  return (
    <section className="mx-auto max-w-sm px-4 py-14 sm:py-20">
      <div className="mb-7 text-center">
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">
          Create your account
        </h1>
        <p className="mt-1.5 text-sm text-zinc-500">
          Free forever. Takes under a minute.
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
            <label htmlFor="signup-email" className="block text-xs font-medium text-zinc-700">
              Email
            </label>
            <input
              id="signup-email"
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
              htmlFor="signup-password"
              className="block text-xs font-medium text-zinc-700"
            >
              Password
            </label>
            <div className="relative">
              <input
                id="signup-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 6 characters"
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

          <div>
            <label
              htmlFor="signup-confirm-password"
              className="block text-xs font-medium text-zinc-700"
            >
              Confirm password
            </label>
            <input
              id="signup-confirm-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter your password"
              className={inputClasses}
              required
            />
          </div>

          <button
            type="submit"
            disabled={submitting || !isConfigured}
            className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Creating account...
              </>
            ) : (
              'Sign up free'
            )}
          </button>
        </form>
      </div>

      <p className="mt-5 text-center text-sm text-zinc-500">
        Already have an account?{' '}
        <Link to="/login" className="font-medium text-indigo-600 hover:text-indigo-700">
          Log in
        </Link>
      </p>

      <p className="mt-4 flex items-center justify-center gap-1.5 text-xs text-zinc-400">
        <Lock className="h-3 w-3" />
        Your email stays private and is never shown to others.
      </p>
    </section>
  )
}
