const prisma = require("../config/prisma");
const { getRoomPlaybackState } = require("../services/roomPlayback.service");
const { roomSocketKey } = require("./socket.utils");

function reply(callback, result) {
  if (typeof callback === "function") callback(result);
}

function registerRoomSockets(io) {
  io.on("connection", (socket) => {
    const userId = socket.data.userId;

    socket.on("join_room", async (payload, callback) => {
      try {
        const roomId = Number(payload?.roomId);
        const suppliedRoomCode =
          typeof (payload?.roomCode ?? payload?.room_code) === "string"
            ? String(payload.roomCode ?? payload.room_code).trim()
            : "";

        if (!Number.isInteger(roomId) || roomId <= 0) {
          return reply(callback, { ok: false, message: "Mã phòng không hợp lệ." });
        }

        const room = await prisma.room.findUnique({
          where: { room_id: roomId },
          select: { room_id: true, room_code: true },
        });

        if (!room) {
          return reply(callback, { ok: false, message: "Không tìm thấy phòng." });
        }

        const existingMembership = await prisma.user_Room.findUnique({
          where: {
            Useruser_id_Roomroom_id: { Useruser_id: userId, Roomroom_id: roomId },
          },
          select: { Useruser_id: true },
        });

        // A member previously admitted through the API may reconnect without resending the secret.
        if (
          room.room_code &&
          !existingMembership &&
          room.room_code !== suppliedRoomCode
        ) {
          return reply(callback, { ok: false, message: "Mã tham gia không đúng." });
        }

        // Upsert giữ nguyên role host của người tạo; người mới sẽ có role member.
        const membership = await prisma.user_Room.upsert({
          where: {
            Useruser_id_Roomroom_id: { Useruser_id: userId, Roomroom_id: roomId },
          },
          update: {},
          create: {
            Useruser_id: userId,
            Roomroom_id: roomId,
            jointed_at: new Date(),
            role: "member",
          },
          select: {
            role: true,
            user: {
              select: {
                user_id: true,
                full_name: true,
                nickname: true,
                avatar_url: true,
              },
            },
          },
        });

        await socket.join(roomSocketKey(roomId));

        // Gửi snapshot mới nhất ngay sau khi vào phòng để player bắt kịp trạng thái chung.
        const state = await getRoomPlaybackState(roomId);
        if (!state) {
          await socket.leave(roomSocketKey(roomId));
          return reply(callback, { ok: false, message: "Không tìm thấy trạng thái phòng." });
        }

        socket.emit("room_state", state);
        io.to(roomSocketKey(roomId)).emit("room_member_joined", {
          roomId,
          role: membership.role,
          user: membership.user,
        });

        return reply(callback, {
          ok: true,
          message: "Đã tham gia phòng.",
          roomId,
          state,
        });
      } catch (error) {
        console.error("Join room failed:", error);
        return reply(callback, { ok: false, message: "Không thể tham gia phòng." });
      }
    });

    // Client có thể xin snapshot mới sau khi kết nối lại mà không cần rời phòng.
    socket.on("get_room_state", async (payload, callback) => {
      try {
        const roomId = Number(payload?.roomId);
        if (!Number.isInteger(roomId) || roomId <= 0) {
          return reply(callback, { ok: false, message: "Mã phòng không hợp lệ." });
        }

        const joinedRoom = socket.rooms.has(roomSocketKey(roomId));
        const membership = await prisma.user_Room.findUnique({
          where: {
            Useruser_id_Roomroom_id: { Useruser_id: userId, Roomroom_id: roomId },
          },
          select: { Useruser_id: true },
        });

        if (!joinedRoom || !membership) {
          return reply(callback, { ok: false, message: "Bạn chưa tham gia phòng này." });
        }

        const state = await getRoomPlaybackState(roomId);
        if (!state) {
          return reply(callback, { ok: false, message: "Không tìm thấy phòng." });
        }

        socket.emit("room_state", state);
        return reply(callback, { ok: true, state });
      } catch (error) {
        console.error("Get room state failed:", error);
        return reply(callback, { ok: false, message: "Không thể tải trạng thái phòng." });
      }
    });

    socket.on("leave_room", async (payload, callback) => {
      try {
        const roomId = Number(payload?.roomId);
        if (!Number.isInteger(roomId) || roomId <= 0) {
          return reply(callback, { ok: false, message: "Mã phòng không hợp lệ." });
        }

        const key = roomSocketKey(roomId);
        if (!socket.rooms.has(key)) {
          return reply(callback, { ok: false, message: "Bạn chưa tham gia phòng này." });
        }

        const room = await prisma.room.findUnique({
          where: { room_id: roomId },
          select: { created_by: true },
        });
        if (room?.created_by === userId) {
          return reply(callback, {
            ok: false,
            message: "Chủ phòng không thể rời phòng. Hãy xóa phòng để kết thúc buổi nghe.",
          });
        }

        // Nếu người dùng còn một tab khác trong phòng thì họ chưa rời hoàn toàn.
        const socketsInRoom = await io.in(key).fetchSockets();
        const hasAnotherSocket = socketsInRoom.some(
          (roomSocket) =>
            roomSocket.id !== socket.id && Number(roomSocket.data.userId) === userId
        );

        // Chỉ xóa membership khi đây là kết nối cuối cùng của user trong phòng.
        if (!hasAnotherSocket) {
          await prisma.user_Room.deleteMany({
            where: { Useruser_id: userId, Roomroom_id: roomId },
          });
        }

        await socket.leave(key);

        // Chỉ báo user đã rời hẳn nếu họ không còn socket nào trong phòng.
        if (!hasAnotherSocket) {
          io.to(key).emit("room_member_left", { roomId, userId });
        }

        return reply(callback, {
          ok: true,
          message: "Đã rời phòng.",
          membershipDeleted: !hasAnotherSocket,
        });
      } catch (error) {
        console.error("Leave room failed:", error);
        return reply(callback, { ok: false, message: "Không thể rời phòng." });
      }
    });
  });
}

module.exports = registerRoomSockets;
