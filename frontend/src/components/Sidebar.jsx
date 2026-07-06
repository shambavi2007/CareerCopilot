import { NavLink } from "react-router-dom"
import { Briefcase, LayoutDashboard, Sparkles, Settings, LogOut, User } from "lucide-react"
import { useAuth } from "../context/AuthContext"

const links = [
  { to: "/dashboard",    icon: LayoutDashboard, label: "Dashboard"    },
  { to: "/opportunities", icon: Sparkles,        label: "Opportunities" },
  { to: "/profile",      icon: User,            label: "Profile"      },
  { to: "/settings",     icon: Settings,        label: "Settings"     },
]

export default function Sidebar() {
  const { logout } = useAuth()
  return (
    <aside className="hidden lg:flex flex-col w-56 shrink-0 bg-white border-r border-gray-100 h-screen sticky top-0">
      <div className="h-16 flex items-center gap-2 px-5 border-b border-gray-100 font-bold text-indigo-600">
        <Briefcase size={20} />
        CareerCopilot
      </div>
      <nav className="flex-1 px-3 py-4 space-y-1">
        {links.map(({ to, icon: Icon, label }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors ${
                isActive ? "bg-indigo-50 text-indigo-700 font-medium" : "text-gray-600 hover:bg-gray-50"
              }`
            }
          >
            <Icon size={18} />
            {label}
          </NavLink>
        ))}
      </nav>
      <div className="px-3 py-4 border-t border-gray-100">
        <button onClick={logout} className="flex items-center gap-3 px-3 py-2 w-full text-sm text-gray-600 hover:bg-gray-50 rounded-lg transition-colors">
          <LogOut size={18} />
          Logout
        </button>
      </div>
    </aside>
  )
}
