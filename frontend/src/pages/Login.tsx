import { useState } from 'react'
import type { SyntheticEvent } from 'react'
import { login } from '../lib/api'
import type { User } from '../lib/api'
import GoogleButton from '../components/GoogleButton'
interface LoginProps {
  onLogin: (user: User) => void
  onRegister: () => void
  message?: string
}

export default function Login({
  onLogin,
  onRegister,
  message,
}: LoginProps) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault()

    setError('')
    setLoading(true)

    try {
      const user = await login(email, password)
      onLogin(user)
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Login failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="auth-page">
      <h1>Nekomo</h1>
      <h2>Login</h2>

      {message && <p className="success">{message}</p>}

      <form onSubmit={handleSubmit}>
        <label htmlFor="email">Email</label>
        <input
          id="email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={event => setEmail(event.target.value)}
          required
        />

        <label htmlFor="password">Password</label>
        <input
          id="password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={event => setPassword(event.target.value)}
          required
        />

        {error && <p className="error">{error}</p>}

        <button type="submit" disabled={loading}>
          {loading ? 'Logging in...' : 'Login'}
        </button>
      </form>
      <p>or</p>

      {!loading && (
        <GoogleButton
          onSuccess={onLogin}
          onError={setError}
          setLoading={setLoading}
        />
      )} 
      <p>
        Don't have an account?{' '}
        <button className="link" onClick={onRegister} disabled={loading}>
          Register
        </button>
      </p>
    </div>
  )
}