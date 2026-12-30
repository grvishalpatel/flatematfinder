import { AlertTriangle } from 'lucide-react'

export default function SupabaseSetupNotice() {
  return (
    <div className="mb-5 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
      <div className="flex items-start gap-2.5">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
        <div>
          <p className="font-semibold">Supabase is not connected yet</p>
          <p className="mt-1 text-xs leading-relaxed text-amber-800">
            Copy <code className="rounded bg-amber-100 px-1 py-0.5 font-mono">.env.example</code> to{' '}
            <code className="rounded bg-amber-100 px-1 py-0.5 font-mono">.env</code>, paste your{' '}
            <code className="rounded bg-amber-100 px-1 py-0.5 font-mono">VITE_SUPABASE_URL</code> and{' '}
            <code className="rounded bg-amber-100 px-1 py-0.5 font-mono">VITE_SUPABASE_ANON_KEY</code>,
            then restart <code className="rounded bg-amber-100 px-1 py-0.5 font-mono">npm run dev</code>.
          </p>
        </div>
      </div>
    </div>
  )
}
