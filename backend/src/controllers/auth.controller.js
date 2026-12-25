import { clearSession, revokeSession, setSession } from '../middleware/auth.js';
import * as authService from '../services/auth.service.js';
import { disconnectSession } from '../socket.js';
import { requestShop } from '../services/shopRequest.service.js';

export async function register(req, res) {
  const user = await authService.registerStudent(req.body);
  setSession(res, user);
  res.status(201).json({ user: authService.toUserView(user) });
}

/** No session: the account does not exist until the admin approves the shop. */
export async function registerShop(req, res) {
  await requestShop(req.body);
  res.status(202).json({ status: 'pending' });
}

export async function login(req, res) {
  const user = await authService.login(req.body);
  setSession(res, user);
  res.json({ user: authService.toUserView(user) });
}

export async function logout(req, res) {
  const sessionId = await revokeSession(req.cookies.session);
  if (sessionId) disconnectSession(sessionId);
  clearSession(res);
  res.status(204).end();
}

export async function me(req, res) {
  res.json({ user: authService.toUserView(await authService.getUser(req.user.id)) });
}

export async function changePassword(req, res) {
  const user = await authService.changePassword({ userId: req.user.id, ...req.body });
  setSession(res, user);
  res.json({ user: authService.toUserView(user) });
}
