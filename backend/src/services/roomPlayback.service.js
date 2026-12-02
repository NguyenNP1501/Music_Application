const prisma = require("../config/prisma");

const roomPlaybackSelect = {
  room_id: true,
  created_by: true,
  songId: true,
  is_playing: true,
  position_seconds: true,
  playback_started_at: true,
  playback_version: true,
  song: {
    include: { album: true },
  },
};

function getCurrentPositionSeconds(room, nowMs = Date.now()) {
  const savedPosition = Math.max(0, Number(room?.position_seconds) || 0);
  if (!room?.is_playing || !room.playback_started_at) return savedPosition;

  const startedAt = new Date(room.playback_started_at).getTime();
  if (!Number.isFinite(startedAt)) return savedPosition;
  return savedPosition + Math.max(0, (nowMs - startedAt) / 1000);
}

function toPlaybackState(room) {
  if (!room) return null;
  return {
    roomId: room.room_id,
    createdBy: room.created_by,
    songId: room.songId,
    song: room.song,
    isPlaying: room.is_playing,
    // Send the stored playback anchor; clients add elapsed time from the shared timestamp.
    positionSeconds: Math.max(0, Number(room.position_seconds) || 0),
    playbackStartedAt: room.playback_started_at,
    version: room.playback_version,
    serverTime: Date.now(),
  };
}

async function getRoomPlaybackState(roomId) {
  const room = await prisma.room.findUnique({
    where: { room_id: roomId },
    select: roomPlaybackSelect,
  });
  return toPlaybackState(room);
}

module.exports = {
  getCurrentPositionSeconds,
  getRoomPlaybackState,
  roomPlaybackSelect,
  toPlaybackState,
};
