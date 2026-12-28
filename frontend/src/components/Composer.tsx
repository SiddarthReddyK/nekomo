import { useState } from 'react'
import type { SyntheticEvent, KeyboardEvent } from 'react'
import { useChatStore } from '../store/chatStore'

export default function Composer() {
  const [input, setInput] = useState('')

  const sendMessage = useChatStore(state => state.sendMessage)
  const isStreaming = useChatStore(state => state.isStreaming)

  function handleSubmit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault()

    const text = input.trim()

    if (!text || isStreaming) {
      return
    }

    setInput('')
    void sendMessage(text)
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (
      event.key === 'Enter' &&
      !event.shiftKey &&
      !event.nativeEvent.isComposing
    ) {
      event.preventDefault()
      event.currentTarget.form?.requestSubmit()
    }
  }

  return (
    <form className="composer" onSubmit={handleSubmit}>
      <textarea
        placeholder="Message Nekomo..."
        aria-label="Message Nekomo"
        value={input}
        onChange={event => setInput(event.target.value)}
        onKeyDown={handleKeyDown}
        rows={2}
        maxLength={10000}
      />

      <button
        type="submit"
        disabled={!input.trim() || isStreaming}
      >
        {isStreaming ? 'Generating...' : 'Send'}
      </button>
    </form>
  )
}