'use strict';

const { v4: uuidv4 } = require('uuid');
const { saveSession, getSession, deleteSession, getUserById } = require('./store');

const SESSION_COOKIE = 'secureid_sid';
const DEFAULT_TTL_MS = 24 * 60 * 60 * 1000;
const REMEMBER_TTL_MS = 30 * 24 * 60 * 60 * 1000;

function createSession(userId, rememberMe = false) {
  const ttl = rememberMe ? REMEMBER_TTL_MS : DEFAULT_TTL_MS;
  const session = {
    sessionId: uuidv4(),
    userId,
    createdAt: Date.now(),
    expiresAt: Date.now() + ttl,
    rememberMe: Boolean(rememberMe),
  };
  saveSession(session);
  return session;
}

function setSessionCookie(res, session) {
  const maxAge = Math.max(0, session.expiresAt - Date.now());
  const isProd = process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL);
  res.cookie(SESSION_COOKIE, session.sessionId, {
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax',
    maxAge,
    path: '/',
  });
}

function clearSessionCookie(res) {
  const isProd = process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL);
  res.clearCookie(SESSION_COOKIE, {
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax',
    path: '/',
  });
}

function getSessionFromRequest(req) {
  const sessionId = req.cookies && req.cookies[SESSION_COOKIE];
  if (!sessionId) return null;
  const session = getSession(sessionId);
  if (!session) return null;
  if (Date.now() > session.expiresAt) {
    deleteSession(sessionId);
    return null;
  }
  return session;
}

function requireAuth(req, res, next) {
  const session = getSessionFromRequest(req);
  if (!session) {
    return res.status(401).json({ error: 'Not authenticated.' });
  }
  const user = getUserById(session.userId);
  if (!user) {
    return res.status(401).json({ error: 'Not authenticated.' });
  }
  req.session = session;
  req.user = user;
  return next();
}

function destroySession(req, res) {
  const session = getSessionFromRequest(req);
  if (session) {
    deleteSession(session.sessionId);
  }
  clearSessionCookie(res);
}

module.exports = {
  SESSION_COOKIE,
  createSession,
  setSessionCookie,
  clearSessionCookie,
  getSessionFromRequest,
  requireAuth,
  destroySession,
};
