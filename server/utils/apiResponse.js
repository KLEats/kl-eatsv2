/**
 * Standardized API response helpers.
 * Envelope stays backward-compatible with legacy `{ code, message, data }`
 * and `{ error }` consumers while providing `{ success, code, message, data }`.
 */

function sendSuccess(res, data = null, message = "Success", statusCode = 200, extra = {}) {
  return res.status(statusCode).json({
    success: true,
    code: 1,
    message,
    data,
    ...extra,
  });
}

function sendError(res, message = "Request failed", statusCode = 400, code = -1, extra = {}) {
  return res.status(statusCode).json({
    success: false,
    code,
    message,
    error: message,
    ...extra,
  });
}

function attachApiResponseHelpers(req, res, next) {
  res.apiSuccess = (data, message, statusCode, extra) =>
    sendSuccess(res, data, message, statusCode, extra);
  res.apiError = (message, statusCode, code, extra) =>
    sendError(res, message, statusCode, code, extra);
  next();
}

module.exports = {
  sendSuccess,
  sendError,
  attachApiResponseHelpers,
};
