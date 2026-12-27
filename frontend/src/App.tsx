import { useEffect, useState } from 'react'
import Login from './pages/Login'
import Register from './pages/Register'
import { getMe, logout } from './lib/api'
import type { User } from './lib/api'

function App() {
  const [user, setUser] = useState<User | null>(null)
  const [page, setPage] = useState<'login' | 'register'>('login')
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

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
    try {
      await logout()
      setUser(null)
      setPage('login')
      setMessage('')
      setError('')
    } catch {
      setError('Logout failed')
    }
  }

  if (loading) {
    return <p>Checking authentication...</p>
  }

  if (user) {
    return (
      <div className="auth-page">
        <h1>Nekomo</h1>
        <p>Logged in as {user.name}</p>
        <p>{user.email}</p>

        {error && <p className="error">{error}</p>}

        <button onClick={handleLogout}>Logout</button>
      </div>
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
