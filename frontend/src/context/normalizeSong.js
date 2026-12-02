export function normalizeSong(song) {
  if (!song) return null;

  const id = song.id || song.song_id;
  if (!id) return null;

  const title = song.title || "Không rõ tiêu đề";
  const artist = song.artist || song.singer || "Chưa rõ nghệ sĩ";
  const coverUrl =
    song.coverUrl ||
    song.cover_image_url ||
    song.album?.cover_image_url ||
    "https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=100&h=100&fit=crop";
  const durationSec = song.durationSec || 0;

  return { id, song_id: id, title, artist, singer: artist, coverUrl, durationSec };
}
