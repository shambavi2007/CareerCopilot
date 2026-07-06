import { useState } from "react"
import { Link } from "react-router-dom"
import { Menu, X, Briefcase } from "lucide-react"

export default function Navbar() {
  const [open, setOpen] = useState(false)
  return (
    <nav className="fixed top-0 inset-x-0 z-50 bg-white/90 backdrop-blur border-b border-gray-100">
      <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
        <Link to="/" className="flex items-center gap-2 font-bold text-lg text-indigo-600">
          <Briefcase size={22} />
          CareerCopilot
        </Link>
        {/* Desktop */}
        <div className="hidden md:flex items-center gap-8">
          <a href="#features" className="text-sm text-gray-600 hover:text-indigo-600 transition-colors">Features</a>
          <a href="#how-it-works" className="text-sm text-gray-600 hover:text-indigo-600 transition-colors">How it works</a>
          <Link to="/login" className="text-sm text-gray-600 hover:text-indigo-600 transition-colors">Sign in</Link>
          <Link to="/signup" className="bg-indigo-600 text-white text-sm px-4 py-2 rounded-lg hover:bg-indigo-700 transition-colors">
            Get Started
          </Link>
        </div>
        {/* Mobile toggle */}
        <button className="md:hidden" onClick={() => setOpen(!open)}>
          {open ? <X size={22} /> : <Menu size={22} />}
        </button>
      </div>
      {open && (
        <div className="md:hidden bg-white border-t border-gray-100 px-4 py-4 flex flex-col gap-4">
          <a href="#features" className="text-sm text-gray-700" onClick={() => setOpen(false)}>Features</a>
          <a href="#how-it-works" className="text-sm text-gray-700" onClick={() => setOpen(false)}>How it works</a>
          <Link to="/login" className="text-sm text-gray-700" onClick={() => setOpen(false)}>Sign in</Link>
          <Link to="/signup" className="bg-indigo-600 text-white text-sm px-4 py-2 rounded-lg text-center" onClick={() => setOpen(false)}>
            Get Started
          </Link>
        </div>
      )}
    </nav>
  )
}
