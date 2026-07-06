import { useState, useEffect, useCallback, useRef } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import Sidebar from '../components/Sidebar'
import MobileNav from '../components/MobileNav'
import MetricCard from '../components/MetricCard'
import StatusBadge from '../components/StatusBadge'
import SkeletonLoader from '../components/SkeletonLoader'
import { useAuth } from '../context/AuthContext'
import { getOpportunities, getStats } from '../api/opportunities.api'
import { syncGmail, getGmailStatus } from '../api/gmail.api'
import {
  Bell, ChevronDown, LogOut, Settings, User,
  Briefcase, ClipboardList, Calendar, Trophy,
  Eye, RefreshCw, Loader2, AlertCircle, AlertTriangle, X,
} from 'lucide-react'

const FILTERS = ['All', 'Assessment', 'Interview', 'Applied', 'Offer', 'Rejected']

const isUrgent = (opp) => {
  if (!opp.deadline) return false
  const ms = new Date(opp.deadline) - new Date()
  return ms > 0 && ms < 86400000
}

const fmtDeadline = (d) => {
  if (!d) return '—'
  return new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
}

export default function Dashboard() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { user, logout } = useAuth()

  const [opportunities, setOpportunities] = useState([])
  const [stats, setStats]                 = useState(null)
  const [gmailStatus, setGmailStatus]     = useState(null)
  const [filter, setFilter]               = useState('All')
  const [loading, setLoading]             = useState(true)
  const [error, setError]                 = useState(null)
  const [syncing, setSyncing]             = useState(false)
  const [dropOpen, setDropOpen]           = useState(false)
  const [bellOpen, setBellOpen]           = useState(false)
  const bellRef                           = useRef(null)

  const initials = user?.name?.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2) || 'U'

  const fetchAll = useCallback(async (statusFilter) => {
    try {
      setError(null)
      const params = statusFilter && statusFilter !== 'All' ? { status: statusFilter } : {}
      const [oppsRes, statsRes, gmailRes] = await Promise.all([
        getOpportunities(params),
        getStats(),
        getGmailStatus().catch(() => null), // non-fatal
      ])
      setOpportunities(oppsRes.data.data.opportunities)
      setStats(statsRes.data.data)
      if (gmailRes) setGmailStatus(gmailRes.data.data)
    } catch (err) {
      setError(err.message || 'Failed to load dashboard.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchAll(filter)
  }, [filter, fetchAll])

  // Close bell popover on outside click
  useEffect(() => {
    const handler = (e) => {
      if (bellRef.current && !bellRef.current.contains(e.target)) setBellOpen(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  // Detect ?gmail=connected after OAuth redirect
  useEffect(() => {
    if (searchParams.get('gmail') === 'connected') {
      toast.success('Gmail connected! Syncing your emails now...')
      handleSync()
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const handleSync = async () => {
    if (gmailStatus && !gmailStatus.connected) {
      toast.error('Connect Gmail first.', {
        icon: '📧',
        action: { label: 'Settings', onClick: () => navigate('/settings') },
      })
      return
    }
    setSyncing(true)
    try {
      const res = await syncGmail()
      const { synced, newOpportunities } = res.data.data
      toast.success(`Synced ${synced} emails · ${newOpportunities} new opportunities`)
      setLoading(true)
      await fetchAll(filter)
    } catch (err) {
      if (err.message?.toLowerCase().includes('not connected')) {
        toast.error('Gmail is not connected. Go to Settings to connect.')
      } else {
        toast.error(err.message || 'Sync failed.')
      }
    } finally {
      setSyncing(false)
    }
  }

  const urgentItems = opportunities.filter(o => o.urgent || isUrgent(o))

  const metricsData = stats
    ? [
        { label: 'Total Applied',        value: stats.total,                    icon: ClipboardList, color: 'indigo' },
        { label: 'Assessments Due',       value: stats.byStatus.Assessment || 0, icon: Calendar,     color: 'amber' },
        { label: 'Interviews Scheduled',  value: stats.byStatus.Interview  || 0, icon: Briefcase,    color: 'green' },
        { label: 'Offers Received',       value: stats.byStatus.Offer      || 0, icon: Trophy,       color: 'blue' },
      ]
    : []

  return (
    <div className="flex h-screen bg-gray-50 overflow-hidden">
      <Sidebar />

      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Top Navbar */}
        <header className="bg-white border-b border-gray-100 h-16 flex items-center justify-between px-4 md:px-6 shrink-0 z-30">
          <div className="flex items-center gap-3">
            <span className="lg:hidden font-bold text-indigo-600 text-base flex items-center gap-1.5">
              <Briefcase size={18} /> CareerCopilot
            </span>
            <h1 className="hidden lg:block text-base font-semibold text-gray-800">Dashboard</h1>
          </div>

          <div className="flex items-center gap-2">
            {/* Sync button */}
            <button
              onClick={handleSync} disabled={syncing}
              className="hidden sm:flex items-center gap-1.5 text-sm border border-gray-200 px-3 py-1.5 rounded-lg text-gray-600 hover:bg-gray-50 transition-colors disabled:opacity-60"
            >
              {syncing ? <Loader2 size={15} className="animate-spin" /> : <RefreshCw size={15} />}
              {syncing ? 'Syncing...' : 'Sync Emails'}
            </button>

            {/* Bell + notifications popover */}
            <div className="relative" ref={bellRef}>
              <button
                onClick={() => setBellOpen(o => !o)}
                className="relative p-2 text-gray-500 hover:text-gray-700 rounded-lg hover:bg-gray-100 transition-colors"
              >
                <Bell size={20} />
                {urgentItems.length > 0 && (
                  <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-red-500 rounded-full ring-2 ring-white" />
                )}
              </button>

              {bellOpen && (
                <div className="absolute right-0 top-11 w-80 bg-white border border-gray-200 rounded-2xl shadow-xl z-50 overflow-hidden">
                  {/* Header */}
                  <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
                    <div className="flex items-center gap-2">
                      <Bell size={14} className="text-gray-500" />
                      <span className="text-sm font-semibold text-gray-800">Notifications</span>
                      {urgentItems.length > 0 && (
                        <span className="text-[11px] font-semibold bg-red-100 text-red-600 px-1.5 py-0.5 rounded-full">
                          {urgentItems.length}
                        </span>
                      )}
                    </div>
                    <button onClick={() => setBellOpen(false)} className="p-1 rounded-lg hover:bg-gray-100 text-gray-400 transition-colors">
                      <X size={14} />
                    </button>
                  </div>

                  {/* Body */}
                  {urgentItems.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-10 px-4 text-center">
                      <div className="w-10 h-10 rounded-full bg-gray-100 flex items-center justify-center mb-3">
                        <Bell size={18} className="text-gray-400" />
                      </div>
                      <p className="text-sm font-medium text-gray-600">All caught up</p>
                      <p className="text-xs text-gray-400 mt-0.5">No urgent deadlines right now</p>
                    </div>
                  ) : (
                    <ul className="divide-y divide-gray-100 max-h-72 overflow-y-auto">
                      {urgentItems.map(o => (
                        <li key={o._id}>
                          <button
                            onClick={() => { navigate(`/opportunity/${o._id}`); setBellOpen(false) }}
                            className="w-full flex items-start gap-3 px-4 py-3 hover:bg-gray-50 transition-colors text-left"
                          >
                            <div className="w-8 h-8 rounded-xl bg-amber-50 flex items-center justify-center shrink-0 mt-0.5">
                              <AlertTriangle size={14} className="text-amber-500" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-medium text-gray-900 truncate">{o.company}</p>
                              <p className="text-xs text-gray-500 truncate">{o.role}</p>
                              <p className="text-xs text-red-500 font-medium mt-0.5">
                                Deadline: {fmtDeadline(o.deadline)}
                              </p>
                            </div>
                            <StatusBadge status={o.status} />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}

                  {/* Footer */}
                  {urgentItems.length > 0 && (
                    <div className="px-4 py-2.5 border-t border-gray-100 bg-gray-50/60">
                      <p className="text-[11px] text-gray-400 text-center">
                        {urgentItems.length} urgent deadline{urgentItems.length > 1 ? 's' : ''} within 24 hours
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="relative">
              <button onClick={() => setDropOpen(!dropOpen)} className="flex items-center gap-2 pl-2 pr-3 py-1.5 rounded-xl hover:bg-gray-100 transition-colors">
                <div className="w-8 h-8 bg-indigo-600 text-white rounded-full flex items-center justify-center text-xs font-bold">
                  {initials}
                </div>
                <span className="hidden sm:block text-sm text-gray-700 font-medium">{user?.name}</span>
                <ChevronDown size={14} className="text-gray-400" />
              </button>
              {dropOpen && (
                <div className="absolute right-0 top-12 bg-white border border-gray-100 rounded-xl shadow-lg py-1 w-44 z-50">
                  <button onClick={() => { navigate('/profile'); setDropOpen(false) }} className="w-full flex items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50">
                    <User size={15} /> Profile
                  </button>
                  <button onClick={() => { navigate('/settings'); setDropOpen(false) }} className="w-full flex items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50">
                    <Settings size={15} /> Settings
                  </button>
                  <div className="h-px bg-gray-100 my-1" />
                  <button onClick={logout} className="w-full flex items-center gap-2 px-4 py-2 text-sm text-red-600 hover:bg-red-50">
                    <LogOut size={15} /> Logout
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto px-4 md:px-6 py-6 pb-24 lg:pb-6">
          {/* Metric cards */}
          {loading ? (
            <SkeletonLoader type="cards" />
          ) : (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
              {metricsData.map(m => <MetricCard key={m.label} {...m} />)}
            </div>
          )}

          {/* Error state */}
          {error && !loading && (
            <div className="flex items-center gap-3 bg-red-50 border border-red-200 rounded-xl px-4 py-3 mb-4">
              <AlertCircle size={18} className="text-red-500 shrink-0" />
              <p className="text-sm text-red-700 flex-1">{error}</p>
              <button onClick={() => { setLoading(true); fetchAll(filter) }} className="text-sm text-red-700 font-medium hover:underline">
                Retry
              </button>
            </div>
          )}

          {/* Filter bar */}
          <div className="flex gap-2 mb-4 overflow-x-auto pb-1">
            {FILTERS.map(f => (
              <button
                key={f} onClick={() => setFilter(f)}
                className={`shrink-0 px-4 py-1.5 rounded-full text-sm font-medium transition-colors ${
                  filter === f ? 'bg-indigo-600 text-white' : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50'
                }`}
              >
                {f}
              </button>
            ))}
          </div>

          {/* Table / cards / skeleton / empty */}
          {loading ? (
            <SkeletonLoader type="table" />
          ) : opportunities.length === 0 ? (
            <div className="text-center py-20">
              <div className="text-6xl mb-4">📭</div>
              <p className="text-gray-500 font-medium">No opportunities yet.</p>
              <p className="text-sm text-gray-400 mt-1">Connect your Gmail to get started.</p>
              <button onClick={() => navigate('/onboarding')} className="mt-4 bg-indigo-600 text-white px-5 py-2.5 rounded-xl text-sm font-semibold hover:bg-indigo-700 transition-colors">
                Connect Gmail
              </button>
            </div>
          ) : (
            <>
              {/* Desktop table */}
              <div className="hidden md:block bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-gray-100 bg-gray-50">
                      {['Company', 'Role', 'Type', 'Status', 'Next Action', 'Deadline', ''].map(h => (
                        <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                    {opportunities.map(o => {
                      const urgent = o.urgent || isUrgent(o)
                      return (
                        <tr key={o._id} className="hover:bg-gray-50 transition-colors">
                          <td className="px-4 py-3.5 font-medium text-gray-900">{o.company}</td>
                          <td className="px-4 py-3.5 text-gray-600">{o.role}</td>
                          <td className="px-4 py-3.5">
                            <span className="bg-gray-100 text-gray-700 px-2 py-0.5 rounded-full text-xs">{o.type}</span>
                          </td>
                          <td className="px-4 py-3.5"><StatusBadge status={o.status} /></td>
                          <td className="px-4 py-3.5 text-gray-600 max-w-[160px] truncate">{o.nextAction || '—'}</td>
                          <td className={`px-4 py-3.5 font-medium ${urgent ? 'text-red-600' : 'text-gray-600'}`}>
                            {fmtDeadline(o.deadline)}
                          </td>
                          <td className="px-4 py-3.5">
                            <button onClick={() => navigate(`/opportunity/${o._id}`)} className="flex items-center gap-1.5 text-indigo-600 hover:text-indigo-800 font-medium text-sm">
                              <Eye size={15} /> View
                            </button>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile cards */}
              <div className="md:hidden space-y-3">
                {opportunities.map(o => {
                  const urgent = o.urgent || isUrgent(o)
                  return (
                    <div key={o._id} onClick={() => navigate(`/opportunity/${o._id}`)} className="bg-white border border-gray-100 rounded-xl p-4 cursor-pointer hover:shadow-sm transition-shadow">
                      <div className="flex items-start justify-between">
                        <div>
                          <p className="font-semibold text-gray-900">{o.company}</p>
                          <p className="text-sm text-gray-500">{o.role} · {o.type}</p>
                        </div>
                        <StatusBadge status={o.status} />
                      </div>
                      <div className="mt-3 flex items-center justify-between text-xs text-gray-400">
                        <span className="truncate mr-2">{o.nextAction || '—'}</span>
                        <span className={urgent ? 'text-red-600 font-medium shrink-0' : 'shrink-0'}>{fmtDeadline(o.deadline)}</span>
                      </div>
                    </div>
                  )
                })}
              </div>
            </>
          )}
        </main>
      </div>

      <MobileNav />
    </div>
  )
}
