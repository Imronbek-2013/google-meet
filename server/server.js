import express from 'express'
import { createServer } from 'http'
import { Server } from 'socket.io'
import cors from 'cors'
import { fileURLToPath } from 'url'
import { dirname, join } from 'path'
import { OAuth2Client } from 'google-auth-library'

const __dirname = dirname(fileURLToPath(import.meta.url))

const app = express()
app.use(cors())
app.use(express.json())

// React build'ni serve qilish (iMeet bir xil portda ishlaydi)
const publicDir = join(__dirname, 'public')
app.use(express.static(publicDir))

const httpServer = createServer(app)
const io = new Server(httpServer, {
  cors: { origin: '*', methods: ['GET', 'POST'] },
})

const PORT = process.env.PORT || 3001
const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID || ''
const googleClient = GOOGLE_CLIENT_ID ? new OAuth2Client(GOOGLE_CLIENT_ID) : null
const DEMO_MODE = !GOOGLE_CLIENT_ID

async function verifyGoogleToken(token) {
  if (DEMO_MODE && token === 'demo-account') {
    return {
      name: 'Demo foydalanuvchi',
      email: 'demo@imeet.local',
      picture: '',
    }
  }
  if (!googleClient || !token) return null
  try {
    const ticket = await googleClient.verifyIdToken({
      idToken: token,
      audience: GOOGLE_CLIENT_ID,
    })
    const payload = ticket.getPayload()
    if (!payload?.email_verified) return null
    return {
      name: payload.name || payload.email,
      email: payload.email,
      picture: payload.picture || '',
    }
  } catch {
    return null
  }
}

app.get('/api/health', (req, res) => {
  res.json({ ok: true, app: 'iMeet' })
})

app.get('/api/config', (req, res) => {
  res.json({
    googleClientId: GOOGLE_CLIENT_ID,
    demoMode: DEMO_MODE,
    turnUrl: process.env.TURN_URL || '',
    turnUsername: process.env.TURN_USERNAME || '',
    turnCredential: process.env.TURN_CREDENTIAL || '',
  })
})

app.post('/api/account', async (req, res) => {
  if (DEMO_MODE && req.body?.idToken === 'demo-account') {
    res.json({
      ok: true,
      account: {
        name: String(req.body?.name || 'Demo foydalanuvchi').slice(0, 30),
        email: String(req.body?.email || 'demo@imeet.local').slice(0, 120),
        picture: '',
      },
    })
    return
  }
  const account = await verifyGoogleToken(req.body?.idToken)
  if (!account) {
    res.status(401).json({ ok: false, error: 'Google akkaunti tasdiqlanmadi' })
    return
  }
  res.json({ ok: true, account })
})

app.get('*', (req, res) => {
  res.sendFile(join(publicDir, 'index.html'))
})

function roomUsers(room) {
  const roomSet = io.sockets.adapter.rooms.get(room)
  if (!roomSet) return []
  return [...roomSet]
    .map((id) => {
      const s = io.sockets.sockets.get(id)
      return s ? {
        id,
        name: s.data.name || 'Foydalanuvchi',
        email: s.data.email || '',
        picture: s.data.picture || '',
        isHost: Boolean(s.data.isHost),
        presentationAllowed: Boolean(s.data.presentationAllowed),
      } : null
    })
    .filter(Boolean)
}

function leaveRoom(socket) {
  const room = socket.data.room
  if (!room) return
  socket.leave(room)
  socket.broadcast.to(room).emit('user-left', { id: socket.id })
  socket.data.room = null
}

io.on('connection', (socket) => {
  console.log('Ulandi:', socket.id)

  socket.on('join', async ({ room, name, idToken }, cb) => {
    const account = await verifyGoogleToken(idToken)
    if (!account) {
      cb?.({ ok: false, error: 'Google akkaunti orqali kirish talab qilinadi' })
      return
    }
    leaveRoom(socket)
    const existing = roomUsers(room)
    const alreadyIn = existing.some((u) => u.id === socket.id)
    if (!alreadyIn && existing.length >= 8) {
      cb?.({ ok: false, error: 'Xona to\'la (maksimum 8 kishi)' })
      return
    }
    socket.data.room = room
    socket.data.name = account.name
    socket.data.email = account.email
    socket.data.picture = account.picture
    socket.data.isHost = existing.length === 0
    socket.data.presentationAllowed = socket.data.isHost
    socket.join(room)

    const users = roomUsers(room).filter((u) => u.id !== socket.id)
    socket.emit('room-users', users)
    socket.broadcast.to(room).emit('user-joined', {
      id: socket.id,
      name: socket.data.name,
      picture: socket.data.picture,
      email: socket.data.email,
      isHost: socket.data.isHost,
    })
    cb?.({ ok: true, users, isHost: socket.data.isHost })
  })

  socket.on('leave', () => leaveRoom(socket))

  // WebRTC signaling relay
  socket.on('offer', ({ to, sdp }) => {
    io.to(to).emit('offer', { from: socket.id, sdp })
  })
  socket.on('answer', ({ to, sdp }) => {
    io.to(to).emit('answer', { from: socket.id, sdp })
  })
  socket.on('ice-candidate', ({ to, candidate }) => {
    io.to(to).emit('ice-candidate', { from: socket.id, candidate })
  })

  // Chat
  socket.on('chat', ({ text }) => {
    const room = socket.data.room
    if (!room || !text) return
    io.to(room).emit('chat-message', {
      from: socket.data.name || 'Foydalanuvchi',
      text: String(text).slice(0, 1000),
      ts: Date.now(),
    })
  })

  socket.on('disconnect', () => {
    leaveRoom(socket)
    console.log('Chiqdi:', socket.id)
  })
})

httpServer.listen(PORT, '0.0.0.0', () => {
  console.log(`iMeet server http://localhost:${PORT}`)
})
