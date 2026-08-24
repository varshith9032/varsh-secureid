'use strict';

/** @typedef {{ id: string, username: string, email: string, phone: string, passwordHash: string, mfaEnabled: boolean, emailVerified: boolean, phoneVerified: boolean, failedLoginAttempts: number, lockedUntil: number | null, createdAt: number }} User */
/** @typedef {{ challengeId: string, userId: string, channel: 'email' | 'sms', purpose: 'register-email' | 'register-sms' | 'login', otpHash: string, expiresAt: number, attempts: number, maxAttempts: number, used: boolean }} Challenge */
/** @typedef {{ sessionId: string, userId: string, createdAt: number, expiresAt: number, rememberMe: boolean }} Session */

const usersById = new Map();
const usersByEmail = new Map();
const usersByUsername = new Map();
const challenges = new Map();
const sessions = new Map();

function saveUser(user) {
  usersById.set(user.id, user);
  usersByEmail.set(user.email.toLowerCase(), user.id);
  usersByUsername.set(user.username.toLowerCase(), user.id);
  return user;
}

function getUserById(id) {
  return usersById.get(id) || null;
}

function getUserByEmail(email) {
  const id = usersByEmail.get(String(email).toLowerCase());
  return id ? usersById.get(id) : null;
}

function getUserByUsername(username) {
  const id = usersByUsername.get(String(username).toLowerCase());
  return id ? usersById.get(id) : null;
}

function findUserByLogin(identifier) {
  const value = String(identifier).trim();
  return getUserByEmail(value) || getUserByUsername(value);
}

function saveChallenge(challenge) {
  challenges.set(challenge.challengeId, challenge);
  return challenge;
}

function getChallenge(challengeId) {
  return challenges.get(challengeId) || null;
}

function deleteChallenge(challengeId) {
  challenges.delete(challengeId);
}

function saveSession(session) {
  sessions.set(session.sessionId, session);
  return session;
}

function getSession(sessionId) {
  return sessions.get(sessionId) || null;
}

function deleteSession(sessionId) {
  sessions.delete(sessionId);
}

module.exports = {
  saveUser,
  getUserById,
  getUserByEmail,
  getUserByUsername,
  findUserByLogin,
  saveChallenge,
  getChallenge,
  deleteChallenge,
  saveSession,
  getSession,
  deleteSession,
};
