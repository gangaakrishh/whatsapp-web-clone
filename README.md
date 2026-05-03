# WhatsApp Web Clone

A full-stack real-time chat application built with React, Node.js/Express, MongoDB, and Socket.IO — replicating the core experience of WhatsApp Web.

---

## Features

- **Authentication** — Register, login, JWT-based sessions that persist across refresh
- **Two-panel chat UI** — Chat list on the left, active conversation on the right
- **Real-time messaging** — Instant delivery via Socket.IO (no page refresh)
- **Message status** — Sent ✓, Delivered ✓✓, Read ✓✓ (blue) ticks
- **Online indicators** — Live online/offline status with last-seen timestamps
- **Typing indicators** — Animated dots when the other user is typing
- **Conversation management** — 1-to-1 chats, sorted by latest activity, last message preview
- **Paginated history** — Load older messages on demand
- **Protected routes** — All API endpoints and pages require authentication

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 18, React Router v6, Axios, Socket.IO Client |
| Backend | Node.js, Express 4, Socket.IO |
| Database | MongoDB with Mongoose |
| Auth | JWT (jsonwebtoken), bcryptjs |
| Dev | Nodemon |

---

## Project Structure

```
whatsapp-clone/
├── backend/
│   ├── src/
│   │   ├── config/
│   │   │   └── db.js                  # MongoDB connection
│   │   ├── controllers/
│   │   │   ├── authController.js      # Register, login, logout, getMe
│   │   │   ├── userController.js      # List users, get by ID
│   │   │   ├── conversationController.js  # Create/get conversations
│   │   │   └── messageController.js   # Send, fetch, mark-read messages
│   │   ├── middleware/
│   │   │   └── authMiddleware.js      # JWT protect middleware
│   │   ├── models/
│   │   │   ├── User.js                # User schema (hashed password, online status)
│   │   │   ├── Conversation.js        # 2-participant conversation schema
│   │   │   └── Message.js             # Message schema with sent/delivered/read status
│   │   ├── routes/
│   │   │   ├── auth.js
│   │   │   ├── users.js
│   │   │   ├── conversations.js
│   │   │   └── messages.js
│   │   ├── services/
│   │   │   └── socketService.js       # All Socket.IO event handlers
│   │   └── server.js                  # Express app + HTTP server + Socket.IO init
│   ├── .env.example
│   └── package.json
│
└── frontend/
    ├── public/
    │   └── index.html
    └── src/
        ├── api/
        │   └── axiosInstance.js        # Axios with JWT interceptor + 401 redirect
        ├── components/
        │   ├── ChatList/
        │   │   └── ChatList.jsx        # Left panel — conversations + new chat
        │   ├── ChatWindow/
        │   │   └── ChatWindow.jsx      # Right panel — message history + header
        │   ├── MessageBubble/
        │   │   └── MessageBubble.jsx   # Individual message with status ticks
        │   └── MessageInput/
        │       └── MessageInput.jsx    # Textarea + send button + typing emit
        ├── context/
        │   ├── AuthContext.jsx         # Global auth state (user, token, login, logout)
        │   └── SocketContext.jsx       # Socket.IO connection, tied to auth state
        ├── hooks/
        │   └── useMessages.js          # Messages state, pagination, socket listeners
        ├── pages/
        │   ├── Login/Login.jsx
        │   ├── Register/Register.jsx
        │   └── Home/Home.jsx           # Two-panel layout
        ├── utils/
        │   └── dateUtils.js            # formatMessageTime, formatConversationTime, formatLastSeen
        ├── App.jsx                     # Routes, providers, protected/public route guards
        ├── App.css                     # Full WhatsApp dark theme stylesheet
        └── index.js
```

---

## API Reference

### Auth

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| POST | `/api/auth/register` | No | Create new user |
| POST | `/api/auth/login` | No | Login, returns JWT |
| POST | `/api/auth/logout` | Yes | Mark offline, invalidate session |
| GET | `/api/auth/me` | Yes | Get current user info |

### Users

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| GET | `/api/users` | Yes | List all users except self |
| GET | `/api/users/:id` | Yes | Get user by ID |

### Conversations

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| GET | `/api/conversations` | Yes | Get all conversations for current user |
| POST | `/api/conversations` | Yes | Create or find existing 1-to-1 conversation |

### Messages

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| GET | `/api/messages/:conversationId?page=1` | Yes | Get paginated messages |
| POST | `/api/messages` | Yes | Send a message |
| PATCH | `/api/messages/read/:conversationId` | Yes | Mark all messages as read |

---

## Socket.IO Events

### Client → Server

| Event | Payload | Description |
|---|---|---|
| `typing:start` | `{ conversationId, recipientId }` | User started typing |
| `typing:stop` | `{ conversationId, recipientId }` | User stopped typing |
| `message:delivered` | `{ messageId, senderId }` | Acknowledge message received |
| `message:read` | `{ conversationId, senderId }` | Acknowledge messages read |

### Server → Client

| Event | Payload | Description |
|---|---|---|
| `message:new` | `{ message, conversationId }` | New message arrived |
| `message:status` | `{ messageId, status }` | Status updated (delivered/read) |
| `message:read` | `{ conversationId }` | Messages marked read |
| `typing:start` | `{ conversationId, userId }` | Other user typing |
| `typing:stop` | `{ conversationId, userId }` | Other user stopped typing |
| `user:online` | `{ userId, isOnline, lastSeen? }` | Online status changed |

---

## Getting Started

### Prerequisites

- Node.js v18+
- MongoDB (local or [MongoDB Atlas](https://www.mongodb.com/cloud/atlas))
- npm

### 1. Clone and install

```bash
git clone https://github.com/gangaakrishh/whatsapp-web-clone.git
cd whatsapp-web-clone

# Install backend dependencies
cd backend && npm install

# Install frontend dependencies
cd ../frontend && npm install
```

### 2. Configure environment

```bash
cd backend
cp .env.example .env
```

Edit `.env`:

```env
PORT=5000
MONGO_URI=mongodb://localhost:27017/whatsapp-web-clone
JWT_SECRET=string
JWT_EXPIRES_IN=7d
CLIENT_URL=http://localhost:3000
NODE_ENV=development
```

### 3. Start the backend

```bash
cd backend
npm run dev
# Server running on http://localhost:5000
```

### 4. Start the frontend

```bash
cd frontend
npm start
# App running on http://localhost:3000
```

### 5. Open the app

Go to `http://localhost:3000` in your browser. Register two accounts in different tabs to test real-time messaging.

---

## MongoDB Schema Design

### User
```js
{
  username: String,    // unique
  email: String,       // unique, lowercase
  password: String,    // bcrypt hashed, select: false
  avatar: String,
  isOnline: Boolean,
  lastSeen: Date,
  createdAt, updatedAt
}
```

### Conversation
```js
{
  participants: [ObjectId],  // always exactly 2 user refs
  lastMessage: ObjectId,     // ref to most recent Message
  lastActivity: Date,        // used for sorting chat list
  createdAt, updatedAt
}
```

### Message
```js
{
  conversationId: ObjectId,
  senderId: ObjectId,
  receiverId: ObjectId,
  content: String,           // max 5000 chars
  status: 'sent' | 'delivered' | 'read',
  createdAt, updatedAt
}
```