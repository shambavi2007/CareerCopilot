const Bar = ({ w = 'w-full', h = 'h-4' }) => (
  <div className={`${w} ${h} bg-gray-200 rounded-lg animate-pulse`} />
)

export default function SkeletonLoader({ type = 'table' }) {
  if (type === 'cards') return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
      {[...Array(4)].map((_, i) => (
        <div key={i} className="bg-white rounded-xl border border-gray-100 p-5 h-24 flex items-center gap-4">
          <div className="w-12 h-12 rounded-lg bg-gray-200 animate-pulse shrink-0" />
          <div className="flex-1 space-y-2">
            <Bar w="w-3/4" h="h-3" />
            <Bar w="w-1/2" h="h-6" />
          </div>
        </div>
      ))}
    </div>
  )

  if (type === 'table') return (
    <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
      <div className="h-10 bg-gray-50 border-b border-gray-100" />
      {[...Array(5)].map((_, i) => (
        <div key={i} className="flex items-center gap-4 px-4 py-3.5 border-b border-gray-50">
          <Bar w="w-28" />
          <Bar w="w-24" />
          <Bar w="w-20" />
          <Bar w="w-16" />
          <Bar w="w-32" />
          <Bar w="w-14" />
        </div>
      ))}
    </div>
  )

  if (type === 'detail') return (
    <div className="space-y-5">
      {[...Array(4)].map((_, i) => (
        <div key={i} className="bg-white rounded-xl border border-gray-100 p-5 space-y-3">
          <Bar w="w-1/4" h="h-3" />
          <Bar w="w-3/4" />
          <Bar w="w-1/2" />
        </div>
      ))}
    </div>
  )

  return null
}
