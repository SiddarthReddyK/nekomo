import { useState } from 'react'
import type { SyntheticEvent } from 'react'
import { register } from '../lib/api'
import type { User } from '../lib/api'
import GoogleButton from '../components/GoogleButton'

interface RegisterProps {
  onRegistered: () => void
  onLogin: () => void
  onGoogleLogin: (user: User) => void
}

export default function Register({
  onRegistered,
  onLogin,
  onGoogleLogin,
}: RegisterProps) {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault()

    setError('')
    setLoading(true)

    try {
      await register(name.trim(), email, password)
      onRegistered()
    } catch (error) {
      setError(
        error instanceof Error ? error.message : 'Registration failed'
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="auth-page">
      <h1>Nekomo</h1>
      <h2>Register</h2>

      <form onSubmit={handleSubmit}>
        <label htmlFor="name">Name</label>
        <input
          id="name"
          type="text"
          autoComplete="name"
          value={name}
          onChange={event => setName(event.target.value)}
          maxLength={100}
          required
        />

        <label htmlFor="email">Email</label>
        <input
          id="email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={event => setEmail(event.target.value)}
          maxLength={255}
          required
        />

        <label htmlFor="password">Password</label>
        <input
          id="password"
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={event => setPassword(event.target.value)}
          minLength={8}
          maxLength={128}
          required
        />

        {error && <p className="error">{error}</p>}

        <button type="submit" disabled={loading || !name.trim()}>
          {loading ? 'Creating account...' : 'Register'}
        </button>
      </form>
      <p>or</p>

      {!loading && (
        <GoogleButton
          onSuccess={onGoogleLogin}
          onError={setError}
          setLoading={setLoading}
        />
      )} 
      <p>
        Already have an account?{' '}
        <button className="link" onClick={onLogin} disabled={loading}>
          Login
        </button>
      </p>
    </div>
  )
}