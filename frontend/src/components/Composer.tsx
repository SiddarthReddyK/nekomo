import { useState } from 'react'
import type { SyntheticEvent, KeyboardEvent } from 'react'
import { useNavigate } from 'react-router'
import { useChatStore } from '../store/chatStore'

export default function Composer() {
  const [input, setInput] = useState('')
  const [showUploadHint, setShowUploadHint] = useState(false)

  const navigate = useNavigate()

  const sendMessage = useChatStore(state => state.sendMessage)
  const isStreaming = useChatStore(state => state.isStreaming)
  const stopGeneration = useChatStore(state => state.stopGeneration)

  function handleSubmit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault()

    const text = input.trim()

    if (!text || isStreaming) {
      return
    }

    setInput('')
    setShowUploadHint(false)

    void sendMessage(text, chatId => {
      navigate(`/c/${chatId}`, { replace: true })
    })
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
      <div className="upload-container">
        <button
          type="button"
          className="upload-button"
          aria-label="Upload file"
          title="Upload file"
          onClick={() => setShowUploadHint(true)}
          onBlur={() => setShowUploadHint(false)}
        >
          +
        </button>

        {showUploadHint && (
          <span className="upload-hint" role="status">
            Coming soon
          </span>
        )}
      </div>

      <textarea
        placeholder="Message Nekomo..."
        aria-label="Message Nekomo"
        value={input}
        onChange={event => setInput(event.target.value)}
        onKeyDown={handleKeyDown}
        rows={2}
        maxLength={10000}
      />

      {isStreaming ? (
        <button
          type="button"
          className="stop-button"
          onClick={stopGeneration}
        >
          ■ Stop
        </button>
      ) : (
        <button
          type="submit"
          disabled={!input.trim()}
        >
          Send
        </button>
      )}
    </form>
  )
}
