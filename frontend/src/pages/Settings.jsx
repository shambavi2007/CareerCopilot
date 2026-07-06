import { useState, useEffect } from 'react'
import toast from 'react-hot-toast'
import Sidebar from '../components/Sidebar'
import MobileNav from '../components/MobileNav'
import { useAuth } from '../context/AuthContext'
import { updateMe, changePassword, getNotificationSettings, updateNotificationSettings } from '../api/auth.api'
import { getGmailStatus, connectGmail, syncGmail, disconnectGmail } from '../api/gmail.api'
import { CheckCircle, XCircle, RefreshCw, Mail, Trash2, Loader2, Bell, User, Shield, Zap, ShieldCheck } from 'lucide-react'

const FREQ_OPTIONS = [
  { label: 'Daily',        value: 'daily' },
  { label: 'Every 2 days', value: 'every2days' },
  { label: 'Weekly',       value: 'weekly' },
]

const timeAgo = (d) => {
  if (!d) return 'Never'
  const mins = Math.floor((Date.now() - new Date(d)) / 60000)
  if (mins < 1)  return 'Just now'
  if (mins < 60) return `${mins}m ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24)  return `${hrs}h ago`
  return `${Math.floor(hrs / 24)}d ago`
}

function Card({ children, className = '' }) {
  return (
    <div className={`bg-white rounded-2xl border border-gray-200/80 shadow-sm overflow-hidden ${className}`}>
      {children}
    </div>
  )
}

function CardHeader({ icon: Icon, iconBg = 'bg-indigo-50', iconColor = 'text-indigo-600', title, description, action }) {
  return (
    <div className="flex items-start justify-between px-6 pt-6 pb-5 border-b border-gray-100">
      <div className="flex items-start gap-3.5">
        <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${iconBg}`}>
          <Icon size={17} className={iconColor} />
        </div>
        <div>
          <h2 className="text-sm font-semibold text-gray-900 leading-tight">{title}</h2>
          {description && <p className="text-xs text-gray-400 mt-0.5 leading-relaxed max-w-sm">{description}</p>}
        </div>
      </div>
      {action && <div className="shrink-0 ml-4">{action}</div>}
    </div>
  )
}

function Field({ label, children, hint }) {
  return (
    <div>
      <label className="block text-xs font-medium text-gray-500 mb-1.5">{label}</label>
      {children}
      {hint && <p className="text-xs text-gray-400 mt-1">{hint}</p>}
    </div>
  )
}

function Input({ className = '', ...props }) {
  return (
    <input
      {...props}
      className={`w-full border border-gray-200 rounded-xl px-3.5 py-2.5 text-sm text-gray-900 placeholder-gray-400
        focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-400
        transition-all duration-150 ${className}`}
    />
  )
}

function Toggle({ enabled, onChange, disabled }) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => !disabled && onChange(!enabled)}
      className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors duration-200 focus:outline-none
        ${enabled ? 'bg-indigo-600' : 'bg-gray-200'} ${disabled ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer'}`}
    >
      <span className={`inline-block h-4.5 w-4.5 h-[18px] w-[18px] rounded-full bg-white shadow-sm transform transition-transform duration-200
        ${enabled ? 'translate-x-[22px]' : 'translate-x-[3px]'}`}
      />
    </button>
  )
}

export default function Settings() {
  const { user, setUser } = useAuth()

  const [gmail, setGmail]               = useState(null)
  const [gmailLoading, setGmailLoading] = useState(true)
  const [syncing, setSyncing]           = useState(false)

  const [freq, setFreq]                   = useState(user?.notifications?.summaryFrequency || 'daily')
  const [whatsappEnabled, setWhatsappEnabled] = useState(user?.notifications?.whatsapp ?? true)
  const [whatsappLoading, setWhatsappLoading] = useState(false)
  const [accountForm, setAccountForm]     = useState({ name: user?.name || '', email: user?.email || '' })
  const [savingAccount, setSavingAccount] = useState(false)

  const [pwForm, setPwForm]     = useState({ currentPassword: '', newPassword: '', confirm: '' })
  const [savingPw, setSavingPw] = useState(false)

  useEffect(() => {
    getGmailStatus()
      .then(res => setGmail(res.data.data))
      .catch(() => setGmail({ connected: false }))
      .finally(() => setGmailLoading(false))

    // Fetch WhatsApp notification settings
    getNotificationSettings()
      .then(res => setWhatsappEnabled(res.data.data.whatsapp))
      .catch(() => setWhatsappEnabled(true))
  }, [])

  const handleConnectGmail = async () => {
    try {
      const res = await connectGmail()
      window.location.href = res.data.data.url
    } catch (err) {
      toast.error(err.message || 'Failed to connect Gmail.')
    }
  }

  const handleSync = async () => {
    setSyncing(true)
    try {
      const res = await syncGmail()
      const { synced, newOpportunities } = res.data.data
      toast.success(`Synced ${synced} emails · ${newOpportunities} new opportunities`)
      const s = await getGmailStatus()
      setGmail(s.data.data)
    } catch (err) {
      toast.error(err.message || 'Sync failed.')
    } finally {
      setSyncing(false)
    }
  }

  const handleDisconnect = async () => {
    if (!confirm('Disconnect Gmail? Auto-tracking will stop.')) return
    try {
      await disconnectGmail()
      setGmail({ connected: false })
      toast.success('Gmail disconnected.')
    } catch (err) {
      toast.error(err.message || 'Failed to disconnect.')
    }
  }

  const handleFreqChange = async (value) => {
    setFreq(value)
    try {
      const res = await updateMe({ notifications: { summaryFrequency: value } })
      setUser(res.data.data.user)
      toast.success('Preference saved.')
    } catch (err) {
      toast.error(err.message || 'Failed to save.')
    }
  }

  const handleWhatsappToggle = async (value) => {
    setWhatsappLoading(true)
    try {
      await updateNotificationSettings({ whatsapp: value })
      setWhatsappEnabled(value)
      toast.success('WhatsApp notifications updated.')
    } catch (err) {
      toast.error(err.message || 'Failed to update WhatsApp settings.')
    } finally {
      setWhatsappLoading(false)
    }
  }

  const handleSaveAccount = async (e) => {
    e.preventDefault()
    setSavingAccount(true)
    try {
      const res = await updateMe({ name: accountForm.name })
      setUser(res.data.data.user)
      toast.success('Account updated.')
    } catch (err) {
      toast.error(err.message || 'Failed to update.')
    } finally {
      setSavingAccount(false)
    }
  }

  const handleChangePassword = async (e) => {
    e.preventDefault()
    if (pwForm.newPassword !== pwForm.confirm) { toast.error('Passwords do not match.'); return }
    setSavingPw(true)
    try {
      await changePassword({ currentPassword: pwForm.currentPassword, newPassword: pwForm.newPassword })
      toast.success('Password changed.')
      setPwForm({ currentPassword: '', newPassword: '', confirm: '' })
    } catch (err) {
      toast.error(err.message || 'Failed to change password.')
    } finally {
      setSavingPw(false)
    }
  }

  const handleDeleteAccount = async () => {
    if (!confirm('Delete your account? This cannot be undone.')) return
    toast.error('Account deletion not yet available.')
  }

  return (
    <div className="flex h-screen bg-[#f8f8fb] overflow-hidden">
      <Sidebar />

      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top bar */}
        <header className="bg-white border-b border-gray-100 h-14 flex items-center px-6 shrink-0">
          <div>
            <h1 className="text-sm font-semibold text-gray-900">Settings</h1>
            <p className="text-[11px] text-gray-400 leading-none mt-0.5">Manage your account and integrations</p>
          </div>
        </header>

        {/* Scrollable content */}
        <main className="flex-1 overflow-y-auto">
          <div className="max-w-[900px] mx-auto px-6 py-8 pb-28 lg:pb-10 space-y-4">

            {/* ── Gmail Integration ── */}
            <Card>
              <CardHeader
                icon={Zap}
                iconBg="bg-indigo-50"
                iconColor="text-indigo-600"
                title="College Email Integration"
                description={
                  gmail?.connected
                  ? `Syncing from ${gmail.syncedEmail}`
                  : 'Connect your college email to automatically track internships, hackathons, assessments, interviews, and placement opportunities.'
                }
                action={
                  gmail?.connected && !gmailLoading ? (
                    <div className="flex items-center gap-2">
                      <button
                        onClick={handleSync}
                        disabled={syncing}
                        className="flex items-center gap-1.5 text-xs font-medium border border-gray-200 text-gray-600 px-3 py-1.5 rounded-lg hover:bg-gray-50 transition-colors disabled:opacity-50"
                      >
                        {syncing ? <Loader2 size={12} className="animate-spin" /> : <RefreshCw size={12} />}
                        {syncing ? 'Syncing…' : 'Sync'}
                      </button>
                      <button
                        onClick={handleConnectGmail}
                        className="text-xs font-medium text-indigo-600 border border-indigo-200 px-3 py-1.5 rounded-lg hover:bg-indigo-50 transition-colors"
                      >
                        Reconnect
                      </button>
                    </div>
                  ) : null
                }
              />

              <div className="px-6 py-5">
                {gmailLoading ? (
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-gray-100 rounded-xl animate-pulse" />
                    <div className="space-y-2 flex-1">
                      <div className="h-3 bg-gray-100 rounded w-32 animate-pulse" />
                      <div className="h-3 bg-gray-100 rounded w-48 animate-pulse" />
                    </div>
                  </div>
                ) : gmail?.connected ? (
                  <>
                    <div className="flex items-center gap-4">
                      <div className="w-10 h-10 rounded-xl bg-green-50 flex items-center justify-center shrink-0">
                        <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" alt="Google" className="w-5 h-5" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium text-gray-900 truncate">{gmail.syncedEmail}</span>
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-green-700 bg-green-50 border border-green-200 px-2 py-0.5 rounded-full">
                            <CheckCircle size={10} /> Connected
                          </span>
                        </div>
                        <p className="text-xs text-gray-400 mt-0.5">Last synced: {timeAgo(gmail.lastSyncedAt)}</p>
                      </div>
                    </div>
                    <p className="text-xs text-gray-400 mt-4 flex items-center gap-1.5">
                      <ShieldCheck size={12} className="text-green-500 shrink-0" />
                      CareerCopilot only processes opportunity-related emails. Personal, banking, and unrelated emails are ignored.
                    </p>
                  </>
                ) : (
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-gray-100 flex items-center justify-center shrink-0">
                        <XCircle size={18} className="text-gray-400" />
                      </div>
                      <div>
                        <p className="text-sm font-medium text-gray-700">Not connected</p>
                        <p className="text-xs text-gray-400 mt-0.5">Connect your college email to start auto-tracking opportunities</p>
                      </div>
                    </div>
                    <button
                      onClick={handleConnectGmail}
                      className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium px-4 py-2 rounded-xl transition-colors"
                    >
                      <Mail size={14} /> Connect College Email
                    </button>
                  </div>
                )}
              </div>
            </Card>

            {/* ── Notifications ── */}
            <Card>
              <CardHeader
                icon={Bell}
                iconBg="bg-amber-50"
                iconColor="text-amber-500"
                title="Notifications"
                description="Control how and when CareerCopilot keeps you updated."
              />

              <div className="divide-y divide-gray-100">
                {/* WhatsApp */}
                <div className="flex items-center justify-between px-6 py-4">
                  <div>
                    <p className="text-sm font-medium text-gray-800">WhatsApp Alerts</p>
                    <p className="text-xs text-gray-400 mt-0.5">Receive assessment, interview and deadline reminders via WhatsApp</p>
                  </div>
                  <div className="flex items-center gap-2.5 shrink-0 ml-6">
                    <Toggle
                      enabled={whatsappEnabled}
                      onChange={handleWhatsappToggle}
                      disabled={whatsappLoading}
                    />
                  </div>
                </div>

                {/* Frequency */}
                <div className="px-6 py-4">
                  <div className="flex items-start justify-between gap-6">
                    <div>
                      <p className="text-sm font-medium text-gray-800">Email Summary Frequency</p>
                      <p className="text-xs text-gray-400 mt-0.5">How often you receive a digest of your job activity</p>
                    </div>
                    {/* Segmented control */}
                    <div className="flex shrink-0 bg-gray-100 rounded-xl p-1 gap-0.5">
                      {FREQ_OPTIONS.map(opt => (
                        <button
                          key={opt.value}
                          onClick={() => handleFreqChange(opt.value)}
                          className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all duration-150 ${
                            freq === opt.value
                              ? 'bg-white text-indigo-700 shadow-sm'
                              : 'text-gray-500 hover:text-gray-700'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </Card>

            {/* ── Account ── */}
            <Card>
              <CardHeader
                icon={User}
                iconBg="bg-blue-50"
                iconColor="text-blue-500"
                title="Account"
                description="Manage your profile information."
              />
              <form onSubmit={handleSaveAccount}>
                <div className="px-6 py-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Field label="Display name">
                    <Input
                      type="text"
                      value={accountForm.name}
                      onChange={e => setAccountForm({ ...accountForm, name: e.target.value })}
                    />
                  </Field>
                  <Field label="Email address" hint="Linked to your Google account — cannot be changed here.">
                    <Input
                      type="email"
                      value={accountForm.email}
                      readOnly
                      className="bg-gray-50 text-gray-400 cursor-not-allowed focus:ring-0 focus:border-gray-200"
                    />
                  </Field>
                </div>
                <div className="flex justify-end px-6 py-4 border-t border-gray-100 bg-gray-50/60">
                  <button
                    type="submit"
                    disabled={savingAccount}
                    className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold px-5 py-2 rounded-xl transition-colors disabled:opacity-60"
                  >
                    {savingAccount && <Loader2 size={13} className="animate-spin" />}
                    {savingAccount ? 'Saving…' : 'Save changes'}
                  </button>
                </div>
              </form>
            </Card>

            {/* ── Password ── */}
            {user?.password !== null && (
              <Card>
                <CardHeader
                  icon={Shield}
                  iconBg="bg-violet-50"
                  iconColor="text-violet-500"
                  title="Password"
                  description="Use a strong, unique password to protect your account."
                />
                <form onSubmit={handleChangePassword}>
                  <div className="px-6 py-5 space-y-4">
                    <Field label="Current password">
                      <Input
                        type="password"
                        required
                        value={pwForm.currentPassword}
                        onChange={e => setPwForm({ ...pwForm, currentPassword: e.target.value })}
                      />
                    </Field>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <Field label="New password">
                        <Input
                          type="password"
                          required
                          value={pwForm.newPassword}
                          onChange={e => setPwForm({ ...pwForm, newPassword: e.target.value })}
                        />
                      </Field>
                      <Field label="Confirm new password">
                        <Input
                          type="password"
                          required
                          value={pwForm.confirm}
                          onChange={e => setPwForm({ ...pwForm, confirm: e.target.value })}
                        />
                      </Field>
                    </div>
                  </div>
                  <div className="flex justify-end px-6 py-4 border-t border-gray-100 bg-gray-50/60">
                    <button
                      type="submit"
                      disabled={savingPw}
                      className="flex items-center gap-2 border border-gray-200 text-gray-700 hover:bg-gray-100 text-sm font-semibold px-5 py-2 rounded-xl transition-colors disabled:opacity-60"
                    >
                      {savingPw && <Loader2 size={13} className="animate-spin" />}
                      {savingPw ? 'Updating…' : 'Update password'}
                    </button>
                  </div>
                </form>
              </Card>
            )}

            {/* ── Danger Zone ── */}
            <div>
              <p className="text-[11px] font-semibold text-red-400 uppercase tracking-widest mb-3 px-1">Danger Zone</p>
              <Card>
                <div className="divide-y divide-gray-100">
                  {gmail?.connected && (
                    <div className="flex items-center justify-between px-6 py-4">
                      <div>
                        <p className="text-sm font-medium text-gray-800">Disconnect College Email</p>
                        <p className="text-xs text-gray-400 mt-0.5">Auto-tracking stops. Existing opportunity data is preserved.</p>
                      </div>
                      <button
                        onClick={handleDisconnect}
                        className="shrink-0 ml-6 text-sm font-medium text-red-600 border border-red-200 px-4 py-1.5 rounded-lg hover:bg-red-50 transition-colors"
                      >
                        Disconnect
                      </button>
                    </div>
                  )}
                  <div className="flex items-center justify-between px-6 py-4">
                    <div>
                      <p className="text-sm font-medium text-gray-800">Delete Account</p>
                      <p className="text-xs text-gray-400 mt-0.5">Permanently remove your account and all data. Irreversible.</p>
                    </div>
                    <button
                      onClick={handleDeleteAccount}
                      className="shrink-0 ml-6 flex items-center gap-1.5 text-sm font-medium text-white bg-red-600 hover:bg-red-700 px-4 py-1.5 rounded-lg transition-colors"
                    >
                      <Trash2 size={13} /> Delete
                    </button>
                  </div>
                </div>
              </Card>
            </div>

          </div>
        </main>
      </div>

      <MobileNav />
    </div>
  )
}
