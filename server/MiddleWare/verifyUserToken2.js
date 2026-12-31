const jwt = require("jsonwebtoken");
const { sendError } = require("../utils/apiResponse");
const SECRET_KEY = process.env.SECRET_KEY;

const verifyUserToken = (req, res, next) => {
    // Prefer Authorization header; accept "Bearer <token>" (or raw token for legacy callers)
    let token = req.headers["authorization"];

    // Fallback to cookie if needed
    if (!token && req.cookies?.auth_token_lunchbox) {
        token = req.cookies.auth_token_lunchbox;
    }

    if (!token) {
        return sendError(res, "Not authenticated", 401, -1);
    }

    // Strip Bearer prefix if present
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
}

module.exports = verifyUserToken;