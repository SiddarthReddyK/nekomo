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
