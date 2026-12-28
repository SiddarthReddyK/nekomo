import { useEffect } from 'react'
import { useMatch } from 'react-router'
import { useQuery } from '@tanstack/react-query'

import Composer from '../components/Composer'
import Greeting from '../components/Greeting'
import MessageList from '../components/MessageList'
import Sidebar from '../components/Sidebar'
import { useChatStore } from '../store/chatStore'
import { getMessages } from '../lib/api'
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
  const match = useMatch('/c/:chatId')
  const urlChatId = match?.params.chatId ?? null

  const chatId = useChatStore(state => state.chatId)
  const error = useChatStore(state => state.error)
  const isStreaming = useChatStore(state => state.isStreaming)
  const loadChat = useChatStore(state => state.loadChat)
  const resetChat = useChatStore(state => state.resetChat)
  const messages = useChatStore(state => state.messages)

  const needsHistory = Boolean(
    urlChatId && urlChatId !== chatId && !isStreaming
  )

  const {
    data: history,
    isFetching,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['messages', user.id, urlChatId],
    queryFn: () => {
      if (!urlChatId) {
        throw new Error('Missing chat ID')
      }

      return getMessages(urlChatId)
    },
    enabled: needsHistory,
    staleTime: 0,
    gcTime: 0,
    retry: false,
  })

  useEffect(() => {
    if (isStreaming) return

    if (!urlChatId) {
      if (chatId) {
        resetChat()
      }

      return
    }

    if (
      history &&
      !isFetching &&
      !isError &&
      urlChatId !== chatId
    ) {
      loadChat(urlChatId, history)
    }
  }, [
    urlChatId,
    chatId,
    history,
    isFetching,
    isError,
    isStreaming,
    loadChat,
    resetChat,
  ])

  const switchingChat = urlChatId !== chatId && !isStreaming

  return (
    <div className="chat-layout">
      <Sidebar userId={user.id} />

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

        {switchingChat ? (
          isError ? (
            <div>
              <p className="error">
                Could not load this conversation.
              </p>

              <button onClick={() => refetch()}>
                Retry
              </button>
            </div>
          ) : (
            <p>Loading conversation...</p>
          )
        ) : (
          <>
            {!chatId && messages.length === 0 ? (
              <Greeting name={user.name} />
            ) : (
              <MessageList key={chatId ?? 'new'} />
            )}

            {error && <p className="error">{error}</p>}

            {!loggingOut && <Composer />}
          </>
        )}

        {logoutError && (
          <p className="error">{logoutError}</p>
        )}
      </main>
    </div>
  )
}
