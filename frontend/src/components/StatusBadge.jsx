const colors = {
  Applied:    "bg-blue-100 text-blue-700",
  Assessment: "bg-amber-100 text-amber-700",
  Interview:  "bg-green-100 text-green-700",
  Offer:      "bg-emerald-100 text-emerald-700",
  Rejected:   "bg-gray-100 text-gray-600",
}

export default function StatusBadge({ status }) {
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${colors[status] ?? "bg-gray-100 text-gray-600"}`}>
      {status}
    </span>
  )
}
