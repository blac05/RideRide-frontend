// middleware/authMiddleware.js
//
// Drop this in front of any route that needs a real driver identity.
// Replaces every `req.user?.id || 'mock-driver-id'` fallback that's been
// scattered through the routes so far — after this, req.user.id is either
// a real, verified driver ID, or the request never reaches your handler.

const authService = require('../services/authService');

function requireAuth(req, res, next) {
  const header = req.header('Authorization');
  const token = header?.startsWith('Bearer ') ? header.slice(7) : null;

  if (!token) {
    return res.status(401).json({ error: 'Missing Authorization header' });
  }

  const driverId = authService.verifyAccessToken(token);
  if (!driverId) {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }

  req.user = { id: driverId };
  next();
}

module.exports = { requireAuth };