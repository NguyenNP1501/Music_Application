import { useEffect, useRef, useState } from "react";
import { getStreamUrl } from "../../api/songApi";
import { getCoverUrl } from "../../utils/assets";

function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
}

export default function RoomMusicPlayer({
  song,
  playbackState,
  isOwner,
  connected,
  songs = [],
  onCommand,
}) {
  const audioRef = useRef(null);
  const [position, setPosition] = useState(0);
  const [duration, setDuration] = useState(0);
  const [audioError, setAudioError] = useState("");
  const [localPlaybackState, setLocalPlaybackState] = useState(null);
  const hasSong = Boolean(song?.song_id);
  const hasCurrentLocalOverride =
    !isOwner &&
    localPlaybackState?.baseVersion === playbackState?.version &&
    localPlaybackState?.songId === song?.song_id;
  const effectivePlaybackState = hasCurrentLocalOverride
    ? localPlaybackState.state
    : playbackState;
  const isPlaying = Boolean(effectivePlaybackState?.isPlaying);
  const canControl = hasSong && (!isOwner || connected);
  const progressPercent = duration > 0
    ? Math.min(100, Math.max(0, (position / duration) * 100))
    : 0;
  const cover = getCoverUrl(song?.cover_image_url || song?.album?.cover_image_url);

  useEffect(() => {
    const audio = new Audio();
    audio.preload = "auto";
    const updatePosition = () => setPosition(audio.currentTime || 0);
    const updateDuration = () => setDuration(Number.isFinite(audio.duration) ? audio.duration : 0);
    const onError = () => setAudioError("Không thể tải file nhạc của phòng.");
    audio.addEventListener("timeupdate", updatePosition);
    audio.addEventListener("loadedmetadata", updateDuration);
    audio.addEventListener("durationchange", updateDuration);
    audio.addEventListener("error", onError);
    audioRef.current = audio;
    return () => {
      audio.pause();
      audio.removeEventListener("timeupdate", updatePosition);
      audio.removeEventListener("loadedmetadata", updateDuration);
      audio.removeEventListener("durationchange", updateDuration);
      audio.removeEventListener("error", onError);
      audioRef.current = null;
    };
  }, []);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !song?.song_id) return;
    audio.pause();
    audio.src = getStreamUrl(song.song_id);
    audio.load();
    setPosition(0);
    setDuration(0);
    setAudioError("");
  }, [song?.song_id]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !effectivePlaybackState) return;
    const basePosition = Math.max(0, Number(effectivePlaybackState.positionSeconds) || 0);
    const clockOffset = Number.isFinite(Number(effectivePlaybackState.serverTime))
      ? Number(effectivePlaybackState.serverTime) - Date.now()
      : 0;
    const startedAt = effectivePlaybackState.playbackStartedAt
      ? new Date(effectivePlaybackState.playbackStartedAt).getTime()
      : null;
    const getTargetPosition = () => effectivePlaybackState.isPlaying && Number.isFinite(startedAt)
      ? basePosition + Math.max(0, (Date.now() + clockOffset - startedAt) / 1000)
      : basePosition;
    const syncPosition = () => {
      const target = getTargetPosition();
      setPosition(target);
      if (Number.isFinite(audio.duration) && audio.duration > 0 && Math.abs(audio.currentTime - target) > 1.5) {
        audio.currentTime = Math.min(target, audio.duration);
      } else if ((!Number.isFinite(audio.duration) || audio.duration === 0) && target > 0) {
        audio.currentTime = target;
      }
    };
    syncPosition();

    if (effectivePlaybackState.isPlaying) {
      audio.play().then(() => setAudioError("")).catch(() => {
        setAudioError("Trình duyệt chặn tự phát. Bấm nút phát để bật âm thanh.");
      });
    } else {
      audio.pause();
    }

    const timer = effectivePlaybackState.isPlaying ? window.setInterval(syncPosition, 1000) : null;
    return () => {
      if (timer) window.clearInterval(timer);
    };
  }, [effectivePlaybackState]);

  async function sendCommand(action, extra = {}) {
    try {
      setAudioError("");
      await onCommand(action, extra);
    } catch (error) {
      setAudioError(error.message || "Không thể đồng bộ điều khiển phát nhạc.");
    }
  }

  function togglePlayback() {
    const audio = audioRef.current;
    if (!canControl) return;
    if (!isOwner) {
      const currentPosition = Number.isFinite(audio?.currentTime)
        ? audio.currentTime
        : position;
      const now = Date.now();
      const nextIsPlaying = !isPlaying;
      setLocalPlaybackState({
        baseVersion: playbackState?.version,
        songId: song?.song_id,
        state: {
          isPlaying: nextIsPlaying,
          positionSeconds: currentPosition,
          playbackStartedAt: nextIsPlaying ? new Date(now).toISOString() : null,
          serverTime: now,
        },
      });
      if (nextIsPlaying) {
        audio?.play().then(() => setAudioError("")).catch(() => {
          setAudioError("Không thể phát nhạc. Hãy kiểm tra file âm thanh hoặc bấm lại.");
        });
      } else {
        audio?.pause();
      }
      return;
    }

    if (!connected) return;
    if (isPlaying) {
      if (audio?.paused) {
        audio.play().then(() => setAudioError("")).catch(() => {
          setAudioError("Không thể phát nhạc. Hãy kiểm tra file âm thanh hoặc bấm lại.");
        });
        return;
      }
      audio?.pause();
      sendCommand("pause");
    } else {
      // Bắt đầu phát ngay trong thao tác click để đáp ứng chính sách autoplay của trình duyệt.
      audio?.play().then(() => setAudioError("")).catch(() => {
        setAudioError("Không thể phát nhạc. Hãy kiểm tra file âm thanh hoặc bấm lại.");
      });
      sendCommand("play");
    }
  }

  function commitSeek(value) {
    const next = Math.max(0, Math.min(Number(value) || 0, duration || Number(value) || 0));
    if (audioRef.current && Number.isFinite(next)) audioRef.current.currentTime = next;
    setPosition(next);
    if (!isOwner) {
      const now = Date.now();
      setLocalPlaybackState({
        baseVersion: playbackState?.version,
        songId: song?.song_id,
        state: {
          isPlaying,
          positionSeconds: next,
          playbackStartedAt: isPlaying ? new Date(now).toISOString() : null,
          serverTime: now,
        },
      });
      return;
    }
    sendCommand("seek", { positionSeconds: next });
  }

  return (
    <section className="room-player-card">

      <div className="room-song-info">
        <div className="room-cover">
          <img src={cover} alt={song?.title || "Ảnh bìa bài hát"} onError={(event) => { event.currentTarget.src = getCoverUrl(null); }} />
        </div>
        <div className="room-song-details">
          {hasSong ? <>
            <span className="room-playing-label">PHÒNG CÔNG CHIẾU</span>
            <h2>{song.title}</h2>
            <p className="room-artist">Thực hiện: {song.singer}</p>
            <p className="room-artist">Sáng tác: {song.composer}</p>
            {song.album?.title && <p className="room-album">Từ album {song.album.title}</p>}
          </> : <div className="room-no-song"><h2>Chưa có bài hát</h2></div>}

          {isOwner && songs.length > 0 && (
            <div className="room-owner-actions">
              <label className="room-song-select-label" htmlFor="room-song-select">Đổi bài hát</label>
              <select
                id="room-song-select"
                className="room-song-select"
                value={song?.song_id || ""}
                disabled={!connected}
                onChange={(event) => sendCommand("change_video", { songId: Number(event.target.value) })}
              >
                {songs.map((item) => <option key={item.song_id} value={item.song_id}>{item.title} — {item.singer}</option>)}
              </select>
            </div>
          )}
        </div>
      </div>

      <div className="room-progress">
        <input
          type="range"
          min="0"
          max={duration || Math.max(position, 1)}
          step="0.1"
          value={Math.min(position, duration || position)}
          style={{ "--progress": `${progressPercent}%` }}
          disabled={!canControl || !duration}
          aria-label="Tiến trình bài hát"
          onChange={(event) => setPosition(Number(event.target.value))}
          onPointerUp={(event) => commitSeek(event.currentTarget.value)}
          onKeyUp={(event) => commitSeek(event.currentTarget.value)}
        />
        <div className="room-time-labels"><span>{formatTime(position)}</span><span>{formatTime(duration)}</span></div>
      </div>

      <div className="room-main-controls">
        <button type="button" className="room-play-button" disabled={!canControl} onClick={togglePlayback} aria-label={isPlaying ? "Tạm dừng nhạc" : "Phát nhạc"}>
          {isPlaying ? "Ⅱ" : "▶"}
        </button>
      </div>
    </section>
  );
}
