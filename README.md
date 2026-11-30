
# ChatNow

A modern, scalable real-time chat application with support for rooms, private messaging, media, and more!

## Features

- **Public & Private Rooms**: Create or join chat rooms
- **Private Messaging (DM)**: One-on-one conversations
- **Media Support**: Send images, videos, and files
- **Stickers & Emojis**: Enhance conversations with stickers and emojis
- **Real-time Notifications**: Unread message badges and desktop notifications
- **Presence**: See when users are online
- **Authentication**: Email/password login, guest access
- **Responsive UI**: Works seamlessly on desktop, tablet, and mobile
- **Search**: Search for users and rooms
- **Room Settings**: Manage room members, admins, and settings

## Tech Stack

### Backend
![Node.js](https://img.shields.io/badge/Node.js-43853D?style=for-the-badge&amp;logo=node.js&amp;logoColor=white)
![Express](https://img.shields.io/badge/Express.js-404D59?style=for-the-badge)
![Socket.IO](https://img.shields.io/badge/Socket.io-010101?style=for-the-badge&amp;logo=socket.io&amp;logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-4EA94B?style=for-the-badge&amp;logo=mongodb&amp;logoColor=white)
![Mongoose](https://img.shields.io/badge/Mongoose-880000?style=for-the-badge)

### Frontend
![React](https://img.shields.io/badge/React-20232A?style=for-the-badge&amp;logo=react&amp;logoColor=61DAFB)
![Vite](https://img.shields.io/badge/Vite-B73BFE?style=for-the-badge&amp;logo=vite&amp;logoColor=FFD62E)
![TailwindCSS](https://img.shields.io/badge/Tailwind_CSS-38B2AC?style=for-the-badge&amp;logo=tailwind-css&amp;logoColor=white)
![Socket.IO](https://img.shields.io/badge/Socket.io-010101?style=for-the-badge&amp;logo=socket.io&amp;logoColor=white)
![React Query](https://img.shields.io/badge/React_Query-FF4154?style=for-the-badge&amp;logo=react-query&amp;logoColor=white)

### Microservices
- **Cache Service**: In-memory caching (trie, bloom filters, maps) for fast room and user lookups
- **Queue Service**: Asynchronous message persistence to MongoDB via batching
- **Message Broker**: Cross-service communication using WebSockets
- **Load Balancer**: Distributes traffic across multiple backend instances

## Project Structure

```
chatnow/
├── backend/              # Main chat backend
│   ├── controllers/      # Route handlers
│   ├── database/         # DB models and connections
│   ├── emitters/         # Event emitters
│   ├── events/           # Socket event handlers
│   ├── middleware/       # Express middleware
│   ├── models/           # Mongoose models
│   ├── routes/           # API routes
│   ├── services/         # Business logic
│   └── utils/            # Utilities (broker, emit queue, etc.)
├── frontend/             # React frontend
│   ├── src/
│   │   ├── components/   # React components
│   │   ├── hooks/        # Custom hooks
│   │   ├── services/     # API and socket services
│   │   ├── handlers/     # Event handlers
│   │   └── utils/        # Utilities
├── cacheService/         # In-memory cache service
├── queueService/         # Batch persistence queue
├── messagebroker/        # Cross-service message broker
└── loadBalancer/         # Load balancer
```

## Getting Started

### Prerequisites
- Node.js (v18 or later; v20 recommended)
- MongoDB (local or Atlas)

### Installation &amp; Setup

1. Clone and install dependencies:

```bash
git clone &lt;repo-url&gt;
cd chatnow

# Install every workspace service
for dir in backend frontend cacheService queueService messagebroker loadBalancer; do
  (cd "$dir" && npm install)
done
```

2. Configure environment variables. Each service ships an `.env.example`; copy it to `.env` in the same directory and fill in real secrets:

```bash
cp backend/.env.example backend/.env
cp cacheService/.env.example cacheService/.env
cp queueService/.env.example queueService/.env
cp messagebroker/.env.example messagebroker/.env
cp loadBalancer/.env.example loadBalancer/.env
cp frontend/.env.example frontend/.env
```

Canonical names are `MONGO_URI`, `CACHE_SERVICE_ROOT_URL`, `MESSAGE_BROKER_URL`, `VITE_API_URL`, and `VITE_SOCKET_URL`. Older names (`MONGODB_URI`, `CACHE_SERVICE_URL`, `BROKER_URL`, `VITE_LOAD_BALENCER_URL`, `VITE_LOAD_BALENCER_URL_`) are still accepted as aliases.

`HMAC_SECRET` must be identical in backend, cacheService, queueService, and messagebroker. `LB_SECRET` must match between loadBalancer, backend, and messagebroker. See [API_README.md](./API_README.md#6-environment-variables-reference) for the full reference.

3. Start all services (from the project root, in separate terminals):

```bash
# Terminal 1: Message Broker (4000)
cd messagebroker &amp;&amp; npm start

# Terminal 2: Cache Service (3000)
cd cacheService &amp;&amp; npm start

# Terminal 3: Queue Service (6000)
cd queueService &amp;&amp; npm start

# Terminal 4: Backend (3001, or multiple instances for load balancing)
cd backend &amp;&amp; npm start

# Terminal 5: Load Balancer (8080)
cd loadBalancer &amp;&amp; npm start

# Terminal 6: Frontend (5173)
cd frontend &amp;&amp; npm run dev
```

4. Visit the frontend at `http://localhost:5173`.

### Tests

Unit tests use Node's built-in test runner — no extra dependencies are required:

```bash
# All services from the repo root
npm test

# Or an individual service
cd backend && npm test
```

CI runs the same per-service test commands on every push and pull request (see `.github/workflows/ci.yml`).

### Operational notes

- Rooms are public by design; no room membership check is required to join or read.
- Queue admin endpoints (`/stats`, `/ws`) are loopback-only by default. Set `ADMIN_HOST` and `ADMIN_TOKEN` before exposing them.
- Client IPs from `x-forwarded-for` / `cf-connecting-ip` are ignored unless `TRUST_PROXY_IP_HEADERS=1` or the request is stamped by another load balancer with the shared `LB_SECRET`.
- HMAC requests and broker messages include a timestamp and nonce; replays within five minutes are rejected.

## License

ISC
