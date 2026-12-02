const { userSocketKey } = require("./socket.utils");

// Map theo process phù hợp khi chạy một server; nhiều server cần adapter dùng chung.
const activeUserSockets = new Map();

function registerPresenceSockets(io) {
  io.on("connection", (socket) => {
    const userId = socket.data.userId;
    const sockets = activeUserSockets.get(userId) || new Set();
    const wasOnline = sockets.size > 0;

    sockets.add(socket.id);
    activeUserSockets.set(userId, sockets);
    socket.join(userSocketKey(userId));

    // Gửi danh sách online hiện tại cho client mới kết nối.
    socket.emit(
      "online_users",
      [...activeUserSockets.keys()].filter((onlineUserId) => onlineUserId !== userId)
    );

    if (!wasOnline) {
      io.emit("user_presence", { userId, status: "online" });
    }

    socket.on("disconnect", () => {
      const userSockets = activeUserSockets.get(userId);
      userSockets?.delete(socket.id);

      // Chỉ báo offline khi người dùng không còn socket nào đang kết nối.
      if (userSockets?.size === 0) {
        activeUserSockets.delete(userId);
        io.emit("user_presence", { userId, status: "offline" });
      }
    });
  });
}

module.exports = registerPresenceSockets;
