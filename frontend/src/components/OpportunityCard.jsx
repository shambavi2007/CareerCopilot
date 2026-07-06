import { useNavigate } from "react-router-dom"
import StatusBadge from "./StatusBadge"
import { ChevronRight } from "lucide-react"

export default function OpportunityCard({ opp }) {
  const navigate = useNavigate()
  return (
    <div
      className="bg-white border border-gray-100 rounded-xl p-4 flex items-center justify-between gap-4 cursor-pointer hover:shadow-sm transition-shadow"
      onClick={() => navigate(`/opportunity/${opp.id}`)}
    >
      <div className="min-w-0">
        <p className="font-semibold text-gray-900 truncate">{opp.company}</p>
        <p className="text-sm text-gray-500 truncate">{opp.role} · {opp.type}</p>
        <div className="mt-2 flex items-center gap-2">
          <StatusBadge status={opp.status} />
          {opp.deadline !== "—" && (
            <span className="text-xs text-gray-400">Due {opp.deadline}</span>
          )}
        </div>
      </div>
      <ChevronRight size={16} className="text-gray-400 shrink-0" />
    </div>
  )
}
