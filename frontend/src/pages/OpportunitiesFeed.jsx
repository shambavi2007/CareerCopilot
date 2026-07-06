import { useState, useEffect } from 'react'
import Sidebar from '../components/Sidebar'
import MobileNav from '../components/MobileNav'
import SkeletonLoader from '../components/SkeletonLoader'
import { getOpportunityFeed } from '../api/emails.api'
import { Inbox, ExternalLink, RefreshCw, AlertCircle } from 'lucide-react'
import toast from 'react-hot-toast'

const fmt = (d) =>
  d ? new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : ''

const TYPE_COLORS = {
  Internship:  'bg-blue-50 text-blue-700',
  Hackathon:   'bg-purple-50 text-purple-700',
  Competition: 'bg-amber-50 text-amber-700',
  Job:         'bg-green-50 text-green-700',
}

// Derive a short "action label" from the email to display on the card button
const actionLabel = (email) => {
  const text = `${email.subject} ${email.snippet}`.toLowerCase()
  if (text.includes('register')) return 'Register Now'
  if (text.includes('apply'))    return 'Apply Now'
  return 'View Details'
}

export default function OpportunitiesFeed() {
  const [emails, setEmails]   = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError]     = useState(null)

  const fetchFeed = async () => {
    try {
      setError(null)
      setLoading(true)
      const res = await getOpportunityFeed()
      setEmails(res.data.data.emails)
    } catch (err) {
      setError(err.message || 'Failed to load feed.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { fetchFeed() }, [])

  return (
    <div className="flex h-screen bg-gray-50 overflow-hidden">
      <Sidebar />

      <div className="flex-1 flex flex-col overflow-hidden">
        <header className="bg-white border-b border-gray-100 h-16 flex items-center justify-between px-4 md:px-6 shrink-0">
          <div>
            <h1 className="text-base font-semibold text-gray-800">Opportunities Feed</h1>
            <p className="text-xs text-gray-400 mt-0.5">Career emails from your inbox — internships, hackathons, and more</p>
          </div>
          <button
            onClick={fetchFeed}
            className="flex items-center gap-1.5 text-sm border border-gray-200 px-3 py-1.5 rounded-lg text-gray-600 hover:bg-gray-50 transition-colors"
          >
            <RefreshCw size={14} /> Refresh
          </button>
        </header>

        <main className="flex-1 overflow-y-auto px-4 md:px-6 py-6 pb-24 lg:pb-6">
          {/* Error */}
          {error && (
            <div className="flex items-center gap-3 bg-red-50 border border-red-200 rounded-xl px-4 py-3 mb-4">
              <AlertCircle size={16} className="text-red-500 shrink-0" />
              <p className="text-sm text-red-700 flex-1">{error}</p>
              <button onClick={fetchFeed} className="text-sm text-red-700 font-medium hover:underline">Retry</button>
            </div>
          )}

          {/* Loading */}
          {loading && (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {[...Array(6)].map((_, i) => (
                <div key={i} className="bg-white rounded-xl border border-gray-100 p-5 space-y-3 animate-pulse">
                  <div className="h-3 bg-gray-200 rounded w-1/3" />
                  <div className="h-4 bg-gray-200 rounded w-3/4" />
                  <div className="h-3 bg-gray-200 rounded w-full" />
                  <div className="h-3 bg-gray-200 rounded w-2/3" />
                </div>
              ))}
            </div>
          )}

          {/* Empty state */}
          {!loading && !error && emails.length === 0 && (
            <div className="flex flex-col items-center justify-center py-24 text-center">
              <div className="w-16 h-16 bg-indigo-50 rounded-2xl flex items-center justify-center mb-4">
                <Inbox size={28} className="text-indigo-400" />
              </div>
              <p className="text-gray-600 font-medium">No opportunity emails yet</p>
              <p className="text-sm text-gray-400 mt-1">
                Connect your college email and sync to discover internships, hackathons, and more.
              </p>
            </div>
          )}

          {/* Feed grid */}
          {!loading && emails.length > 0 && (
            <>
              <p className="text-xs text-gray-400 mb-4">{emails.length} opportunities found in your inbox</p>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {emails.map(email => {
                  const type = email.extracted?.type
                  return (
                    <div key={email._id} className="bg-white rounded-xl border border-gray-100 shadow-sm p-5 flex flex-col gap-3 hover:shadow-md transition-shadow">
                      {/* Header row */}
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex-1 min-w-0">
                          {type && (
                            <span className={`inline-block text-[11px] font-medium px-2 py-0.5 rounded-full mb-2 ${TYPE_COLORS[type] || 'bg-gray-100 text-gray-600'}`}>
                              {type}
                            </span>
                          )}
                          <p className="text-sm font-semibold text-gray-900 leading-snug line-clamp-2">
                            {email.extracted?.role || email.subject}
                          </p>
                          <p className="text-xs text-gray-500 mt-1">
                            {email.extracted?.company || email.from?.split('<')[0]?.trim()}
                          </p>
                        </div>
                        <span className="text-xs text-gray-400 shrink-0">{fmt(email.receivedAt)}</span>
                      </div>

                      {/* Snippet */}
                      <p className="text-xs text-gray-500 line-clamp-2 leading-relaxed">
                        {email.snippet}
                      </p>

                      {/* Footer */}
                      <div className="flex items-center justify-between mt-auto pt-2 border-t border-gray-50">
                        <span className="text-xs text-gray-400">
                          {email.extracted?.platform || 'Email'}
                        </span>
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-800 cursor-pointer">
                          {actionLabel(email)} <ExternalLink size={11} />
                        </span>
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
