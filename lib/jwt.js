'use strict';

const jwt = require('jsonwebtoken');

const SECRET = process.env.JWT_SECRET || 'secureid-dev-jwt-secret-change-me';
const TTL = '15m';

function issueToken(user) {
  return jwt.sign(
    {
      sub: user.id,
      email: user.email,
      name: user.name,
    },
    SECRET,
    { expiresIn: TTL, issuer: 'secureid' }
  );
}

function requireJwt(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) {
    return res.status(401).json({ error: 'Missing Bearer token.' });
  }
  try {
    req.jwt = jwt.verify(token, SECRET, { issuer: 'secureid' });
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired token.' });
  }
}

module.exports = { issueToken, requireJwt };
