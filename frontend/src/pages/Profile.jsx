import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import Sidebar from '../components/Sidebar'
import MobileNav from '../components/MobileNav'
import { useAuth } from '../context/AuthContext'
import { getStats } from '../api/opportunities.api'
import { getGmailStatus } from '../api/gmail.api'
import {
  Mail, Calendar, ClipboardList, Briefcase,
  Trophy, BarChart2, CheckCircle, XCircle, Settings, Zap
} from 'lucide-react'

const fmt = (d) =>
  d ? new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—'

function Card({ children, className = '' }) {
  return (
    <div className={`bg-white rounded-2xl border border-gray-200/80 shadow-sm overflow-hidden ${className}`}>
      {children}
    </div>
  )
}

function CardHeader({ icon: Icon, iconBg, iconColor, title }) {
  return (
    <div className="flex items-center gap-3 px-6 pt-5 pb-4 border-b border-gray-100">
      <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${iconBg}`}>
        <Icon size={15} className={iconColor} />
      </div>
      <h2 className="text-sm font-semibold text-gray-900">{title}</h2>
    </div>
  )
}

const STAT_CONFIG = [
  { key: 'total',      label: 'Applications', icon: ClipboardList, bg: 'bg-indigo-50', color: 'text-indigo-600' },
  { key: 'Assessment', label: 'Assessments',  icon: BarChart2,     bg: 'bg-amber-50',  color: 'text-amber-500'  },
  { key: 'Interview',  label: 'Interviews',   icon: Briefcase,     bg: 'bg-blue-50',   color: 'text-blue-500'   },
  { key: 'Offer',      label: 'Offers',       icon: Trophy,        bg: 'bg-green-50',  color: 'text-green-500'  },
]

export default function Profile() {
  const navigate = useNavigate()
  const { user } = useAuth()

  const [stats, setStats]   = useState(null)
  const [gmail, setGmail]   = useState(null)
  const [loading, setLoading] = useState(true)

  const initials = user?.name?.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2) || 'U'

  useEffect(() => {
    Promise.all([
      getStats().catch(() => null),
      getGmailStatus().catch(() => null),
    ]).then(([statsRes, gmailRes]) => {
      if (statsRes) setStats(statsRes.data.data)
      if (gmailRes) setGmail(gmailRes.data.data)
    }).finally(() => setLoading(false))
  }, [])

  const statValues = {
    total:      stats?.total ?? '—',
    Assessment: stats?.byStatus?.Assessment ?? '—',
    Interview:  stats?.byStatus?.Interview  ?? '—',
    Offer:      stats?.byStatus?.Offer      ?? '—',
  }

  return (
    <div className="flex h-screen bg-[#f8f8fb] overflow-hidden">
      <Sidebar />

      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <header className="bg-white border-b border-gray-100 h-14 flex items-center px-6 shrink-0">
          <div>
            <h1 className="text-sm font-semibold text-gray-900">Profile</h1>
            <p className="text-[11px] text-gray-400 leading-none mt-0.5">Your account overview</p>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto">
          <div className="max-w-[900px] mx-auto px-6 py-8 pb-28 lg:pb-10 space-y-4">

            {/* ── 1. Profile Information ── */}
            <Card>
              <div className="flex items-center justify-between px-6 py-5">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-2xl bg-indigo-600 text-white flex items-center justify-center text-base font-bold shrink-0 select-none">
                    {initials}
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-base font-semibold text-gray-900 truncate leading-tight">{user?.name}</h2>
                    <p className="text-xs text-gray-400 flex items-center gap-1.5 mt-1">
                      <Mail size={11} className="shrink-0" />
                      <span className="truncate">{user?.email}</span>
                    </p>
                    <p className="text-xs text-gray-400 flex items-center gap-1.5 mt-0.5">
                      <Calendar size={11} className="shrink-0" />
                      Member since {fmt(user?.createdAt)}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => navigate('/settings')}
                  className="shrink-0 flex items-center gap-1.5 text-xs font-medium text-indigo-600 border border-indigo-200 px-3 py-1.5 rounded-lg hover:bg-indigo-50 transition-colors"
                >
                  <Settings size={13} /> Edit Profile
                </button>
              </div>
            </Card>

            {/* ── 2. Career Overview ── */}
            <Card>
              <CardHeader
                icon={BarChart2}
                iconBg="bg-indigo-50"
                iconColor="text-indigo-600"
                title="Career Overview"
              />
              <div className="grid grid-cols-2 sm:grid-cols-4 divide-x divide-y sm:divide-y-0 divide-gray-100">
                {STAT_CONFIG.map(({ key, label, icon: Icon, bg, color }) => (
                  <div key={key} className="flex flex-col items-center justify-center py-5 px-4 gap-2">
                    <div className={`w-8 h-8 rounded-xl flex items-center justify-center ${bg}`}>
                      <Icon size={15} className={color} />
                    </div>
                    <div className="text-center">
                      <p className="text-2xl font-bold text-gray-900 leading-none">
                        {loading ? (
                          <span className="inline-block w-6 h-5 bg-gray-100 rounded animate-pulse" />
                        ) : (
                          statValues[key]
                        )}
                      </p>
                      <p className="text-[11px] text-gray-400 mt-1">{label}</p>
                    </div>
                  </div>
                ))}
              </div>
            </Card>

            {/* ── 3. Connected Services ── */}
            <Card>
              <CardHeader
                icon={Zap}
                iconBg="bg-violet-50"
                iconColor="text-violet-500"
                title="Connected Services"
              />
              <div className="divide-y divide-gray-100">
                {/* Google */}
                <div className="flex items-center justify-between px-6 py-4">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-xl bg-gray-50 border border-gray-100 flex items-center justify-center shrink-0">
                      <img
                        src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg"
                        alt="Google"
                        className="w-4 h-4"
                      />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-gray-800">Google Account</p>
                      <p className="text-xs text-gray-400">{user?.email}</p>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-green-700 bg-green-50 border border-green-200 px-2 py-0.5 rounded-full">
                    <CheckCircle size={10} /> Connected
                  </span>
                </div>

                {/* Gmail */}
                <div className="flex items-center justify-between px-6 py-4">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-xl bg-gray-50 border border-gray-100 flex items-center justify-center shrink-0">
                      <Mail size={15} className="text-gray-400" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-gray-800">College Email Sync</p>
                      <p className="text-xs text-gray-400">
                        {loading
                          ? 'Checking…'
                          : gmail?.connected
                            ? gmail.syncedEmail
                            : 'Not connected'}
                      </p>
                    </div>
                  </div>
                  {loading ? (
                    <div className="w-16 h-5 bg-gray-100 rounded-full animate-pulse" />
                  ) : gmail?.connected ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-green-700 bg-green-50 border border-green-200 px-2 py-0.5 rounded-full">
                      <CheckCircle size={10} /> Active
                    </span>
                  ) : (
                    <button
                      onClick={() => navigate('/onboarding')}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-600 border border-indigo-200 px-3 py-1.5 rounded-lg hover:bg-indigo-50 transition-colors"
                    >
                      Connect
                    </button>
                  )}
                </div>
              </div>
            </Card>

          </div>
        </main>
      </div>

      <MobileNav />
    </div>
  )
}
