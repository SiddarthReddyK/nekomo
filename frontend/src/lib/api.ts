export interface User {
  id: string
  name: string
  email: string
}

export async function register(
  name: string,
  email: string,
  password: string
): Promise<User> {
  const response = await fetch('/api/auth/register', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ name, email, password }),
  })

  if (response.status === 409) {
    throw new Error('Email already registered')
  }

  if (!response.ok) {
    throw new Error('Registration failed')
  }

  return response.json()
}

export async function login(
  email: string,
  password: string
): Promise<User> {
  const response = await fetch('/api/auth/login', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ email, password }),
  })

  if (response.status === 401) {
    throw new Error('Invalid email or password')
  }

  if (!response.ok) {
    throw new Error('Login failed')
  }

  return response.json()
}

export async function getMe(): Promise<User | null> {
  const response = await fetch('/api/auth/me')

  if (response.status === 401) {
    return null
  }

  if (!response.ok) {
    throw new Error('Could not check authentication')
  }

  return response.json()
}

export async function logout(): Promise<void> {
  const response = await fetch('/api/auth/logout', {
    method: 'POST',
  })

  if (!response.ok) {
    throw new Error('Logout failed')
  }
}

export async function googleLogin(credential: string): Promise<User> {
  const response = await fetch('/api/auth/google', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ credential }),
  })

  if (!response.ok) {
    const data = await response.json()

    throw new Error(
      typeof data.detail === 'string'
        ? data.detail
        : 'Google login failed'
    )
  }

  return response.json()
}

export interface Chat {
  id: string
  title: string
  created_at: string
  updated_at: string
}

export async function createChat(
  firstMessage: string,
  signal?: AbortSignal
): Promise<Chat> {
  const response = await fetch('/api/chats', {
    method: 'POST',
    signal,
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      first_message: firstMessage,
    }),
  })

  if (!response.ok) {
    throw new Error('Failed to create chat')
  }

  return response.json()
}

export async function streamMessage(
  chatId: string,
  content: string,
  onToken: (text: string) => void,
  signal?: AbortSignal
): Promise<string> {
  const response = await fetch(`/api/chats/${chatId}/messages`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ content }),
    signal,
  })

  if (response.status === 401) {
    throw new Error('Your session has expired. Please log in again.')
  }

  if (response.status === 404) {
    throw new Error('This conversation no longer exists.')
  }

  if (response.status === 429) {
    throw new Error('Too many messages. Please try again shortly.')
  }

  if (response.status === 422) {
    throw new Error('Please check your message length and content.')
  }

  if (!response.ok) {
    throw new Error('Unable to send message. Please try again.')
  }

  if (!response.body) {
    throw new Error('Response stream unavailable')
  }

  const reader = response.body
    .pipeThrough(new TextDecoderStream())
    .getReader()

  let buffer = ''

  try {
    while (true) {
      const { value, done } = await reader.read()

      if (done) {
        break
      }

      buffer += value

      const events = buffer.split(/\r?\n\r?\n/)

      buffer = events.pop() ?? ''

      for (const event of events) {
        const lines = event.split('\n')

        const eventType = lines
          .find(line => line.startsWith('event:'))
          ?.slice(6)
          .trim()

        const dataLine = lines.find(line =>
          line.startsWith('data:')
        )

        if (!dataLine) {
          continue
        }

        const data = JSON.parse(dataLine.slice(5).trim())

        if (eventType === 'token') {
          onToken(data.text)
        } else if (eventType === 'done') {
          return data.message_id
        } else if (eventType === 'error') {
          throw new Error(
            'Nekomo could not finish the response. Please try again.'
          )
        }
      }
    }

    throw new Error('Stream ended unexpectedly')
  } finally {
    reader.releaseLock()
  }
}

export async function getChats(): Promise<Chat[]> {
  const response = await fetch('/api/chats')

  if (!response.ok) {
    throw new Error('Failed to load conversations')
  }

  return response.json()
}

export interface SavedMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  status: 'complete' | 'stopped' | 'error'
  seq: number
  created_at: string
}

export async function getMessages(
  chatId: string
): Promise<SavedMessage[]> {
  const response = await fetch(
    `/api/chats/${chatId}/messages`
  )

  if (response.status === 404) {
    throw new Error('Conversation not found')
  }

  if (!response.ok) {
    throw new Error('Failed to load messages')
  }

  return response.json()
}

export async function renameChat(
  chatId: string,
  title: string
): Promise<Chat> {
  const response = await fetch(`/api/chats/${chatId}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ title }),
  })

  if (!response.ok) {
    throw new Error('Failed to rename chat')
  }

  return response.json()
}

export async function deleteChat(chatId: string): Promise<void> {
  const response = await fetch(`/api/chats/${chatId}`, {
    method: 'DELETE',
  })

  if (!response.ok) {
    throw new Error('Failed to delete chat')
  }
}
