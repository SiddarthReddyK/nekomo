import { create } from 'zustand'
import { createChat, streamMessage } from '../lib/api.ts'
import { createTypingQueue } from '../lib/typingQueue.ts'

export interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  status?: 'complete' | 'stopped' | 'error'
}

interface ChatState {
  chatId: string | null
  messages: ChatMessage[]
  streamingText: string
  isStreaming: boolean
  error: string | null
  controller: AbortController | null

  sendMessage: (
    content: string,
    onChatCreated?: (chatId: string) => void
  ) => Promise<void>

  stopGeneration: () => void
  loadChat: (chatId: string, messages: ChatMessage[]) => void
  resetChat: () => void
}

export const useChatStore = create<ChatState>()((set, get) => ({
  chatId: null,
  messages: [],
  streamingText: '',
  isStreaming: false,
  error: null,
  controller: null,

  sendMessage: async (content, onChatCreated) => {
    const text = content.trim()

    if (!text || get().isStreaming) {
      return
    }

    const controller = new AbortController()

    let receivedText = ''
    let messageId: string | undefined

    const userMessage: ChatMessage = {
      id: crypto.randomUUID(),
      role: 'user',
      content: text,
      status: 'complete',
    }

    set(state => ({
      messages: [...state.messages, userMessage],
      streamingText: '',
      isStreaming: true,
      error: null,
      controller,
    }))

    const typingQueue = createTypingQueue(piece => {
      set(state => ({
        streamingText: state.streamingText + piece,
      }))
    })

    controller.signal.addEventListener('abort', () => {
      typingQueue.stop()
    })

    let status: ChatMessage['status'] = 'complete'

    try {
      let chatId = get().chatId

      if (!chatId) {
        const chat = await createChat(text, controller.signal)
        controller.signal.throwIfAborted()

        chatId = chat.id

        set({ chatId })
        onChatCreated?.(chatId)
      }

      controller.signal.throwIfAborted()

      messageId = await streamMessage(
        chatId,
        text,
        piece => {
          receivedText += piece
          typingQueue.add(piece)
        },
        controller.signal
      )

      await typingQueue.finish()
      // Stop can happen after the server finishes but before typing catches up.
      controller.signal.throwIfAborted()
    } catch (error) {
      typingQueue.stop()

      if (controller.signal.aborted) {
        status = 'stopped'
      } else {
        status = 'error'

        set({
          error: error instanceof Error
            ? error.message
            : 'Failed to generate response',
        })
      }
    } finally {
      set(state => {
        const reply: ChatMessage = {
          id: messageId ?? crypto.randomUUID(),
          role: 'assistant',
          content: status === 'stopped' ? state.streamingText : receivedText,
          status,
        }

        return {
          messages: reply.content || status === 'stopped'
            ? [...state.messages, reply]
            : state.messages,
          streamingText: '',
          isStreaming: false,
          controller: null,
        }
      })
    }
  },

  stopGeneration: () => {
    get().controller?.abort()
  },

  loadChat: (chatId, messages) => {
    if (get().isStreaming) return

    set({
      chatId,
      messages,
      streamingText: '',
      error: null,
    })
  },

  resetChat: () => {
    if (get().isStreaming) return

    set({
      chatId: null,
      messages: [],
      streamingText: '',
      isStreaming: false,
      controller: null,
      error: null,
    })
  },
}))
