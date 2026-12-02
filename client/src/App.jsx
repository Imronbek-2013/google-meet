import { useCallback, useEffect, useRef, useState } from 'react'
import io from 'socket.io-client'
import {
  Camera, CameraOff, Copy, Link2, Languages, MessageSquare,
  Mic, MicOff, MonitorUp, Moon, PhoneOff, Plus,
  Sun, Users, X, Check, ShieldCheck
} from 'lucide-react'
import { auth, googleProvider } from './firebase'
import { onAuthStateChanged, signInWithPopup, signOut as firebaseSignOut } from 'firebase/auth'
import './App.css'

const RTC_CONFIG = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
}

const copy = {
  uz: {
    newMeeting: 'Yangi uchrashuv', join: 'Kirish', codePlaceholder: 'Kod yoki havola',
    signIn: 'Google bilan kirish', ready: 'Tayyor', recent: 'Oxirgi uchrashuvlar',
    meetingCode: 'Uchrashuv kodi', people: 'odam', invite: 'Taklif qilish',
    copied: 'Nusxalandi', chat: 'Uchrashuv suhbati', message: 'Xabar yozing...',
    leave: 'Chiqish', mic: 'Mikrofon', camera: 'Kamera', share: 'Ekranni ulash',
    search: 'Qidirish', start: 'Hozir uchrashuv boshlash',
    secure: 'Xavfsiz video uchrashuvlar',
    description: 'Google akkauntingiz bilan tez va xavfsiz uchrashuvni boshlang.',
    noMessages: 'Hali xabar yo‘q',
    micPermission: 'Kamera yoki mikrofon ruxsati berilmadi',
    meetingReady: 'uchrashuvga.',
    enterCodeError: 'Uchrashuv kodi yoki havolasini kiriting',
    joinError: 'Uchrashuvga kirib bo‘lmadi',
    accountError: 'Avval Google akkauntingiz bilan kiring',
    googleVerifiedError: 'Google akkaunti tasdiqlanmadi',
    googleConnectionError: 'Google akkaunti bilan ulanmadi',
    you: 'Siz',
    chatTitle: 'Chat',
    signOutTitle: 'Chiqish',
    languageTitle: 'Til',
    themeTitle: 'Mavzu',
    authError: 'Google orqali kirib bo‘lmadi. Firebase sozlamalarini tekshiring.',
  },
  ru: {
    newMeeting: 'Новая встреча', join: 'Войти', codePlaceholder: 'Код или ссылка',
    signIn: 'Войти через Google', ready: 'Готово', recent: 'Недавние встречи',
    meetingCode: 'Код встречи', people: 'чел.', invite: 'Пригласить',
    copied: 'Скопировано', chat: 'Чат встречи', message: 'Написать сообщение...',
    leave: 'Выйти', mic: 'Микрофон', camera: 'Камера', share: 'Демонстрация',
    search: 'Поиск', start: 'Начать встречу',
    secure: 'Безопасные видеовстречи',
    description: 'Начните быстрое и безопасное собрание с аккаунтом Google.',
    noMessages: 'Сообщений пока нет',
    micPermission: 'Не удалось получить доступ к камере или микрофону',
    meetingReady: 'встречу.',
    enterCodeError: 'Введите код или ссылку встречи',
    joinError: 'Не удалось войти во встречу',
    accountError: 'Сначала войдите через Google',
    googleVerifiedError: 'Аккаунт Google не прошёл проверку',
    googleConnectionError: 'Не удалось подключиться к аккаунту Google',
    you: 'Вы',
    chatTitle: 'Чат',
    signOutTitle: 'Выйти',
    languageTitle: 'Язык',
    themeTitle: 'Тема',
    authError: 'Не удалось войти через Google. Проверьте настройки Firebase.',
  },
  en: {
    newMeeting: 'New meeting', join: 'Join', codePlaceholder: 'Code or link',
    signIn: 'Continue with Google', ready: 'Ready', recent: 'Recent meetings',
    meetingCode: 'Meeting code', people: 'people', invite: 'Invite',
    copied: 'Copied', chat: 'Meeting chat', message: 'Write a message...',
    leave: 'Leave', mic: 'Microphone', camera: 'Camera', share: 'Present',
    search: 'Search', start: 'Start an instant meeting',
    secure: 'Secure video meetings',
    description: 'Start a fast and secure meeting with your Google account.',
    noMessages: 'No messages yet',
    micPermission: 'Camera or microphone permission was not granted',
    meetingReady: 'a meeting.',
    enterCodeError: 'Enter a meeting code or link',
    joinError: 'Could not join the meeting',
    accountError: 'Sign in with Google first',
    googleVerifiedError: 'Google account could not be verified',
    googleConnectionError: 'Could not connect to Google',
    you: 'You',
    chatTitle: 'Chat',
    signOutTitle: 'Sign out',
    languageTitle: 'Language',
    themeTitle: 'Theme',
    authError: 'Google sign-in failed. Check your Firebase configuration.',
  },
}

function makeCode() {
  return Math.random().toString(36).slice(2, 8)
}

function GoogleMark() {
  return (
    <svg className="google-logo" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#4285F4" d="M21.35 12.2c0-.71-.06-1.39-.18-2.05H12v3.88h5.25a4.49 4.49 0 0 1-1.95 2.94v2.46h3.15c1.84-1.7 2.9-4.2 2.9-7.23Z" />
      <path fill="#34A853" d="M12 22c2.64 0 4.86-.87 6.48-2.36l-3.15-2.46c-.87.59-1.99.94-3.33.94-2.55 0-4.71-1.72-5.49-4.04H3.26v2.54A9.87 9.87 0 0 0 12 22Z" />
      <path fill="#FBBC05" d="M6.51 14.08A5.94 5.94 0 0 1 6.19 12c0-.72.12-1.42.32-2.08V7.38H3.26A10 10 0 0 0 2.13 12c0 1.67.4 3.25 1.13 4.62l3.25-2.54Z" />
      <path fill="#EA4335" d="M12 5.88c1.44 0 2.73.49 3.74 1.46l2.81-2.81A9.54 9.54 0 0 0 12 2.13a9.87 9.87 0 0 0-8.74 5.25l3.25 2.54C7.29 7.6 9.45 5.88 12 5.88Z" />
    </svg>
  )
}

export default function App() {
  const [view, setView] = useState('home')
  const [lang, setLang] = useState(localStorage.getItem('imeet-lang') || 'uz')
  const [theme, setTheme] = useState(localStorage.getItem('imeet-theme') || 'dark')
  const [account, setAccount] = useState(null)
  const [roomInput, setRoomInput] = useState(() => new URLSearchParams(window.location.search).get('room') || '')
  const [roomCode, setRoomCode] = useState('')
  const [localStream, setLocalStream] = useState(null)
  const [peers, setPeers] = useState([])
  const [muted, setMuted] = useState(false)
  const [camOn, setCamOn] = useState(true)
  const [sharing, setSharing] = useState(false)
  const [chatOpen, setChatOpen] = useState(false)
  const [messages, setMessages] = useState([])
  const [chatText, setChatText] = useState('')
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)

  const socketRef = useRef(null)
  const pcsRef = useRef({})
  const localStreamRef = useRef(null)
  const peersRef = useRef({})
  const rtcConfigRef = useRef(RTC_CONFIG)
  const t = copy[lang]

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    localStorage.setItem('imeet-theme', theme)
  }, [theme])

  useEffect(() => {
    localStorage.setItem('imeet-lang', lang)
  }, [lang])

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (!user) {
        setAccount(null)
        return
      }
      setAccount({
        name: user.displayName || user.email || 'Google user',
        email: user.email || '',
        picture: user.photoURL || '',
      })
    }, () => setError(t.authError))
    return unsubscribe
  }, [t.authError])

  useEffect(() => {
    fetch('/api/config')
      .then((response) => response.json())
      .then((config) => {
        if (config.turnUrl) {
          rtcConfigRef.current = {
            iceServers: [
              ...RTC_CONFIG.iceServers,
              {
                urls: config.turnUrl,
                username: config.turnUsername || undefined,
                credential: config.turnCredential || undefined,
              },
            ],
          }
        }
      })
      .catch(() => {})
  }, [])

  useEffect(() => () => {
    socketRef.current?.disconnect()
    localStreamRef.current?.getTracks().forEach((track) => track.stop())
  }, [])

  const setPeerStream = useCallback((id, stream) => {
    setPeers((prev) => prev.map((p) => p.id === id ? { ...p, stream } : p))
  }, [])

  const removePeer = useCallback((id) => {
    pcsRef.current[id]?.pc.close()
    delete pcsRef.current[id]
    delete peersRef.current[id]
    setPeers((prev) => prev.filter((p) => p.id !== id))
  }, [])

  const cleanup = useCallback(() => {
    Object.values(pcsRef.current).forEach(({ pc }) => pc.close())
    pcsRef.current = {}
    peersRef.current = {}
    localStreamRef.current?.getTracks().forEach((track) => track.stop())
    localStreamRef.current = null
    setLocalStream(null)
    setPeers([])
    setMessages([])
  }, [])

  const createPeer = useCallback((remoteId) => {
    if (pcsRef.current[remoteId]) return pcsRef.current[remoteId].pc
    const pc = new RTCPeerConnection(rtcConfigRef.current)
    const entry = { pc, pendingIce: [] }
    pcsRef.current[remoteId] = entry
    localStreamRef.current?.getTracks().forEach((track) => pc.addTrack(track, localStreamRef.current))
    pc.onicecandidate = ({ candidate }) => {
      if (candidate) socketRef.current?.emit('ice-candidate', { to: remoteId, candidate })
    }
    pc.ontrack = ({ streams }) => setPeerStream(remoteId, streams[0])
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed' || pc.connectionState === 'disconnected') removePeer(remoteId)
    }
    return pc
  }, [removePeer, setPeerStream])

  const flushIce = (id) => {
    const entry = pcsRef.current[id]
    entry?.pendingIce.splice(0).forEach((candidate) => entry.pc.addIceCandidate(candidate).catch(() => {}))
  }

  const joinRoom = async (codeInput) => {
    if (!account || !auth.currentUser) {
      setError(t.demoDescription)
      return
    }
    const code = (codeInput || roomInput).trim().toLowerCase().replace(/[^a-z0-9-]/g, '')
    if (!code) {
      setError(t.enterCodeError)
      return
    }
    setError('')
    const idToken = await auth.currentUser.getIdToken().catch(() => null)
    if (!idToken) {
      setError(t.authError)
      return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: { echoCancellation: true, noiseSuppression: true },
      })
      localStreamRef.current = stream
      setLocalStream(stream)

      const socketUrl = import.meta.env.VITE_SOCKET_URL || window.location.origin
      const socket = io(socketUrl)
      socketRef.current = socket
      socket.on('connect_error', () => {
        stream.getTracks().forEach((track) => track.stop())
        localStreamRef.current = null
        setLocalStream(null)
        socket.disconnect()
        socketRef.current = null
        setError(t.joinError)
      })
      socket.on('connect', () => {
        socket.emit('join', { room: code, name: account.name, idToken }, (res) => {
          if (!res?.ok) {
            stream.getTracks().forEach((track) => track.stop())
            localStreamRef.current = null
            setLocalStream(null)
            socket.disconnect()
            socketRef.current = null
            setError(res?.error || t.joinError)
            return
          }
          setRoomCode(code)
          setView('room')
          window.history.replaceState({}, '', `/?room=${code}`)
        })
      })

      socket.on('room-users', (users) => {
        users.forEach((peer) => { peersRef.current[peer.id] = peer })
        setPeers(users.map((peer) => ({ ...peer, stream: null })))
      })
      socket.on('user-joined', (peer) => {
        peersRef.current[peer.id] = peer
        setPeers((prev) => prev.some((p) => p.id === peer.id) ? prev : [...prev, { ...peer, stream: null }])
        const pc = createPeer(peer.id)
        pc.createOffer().then((offer) => pc.setLocalDescription(offer)).then(() => {
          socket.emit('offer', { to: peer.id, sdp: pc.localDescription })
        }).catch(console.error)
      })
      socket.on('user-left', ({ id }) => removePeer(id))
      socket.on('offer', async ({ from, sdp }) => {
        const pc = createPeer(from)
        await pc.setRemoteDescription(sdp)
        flushIce(from)
        const answer = await pc.createAnswer()
        await pc.setLocalDescription(answer)
        socket.emit('answer', { to: from, sdp: pc.localDescription })
      })
      socket.on('answer', async ({ from, sdp }) => {
        await pcsRef.current[from]?.pc.setRemoteDescription(sdp)
      })
      socket.on('ice-candidate', async ({ from, candidate }) => {
        const entry = pcsRef.current[from]
        if (!entry) return
        if (!entry.pc.remoteDescription) entry.pendingIce.push(candidate)
        else await entry.pc.addIceCandidate(candidate).catch(console.error)
      })
      socket.on('chat-message', (message) => {
        setMessages((prev) => [...prev, { ...message, mine: message.email === account.email }])
      })
    } catch {
      setError(t.micPermission)
    }
  }

  const startInstant = () => joinRoom(makeCode())

  const signInWithGoogle = async () => {
    setError('')
    try {
      await signInWithPopup(auth, googleProvider)
    } catch (authError) {
      if (authError.code !== 'auth/popup-closed-by-user') {
        setError(`${t.authError} (${authError.code || 'unknown'})`)
      }
    }
  }

  const leaveRoom = () => {
    socketRef.current?.emit('leave')
    socketRef.current?.disconnect()
    socketRef.current = null
    cleanup()
    setView('home')
    setRoomCode('')
    setChatOpen(false)
    window.history.replaceState({}, '', '/')
  }

  const toggleMic = () => {
    const next = !muted
    localStreamRef.current?.getAudioTracks().forEach((track) => { track.enabled = !next })
    setMuted(next)
  }

  const toggleCam = () => {
    const next = !camOn
    localStreamRef.current?.getVideoTracks().forEach((track) => { track.enabled = next })
    setCamOn(next)
  }

  const toggleShare = async () => {
    try {
      let track
      if (sharing) {
        const camera = await navigator.mediaDevices.getUserMedia({ video: true })
        track = camera.getVideoTracks()[0]
        setSharing(false)
      } else {
        const display = await navigator.mediaDevices.getDisplayMedia({ video: true })
        track = display.getVideoTracks()[0]
        setSharing(true)
        track.onended = () => toggleShare()
      }
      Object.values(pcsRef.current).forEach(({ pc }) => {
        const sender = pc.getSenders().find((item) => item.track?.kind === 'video')
        sender?.replaceTrack(track)
      })
      const oldTrack = localStreamRef.current?.getVideoTracks()[0]
      oldTrack?.stop()
      if (oldTrack) localStreamRef.current.removeTrack(oldTrack)
      localStreamRef.current?.addTrack(track)
      setLocalStream(localStreamRef.current)
      setCamOn(true)
    } catch {
      setSharing(false)
    }
  }

  const sendChat = (event) => {
    event.preventEvent?.()
    event.preventDefault()
    const text = chatText.trim()
    if (!text) return
    socketRef.current?.emit('chat', { text })
    setChatText('')
  }

  const copyInvite = async () => {
    await navigator.clipboard?.writeText(`${window.location.origin}/?room=${roomCode}`)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const signOut = () => firebaseSignOut(auth).catch(() => setError(t.authError))

  if (view === 'home') {
    return (
      <div className="app-shell">
        <header className="topbar">
          <button className="brand" onClick={() => setView('home')} aria-label="Meet home">
            <span className="brand-mark"><Camera size={20} strokeWidth={2.4} /></span>
            <span>Meet</span>
          </button>
          <div className="top-actions">
            <button className="icon-button" onClick={() => setLang(lang === 'uz' ? 'ru' : lang === 'ru' ? 'en' : 'uz')} title="Language">
              <Languages size={19} />
            </button>
            <button className="icon-button" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} title="Theme">
              {theme === 'dark' ? <Sun size={19} /> : <Moon size={19} />}
            </button>
            {account && (
              <button className="profile-button" onClick={signOut} title="Sign out">
                {account.picture ? <img src={account.picture} alt="" /> : <span>{account.name?.[0]}</span>}
              </button>
            )}
          </div>
        </header>

        <main className="home-main">
          <section className="hero-copy">
            <div className="hero-kicker"><ShieldCheck size={16} /> {t.secure}</div>
            <h1>{t.ready}<br /><span>{t.meetingReady}</span></h1>
            <p>{t.description}</p>

            {error && <div className="error-banner">{error}</div>}

            {!account ? (
              <div className="auth-card">
                <button className="google-fallback" onClick={signInWithGoogle}>
                  <GoogleMark /> {t.signIn}
                </button>
              </div>
            ) : (
              <div className="meeting-actions">
                <button className="primary-action" onClick={startInstant}>
                  <Plus size={20} /> {t.newMeeting}
                </button>
                <div className="join-row">
                  <div className="code-field">
                    <Link2 size={18} />
                    <input value={roomInput} onChange={(e) => setRoomInput(e.target.value)} placeholder={t.codePlaceholder} />
                  </div>
                  <button className="join-action" onClick={() => joinRoom(roomInput)}>{t.join}</button>
                </div>
              </div>
            )}
          </section>

          <section className="preview-card">
            <div className="preview-glow" />
            <div className="preview-window">
              <div className="preview-grid">
                {[1, 2, 3, 4].map((item) => (
                  <div className={`preview-person person-${item}`} key={item}>
                    {item === 1 && account?.picture
                      ? <img src={account.picture} alt="" />
                      : <span>{item === 1 ? account?.name?.[0] || 'M' : ['A', 'L', 'S'][item - 2]}</span>}
                  </div>
                ))}
              </div>
              <div className="preview-dock">
                <span><Mic size={17} /></span><span><Camera size={17} /></span>
                <span className="preview-share"><MonitorUp size={17} /></span>
                <span className="preview-leave"><PhoneOff size={17} /></span>
              </div>
            </div>
          </section>
        </main>
      </div>
    )
  }

  const total = peers.length + 1
  return (
    <div className="room-shell">
      <header className="room-topbar">
        <div className="room-title">
          <span className="brand-mark"><Camera size={18} /></span>
          <div>
            <strong>Meet</strong>
            <span>{t.meetingCode}: {roomCode}</span>
          </div>
        </div>
        <div className="room-actions">
          <button className="icon-button" onClick={copyInvite} title={t.invite}>
            {copied ? <Check size={19} /> : <Copy size={19} />}
          </button>
          <button className="icon-button" onClick={() => setChatOpen(!chatOpen)} title={t.chat}>
            <MessageSquare size={19} />
          </button>
          <div className="participant-count"><Users size={16} /> {total}</div>
        </div>
      </header>

      <main className={`meeting-stage count-${Math.min(total, 9)}`}>
        <div className="video-tile local-tile">
          {camOn && localStream
            ? <video ref={(el) => { if (el) el.srcObject = localStream }} autoPlay playsInline muted />
            : <div className="tile-avatar">
                {account?.picture ? <img src={account.picture} alt="" /> : <span>{account?.name?.[0]}</span>}
              </div>}
          <div className="tile-name">{account?.name || t.you} {muted && <MicOff size={13} />}</div>
        </div>
        {peers.map((peer) => (
          <div className="video-tile" key={peer.id}>
            {peer.stream
              ? <video ref={(el) => { if (el) el.srcObject = peer.stream }} autoPlay playsInline />
              : <div className="tile-avatar">
                  {peer.picture ? <img src={peer.picture} alt="" /> : <span>{peer.name?.[0] || '?'}</span>}
                </div>}
            <div className="tile-name">{peer.name}</div>
          </div>
        ))}
      </main>

      <footer className="meeting-dock">
        <button className={`meeting-control ${muted ? 'danger' : ''}`} onClick={toggleMic} title={t.mic}>
          {muted ? <MicOff size={21} /> : <Mic size={21} />}
        </button>
        <button className={`meeting-control ${!camOn ? 'danger' : ''}`} onClick={toggleCam} title={t.camera}>
          {camOn ? <Camera size={21} /> : <CameraOff size={21} />}
        </button>
        <button className={`meeting-control ${sharing ? 'active' : ''}`} onClick={toggleShare} title={t.share}>
          <MonitorUp size={21} />
        </button>
        <button className="meeting-control" onClick={() => setChatOpen(!chatOpen)} title={t.chat}>
          <MessageSquare size={21} />
        </button>
        <button className="meeting-control leave-control" onClick={leaveRoom} title={t.leave}>
          <PhoneOff size={21} />
        </button>
      </footer>

      {chatOpen && (
        <aside className="chat-panel">
          <div className="chat-header">
            <strong>{t.chat}</strong>
            <button onClick={() => setChatOpen(false)}><X size={17} /></button>
          </div>
          <div className="chat-messages">
            {messages.length === 0 && <p className="chat-empty">{t.noMessages}</p>}
            {messages.map((message, index) => (
              <div className={`chat-message ${message.mine ? 'mine' : ''}`} key={index}>
                <span>{message.from}</span>
                <p>{message.text}</p>
              </div>
            ))}
          </div>
          <form className="chat-form" onSubmit={sendChat}>
            <input value={chatText} onChange={(e) => setChatText(e.target.value)} placeholder={t.message} maxLength={1000} />
            <button type="submit"><MessageSquare size={17} /></button>
          </form>
        </aside>
      )}
    </div>
  )
}
