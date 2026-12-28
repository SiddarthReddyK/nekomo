import { useLayoutEffect, useRef } from 'react'
import ReactMarkdown from 'react-markdown'
import { useChatStore } from '../store/chatStore'

export default function MessageList() {
  const messages = useChatStore(state => state.messages)
  const streamingText = useChatStore(state => state.streamingText)
  const isStreaming = useChatStore(state => state.isStreaming)

  const containerRef = useRef<HTMLDivElement>(null)
  const autoScrollRef = useRef(true)

  function handleScroll() {
    const container = containerRef.current

    if (!container) return

    const distanceFromBottom =
      container.scrollHeight -
      container.scrollTop -
      container.clientHeight

    // Allow for fractional scroll positions at the bottom.
    autoScrollRef.current = distanceFromBottom <= 2
  }

  useLayoutEffect(() => {
    if (messages.at(-1)?.role === 'user') {
      autoScrollRef.current = true
    }
  }, [messages])

  useLayoutEffect(() => {
    const container = containerRef.current

    if (container && autoScrollRef.current) {
      container.scrollTop = container.scrollHeight
    }
  }, [messages, streamingText, isStreaming])

  return (
    <div
      className="message-list"
      ref={containerRef}
      onScroll={handleScroll}
    >
      {messages.map(message => (
        <div
          key={message.id}
          className={`message message-${message.role}`}
        >
          {message.role === 'user' ? (
            <div className="user-bubble">
              {message.content}
            </div>
          ) : (
            <>
              <strong>Nekomo</strong>

              <div className="markdown">
                <ReactMarkdown skipHtml>
                  {message.content}
                </ReactMarkdown>
              </div>
              {message.status === 'stopped' && (
                <p className="message-status">
                  Generation stopped
                </p>
              )}

              {message.status === 'error' && (
                <p className="message-status">
                  Generation failed
                </p>
              )}
            </>
          )}
        </div>
      ))}

      {(isStreaming || streamingText) && (
        <div className="message message-assistant">
          <strong>Nekomo</strong>

          {streamingText ? (
            <div className="markdown">
              <ReactMarkdown skipHtml>
                {streamingText}
              </ReactMarkdown>
            </div>
          ) : (
            <p className="thinking">Thinking...</p>
          )}
        </div>
      )}

    </div>
  )
}
