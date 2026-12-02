import { Server as HttpServer, IncomingMessage } from 'http';
import { WebSocketServer, WebSocket } from 'ws';
import jwt from 'jsonwebtoken';
import { JWT_SECRET } from './middleware/auth';
import { db } from './db/database';
import { UserRole } from './db/types';

interface ClientConnection {
  ws: WebSocket;
  userId: string;
  role: UserRole;
  isAlive: boolean;
}

const clients = new Set<ClientConnection>();
let wss: WebSocketServer | null = null;

function parseCookies(cookieHeader?: string): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  cookieHeader.split(';').forEach((part) => {
    const [key, ...rest] = part.trim().split('=');
    if (key) {
      result[key] = decodeURIComponent(rest.join('='));
    }
  });
  return result;
}

function authenticateRequest(req: IncomingMessage): { userId: string; role: UserRole } | null {
  try {
    const url = new URL(req.url || '/', 'http://localhost');
    let token = url.searchParams.get('token') || undefined;
    if (!token) {
      const cookies = parseCookies(req.headers.cookie);
      token = cookies.token;
    }
    if (!token) return null;

    const decoded = jwt.verify(token, JWT_SECRET) as { user_id: string; role: UserRole };
    const user = db.getUserById(decoded.user_id);
    if (!user || user.status !== 'active') return null;

    return { userId: user.user_id, role: user.role };
  } catch {
    return null;
  }
}

export function initRealtimeServer(server: HttpServer) {
  if (wss) return wss;

  wss = new WebSocketServer({ noServer: true });

  server.on('upgrade', (request, socket, head) => {
    const pathname = new URL(request.url || '/', 'http://localhost').pathname;
    if (pathname !== '/ws') {
      return;
    }

    const auth = authenticateRequest(request);
    if (!auth) {
      socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
      socket.destroy();
      return;
    }

    wss!.handleUpgrade(request, socket, head, (ws) => {
      wss!.emit('connection', ws, request, auth);
    });
  });

  wss.on('connection', (ws: WebSocket, _req: IncomingMessage, auth: { userId: string; role: UserRole }) => {
    const client: ClientConnection = {
      ws,
      userId: auth.userId,
      role: auth.role,
      isAlive: true,
    };
    clients.add(client);

    ws.send(
      JSON.stringify({
        event: 'realtime:connected',
        payload: { userId: auth.userId, role: auth.role },
        timestamp: new Date().toISOString(),
      })
    );

    ws.on('pong', () => {
      client.isAlive = true;
    });

    ws.on('close', () => {
      clients.delete(client);
    });

    ws.on('error', () => {
      clients.delete(client);
    });
  });

  const interval = setInterval(() => {
    clients.forEach((client) => {
      if (!client.isAlive) {
        client.ws.terminate();
        clients.delete(client);
        return;
      }
      client.isAlive = false;
      client.ws.ping();
    });
  }, 30000);

  wss.on('close', () => {
    clearInterval(interval);
  });

  return wss;
}

export function broadcastEvent(
  event: string,
  payload: any,
  targets?: {
    userIds?: string[];
    roles?: UserRole[];
    courseId?: string;
  }
) {
  if (clients.size === 0) return;

  let allowedUserIds: Set<string> | null = null;

  if (targets?.courseId) {
    allowedUserIds = new Set<string>();
    const course = db.getCourseById(targets.courseId);
    if (course?.lecturer_id) {
      allowedUserIds.add(course.lecturer_id);
    }
    const enrolled = db.getStudentsInCourse(targets.courseId);
    enrolled.forEach((s) => allowedUserIds!.add(s.user_id));
    db.getUsers()
      .filter((u) => u.role === 'admin' && u.status === 'active')
      .forEach((a) => allowedUserIds!.add(a.user_id));
  }

  if (targets?.userIds && targets.userIds.length > 0) {
    if (!allowedUserIds) allowedUserIds = new Set<string>();
    targets.userIds.forEach((id) => allowedUserIds!.add(id));
  }

  const allowedRoles = targets?.roles ? new Set(targets.roles) : null;
  const message = JSON.stringify({
    event,
    payload,
    timestamp: new Date().toISOString(),
  });

  clients.forEach((client) => {
    if (client.ws.readyState !== WebSocket.OPEN) return;

    if (allowedUserIds && allowedUserIds.has(client.userId)) {
      client.ws.send(message);
      return;
    }

    if (allowedRoles && allowedRoles.has(client.role)) {
      client.ws.send(message);
      return;
    }

    if (!allowedUserIds && !allowedRoles) {
      client.ws.send(message);
    }
  });
}
