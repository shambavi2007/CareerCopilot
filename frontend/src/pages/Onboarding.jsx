import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Briefcase, Mail, ShieldCheck, CheckCircle, ArrowRight, Loader2, GraduationCap } from 'lucide-react'
import { connectGmail } from '../api/gmail.api'
import toast from 'react-hot-toast'

export default function Onboarding() {
  const navigate = useNavigate()
  const [step, setStep]             = useState(1)
  const [connecting, setConnecting] = useState(false)

  const handleConnectGmail = async () => {
    setConnecting(true)
    try {
      const res = await connectGmail()
      window.location.href = res.data.data.url
    } catch (err) {
      toast.error(err.message || 'Failed to start email connection.')
      setConnecting(false)
    }
  }

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center p-4">
      {/* Progress dots */}
      <div className="flex gap-2 mb-8">
        {[1, 2, 3].map(n => (
          <div key={n} className={`w-2.5 h-2.5 rounded-full transition-colors ${n <= step ? 'bg-indigo-600' : 'bg-gray-200'}`} />
        ))}
      </div>

      <div className="w-full max-w-lg bg-white rounded-2xl shadow-sm border border-gray-100 p-8">

        {/* ── Step 1: Welcome ── */}
        {step === 1 && (
          <div className="text-center">
            <div className="bg-indigo-50 w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-6">
              <GraduationCap size={28} className="text-indigo-600" />
            </div>
            <h1 className="text-2xl font-bold text-gray-900 mb-2">Welcome to CareerCopilot 👋</h1>
            <p className="text-gray-500 mb-8">
              Let's connect your college email so we can auto-track every opportunity for you.
            </p>

            <div className="bg-indigo-50 rounded-xl p-5 text-left mb-6">
              <h2 className="font-semibold text-gray-900 flex items-center gap-2 mb-3">
                <Mail size={18} className="text-indigo-600" /> How it works
              </h2>
              <ul className="space-y-2.5 text-sm text-gray-600">
                <li className="flex items-start gap-2">
                  <CheckCircle size={14} className="text-green-500 mt-0.5 shrink-0" />
                  Connect the Gmail you use for internship and hackathon applications
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle size={14} className="text-green-500 mt-0.5 shrink-0" />
                  AI reads only opportunity-related emails — Internshala, Unstop, LinkedIn, placement drives
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle size={14} className="text-green-500 mt-0.5 shrink-0" />
                  Your dashboard updates automatically with status, deadlines, and next actions
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle size={14} className="text-green-500 mt-0.5 shrink-0" />
                  Personal, banking, and unrelated emails are completely ignored
                </li>
              </ul>
            </div>

            <div className="bg-amber-50 border border-amber-100 rounded-xl px-4 py-3 text-left mb-8">
              <p className="text-xs text-amber-700">
                <span className="font-semibold">No separate email needed.</span> Just use the college or personal Gmail you already apply with.
              </p>
            </div>

            <button
              onClick={() => setStep(2)}
              className="w-full bg-indigo-600 text-white py-3 rounded-xl font-semibold hover:bg-indigo-700 transition-colors flex items-center justify-center gap-2"
            >
              Got it, let's connect <ArrowRight size={16} />
            </button>
          </div>
        )}

        {/* ── Step 2: Connect Email ── */}
        {step === 2 && (
          <div className="text-center">
            <div className="bg-green-50 w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-6">
              <Mail size={28} className="text-green-600" />
            </div>
            <h1 className="text-2xl font-bold text-gray-900 mb-2">Connect your college email</h1>
            <p className="text-gray-500 mb-2">
              Sign in with the Gmail account you use for applications and opportunities.
            </p>
            <p className="text-xs text-gray-400 mb-8">
              e.g. your college ID email or the Gmail you use on Internshala / Unstop
            </p>

            <button
              onClick={handleConnectGmail}
              disabled={connecting}
              className="w-full flex items-center justify-center gap-3 bg-indigo-600 text-white py-3.5 rounded-xl font-semibold text-base hover:bg-indigo-700 transition-colors mb-6 disabled:opacity-70"
            >
              {connecting
                ? <><Loader2 size={18} className="animate-spin" /> Redirecting to Google...</>
                : <><img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" alt="" className="w-5 h-5" /> Connect College Email</>
              }
            </button>

            <div className="bg-gray-50 rounded-xl p-5 text-left space-y-3">
              {[
                {
                  title: 'Read-only access',
                  desc: 'We can only read emails. We cannot send, delete, or modify anything in your inbox.',
                },
                {
                  title: 'Only opportunity emails are processed',
                  desc: 'OTPs, banking alerts, shopping, and personal emails are completely ignored by the AI.',
                },
                {
                  title: 'Revoke anytime',
                  desc: 'Disconnect your email from Settings with one click. Your tracked data is preserved.',
                },
              ].map(item => (
                <div key={item.title} className="flex items-start gap-3">
                  <ShieldCheck size={18} className="text-green-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-medium text-gray-800">{item.title}</p>
                    <p className="text-xs text-gray-500">{item.desc}</p>
                  </div>
                </div>
              ))}
            </div>

            <button onClick={() => setStep(1)} className="mt-5 text-sm text-gray-400 hover:text-gray-600 transition-colors">
              ← Back
            </button>
          </div>
        )}

        {/* ── Step 3: Done ── */}
        {step === 3 && (
          <div className="text-center py-4">
            <div className="bg-green-50 w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-6">
              <CheckCircle size={40} className="text-green-500" />
            </div>
            <h1 className="text-2xl font-bold text-gray-900 mb-2">You're all set! 🎉</h1>
            <p className="text-gray-500 mb-8">
              Your college email is connected. CareerCopilot will now auto-track internships, hackathons, assessments, and placement emails.
            </p>
            <button
              onClick={() => navigate('/dashboard')}
              className="w-full bg-indigo-600 text-white py-3 rounded-xl font-semibold hover:bg-indigo-700 transition-colors flex items-center justify-center gap-2"
            >
              Go to Dashboard <ArrowRight size={16} />
            </button>
          </div>
        )}

      </div>
    </div>
  )
}
