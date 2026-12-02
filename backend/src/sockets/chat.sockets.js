const prisma = require("../config/prisma");
const { roomSocketKey, userSocketKey } = require("./socket.utils");

function reply(callback, result) {
  if (typeof callback === "function") callback(result);
}

function registerChatSockets(io) {
  io.on("connection", (socket) => {
    const userId = socket.data.userId;

    // Tải tin nhắn theo trang; tin cũ hơn được phân trang bằng beforeMessageId.
    socket.on("get_room_messages", async (payload, callback) => {
      try {
        const roomId = Number(payload?.roomId);
        const requestedLimit = Number(payload?.limit ?? 50);
        const limit = Number.isInteger(requestedLimit)
          ? Math.min(Math.max(requestedLimit, 1), 100)
          : 50;
        const beforeMessageId =
          payload?.beforeMessageId == null ? null : Number(payload.beforeMessageId);

        if (!Number.isInteger(roomId) || roomId <= 0) {
          return reply(callback, { ok: false, message: "Mã phòng không hợp lệ." });
        }
        if (
          beforeMessageId !== null &&
          (!Number.isInteger(beforeMessageId) || beforeMessageId <= 0)
        ) {
          return reply(callback, { ok: false, message: "Mốc tin nhắn không hợp lệ." });
        }

        const membership = await prisma.user_Room.findUnique({
          where: {
            Useruser_id_Roomroom_id: { Useruser_id: userId, Roomroom_id: roomId },
          },
          select: { Useruser_id: true },
        });
        if (!socket.rooms.has(roomSocketKey(roomId)) || !membership) {
          return reply(callback, { ok: false, message: "Bạn chưa tham gia phòng này." });
        }

        const rows = await prisma.message.findMany({
          where: {
            Roomroom_id: roomId,
            ...(beforeMessageId ? { message_id: { lt: beforeMessageId } } : {}),
          },
          orderBy: { message_id: "desc" },
          take: limit + 1,
          select: {
            message_id: true,
            content: true,
            created_at: true,
            Roomroom_id: true,
            receiver_id: true,
            sender: {
              select: {
                user_id: true,
                full_name: true,
                nickname: true,
                avatar_url: true,
              },
            },
          },
        });

        const hasMore = rows.length > limit;
        const page = rows.slice(0, limit);
        const nextBeforeMessageId = hasMore
          ? page[page.length - 1]?.message_id ?? null
          : null;

        return reply(callback, {
          ok: true,
          messages: page.reverse(),
          nextBeforeMessageId,
        });
      } catch (error) {
        console.error("Get room messages failed:", error);
        return reply(callback, { ok: false, message: "Không thể tải lịch sử chat." });
      }
    });

    socket.on("send_message", async (payload, callback) => {
      try {
        const roomId = Number(payload?.roomId);
        const content = typeof payload?.content === "string" ? payload.content.trim() : "";
        const receiverId = payload?.receiverId == null ? null : Number(payload.receiverId);

        if (!Number.isInteger(roomId) || roomId <= 0 || !content) {
          return reply(callback, {
            ok: false,
            message: "Phòng và nội dung tin nhắn là bắt buộc.",
          });
        }
        if (content.length > 255) {
          return reply(callback, {
            ok: false,
            message: "Tin nhắn không được dài quá 255 ký tự.",
          });
        }

        const membership = await prisma.user_Room.findUnique({
          where: {
            Useruser_id_Roomroom_id: { Useruser_id: userId, Roomroom_id: roomId },
          },
          select: { Useruser_id: true },
        });
        if (!socket.rooms.has(roomSocketKey(roomId)) || !membership) {
          return reply(callback, {
            ok: false,
            message: "Bạn cần tham gia phòng trước khi gửi tin.",
          });
        }

        // receiverId là tùy chọn; nếu có thì người được tag cũng phải ở cùng phòng.
        if (receiverId !== null) {
          if (
            !Number.isInteger(receiverId) ||
            receiverId <= 0 ||
            receiverId === userId
          ) {
            return reply(callback, { ok: false, message: "Người được tag không hợp lệ." });
          }

          const receiverMembership = await prisma.user_Room.findUnique({
            where: {
              Useruser_id_Roomroom_id: {
                Useruser_id: receiverId,
                Roomroom_id: roomId,
              },
            },
            select: { Useruser_id: true },
          });
          if (!receiverMembership) {
            return reply(callback, {
              ok: false,
              message: "Người được tag chưa tham gia phòng.",
            });
          }
        }

        const message = await prisma.message.create({
          data: {
            content,
            Roomroom_id: roomId,
            created_at: new Date(),
            sender_id: userId,
            receiver_id: receiverId,
          },
          select: {
            message_id: true,
            content: true,
            created_at: true,
            Roomroom_id: true,
            receiver_id: true,
            sender: {
              select: {
                user_id: true,
                full_name: true,
                nickname: true,
                avatar_url: true,
              },
            },
          },
        });

        io.to(roomSocketKey(roomId)).emit("new_message", message);
        if (receiverId !== null) {
          io.to(userSocketKey(receiverId)).emit("mentioned_in_message", message);
        }

        return reply(callback, { ok: true, message });
      } catch (error) {
        console.error("Send message failed:", error);
        return reply(callback, { ok: false, message: "Không thể gửi tin nhắn." });
      }
    });
  });
}

module.exports = registerChatSockets;
