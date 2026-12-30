import { Link } from 'react-router-dom'
import { ArrowRight, HeartHandshake, ShieldCheck, SlidersHorizontal } from 'lucide-react'
import { useAuth } from '../context/AuthContext.jsx'

const features = [
  {
    icon: SlidersHorizontal,
    title: 'Lifestyle-first profiles',
    description:
      'Budget, locality, food preference, smoking, sleep schedule, and cleanliness — laid out clearly before you ever say hello.',
  },
  {
    icon: HeartHandshake,
    title: 'Mutual matching only',
    description:
      'Send an interest with one click. Messaging unlocks strictly after both sides accept, keeping conversations calm and intentional.',
  },
  {
    icon: ShieldCheck,
    title: 'Private by default',
    description:
      'Email and phone stay hidden. Database-level security rules and instant block or report controls keep you in charge.',
  },
]

const compatibilityPreview = [
  { label: 'City', score: '20 / 20', width: '100%' },
  { label: 'Budget', score: '25 / 25', width: '100%' },
  { label: 'Food habit', score: '15 / 15', width: '100%' },
  { label: 'Smoking', score: '15 / 15', width: '100%' },
  { label: 'Sleep time', score: '10 / 15', width: '67%' },
  { label: 'Cleanliness', score: '10 / 10', width: '100%' },
]

export default function Home() {
  const { user } = useAuth()

  return (
    <div className="bg-[#f7f2ea]">
      {/* Editorial minimal hero */}
      <section className="mx-auto max-w-6xl px-4 pt-16 pb-20 sm:px-6 sm:pt-24 sm:pb-24">
        <div className="grid items-center gap-14 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <p className="inline-flex items-center gap-2 text-xs font-medium tracking-wide text-emerald-700 uppercase">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
              Compatibility-first flatmate matching
            </p>

            <h1 className="mt-5 text-4xl font-semibold tracking-[-0.03em] text-zinc-900 sm:text-5xl lg:text-[54px] lg:leading-[1.08]">
              Live with someone who matches your{' '}
              <span className="text-indigo-600">rhythm</span>.
            </h1>

            <p className="mt-5 max-w-lg text-base leading-relaxed text-zinc-500 sm:text-lg">
              Detailed lifestyle profiles paired with calm, mutual matching. See
              your exact compatibility score up front and chat only when you both
              agree.
            </p>

            <div className="mt-9 flex flex-col gap-3 sm:flex-row sm:items-center">
              {user ? (
                <>
                  <Link
                    to="/browse"
                    className="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-5 py-3 text-sm font-medium text-white transition hover:bg-indigo-700"
                  >
                    Browse flatmates
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link
                    to="/profile"
                    className="inline-flex items-center justify-center rounded-lg border border-zinc-200 px-5 py-3 text-sm font-medium text-zinc-700 transition hover:border-zinc-300 hover:bg-zinc-50"
                  >
                    Edit my profile
                  </Link>
                </>
              ) : (
                <>
                  <Link
                    to="/signup"
                    className="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-5 py-3 text-sm font-medium text-white transition hover:bg-indigo-700"
                  >
                    Get started free
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link
                    to="/login"
                    className="inline-flex items-center justify-center rounded-lg border border-zinc-200 px-5 py-3 text-sm font-medium text-zinc-700 transition hover:border-zinc-300 hover:bg-zinc-50"
                  >
                    Log in
                  </Link>
                </>
              )}
            </div>

            <div className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-zinc-400">
              <span>Free forever</span>
              <span aria-hidden="true">·</span>
              <span>No AI black boxes</span>
              <span aria-hidden="true">·</span>
              <span>Private email & phone</span>
            </div>
          </div>

          {/* Flat minimal compatibility preview */}
          <div className="lg:col-span-5">
            <div className="rounded-2xl border border-zinc-200/90 bg-white p-6 sm:p-7">
              <div className="flex items-start justify-between gap-4 border-b border-zinc-200/70 pb-5">
                <div>
                  <p className="text-[11px] font-medium tracking-wide text-zinc-400 uppercase">
                    Score preview
                  </p>
                  <h2 className="mt-1 text-base font-semibold text-zinc-900">
                    Compatibility Breakdown
                  </h2>
                </div>
                <span className="text-3xl font-semibold tracking-tight tabular-nums text-emerald-600">
                  95%
                </span>
              </div>

              <div className="mt-5 space-y-3.5">
                {compatibilityPreview.map((item) => (
                  <div key={item.label}>
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-zinc-700">{item.label}</span>
                      <span className="tabular-nums text-zinc-400">{item.score}</span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-zinc-100">
                      <div
                        className="h-full rounded-full bg-emerald-600"
                        style={{ width: item.width }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              <p className="mt-6 border-t border-zinc-200/70 pt-4 text-xs text-zinc-500">
                Simple transparent rules — chat unlocks only after mutual acceptance.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Hairline-divided 3-column principles */}
      <section className="border-t border-zinc-200/80 bg-[#efe8dc]/70">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
          <div className="grid gap-10 md:grid-cols-3 md:gap-12">
            {features.map(({ icon: Icon, title, description }, index) => (
              <div key={title}>
                <Icon
                  className={`h-5 w-5 ${index === 1 ? 'text-indigo-600' : 'text-emerald-600'}`}
                  strokeWidth={1.8}
                />
                <h3 className="mt-4 text-sm font-semibold text-zinc-900">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-zinc-500">
                  {description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  )
}
