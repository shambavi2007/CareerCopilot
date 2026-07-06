import { useEffect } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { Loader2 } from 'lucide-react'

export default function OAuthCallback() {
  const [params] = useSearchParams()
  const { loadUser } = useAuth()
  const navigate = useNavigate()

  useEffect(() => {
    const token = params.get('token')
    if (!token) { navigate('/login'); return }
    localStorage.setItem('cc_token', token)
    loadUser().then(() => navigate('/dashboard'))
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center gap-4">
      <Loader2 size={32} className="text-indigo-600 animate-spin" />
      <p className="text-gray-600 font-medium">Signing you in...</p>
    </div>
  )
}
