import assert from 'node:assert/strict'
import test from 'node:test'
import { setTimeout as wait } from 'node:timers/promises'
import { streamMessage } from '../src/lib/api.ts'
import { useChatStore } from '../src/store/chatStore.ts'

const state = useChatStore.getState
const event = (type, data) => 'event: ' + type + '\r\ndata: ' + JSON.stringify(data) + '\r\n\r\n'
const done = event('done', { message_id: 'reply' })

test('split UTF-8 and SSE boundaries preserve text and final id', async t => {
  const bytes = new TextEncoder().encode(event('token', { text: '猫\n🐾' }) + done)
  const body = new ReadableStream({
    start(controller) {
      for (const byte of bytes) controller.enqueue(Uint8Array.of(byte))
      controller.close()
    },
  })
  t.mock.method(globalThis, 'fetch', async () => new Response(body))
  const tokens = []
  const id = await streamMessage('chat', 'question', text => tokens.push(text))
  assert.deepEqual(tokens, ['猫\n🐾'])
  assert.equal(id, 'reply')
})

test('a new chat is created once and reused for the next turn', async t => {
  state().resetChat()
  const urls = []
  t.mock.method(globalThis, 'fetch', async url => {
    urls.push(url)
    return url === '/api/chats'
      ? Response.json({ id: 'new' })
      : new Response(event('token', { text: 'OK' }) + done)
  })
  await state().sendMessage('First')
  await state().sendMessage('Second')
  assert.deepEqual(urls, ['/api/chats', '/api/chats/new/messages', '/api/chats/new/messages'])
  assert.equal(state().messages.length, 4)
  assert.equal(state().messages.at(-1).status, 'complete')
})

for (const phase of ['receiving', 'typing']) {
  test('Stop keeps only visible text while ' + phase, async t => {
    state().loadChat('chat', [])
    const answer = 'long response '.repeat(100)
    t.mock.method(globalThis, 'fetch', async (_, { signal }) => new Response(
      new ReadableStream({
        start(controller) {
          const send = text => controller.enqueue(new TextEncoder().encode(text))
          send(event('token', { text: answer }))
          if (phase === 'typing') {
            send(done)
            controller.close()
          } else {
            signal.addEventListener('abort', () => controller.error(signal.reason))
          }
        },
      })
    ))
    const run = state().sendMessage('question')
    await wait(40)
    const visible = state().streamingText
    assert.ok(visible.length > 0 && visible.length < answer.length)
    state().stopGeneration()
    await run
    await wait(40)
    assert.equal(state().messages.at(-1).content, visible)
    assert.equal(state().messages.at(-1).status, 'stopped')
    assert.equal(state().streamingText, '')
    assert.equal(state().isStreaming, false)
  })
}

test('a broken stream preserves the partial response and unlocks the composer', async t => {
  state().loadChat('chat', [])
  t.mock.method(globalThis, 'fetch', async () => new Response(event('token', { text: 'partial' })))
  await state().sendMessage('question')
  assert.equal(state().messages.at(-1).content, 'partial')
  assert.equal(state().messages.at(-1).status, 'error')
  assert.equal(state().isStreaming, false)
  assert.ok(state().error)
})
