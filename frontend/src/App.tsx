import { useEffect, useState } from 'react'
import Login from './pages/Login'
import Register from './pages/Register'
import Chat from './pages/Chat'
import { getMe, logout } from './lib/api'
import { useChatStore } from './store/chatStore'
import type { User } from './lib/api'
import { useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router'

function App() {
  const [user, setUser] = useState<User | null>(null)
  const [page, setPage] = useState<'login' | 'register'>('login')
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [loggingOut, setLoggingOut] = useState(false)
  const navigate = useNavigate()
  const resetChat = useChatStore(state => state.resetChat)
  const queryClient = useQueryClient()


  useEffect(() => {
    let ignore = false

    async function checkAuth() {
      try {
        const currentUser = await getMe()

        if (!ignore) {
          setUser(currentUser)
        }
      } catch {
        if (!ignore) {
          setError('Unable to connect to the server')
        }
      } finally {
        if (!ignore) {
          setLoading(false)
        }
      }
    }

    checkAuth()

    return () => {
      ignore = true
    }
  }, [])

  async function handleLogout() {
    setLoggingOut(true)

    try {
      await logout()
      queryClient.clear()
      resetChat()
      navigate('/', { replace: true })
      setUser(null)
      setPage('login')
      setMessage('')
      setError('')
    } catch {
      setError('Logout failed')
    } finally {
      setLoggingOut(false)
    }
  }

  if (loading) {
    return <p>Checking authentication...</p>
  }

  if (user) {
    return (
      <Chat
        user={user}
        onLogout={handleLogout}
        logoutError={error}
        loggingOut={loggingOut}
      />
    )
  }

  if (error) {
    return (
      <div className="auth-page">
        <p className="error">{error}</p>
        <button onClick={() => window.location.reload()}>
          Retry
        </button>
      </div>
    )
  }

    if (page === 'register') {
    return (
      <Register
        onLogin={() => setPage('login')}
        onGoogleLogin={setUser}
        onRegistered={() => {
          setMessage('Account created. Please log in.')
          setPage('login')
        }}
      />
    )
  }

  return (
    <Login
      message={message}
      onLogin={setUser}
      onRegister={() => {
        setMessage('')
        setPage('register')
      }}
    />
  )
}

export default App
