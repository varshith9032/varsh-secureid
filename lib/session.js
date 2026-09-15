'use strict';

const crypto = require('crypto');
const store = require('./store');

const COOKIE = 'sid';
const SESSION_MS = 12 * 60 * 60 * 1000;
const REMEMBER_MS = 30 * 24 * 60 * 60 * 1000;

function isSecure() {
  return process.env.VERCEL === '1' || process.env.NODE_ENV === 'production';
}

function createSession(userId, rememberMe) {
  const id = crypto.randomUUID();
  const ttl = rememberMe ? REMEMBER_MS : SESSION_MS;
  const session = {
    id,
    userId,
    createdAt: Date.now(),
    expiresAt: Date.now() + ttl,
    rememberMe: Boolean(rememberMe),
  };
  store.sessions.set(id, session);
  return session;
}

function getSession(id) {
  if (!id) return null;
  const session = store.sessions.get(id);
  if (!session) return null;
  if (Date.now() > session.expiresAt) {
    store.sessions.delete(id);
    return null;
  }
  return session;
}

function destroySession(id) {
  if (id) store.sessions.delete(id);
}

function setSessionCookie(res, session) {
  res.cookie(COOKIE, session.id, {
    httpOnly: true,
    secure: isSecure(),
    sameSite: 'lax',
    path: '/',
    maxAge: session.expiresAt - Date.now(),
  });
}

function clearSessionCookie(res) {
  res.clearCookie(COOKIE, {
    httpOnly: true,
    secure: isSecure(),
    sameSite: 'lax',
    path: '/',
  });
}

function requireAuth(req, res, next) {
  const session = getSession(req.cookies?.[COOKIE]);
  if (!session) {
    return res.status(401).json({ error: 'Not authenticated.' });
  }
  req.session = session;
  req.userId = session.userId;
  next();
}

module.exports = {
  COOKIE,
  createSession,
  getSession,
  destroySession,
  setSessionCookie,
  clearSessionCookie,
  requireAuth,
};
