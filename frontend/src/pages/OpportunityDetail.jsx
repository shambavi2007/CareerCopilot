import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import StatusBadge from '../components/StatusBadge'
import SkeletonLoader from '../components/SkeletonLoader'
import Sidebar from '../components/Sidebar'
import MobileNav from '../components/MobileNav'
import { getOpportunity, updateOpportunity, deleteOpportunity } from '../api/opportunities.api'
import { getEmails } from '../api/emails.api'
import {
  ArrowLeft, Calendar, Globe, FileText, Mail,
  CheckCircle, Trash2, Loader2, Briefcase, BarChart2, StickyNote
} from 'lucide-react'

const STAGES   = ['Applied', 'Assessment', 'Interview', 'Offer']
const STATUSES = ['Applied', 'Assessment', 'Interview', 'Offer', 'Rejected', 'Withdrawn']

const fmt      = (d) => d ? new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—'
const fmtEmail = (d) => d ? new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : ''

function Card({ children, className = '' }) {
  return (
    <div className={`bg-white rounded-2xl border border-gray-200/80 shadow-sm overflow-hidden ${className}`}>
      {children}
    </div>
  )
}

function CardHeader({ icon: Icon, iconBg, iconColor, title, action }) {
  return (
    <div className="flex items-center justify-between px-6 pt-5 pb-4 border-b border-gray-100">
      <div className="flex items-center gap-3">
        <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${iconBg}`}>
          <Icon size={15} className={iconColor} />
        </div>
        <h2 className="text-sm font-semibold text-gray-900">{title}</h2>
      </div>
      {action && <div className="shrink-0 ml-4">{action}</div>}
    </div>
  )
}

export default function OpportunityDetail() {
  const { id } = useParams()
  const navigate = useNavigate()

  const [opp, setOpp]           = useState(null)
  const [emails, setEmails]     = useState([])
  const [notes, setNotes]       = useState('')
  const [loading, setLoading]   = useState(true)
  const [saving, setSaving]     = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [savedMsg, setSavedMsg] = useState(false)

  useEffect(() => {
    const fetchAll = async () => {
      try {
        const [oppRes, emailsRes] = await Promise.all([
          getOpportunity(id),
          getEmails({ opportunityId: id }),
        ])
        const o = oppRes.data.data.opportunity
        setOpp(o)
        setNotes(o.notes || '')
        setEmails(emailsRes.data.data.emails)
      } catch (err) {
        toast.error(err.message || 'Failed to load opportunity.')
      } finally {
        setLoading(false)
      }
    }
    fetchAll()
  }, [id])

  const handleStatusChange = async (e) => {
    const status = e.target.value
    try {
      const res = await updateOpportunity(id, { status })
      setOpp(res.data.data.opportunity)
      toast.success(`Status updated to ${status}`)
    } catch (err) {
      toast.error(err.message || 'Failed to update status.')
    }
  }

  const handleSaveNotes = async () => {
    setSaving(true)
    try {
      await updateOpportunity(id, { notes })
      setSavedMsg(true)
      setTimeout(() => setSavedMsg(false), 2000)
    } catch (err) {
      toast.error(err.message || 'Failed to save notes.')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!confirm('Delete this opportunity? This cannot be undone.')) return
    setDeleting(true)
    try {
      await deleteOpportunity(id)
      toast.success('Opportunity deleted.')
      navigate('/dashboard')
    } catch (err) {
      toast.error(err.message || 'Failed to delete.')
      setDeleting(false)
    }
  }

  const Shell = ({ children }) => (
    <div className="flex h-screen bg-[#f8f8fb] overflow-hidden">
      <Sidebar />
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <header className="bg-white border-b border-gray-100 h-14 flex items-center justify-between px-6 shrink-0">
          <button
            onClick={() => navigate('/dashboard')}
            className="flex items-center gap-2 text-sm text-gray-500 hover:text-gray-800 transition-colors"
          >
            <ArrowLeft size={16} /> Back to Dashboard
          </button>
          {!loading && opp && (
            <button
              onClick={handleDelete}
              disabled={deleting}
              className="flex items-center gap-1.5 text-xs font-medium text-red-600 border border-red-200 px-3 py-1.5 rounded-lg hover:bg-red-50 transition-colors disabled:opacity-60"
            >
              {deleting ? <Loader2 size={13} className="animate-spin" /> : <Trash2 size={13} />}
              Delete
            </button>
          )}
        </header>
        <main className="flex-1 overflow-y-auto">
          <div className="max-w-[900px] mx-auto px-6 py-8 pb-28 lg:pb-10">
            {children}
          </div>
        </main>
      </div>
      <MobileNav />
    </div>
  )

  if (loading) return (
    <Shell>
      <SkeletonLoader type="detail" />
    </Shell>
  )

  if (!opp) return (
    <Shell>
      <div className="flex flex-col items-center justify-center py-24 text-center">
        <p className="text-gray-500 font-medium">Opportunity not found.</p>
        <button onClick={() => navigate('/dashboard')} className="mt-3 text-sm text-indigo-600 hover:underline">
          Back to Dashboard
        </button>
      </div>
    </Shell>
  )

  const currentStageIndex = STAGES.indexOf(opp.status)

  return (
    <Shell>
      <div className="space-y-4">

        {/* ── Header card ── */}
        <Card>
          <div className="px-6 py-5 flex items-start justify-between gap-4 flex-wrap">
            <div className="flex items-center gap-4">
              <div className="w-11 h-11 rounded-2xl bg-indigo-600 flex items-center justify-center shrink-0">
                <Briefcase size={18} className="text-white" />
              </div>
              <div>
                <h1 className="text-base font-bold text-gray-900 leading-tight">{opp.company}</h1>
                <p className="text-sm text-gray-500 mt-0.5">{opp.role}</p>
              </div>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-medium bg-gray-100 text-gray-600 px-3 py-1 rounded-full">
                {opp.type}
              </span>
              <StatusBadge status={opp.status} />
              <select
                value={opp.status}
                onChange={handleStatusChange}
                className="text-xs border border-gray-200 rounded-lg px-2.5 py-1.5 text-gray-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-400 transition-all"
              >
                {STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
          </div>
        </Card>

        {/* ── Application Progress ── */}
        <Card>
          <CardHeader
            icon={BarChart2}
            iconBg="bg-indigo-50"
            iconColor="text-indigo-600"
            title="Application Progress"
          />
          <div className="px-6 py-6">
            <div className="flex items-center">
              {STAGES.map((stage, i) => {
                const done    = i <= currentStageIndex
                const current = i === currentStageIndex
                return (
                  <div key={stage} className="flex-1 flex flex-col items-center relative">
                    {i > 0 && (
                      <div className={`absolute top-4 right-1/2 w-full h-0.5 -translate-y-1/2 ${i <= currentStageIndex ? 'bg-indigo-500' : 'bg-gray-200'}`} />
                    )}
                    <div className={`relative z-10 w-8 h-8 rounded-full flex items-center justify-center border-2 transition-colors
                      ${done ? 'bg-indigo-600 border-indigo-600' : 'bg-white border-gray-200'}
                      ${current ? 'ring-4 ring-indigo-100' : ''}`}
                    >
                      {done
                        ? <CheckCircle size={15} className="text-white" />
                        : <span className="w-2 h-2 rounded-full bg-gray-300" />
                      }
                    </div>
                    <p className={`mt-2 text-xs font-medium text-center ${done ? 'text-indigo-700' : 'text-gray-400'}`}>
                      {stage}
                    </p>
                  </div>
                )
              })}
            </div>
          </div>
        </Card>

        {/* ── Details ── */}
        <Card>
          <CardHeader
            icon={FileText}
            iconBg="bg-blue-50"
            iconColor="text-blue-500"
            title="Details"
          />
          <div className="grid grid-cols-2 sm:grid-cols-4 divide-x divide-y sm:divide-y-0 divide-gray-100">
            {[
              { icon: Calendar, label: 'Deadline',     value: fmt(opp.deadline) },
              { icon: Globe,    label: 'Platform',     value: opp.platform || '—' },
              { icon: Calendar, label: 'Applied',      value: fmt(opp.createdAt) },
              { icon: FileText, label: 'Next Action',  value: opp.nextAction || '—' },
            ].map(({ icon: Icon, label, value }) => (
              <div key={label} className="flex flex-col gap-1 px-5 py-4">
                <div className="flex items-center gap-1.5 text-gray-400">
                  <Icon size={12} />
                  <p className="text-[11px] font-medium uppercase tracking-wide">{label}</p>
                </div>
                <p className="text-sm font-semibold text-gray-800 truncate">{value}</p>
              </div>
            ))}
          </div>
        </Card>

        {/* ── Email History ── */}
        <Card>
          <CardHeader
            icon={Mail}
            iconBg="bg-violet-50"
            iconColor="text-violet-500"
            title="Email History"
          />
          {emails.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 text-center px-6">
              <div className="w-10 h-10 rounded-full bg-gray-100 flex items-center justify-center mb-3">
                <Mail size={17} className="text-gray-400" />
              </div>
              <p className="text-sm font-medium text-gray-500">No emails linked yet</p>
              <p className="text-xs text-gray-400 mt-0.5">Emails will appear here once Gmail syncs</p>
            </div>
          ) : (
            <div className="divide-y divide-gray-100">
              {emails.map(email => (
                <div key={email._id} className="px-6 py-4">
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-sm font-medium text-gray-800 truncate">{email.subject}</p>
                    <span className="text-xs text-gray-400 shrink-0">{fmtEmail(email.receivedAt)}</span>
                  </div>
                  <p className="text-xs text-gray-500 mt-1 line-clamp-2">{email.snippet}</p>
                  {email.extracted?.nextAction && (
                    <p className="text-xs text-indigo-600 font-medium mt-1.5">→ {email.extracted.nextAction}</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* ── Notes ── */}
        <Card>
          <CardHeader
            icon={StickyNote}
            iconBg="bg-amber-50"
            iconColor="text-amber-500"
            title="Personal Notes"
          />
          <div className="px-6 py-5">
            <textarea
              value={notes}
              onChange={e => {
                console.log('Notes onChange triggered:', e.target.value);
                setNotes(e.target.value);
              }}
              onFocus={() => console.log('Textarea focused')}
              placeholder="Add your notes — prep tips, contacts, links, impressions…"
              rows={4}
              className="w-full border border-gray-200 rounded-xl px-3.5 py-2.5 text-sm text-gray-900 placeholder-gray-400
                focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-400
                transition-all resize-none"
            />
          </div>
          <div className="flex items-center justify-between px-6 py-4 border-t border-gray-100 bg-gray-50/60">
            {savedMsg
              ? <span className="text-xs font-medium text-green-600 flex items-center gap-1.5"><CheckCircle size={13} /> Saved</span>
              : <span />
            }
            <button
              onClick={handleSaveNotes}
              disabled={saving}
              className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold px-5 py-2 rounded-xl transition-colors disabled:opacity-60"
            >
              {saving && <Loader2 size={13} className="animate-spin" />}
              {saving ? 'Saving…' : 'Save Notes'}
            </button>
          </div>
        </Card>

      </div>
    </Shell>
  )
}
