const socketAuthMiddleware = require("../middlewares/socketAuth.middlewares");
const registerPresenceSockets = require("./presence.sockets");
const registerRoomSockets = require("./room.sockets");
const registerAudioSockets = require("./audio.sockets");
const registerChatSockets = require("./chat.sockets");

function registerSocketHandlers(io) {
  // Xác thực một lần trước khi các handler room, playback, chat, presence chạy.
  io.use(socketAuthMiddleware);

  registerPresenceSockets(io);
  registerRoomSockets(io);
  registerAudioSockets(io);
  registerChatSockets(io);
}

module.exports = registerSocketHandlers;
