const jwt = require('jsonwebtoken');
const { sendError } = require('../utils/apiResponse');

const SECRET_KEY = process.env.SECRET_KEY;

module.exports = function verifyAdminToken(req, res, next) {
  let token = req.headers['authorization'];

  if (!token) {
    return sendError(res, 'Not authenticated', 401, -1);
  }

  if (typeof token === 'string' && token.toLowerCase().startsWith('bearer ')) {
    token = token.slice(7).trim();
  }

  try {
    const decoded = jwt.verify(token, process.env.SECRET_KEY || SECRET_KEY);
    if (!decoded || decoded.role !== 'superadmin') {
      return sendError(res, 'Forbidden: admin access required', 403, -1);
    }
    req.admin = decoded;
    next();
  } catch (err) {
    return sendError(res, 'Invalid token.', 401, -1);
  }
};
