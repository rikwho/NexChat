# ⚡ NexChat — AI-Powered Real-Time Chat App

A full-stack chat application with AI features, WebRTC calls, E2EE, and more.

## Tech Stack
- **Frontend**: React 18 + TypeScript + Vite + TailwindCSS + Zustand + Framer Motion
- **Backend**: Node.js + Express + Socket.io
- **Database**: MongoDB (Mongoose) + Redis
- **AI**: Anthropic Claude API + Perspective API
- **Media**: Cloudinary
- **Auth**: JWT + Google OAuth
- **Calls**: WebRTC + simple-peer
- **Deploy**: Docker + Nginx + Railway/Render

---

## 🚀 Quick Start (Local Dev)

### 1. Clone & install
```bash
git clone https://github.com/yourname/ai-chat-app.git
cd ai-chat-app
npm run install:all
```

### 2. Configure environment
```bash
cp .env.example server/.env
# Edit server/.env with your credentials
```

Minimum required variables for development:
```
MONGODB_URI=mongodb://localhost:27017/ai-chat-app
JWT_SECRET=any-random-32-char-string
JWT_REFRESH_SECRET=another-random-32-char-string
CLIENT_URL=http://localhost:5173
```

### 3. Start MongoDB & Redis (optional)
```bash
# With Docker
docker run -d -p 27017:27017 mongo:7
docker run -d -p 6379:6379 redis:7-alpine

# Or use MongoDB Atlas free tier (cloud)
```

### 4. Run the app
```bash
npm run dev
# Frontend: http://localhost:5173
# Backend:  http://localhost:5000
```

---

## 📁 Project Structure

```
ai-chat-app/
├── client/                    # React + Vite frontend
│   ├── src/
│   │   ├── components/
│   │   │   ├── Chat/          # ChatWindow, MessageBubble, MessageInput, etc.
│   │   │   ├── Sidebar/       # Sidebar, ConversationItem, NewChatModal
│   │   │   └── Call/          # CallModal (WebRTC)
│   │   ├── pages/             # Login, Register, ChatPage, AuthCallback
│   │   ├── store/             # Zustand: authStore, chatStore, callStore
│   │   ├── hooks/             # useSocket, useWebRTC
│   │   ├── lib/               # api.ts, socket.ts, crypto.ts, utils.ts
│   │   └── types/             # TypeScript interfaces
│   └── public/sounds/         # message.mp3 notification sound
│
├── server/
│   ├── config/                # db.js, redis.js, passport.js
│   ├── controllers/           # auth, user, conversation, message, ai
│   ├── middleware/            # auth.js, upload.js, errorHandler.js
│   ├── models/                # User, Conversation, Message
│   ├── routes/                # auth, user, conversation, message, ai, upload
│   ├── services/              # cloudinaryService, notificationService
│   ├── socket/                # index.js, messageEvents, presenceEvents, callEvents
│   └── index.js               # App entry point
│
├── docker-compose.yml
├── .env.example
└── README.md
```

---

## 🔧 Feature Setup

### Google OAuth
1. Go to [Google Cloud Console](https://console.cloud.google.com)
2. Create OAuth 2.0 credentials
3. Add `http://localhost:5000/api/auth/google/callback` to authorized redirect URIs
4. Add `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` to `.env`

### Cloudinary (Media Uploads)
1. Sign up at [cloudinary.com](https://cloudinary.com) (free tier: 25GB)
2. Copy Cloud Name, API Key, API Secret to `.env`

### Firebase Push Notifications
1. Create project at [Firebase Console](https://console.firebase.google.com)
2. Go to Project Settings → Service Accounts → Generate private key
3. Add the JSON fields to `.env`

### Anthropic Claude AI
1. Get API key at [console.anthropic.com](https://console.anthropic.com)
2. Add `ANTHROPIC_API_KEY` to `.env`

### Perspective API (Toxic Detection)
1. Enable at [Google Cloud](https://console.cloud.google.com/apis/library/commentanalyzer.googleapis.com)
2. Add `PERSPECTIVE_API_KEY` to `.env`

---

## 🐳 Docker Deployment

```bash
# Copy env file
cp .env.example server/.env
# Edit with production values

# Build and start all services
docker-compose up -d --build

# View logs
docker-compose logs -f server
```

---

## ☁️ Cloud Deployment

### Railway (Recommended — free tier available)
```bash
npm install -g @railway/cli
railway login
cd server && railway init && railway up
```

### Render
1. Create Web Service → connect GitHub repo
2. Root directory: `server`
3. Build command: `npm install`
4. Start command: `node index.js`
5. Add all env variables in Render dashboard

### Vercel (Frontend only)
```bash
cd client
npx vercel --prod
```

---

## 🤖 AI Features

| Feature | Endpoint | How it works |
|---|---|---|
| Auto-reply suggestions | `POST /api/ai/suggest-replies` | Sends last 5 msgs to Claude → returns 3 short reply options |
| Chat summarization | `GET /api/ai/summarize/:id` | Claude summarizes last N messages as bullet points |
| Translation | `POST /api/ai/translate` | Claude translates to target language |
| Toxic detection | `POST /api/ai/detect-toxic` | Perspective API (fallback: Claude) rates toxicity 0–1 |
| Code review | `POST /api/ai/review-code` | Claude explains/reviews code snippets |

---

## 🔐 Security Features

- **JWT** access tokens (15min) + refresh tokens (7d) with rotation
- **bcrypt** password hashing (cost factor 12)
- **Helmet.js** security headers
- **Rate limiting** (100 req/15min per IP)
- **E2EE** using ECDH key exchange + AES-GCM encryption (Web Crypto API)
- **CORS** restricted to client origin

---

## 📱 Feature Checklist

- [x] Real-time messaging (Socket.io)
- [x] 1-on-1 and group chats
- [x] JWT + Google OAuth authentication
- [x] Online/offline presence
- [x] Typing indicators
- [x] Read receipts (✓✓)
- [x] Image, video, file uploads (Cloudinary)
- [x] Message reactions (emoji)
- [x] Reply-to message
- [x] Edit & delete messages
- [x] Pin messages
- [x] Search messages
- [x] Push notifications (Firebase FCM)
- [x] Dark theme UI
- [x] Voice & video calls (WebRTC)
- [x] E2EE encryption (Web Crypto API)
- [x] AI auto-reply suggestions (Claude)
- [x] AI chat summarization
- [x] Message translation
- [x] Toxic message detection
- [x] AI code review
- [x] Infinite scroll / pagination
- [x] Docker + CI/CD

---

## 🧪 Local dev without external services

The app degrades gracefully:
- **No Redis** → sessions work in-memory (no caching)
- **No Cloudinary** → file uploads will fail (shows error toast)
- **No Claude API** → AI features return hardcoded fallback suggestions
- **No Firebase** → push notifications silently disabled
- **No Perspective API** → toxic detection falls back to Claude

---

## 📄 License

MIT — build anything you want with this.
