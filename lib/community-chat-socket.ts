import { io, type Socket } from 'socket.io-client'
import { getToken } from '@/lib/api'
import type { CommunityChatSocketEvents } from '@/lib/community-api'

export function createCommunityChatSocket(): Socket<CommunityChatSocketEvents, Record<string, never>> | null {
  const token = getToken()
  if (!token) return null

  const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api'
  const socketUrl = apiUrl.replace(/\/api\/?$/, '')
  return io(`${socketUrl}/community-chat`, {
    transports: ['websocket'],
    auth: { token },
  })
}
