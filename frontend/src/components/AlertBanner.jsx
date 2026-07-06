import { AlertTriangle } from "lucide-react"

export default function AlertBanner({ items }) {
  if (!items.length) return null
  return (
    <div className="bg-amber-50 border border-amber-200 rounded-lg px-4 py-3 flex items-start gap-3 mb-4">
      <AlertTriangle size={18} className="text-amber-600 mt-0.5 shrink-0" />
      <div>
        <p className="text-sm font-semibold text-amber-800">Urgent — Action required within 24 hours</p>
        <ul className="mt-1 space-y-0.5">
          {items.map(o => (
            <li key={o.id} className="text-sm text-amber-700">
              {o.company} ({o.role}) — {o.action} · Deadline: {o.deadline}
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
