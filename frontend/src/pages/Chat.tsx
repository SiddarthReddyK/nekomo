import Composer from '../components/Composer'
import MessageList from '../components/MessageList'
import { useChatStore } from '../store/chatStore'
import type { User } from '../lib/api'

interface ChatProps {
  user: User
  onLogout: () => Promise<void>
  logoutError: string
  loggingOut: boolean
}

export default function Chat({
  user,
  onLogout,
  logoutError,
  loggingOut,
}: ChatProps) {
  const error = useChatStore(state => state.error)
  const isStreaming = useChatStore(state => state.isStreaming)

  return (
    <main className="chat-page">
      <header className="chat-header">
        <h1>Nekomo</h1>

        <div className="chat-account">
          <span>{user.name}</span>

          <button
            onClick={onLogout}
            disabled={isStreaming || loggingOut}
          >
            Logout
          </button>
        </div>
      </header>

      <MessageList />

      {error && <p className="error">{error}</p>}

      {logoutError && (
        <p className="error">{logoutError}</p>
      )}

      {!loggingOut && <Composer />}
    </main>
  )
}