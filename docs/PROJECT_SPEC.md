# Nekomo: Project Spec

## 1. What it does

- Register, log in, or continue with Google
- Send a message and get a reply that appears character by character
- Keep many chats: create, switch, continue, rename, delete
- New chat shows a time-based greeting with your name
- File upload button as a placeholder only ("Coming soon")

Not in scope: real file upload, search, sharing, payments, password reset, email verification.

## 2. Tech stack

| Part                   | Choice                                                                 | Why                            |
| ---------------------- | ---------------------------------------------------------------------- | ------------------------------ |
| Frontend               | React, TypeScript, Vite, Tailwind, shadcn                              | Fast to build, easy to restyle |
| Server data / UI state | TanStack Query / Zustand                                               | Chat lists / current stream    |
| Backend                | FastAPI (Python)                                                       | Async, good at streaming       |
| Database               | MySQL, SQLAlchemy                                                      | Stores users, chats, messages  |
| Auth                   | JWT in httpOnly cookie, Argon2 password hash, Google Identity Services | Safe and simple                |
| Model                  | Gemini API, Groq as backup                                             | Both have free tiers           |

## 3. Architecture

```mermaid
flowchart LR
  B[React app] -->|REST| A[FastAPI]
  B -->|POST message| A
  A -->|stream SSE| B
  A --> D[(MySQL)]
  A --> L[LLM service]
  L --> G[Gemini API]
  L -.backup.-> Q[Groq open models]
  B --> O[Google sign-in]
  O -->|ID token| B
```

The API key stays in the backend only.

## 4. User flow

1. Open app. `GET /auth/me` decides: login page or chat page.
2. New chat shows the greeting. No database row yet.
3. First message creates the chat, then sends the message.
4. Reply streams in. The chat moves to the top of the sidebar.
5. Clicking another chat loads its messages (`/c/:chatId`).

## 5. Message flow

1. Backend checks the login and that the chat belongs to this user.
2. Saves the user message.
3. Loads the last 20 messages as context.
4. Calls Gemini or Groq with streaming on and the system prompt "You are Nekomo, a friendly, concise chatbot."
5. Sends each piece to the browser as it arrives.
6. Saves the full reply at the end. If stopped or failed, saves the partial text with that status.

Stream events: `token` `{text}`, `done` `{message_id}`, `error` `{message}`.

**Character by character:** the model sends chunks, not single letters. The frontend puts chunks in a queue and a timer shows a few characters at a time. Speed up when the queue gets long. Use `fetch` with a stream reader (`EventSource` cannot send POST).

## 6. Database

**users**: id (UUID), name, email (unique), password_hash (null for Google only), google_sub (unique, null), created_at

**chats**: id (UUID), user_id (FK), title, created_at, updated_at

**messages**: id (UUID), chat_id (FK, delete with chat), role (`user` / `assistant`), content (MEDIUMTEXT), status (`complete` / `stopped` / `error`), seq (order in chat), created_at

Title = first 40 characters of the first message.

## 7. API

| Method        | Path                     | Use                   |
| ------------- | ------------------------ | --------------------- |
| POST          | /api/auth/register       | name, email, password |
| POST          | /api/auth/login          | email, password       |
| POST          | /api/auth/google         | Google ID token       |
| POST          | /api/auth/logout         | clear cookie          |
| GET           | /api/auth/me             | current user          |
| GET, POST     | /api/chats               | list, create          |
| PATCH, DELETE | /api/chats/{id}          | rename, delete        |
| GET           | /api/chats/{id}/messages | history               |
| POST          | /api/chats/{id}/messages | send, returns stream  |

## 8. Greeting (browser local time)

| Time        | Text                   |
| ----------- | ---------------------- |
| 05:00–11:59 | Good morning, {name}   |
| 12:00–16:59 | Good afternoon, {name} |
| 17:00–21:59 | Good evening, {name}   |
| 22:00–04:59 | Up late, {name}?       |

## 9. Security rules

- Secrets in `.env`, never committed
- Every chat query filters by the logged-in user
- Cookie: httpOnly, SameSite=Lax, Secure in production
- Use the Vite proxy in development so frontend and API share one origin
- Verify the Google ID token on the backend (signature, audience, expiry, email_verified)
- Automatically link existing password accounts only for verified Gmail or Google Workspace accounts. Remove the password when linking succeeds. Otherwise, reject linking, preserve the existing password and instruct the user to log in with their password.
- Limit message length and requests per user
- Render model output as Markdown with raw HTML off

## 10. Folders

```
nekomo/
  backend/app/
    main.py  config.py  database.py  models.py  schemas.py
    routers/    auth.py  chats.py  messages.py
    services/   llm.py  auth.py
  backend/tests/
  frontend/src/
    pages/       Login.tsx  Register.tsx  Chat.tsx
    components/  Sidebar  MessageList  Composer  Greeting
    hooks/       useStreamChat.ts
    lib/         api.ts  greeting.ts
    store/       chatStore.ts
  docs/PROJECT_SPEC.md
  AGENTS.md
```

## 11. Environment variables

`DATABASE_URL`, `JWT_SECRET`, `GOOGLE_CLIENT_ID`, `LLM_PROVIDER`, `LLM_MODEL`, `GEMINI_API_KEY`, `GROQ_API_KEY`, and in the frontend `VITE_GOOGLE_CLIENT_ID`.

## 12. Build order

| Step | Build                                                 | Done when                        |
| ---- | ----------------------------------------------------- | -------------------------------- |
| 1    | Setup: folders, FastAPI health route, Vite app, proxy | Frontend shows API status        |
| 2    | Database and models                                   | Tables exist                     |
| 3    | Register, login, logout, me                           | Refresh keeps you logged in      |
| 4    | Google login                                          | Google account reaches chat page |
| 5    | Model call in one script                              | Reply prints in terminal         |
| 6    | Streaming endpoint                                    | `curl -N` shows pieces arriving  |
| 7    | Chat UI with typing effect                            | Reply types out                  |
| 8    | Chat sidebar: switch, rename, delete                  | Old chats continue with context  |
| 9    | Greeting, upload placeholder, Stop button, errors     | All features work                |
| 10   | Tests, README, deploy                                 | Another person can run it        |

UI styling is left plain until we design it.
