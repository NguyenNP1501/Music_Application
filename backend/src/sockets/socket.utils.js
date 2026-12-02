// Dùng chung quy ước tên room để các socket handler phát đúng nhóm người nhận.
const roomSocketKey = (roomId) => `room:${roomId}`;
const userSocketKey = (userId) => `user:${userId}`;

module.exports = { roomSocketKey, userSocketKey };
