import { GoogleLogin } from '@react-oauth/google'
import { googleLogin } from '../lib/api'
import type { User } from '../lib/api'

interface GoogleButtonProps {
  onSuccess: (user: User) => void
  onError: (message: string) => void
  setLoading: (loading: boolean) => void
}

export default function GoogleButton({
  onSuccess,
  onError,
  setLoading,
}: GoogleButtonProps) {
  async function handleGoogleLogin(credential: string) {
    onError('')
    setLoading(true)

    try {
      const user = await googleLogin(credential)
      onSuccess(user)
    } catch (error) {
      onError(
        error instanceof Error ? error.message : 'Google login failed'
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <GoogleLogin
      text="continue_with"
      onSuccess={response => {
        if (!response.credential) {
          onError('Google did not return a credential')
          return
        }

        handleGoogleLogin(response.credential)
      }}
      onError={() => onError('Google login failed')}
    />
  )
}