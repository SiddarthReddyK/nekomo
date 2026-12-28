# Nekomo

A small chat app with password and Google sign-in, saved conversations, and streamed Markdown replies. Open a chat from the sidebar to continue it, or start a new one. The first message creates the chat. Upload is a placeholder.

## Run locally on Windows

These commands use PowerShell from the repository root. Install Python 3.11, Node.js 22.16 or later in the 22.x series with npm, and MySQL 8 with the command-line client. Start the MySQL service. No global FastAPI or Vite installation is needed.

### 1. Install dependencies

~~~powershell
Set-Location backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
if (!(Test-Path .env)) { Copy-Item .env.example .env }
Set-Location ../frontend
npm ci
if (!(Test-Path .env)) { Copy-Item .env.example .env }
Set-Location ..
~~~

### 2. Create a local database

For a fresh setup, run `mysql -u root -p` and enter the following in MySQL. Keep the generated password private. If you already have a database, use its existing credentials and skip this block.

~~~sql
CREATE DATABASE nekomo CHARACTER SET utf8mb4;
CREATE USER 'nekomo_user'@'localhost' IDENTIFIED BY RANDOM PASSWORD;
GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, INDEX, REFERENCES ON nekomo.* TO 'nekomo_user'@'localhost';
EXIT;
~~~

In PowerShell, run these separately to URL-encode the password and generate a random signing secret. Each output is sensitive.

~~~powershell
python -c "from getpass import getpass; from urllib.parse import quote; print(quote(getpass('MySQL password: '), safe=''))"
python -c "import secrets; print(secrets.token_hex(32))"
~~~

### 3. Configure the two local files

In [backend/.env.example](backend/.env.example) and [frontend/.env.example](frontend/.env.example) you can see the required names. Edit only the local `.env` copies. Keep them out of Git.

| File | Setting | What to enter |
|---|---|---|
| backend/.env | DATABASE_URL | Replace REPLACE_ME with the first output above. Adjust the user, host and database if needed. |
| backend/.env | JWT_SECRET | Second output above. Keep it private and stable across restarts. |
| backend/.env | GOOGLE_CLIENT_ID | Public web client ID from Google. |
| frontend/.env | VITE_GOOGLE_CLIENT_ID | Same public client ID. Never put a client secret or provider key here. |
| backend/.env | LLM_PROVIDER | `gemini` or `groq` in lowercase. |
| backend/.env | LLM_MODEL | Exact streaming text model ID available to your account for that provider. |
| backend/.env | GEMINI_API_KEY or GROQ_API_KEY | Fill in the selected provider's key. The unused one may stay empty. |

For [Google Sign-In](https://developers.google.com/identity/gsi/web/guides/get-google-api-clientid), configure branding and audience, then create a Web application client. Add `http://localhost` and `http://localhost:5173` as authorized JavaScript origins. Add your test account if required. The app uses the popup callback flow.

Choose a model from the [Gemini catalog](https://ai.google.dev/gemini-api/docs/models) or [Groq catalog](https://console.groq.com/docs/models). Get a key from [Google AI Studio](https://aistudio.google.com/apikey) or [Groq Console](https://console.groq.com/keys). Switching is manual. Change the provider, model and matching key together, then restart FastAPI. Restart Vite after changing its environment.

### 4. Initialize tables and run the API

In terminal one, from the repository root, run the following. The first Python command creates missing tables. It does not migrate existing columns.

~~~powershell
Set-Location backend
.\.venv\Scripts\python.exe -c "from app import models; from app.database import Base, engine; Base.metadata.create_all(engine)"
.\.venv\Scripts\fastapi.exe dev app/main.py
~~~

Check [health](http://127.0.0.1:8000/api/health) for an OK response. [Swagger UI](http://127.0.0.1:8000/docs) lists request and response schemas.

### 5. Run the frontend

In terminal two, from the repository root, run

~~~powershell
Set-Location frontend
npm run dev -- --port 5173 --strictPort
~~~

Open [Nekomo](http://localhost:5173). Register and log in, or use Google. Send a message, wait for the reply and reload the conversation URL. The saved messages should return. Keep both servers running.

## How it works

React uses Zustand for the active conversation and typing queue, TanStack Query for saved data, and React Router for `/c/:chatId`. Vite proxies `/api` to FastAPI on port 8000. FastAPI uses SQLAlchemy and MySQL. Only the backend calls the model provider.

| Method | Path | Purpose |
|---|---|---|
| GET | /api/health | Check the API process |
| POST | /api/auth/register, /api/auth/login, /api/auth/google, /api/auth/logout | Manage accounts and the session cookie |
| GET | /api/auth/me | Restore the current user |
| GET, POST | /api/chats | List or create chats |
| PATCH, DELETE | /api/chats/{id} | Rename or permanently remove a chat and its messages |
| GET | /api/chats/{id}/messages | Load saved history in sequence order |
| POST | /api/chats/{id}/messages | Save a message and stream the reply |

The model receives the last 20 non-empty messages in the selected chat, including the current message. The browser reads POST responses as server-sent events. Each `token` carries text. A successful stream ends with `done` and the message ID. An interrupted provider response can end with `error`. Stop freezes the visible text. Reloading can reveal additional text already persisted by the server.

## Verification

Run these from the repository root after installing dependencies. Automated tests need no live servers, database credentials, Google account or model quota.

~~~powershell
Set-Location backend
.\.venv\Scripts\python.exe -m pytest -q
.\.venv\Scripts\python.exe -m pip check
Set-Location ../frontend
npm test
npm run lint
npm run build
~~~

Backend tests use a fresh in-memory SQLite database, enabled foreign keys and mocked Google and model responses. They exercise the real API routes, hashing, cookies and stream cleanup. SQLite cannot verify MySQL row locking or collation. Frontend tests run the stream reader and store with simulated browser requests. Node 22 may print an experimental TypeScript warning.

For a live check, use disposable accounts. Confirm that one account cannot open another account's chat, then try renaming, stopping a long reply, refreshing and deleting a test conversation. Linking an existing password account through verified Gmail or Workspace removes its password.

## Troubleshooting

- **401 on startup** is expected before sign-in. Use the same frontend hostname throughout a session.
- **429 on send** means the local limit of 10 saved user messages per minute was reached. A provider may also enforce its own quota.
- **No reply** — check the FastAPI terminal for the exception type and status, then verify the selected model and quota. Keep credentials out of logs and screenshots.
- **Database connection fails** — check the MySQL service, grants and URL encoding. The health route alone does not test MySQL.

This setup is for local development. Deployment is deferred. Before hosting, configure HTTPS and secure session cookies. See the [project spec](docs/PROJECT_SPEC.md) and [progress log](PROGRESS.md).
