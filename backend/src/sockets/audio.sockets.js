const prisma = require("../config/prisma");
const {
  getCurrentPositionSeconds,
  roomPlaybackSelect,
  toPlaybackState,
} = require("../services/roomPlayback.service");
const { roomSocketKey } = require("./socket.utils");

const supportedActions = new Set(["play", "pause", "seek", "change_video"]);

function reply(callback, result) {
  if (typeof callback === "function") callback(result);
}

function registerAudioSockets(io) {
  io.on("connection", (socket) => {
    const userId = socket.data.userId;

    socket.on("playback_command", async (payload, callback) => {
      try {
        const roomId = Number(payload?.roomId);
        const action = payload?.action;

        if (!Number.isInteger(roomId) || roomId <= 0) {
          return reply(callback, { ok: false, message: "Mã phòng không hợp lệ." });
        }
        if (!supportedActions.has(action)) {
          return reply(callback, { ok: false, message: "Lệnh phát không được hỗ trợ." });
        }

        const roomKey = roomSocketKey(roomId);
        if (!socket.rooms.has(roomKey)) {
          return reply(callback, { ok: false, message: "Bạn cần tham gia phòng trước." });
        }

        // Luôn xác minh membership trong DB, không tin userId/role do client gửi lên.
        const membership = await prisma.user_Room.findUnique({
          where: {
            Useruser_id_Roomroom_id: { Useruser_id: userId, Roomroom_id: roomId },
          },
          select: { role: true },
        });
        if (!membership) {
          return reply(callback, { ok: false, message: "Bạn không phải thành viên phòng." });
        }

        const room = await prisma.room.findUnique({
          where: { room_id: roomId },
          select: roomPlaybackSelect,
        });
        if (!room) {
          return reply(callback, { ok: false, message: "Không tìm thấy phòng." });
        }

        const isHost =
          room.created_by === userId ||
          membership.role === "host" ||
          membership.role === "owner";

        // Chỉ chủ phòng được đổi bài; mọi thành viên có thể đồng bộ điều khiển.
        if (action === "change_video" && !isHost) {
          return reply(callback, {
            ok: false,
            message: "Chỉ host mới được đổi bài đang phát.",
          });
        }

        const now = new Date();
        const currentPosition = getCurrentPositionSeconds(room, now.getTime());
        const data = {
          playback_version: { increment: 1 },
        };

        if (action === "play") {
          data.is_playing = true;
          data.position_seconds = currentPosition;
          data.playback_started_at = now;
        } else if (action === "pause") {
          data.is_playing = false;
          data.position_seconds = currentPosition;
          data.playback_started_at = null;
        } else if (action === "seek") {
          const positionSeconds = Number(payload?.positionSeconds);
          if (!Number.isFinite(positionSeconds) || positionSeconds < 0) {
            return reply(callback, { ok: false, message: "Vị trí tua không hợp lệ." });
          }

          data.position_seconds = positionSeconds;
          data.playback_started_at = room.is_playing ? now : null;
        } else if (action === "change_video") {
          const songId = Number(payload?.songId);
          if (!Number.isInteger(songId) || songId <= 0) {
            return reply(callback, { ok: false, message: "songId không hợp lệ." });
          }

          const song = await prisma.song.findUnique({
            where: { song_id: songId },
            select: { song_id: true },
          });
          if (!song) {
            return reply(callback, { ok: false, message: "Không tìm thấy bài hát." });
          }

          // Chọn bài mới sẽ đưa player về đầu và tạm dừng; host phát khi sẵn sàng.
          data.songId = songId;
          data.is_playing = false;
          data.position_seconds = 0;
          data.playback_started_at = null;
        }

        const updatedRoom = await prisma.room.update({
          where: { room_id: roomId },
          data,
          select: roomPlaybackSelect,
        });
        const state = toPlaybackState(updatedRoom);

        // Gửi cùng phiên bản trạng thái tới mọi client, kể cả client vừa ra lệnh.
        io.to(roomKey).emit("playback_state", {
          ...state,
          updatedBy: userId,
          action,
        });

        return reply(callback, {
          ok: true,
          message: "Đã cập nhật trạng thái phát.",
          state,
        });
      } catch (error) {
        console.error("Playback command failed:", error);

        if (error.code === "P2002") {
          return reply(callback, {
            ok: false,
            message: "Bài hát này đang được gắn với một phòng khác.",
          });
        }
        if (error.code === "P2003") {
          return reply(callback, { ok: false, message: "Bài hát không tồn tại." });
        }

        return reply(callback, { ok: false, message: "Không thể điều khiển player." });
      }
    });
  });
}

module.exports = registerAudioSockets;
