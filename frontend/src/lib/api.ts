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
}

export async function createChat(
  firstMessage: string
): Promise<Chat> {
  const response = await fetch('/api/chats', {
    method: 'POST',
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

  if (!response.ok) {
    const data = await response.json()

    throw new Error(
      typeof data.detail === 'string'
        ? data.detail
        : 'Failed to send message'
    )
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

      const events = buffer.split('\n\n')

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
          throw new Error(data.message)
        }
      }
    }

    throw new Error('Stream ended unexpectedly')
  } finally {
    reader.releaseLock()
  }
}