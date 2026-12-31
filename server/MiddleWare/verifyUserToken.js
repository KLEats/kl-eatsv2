const jwt = require("jsonwebtoken");
const { sendError } = require("../utils/apiResponse");
const SECRET_KEY = process.env.SECRET_KEY;

const verifyToken = (req, res, next) => {
  let token = req.headers["authorization"];

  if (!token && req.cookies?.auth_token_lunchbox_admin) {
    token = req.cookies.auth_token_lunchbox_admin;
  }

  if (!token) {
    return sendError(res, "Not authenticated", 401, -1);
  }

  if (typeof token === 'string' && token.toLowerCase().startsWith('bearer ')) {
    token = token.slice(7).trim();
  }

  try {
    const secret = process.env.SECRET_KEY || SECRET_KEY || "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855";
    const decoded = jwt.verify(token, secret);
    req.payload = decoded;
    next();
  } catch (error) {
    return sendError(res, "Invalid token.", 401, -1);
  }
};

module.exports = verifyToken;