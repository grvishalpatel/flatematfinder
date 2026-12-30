import { NavLink, Outlet } from 'react-router-dom'
import { Compass, Heart, MessageCircle, User } from 'lucide-react'
import Navbar from './Navbar.jsx'

const mobileNavItems = [
  { to: '/browse', label: 'Browse', icon: Compass },
  { to: '/matches', label: 'Matches', icon: Heart },
  { to: '/chat', label: 'Chat', icon: MessageCircle },
  { to: '/profile', label: 'Profile', icon: User },
]

export default function Layout() {
  return (
    <div className="flex min-h-screen flex-col bg-[#f7f2ea]">
      <Navbar />

      <main className="flex-1 pb-20 md:pb-0">
        <Outlet />
      </main>

      <footer className="hidden border-t border-zinc-200/70 bg-white md:block">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5 text-xs text-zinc-400">
          <p>© {new Date().getFullYear()} Flatmate Finder</p>
          <p>Mutual matching · Private by design</p>
        </div>
      </footer>

      <nav
        aria-label="Mobile quick navigation"
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t border-zinc-200/80 bg-white/95 py-2 backdrop-blur-lg md:hidden"
      >
        {mobileNavItems.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `flex flex-col items-center gap-0.5 py-0.5 text-[11px] font-medium transition-colors ${
                isActive ? 'text-indigo-600' : 'text-zinc-400 hover:text-zinc-800'
              }`
            }
          >
            <Icon className="h-5 w-5" strokeWidth={1.9} />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
