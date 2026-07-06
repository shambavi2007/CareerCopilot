import { NavLink } from "react-router-dom"
import { LayoutDashboard, Sparkles, Settings, User } from "lucide-react"

const links = [
  { to: "/dashboard",     icon: LayoutDashboard, label: "Dashboard"    },
  { to: "/opportunities", icon: Sparkles,        label: "Discover"     },
  { to: "/profile",       icon: User,            label: "Profile"      },
  { to: "/settings",      icon: Settings,        label: "Settings"     },
]

export default function MobileNav() {
  return (
    <nav className="lg:hidden fixed bottom-0 inset-x-0 bg-white border-t border-gray-100 z-40 flex">
      {links.map(({ to, icon: Icon, label }) => (
        <NavLink
          key={to}
          to={to}
          className={({ isActive }) =>
            `flex-1 flex flex-col items-center py-3 gap-1 text-xs transition-colors ${
              isActive ? "text-indigo-600" : "text-gray-500"
            }`
          }
        >
          <Icon size={20} />
          {label}
        </NavLink>
      ))}
    </nav>
  )
}
