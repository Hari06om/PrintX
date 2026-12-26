import { parseCookie } from 'cookie';
import { Server } from 'socket.io';
import { corsOptions } from './config/cors.js';
import { assertOwnPassword, verifySession } from './middleware/auth.js';
import { Shop } from './models/Shop.js';

let io;

export function startSockets(httpServer) {
  io = new Server(httpServer, { cors: corsOptions() });
  io.use(async (socket, next) => {
    try {
      const { session } = parseCookie(socket.handshake.headers.cookie ?? '');
      const user = await verifySession(session);
      assertOwnPassword(user);
      socket.data.user = user;
      next();
    } catch {
      next(new Error('UNAUTHENTICATED'));
    }
  });
  io.on('connection', (socket) => {
    // The server picks rooms from the session, never the client.
    const { id, role, shopId, sessionId, expiresAt } = socket.data.user;
    socket.join(['shops', `user:${id}`, `session:${sessionId}`]);
    if (role === 'shopkeeper') socket.join(`shop:${shopId}`);
    const timer = setTimeout(() => socket.disconnect(true), expiresAt - Date.now());
    socket.on('disconnect', () => clearTimeout(timer));
  });
  return io;
}

/** Live connections are checked only when they open, so an ended session closes its own. */
export const disconnectUser = (id) => io?.in(`user:${id}`).disconnectSockets(true);
export const disconnectSession = (id) => io?.in(`session:${id}`).disconnectSockets(true);

/** Events are only hints to refetch, so a failure here must never fail a saved change. */
async function quietly(work) {
  if (!io) return;
  try {
    await work();
  } catch (err) {
    console.error('Socket event failed', err.message);
  }
}

export const emitShopChanged = (shopId) =>
  quietly(async () => {
    const shop = await Shop.findById(shopId).select('waitingCount isOpen maxWaitingOrders').lean();
    io.to('shops').emit('shop:changed', {
      shopId: String(shopId),
      waitingCount: shop.waitingCount,
      accepting: shop.isOpen && shop.waitingCount < shop.maxWaitingOrders,
    });
  });

export const emitOrderChanged = (order) =>
  quietly(async () => {
    const msg = { orderId: order.id, tokenNumber: order.tokenNumber, status: order.status };
    io.to(`user:${order.studentId}`).to(`shop:${order.shopId}`).emit('order:changed', msg);
    await emitShopChanged(order.shopId);
  });
