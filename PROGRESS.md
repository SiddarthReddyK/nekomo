# Progress

## Step 1: Setup (done)

- FastAPI health route and React app connected through the Vite proxy
- Git repo set up and pushed to GitHub

## Step 2: Database and models (done)

- Created MySQL database and dedicated database user
- Connected FastAPI backend to MySQL using SQLAlchemy and PyMySQL
- Configured DATABASE_URL through .env
- Created and verified users, chats and messages tables

## Step 3: Authentication (done)

- Implemented registration with Argon2 password hashing
- Added request and response validation using Pydantic
- Implemented login with JWT authentication
- Stored JWT in an HTTP-only cookie with a 1-hour expiry
- Created reusable get_current_user dependency
- Implemented /me and logout endpoints
- Verified authentication survives browser refresh

## Step 3.4: Frontend authentication (done)

- Created Login and Register pages
- Created shared API functions in lib/api.ts
- Connected frontend to all four authentication endpoints
- Implemented authentication check on app startup
- Verified login persistence and logout through the frontend
- Kept styling separate from component logic

## Step 4: Google authentication

- Configured Google OAuth client and authorized localhost origins
- Integrated Google Identity Services with React
- Added reusable GoogleButton component
- Implemented POST /api/auth/google
- Verified Google ID tokens on the backend
- Implemented Google account creation and returning-user login
- Restricted automatic account linking to verified Gmail and Workspace accounts
- Added password-login guidance for rejected account linking
- Reused existing JWT cookie authentication

## Step 5: AI model integration (done)

- Integrated Gemini and Groq Python SDKs
- Configured interchangeable providers and models through .env
- Created stream_reply() in services/llm.py
- Implemented streaming responses and conversation history
- Added a shared Nekomo system prompt for both providers
- Verified conversation history through terminal testing
- Removed temporary test code

## Step 6: Streaming endpoint (done)

- Implemented authenticated chat creation
- Generated chat titles from the first 40 characters
- Added message validation and chat ownership checks
- Loaded the last 20 messages as model context
- Integrated the LLM service with FastAPI StreamingResponse
- Implemented SSE token, done and error events
- Stored user and assistant messages with sequence numbers
- Added partial response storage and disconnect cleanup
- Added per-user message rate limiting
- Verified streaming, conversation memory and interruption handling

## Step 7: Chat UI and typing effect (done)

- Connected React to the FastAPI SSE streaming endpoint
- Implemented chat state management using Zustand
- Created Chat, MessageList and Composer components
- Added automatic chat creation on the first message
- Implemented adaptive character-by-character typing
- Added Markdown rendering with raw HTML disabled
- Positioned user messages on the right and assistant replies on the left
- Added smart auto-scrolling that pauses when scrolling up
- Added Enter to send and Shift+Enter for multiline input
- Verified conversation context within an active chat
- Improved backend generation error logging
