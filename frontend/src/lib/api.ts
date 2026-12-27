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