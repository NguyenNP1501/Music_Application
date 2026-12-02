const jwt = require("jsonwebtoken");

// Xác thực một lần khi Socket.IO kết nối; các handler dùng socket.data.userId.
function socketAuthMiddleware(socket, next) {
  const authorization = socket.handshake.headers?.authorization;
  const headerToken = authorization?.startsWith("Bearer ")
    ? authorization.slice(7)
    : null;
  const token = socket.handshake.auth?.token || headerToken;
  const secret = process.env.JWT_SECRET;

  if (!token || !secret) {
    return next(new Error("Không có token hợp lệ."));
  }

  try {
    const decoded = jwt.verify(token, secret);
    const userId = Number(decoded?.user_id);

    if (!Number.isInteger(userId) || userId <= 0) {
      return next(new Error("Token không hợp lệ."));
    }

    socket.data.userId = userId;
    return next();
  } catch {
    return next(new Error("Token không hợp lệ hoặc đã hết hạn."));
  }
}

module.exports = socketAuthMiddleware;
