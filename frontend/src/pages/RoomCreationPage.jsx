import { useState } from "react";
import "./RoomCreationPage.css";

export default function RoomCreationPage({ songs = [], creating = false, onCancel, onCreate }) {
  const [roomName, setRoomName] = useState("");
  const [roomCode, setRoomCode] = useState("");
  const [songId, setSongId] = useState(String(songs[0]?.song_id || ""));

  function submit(event) {
    event.preventDefault();
    if (!roomName.trim() || !songId || creating) return;
    onCreate({
      roomName: roomName.trim(),
      roomCode: roomCode.trim(),
      songId: Number(songId),
    });
  }

  return (
    <div className="room-creation-backdrop" onMouseDown={(event) => {
      if (event.target === event.currentTarget && !creating) onCancel();
    }}>
      <form
        className="room-creation-dialog"
        onSubmit={submit}
        role="dialog"
        aria-modal="true"
        aria-labelledby="room-creation-title"
      >
        <button className="room-creation-close" type="button" onClick={onCancel} aria-label="Đóng" disabled={creating}>×</button>
        <span className="room-creation-eyebrow">LISTEN TOGETHER</span>
        <h2 id="room-creation-title">Tạo phòng công chiếu</h2>

        <label htmlFor="new-room-name">Tên phòng</label>
        <input
          id="new-room-name"
          autoFocus
          required
          maxLength={100}
          value={roomName}
          onChange={(event) => setRoomName(event.target.value)}
          placeholder="Ví dụ: Nghe nhạc tối nay"
        />

        <label htmlFor="new-room-code">Mã vào phòng <span>(không bắt buộc)</span></label>
        <input
          id="new-room-code"
          maxLength={100}
          value={roomCode}
          onChange={(event) => setRoomCode(event.target.value)}
          placeholder="Để trống nếu phòng mở"
        />

        <label htmlFor="new-room-song">Bài hát công chiếu</label>
        <select id="new-room-song" required value={songId} onChange={(event) => setSongId(event.target.value)}>
          <option value="">Chọn bài hát trong thư viện</option>
          {songs.map((song) => (
            <option key={song.song_id} value={song.song_id}>
              {song.title} — {song.singer}
            </option>
          ))}
        </select>

        {songs.length === 0 && (
          <p className="room-creation-hint">Chưa có bài hát trong thư viện. Hãy thêm bài hát trước khi tạo phòng.</p>
        )}

        <div className="room-creation-actions">
          <button type="button" className="room-creation-cancel" onClick={onCancel} disabled={creating}>Hủy</button>
          <button type="submit" disabled={creating || songs.length === 0}>
            {creating ? "Đang tạo..." : "Tạo phòng"}
          </button>
        </div>
      </form>
    </div>
  );
}
