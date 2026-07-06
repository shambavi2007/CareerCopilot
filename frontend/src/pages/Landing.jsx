import { Link } from "react-router-dom"
import Navbar from "../components/Navbar"
import { Mail, BrainCircuit, LayoutDashboard, Activity, Bell, MessageCircle, ArrowRight } from "lucide-react"

const features = [
  { icon: Mail,          title: "College Email Sync",     desc: "Connects directly to your college Gmail. No separate account needed — just link what you already use." },
  { icon: BrainCircuit,  title: "AI Extraction",          desc: "Gemini AI parses every opportunity email and extracts company, role, deadline, and next steps automatically." },
  { icon: LayoutDashboard, title: "Opportunity Dashboard", desc: "Internships, hackathons, placements, and competitions — all in one filterable dashboard." },
  { icon: Activity,      title: "Status Tracking",        desc: "Tracks every stage: Applied → Assessment → Interview → Offer, updated from your emails." },
  { icon: Bell,          title: "Deadline Alerts",        desc: "Get reminders before assessment and interview deadlines so you never miss a step." },
  { icon: MessageCircle, title: "WhatsApp Notifications", desc: "Get urgent alerts on WhatsApp for interviews and deadlines.", badge: "Coming Soon" },
]

const steps = [
  { n: "01", title: "Connect College Email", desc: "Link your existing college Gmail with one click. Read-only access — we never send, delete, or modify emails." },
  { n: "02", title: "AI Reads Emails",       desc: "Our AI scans only opportunity-related emails and extracts company, role, status, deadlines, and next actions." },
  { n: "03", title: "Dashboard Updates",     desc: "Your opportunity dashboard refreshes automatically — internships, hackathons, placements, all in one place." },
]

export default function Landing() {
  return (
    <div className="min-h-screen bg-white">
      <Navbar />

      {/* Hero */}
      <section className="pt-32 pb-20 px-4 text-center bg-gradient-to-b from-indigo-50 to-white">
        <div className="max-w-3xl mx-auto">
          <span className="inline-block bg-indigo-100 text-indigo-700 text-xs font-semibold px-3 py-1 rounded-full mb-6">
            Built for Indian students 🇮🇳
          </span>
          <h1 className="text-4xl md:text-5xl font-extrabold text-gray-900 leading-tight">
            Never miss an internship<br />update again
          </h1>
          <p className="mt-5 text-lg text-gray-600 max-w-xl mx-auto">
            Connect your college email and let CareerCopilot auto-track every internship, hackathon, placement, and assessment — from Internshala, Unstop, LinkedIn, and more.
          </p>
          <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
            <Link to="/signup" className="bg-indigo-600 text-white px-6 py-3 rounded-xl font-semibold hover:bg-indigo-700 transition-colors flex items-center gap-2">
              Get Started Free <ArrowRight size={16} />
            </Link>
            <a href="#how-it-works" className="border border-gray-200 text-gray-700 px-6 py-3 rounded-xl font-semibold hover:bg-gray-50 transition-colors">
              See Demo
            </a>
          </div>
          {/* Platform pills */}
          <div className="mt-10 flex flex-wrap items-center justify-center gap-2 text-sm text-gray-500">
            {["Internshala", "Unstop", "LinkedIn", "Foundit", "Company Portals"].map(p => (
              <span key={p} className="bg-white border border-gray-200 rounded-full px-3 py-1 shadow-sm">{p}</span>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how-it-works" className="py-20 px-4 bg-white">
        <div className="max-w-5xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold text-center text-gray-900 mb-12">How it works</h2>
          <div className="grid md:grid-cols-3 gap-8">
            {steps.map(s => (
              <div key={s.n} className="text-center">
                <div className="w-12 h-12 rounded-full bg-indigo-600 text-white font-bold text-lg flex items-center justify-center mx-auto mb-4">
                  {s.n}
                </div>
                <h3 className="font-semibold text-gray-900 mb-2">{s.title}</h3>
                <p className="text-sm text-gray-500 leading-relaxed">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="py-20 px-4 bg-gray-50">
        <div className="max-w-5xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold text-center text-gray-900 mb-12">Everything you need</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {features.map(f => (
              <div key={f.title} className="bg-white rounded-xl p-6 border border-gray-100 shadow-sm hover:shadow-md transition-shadow">
                <div className="flex items-start justify-between mb-3">
                  <div className="bg-indigo-50 p-2.5 rounded-lg">
                    <f.icon size={20} className="text-indigo-600" />
                  </div>
                  {f.badge && (
                    <span className="text-xs bg-amber-100 text-amber-700 font-medium px-2 py-0.5 rounded-full">{f.badge}</span>
                  )}
                </div>
                <h3 className="font-semibold text-gray-900 mb-1">{f.title}</h3>
                <p className="text-sm text-gray-500 leading-relaxed">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Banner */}
      <section className="py-16 px-4 bg-indigo-600 text-white text-center">
        <h2 className="text-2xl md:text-3xl font-bold mb-3">Ready to take control of your career?</h2>
        <p className="text-indigo-200 mb-7">Join thousands of students tracking opportunities smarter.</p>
        <Link to="/signup" className="bg-white text-indigo-700 font-semibold px-6 py-3 rounded-xl hover:bg-indigo-50 transition-colors inline-flex items-center gap-2">
          Get Started Free <ArrowRight size={16} />
        </Link>
      </section>

      {/* Footer */}
      <footer className="bg-gray-900 text-gray-400 py-12 px-4">
        <div className="max-w-5xl mx-auto flex flex-col md:flex-row items-center justify-between gap-6">
          <div>
            <p className="text-white font-bold text-lg flex items-center gap-2">
              <span>🎓</span> CareerCopilot
            </p>
            <p className="text-sm mt-1">Your AI-powered opportunity manager</p>
          </div>
          <div className="flex gap-6 text-sm">
            <a href="#features" className="hover:text-white transition-colors">Features</a>
            <a href="#how-it-works" className="hover:text-white transition-colors">How it works</a>
            <Link to="/login" className="hover:text-white transition-colors">Sign in</Link>
            <Link to="/signup" className="hover:text-white transition-colors">Sign up</Link>
          </div>
        </div>
        <p className="text-center text-xs mt-8 text-gray-600">© 2025 CareerCopilot. Built for students, by students.</p>
      </footer>
    </div>
  )
}
