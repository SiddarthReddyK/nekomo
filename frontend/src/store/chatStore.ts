import { create } from 'zustand'
import { createChat, streamMessage } from '../lib/api'
import { createTypingQueue } from '../lib/typingQueue'

export interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
}

interface ChatState {
  chatId: string | null
  messages: ChatMessage[]
  streamingText: string
  isStreaming: boolean
  error: string | null

  sendMessage: (content: string) => Promise<void>
  resetChat: () => void
}

export const useChatStore = create<ChatState>()((set, get) => ({
  chatId: null,
  messages: [],
  streamingText: '',
  isStreaming: false,
  error: null,

  sendMessage: async (content) => {
    const text = content.trim()

    if (!text || get().isStreaming) {
      return
    }

    const userMessage: ChatMessage = {
      id: crypto.randomUUID(),
      role: 'user',
      content: text,
    }

    set(state => ({
      messages: [...state.messages, userMessage],
      streamingText: '',
      isStreaming: true,
      error: null,
    }))

    try {
      let chatId = get().chatId

      if (!chatId) {
        const chat = await createChat(text)

        chatId = chat.id

        set({ chatId })
      }

      const typingQueue = createTypingQueue(piece => {
        set(state => ({
          streamingText: state.streamingText + piece,
        }))
      })

      let messageId: string

      try {
        messageId = await streamMessage(
          chatId,
          text,
          piece => typingQueue.add(piece)
        )
      } finally {
        await typingQueue.finish()
      }

      const assistantMessage: ChatMessage = {
        id: messageId,
        role: 'assistant',
        content: get().streamingText,
      }

      set(state => ({
        messages: [...state.messages, assistantMessage],
        streamingText: '',
      }))
    } catch (error) {
      set({
        error: error instanceof Error
          ? error.message
          : 'Failed to send message',
      })
    } finally {
      set({ isStreaming: false })
    }
  },

  resetChat: () => {
    if (get().isStreaming) {
      return
    }

    set({
      chatId: null,
      messages: [],
      streamingText: '',
      isStreaming: false,
      error: null,
    })
  },
}))