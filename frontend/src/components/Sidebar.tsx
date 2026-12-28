import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import {
  useQuery,
  useQueryClient,
  useMutation,
} from '@tanstack/react-query'

import { getChats, renameChat, deleteChat } from '../lib/api'
import { useChatStore } from '../store/chatStore'

interface SidebarProps {
  userId: string
}

export default function Sidebar({ userId }: SidebarProps) {
  const queryClient = useQueryClient()
  const navigate = useNavigate()

  const chatId = useChatStore(state => state.chatId)
  const isStreaming = useChatStore(state => state.isStreaming)
  const resetChat = useChatStore(state => state.resetChat)

  const [menuId, setMenuId] = useState<string | null>(null)
  const [actionError, setActionError] = useState('')

  const {
    data: chats = [],
    isPending,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['chats', userId],
    queryFn: getChats,
  })

  useEffect(() => {
    if (chatId) {
      void queryClient.invalidateQueries({
        queryKey: ['chats', userId],
      })
    }
  }, [chatId, isStreaming, queryClient, userId])

  useEffect(() => {
    function closeMenu() {
      setMenuId(null)
    }

    document.addEventListener('click', closeMenu)

    return () => {
      document.removeEventListener('click', closeMenu)
    }
  }, [])

  const renameMutation = useMutation({
    mutationFn: ({ id, title }: { id: string; title: string }) =>
      renameChat(id, title),

    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ['chats', userId],
      })
    },

    onError: () => {
      setActionError('Failed to rename conversation')
    },
  })

  const deleteMutation = useMutation({
    mutationFn: deleteChat,

    onSuccess: async (_, deletedId) => {
      if (useChatStore.getState().chatId === deletedId) {
        resetChat()
        navigate('/', { replace: true })
      }

      queryClient.removeQueries({
        queryKey: ['messages', userId, deletedId],
      })

      await queryClient.invalidateQueries({
        queryKey: ['chats', userId],
      })
    },

    onError: () => {
      setActionError('Failed to delete conversation')
    },
  })

  const busy =
    isStreaming ||
    renameMutation.isPending ||
    deleteMutation.isPending

  function handleRename(id: string, currentTitle: string) {
    setMenuId(null)
    setActionError('')

    const title = window.prompt(
      'Rename conversation',
      currentTitle
    )

    if (title === null) return

    const trimmed = title.trim()

    if (!trimmed || trimmed.length > 255) {
      setActionError('Title must contain 1 to 255 characters')
      return
    }

    if (trimmed === currentTitle) return

    renameMutation.mutate({ id, title: trimmed })
  }

  function handleDelete(id: string, title: string) {
    setMenuId(null)
    setActionError('')

    const confirmed = window.confirm(
      `Delete "${title}"?\n\nThis will permanently delete all its messages.`
    )

    if (!confirmed) return

    deleteMutation.mutate(id)
  }

  return (
    <aside className="sidebar">
      <button
        className="new-chat-button"
        onClick={() => {
          resetChat()
          navigate('/')
          setActionError('')
        }}
        disabled={busy}
      >
        + New chat
      </button>

      <h3>Chats</h3>

      {isPending && <p>Loading chats...</p>}

      {isError && (
        <div>
          <p className="error">Failed to load chats</p>
          <button onClick={() => refetch()}>Retry</button>
        </div>
      )}

      {actionError && <p className="error">{actionError}</p>}

      {!isPending && !isError && chats.length === 0 && (
        <p>No conversations yet</p>
      )}

      <div className="chat-list">
        {chats.map(chat => (
          <div key={chat.id}>
            <div
              className={`chat-item ${
                chat.id === chatId ? 'active' : ''
              }`}
            >
              <button
                className="chat-title"
                title={chat.title}
                disabled={busy}
                onClick={() => {
                  navigate(`/c/${chat.id}`)
                  setActionError('')
                }}
              >
                {chat.title}
              </button>

              <button
                className="chat-menu-button"
                aria-label={`Options for ${chat.title}`}
                aria-expanded={menuId === chat.id}
                disabled={busy}
                onClick={event => {
                  event.stopPropagation()

                  setMenuId(
                    menuId === chat.id ? null : chat.id
                  )
                }}
              >
                ⋯
              </button>
            </div>

            {menuId === chat.id && !busy && (
              <div className="chat-menu">
                <button
                  onClick={() =>
                    handleRename(chat.id, chat.title)
                  }
                >
                  Rename
                </button>

                <button
                  className="delete-button"
                  onClick={() =>
                    handleDelete(chat.id, chat.title)
                  }
                >
                  Delete
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
    </aside>
  )
}