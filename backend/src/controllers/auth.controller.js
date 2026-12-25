import { clearSession, setSession } from '../middleware/auth.js';
import * as authService from '../services/auth.service.js';

export async function register(req, res) {
  const user = await authService.registerStudent(req.body);
  setSession(res, user);
  res.status(201).json({ user: authService.toUserView(user) });
}

export async function login(req, res) {
  const user = await authService.login(req.body);
  setSession(res, user);
  res.json({ user: authService.toUserView(user) });
}

export function logout(_req, res) {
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
