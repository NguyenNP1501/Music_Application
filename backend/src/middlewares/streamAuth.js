const jwt = require("jsonwebtoken");
const prisma = require("../config/prisma");

/**
 * Middleware xác thực JWT cho endpoint stream bài hát (Module 2).
 * Hỗ trợ đọc token từ Header `Authorization: Bearer <token>` (API/curl/Postman)
 * hoặc query `?token=<token>` (thẻ <audio src="..."> trên trình duyệt).
 */
async function streamAuth(req, res, next) {
  const header = req.headers.authorization || "";
  const bearerToken = header.startsWith("Bearer ")
    ? header.slice(7).trim()
    : null;
  const queryToken =
    typeof req.query?.token === "string" ? req.query.token.trim() : null;
  const token = bearerToken || queryToken;

  if (!token) {
    return res.status(401).json({ message: "Bạn cần đăng nhập để nghe nhạc." });
  }

  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch (error) {
    if (
      error instanceof jwt.JsonWebTokenError ||
      error instanceof jwt.TokenExpiredError ||
      error instanceof jwt.NotBeforeError
    ) {
      return res.status(401).json({
        message: "Token không hợp lệ hoặc đã hết hạn.",
      });
    }
    return next(error);
  }

  const userId = Number(payload?.user_id);
  if (!Number.isSafeInteger(userId) || userId <= 0) {
    return res.status(401).json({ message: "Token không hợp lệ." });
  }

  try {
    const user = await prisma.user.findUnique({
      where: { user_id: userId },
      select: { user_id: true },
    });

    if (!user) {
      return res.status(401).json({
        message: "Tài khoản không còn tồn tại.",
      });
    }

    req.user = user;
    return next();
  } catch (error) {
    return next(error);
  }
}

module.exports = streamAuth;

