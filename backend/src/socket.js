import { parseCookie } from 'cookie';
import { Server } from 'socket.io';
import { corsOptions } from './config/cors.js';
import { verifySession } from './middleware/auth.js';
import { Shop } from './models/Shop.js';

let io;

export function startSockets(httpServer) {
  io = new Server(httpServer, { cors: corsOptions() });
  io.use((socket, next) => {
    try {
      const { session } = parseCookie(socket.handshake.headers.cookie ?? '');
      socket.data.user = verifySession(session);
      next();
    } catch {
      next(new Error('UNAUTHENTICATED'));
    }
  });
  io.on('connection', (socket) => {
    // The server picks rooms from the session, never the client.
    const { id, role, shopId } = socket.data.user;
    socket.join(['shops', `user:${id}`]);
    if (role === 'shopkeeper') socket.join(`shop:${shopId}`);
  });
  return io;
}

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
