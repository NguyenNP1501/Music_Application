import { useCallback, useEffect, useRef, useState } from "react";
import { io } from "socket.io-client";
import { apiRequest, getToken, SOCKET_URL } from "../services/api";
import { useAuth } from "../services/context/useAuth";
import EmptyState from "../components/common/EmptyState";
import { showToast } from "../utils/toast";
import RoomMusicPlayer from "../components/screening/RoomMusicPlayer";
import RoomChat from "../components/screening/RoomChat";
import RoomCreationPage from "./RoomCreationPage";
import "./ScreeningRoomPage.css";

function emitWithAck(socket, event, payload) {
  return new Promise((resolve, reject) => {
    if (!socket?.connected) {
      reject(new Error("Kết nối phòng chưa sẵn sàng."));
      return;
    }
    socket.timeout(8000).emit(event, payload, (error, result) => {
      if (error) reject(new Error("Máy chủ không phản hồi."));
      else if (!result?.ok) reject(new Error(result?.message || "Thao tác thất bại."));
      else resolve(result);
    });
  });
}

function mergeMessage(current, message) {
  if (current.some((item) => item.message_id === message.message_id)) return current;
  return [...current, message].sort((a, b) => a.message_id - b.message_id);
}

export default function ScreeningRoomPage() {
  const { user } = useAuth();
  const [rooms, setRooms] = useState([]);
  const [songs, setSongs] = useState([]);
  const [activeRoom, setActiveRoom] = useState(null);
  const [playbackState, setPlaybackState] = useState(null);
  const [messages, setMessages] = useState([]);
  const [message, setMessage] = useState("");
  const [roomCodeDrafts, setRoomCodeDrafts] = useState({});
  const [joinTargetRoom, setJoinTargetRoom] = useState(null);
  const [joiningRoomId, setJoiningRoomId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [sending, setSending] = useState(false);
  const [creatingRoom, setCreatingRoom] = useState(false);
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [socket, setSocket] = useState(null);
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState("");
  const socketRef = useRef(null);

  const loadRooms = useCallback(async () => {
    try {
      setLoading(true);
      setError("");
      const [roomData, songData] = await Promise.all([
        apiRequest("/rooms"),
        apiRequest("/songs?limit=100"),
      ]);
      const roomList = roomData.rooms || [];
      setRooms(roomList);
      setSongs(songData.songs || []);

      const joinedRoom = roomList.find((room) =>
        room.users?.some((member) => member.Useruser_id === user?.user_id),
      );
      setActiveRoom((current) => {
        if (current && roomList.some((room) => room.room_id === current.room_id)) {
          return roomList.find((room) => room.room_id === current.room_id);
        }
        if (current) return current;
        return joinedRoom || null;
      });
    } catch (err) {
      setError(err.message || "Không thể tải dữ liệu phòng.");
    } finally {
      setLoading(false);
    }
  }, [user?.user_id]);

  useEffect(() => {
    const timer = window.setTimeout(() => loadRooms(), 0);
    return () => window.clearTimeout(timer);
  }, [loadRooms]);

  useEffect(() => {
    const token = getToken();
    if (!user || !token) return undefined;

    const client = io(SOCKET_URL, { auth: { token } });
    socketRef.current = client;
    client.on("connect", () => {
      setSocket(client);
      setConnected(true);
    });
    client.on("disconnect", () => setConnected(false));
    client.on("connect_error", (connectError) => {
      setConnected(false);
      setError(connectError.message || "Không thể kết nối phòng thời gian thực.");
    });

    return () => {
      client.disconnect();
      socketRef.current = null;
    };
  }, [user]);

  useEffect(() => {
    if (!socket || !connected || !activeRoom?.room_id) return undefined;
    const roomId = activeRoom.room_id;
    let disposed = false;

    const onRoomState = (state) => {
      if (!disposed && state.roomId === roomId) setPlaybackState(state);
    };
    const onPlaybackState = (state) => {
      if (!disposed && state.roomId === roomId) setPlaybackState(state);
    };
    const onNewMessage = (nextMessage) => {
      if (nextMessage.Roomroom_id === roomId) {
        setMessages((current) => mergeMessage(current, nextMessage));
      }
    };
    const onMemberJoined = (event) => {
      if (event.roomId !== roomId || event.user?.user_id === user?.user_id) return;
      setActiveRoom((current) => current?.room_id === roomId
        ? { ...current, _count: { ...current._count, users: (current._count?.users || 0) + 1 } }
        : current);
    };
    const onMemberLeft = (event) => {
      if (event.roomId !== roomId) return;
      setActiveRoom((current) => current?.room_id === roomId
        ? { ...current, _count: { ...current._count, users: Math.max(0, (current._count?.users || 1) - 1) } }
        : current);
    };
    const onRoomDeleted = (event) => {
      if (event.roomId !== roomId) return;
      setRooms((current) => current.filter((room) => room.room_id !== roomId));
      setActiveRoom((current) => current?.room_id === roomId ? null : current);
      setPlaybackState(null);
      setMessages([]);
      showToast("Phòng công chiếu đã kết thúc.");
    };

    socket.on("room_state", onRoomState);
    socket.on("playback_state", onPlaybackState);
    socket.on("new_message", onNewMessage);
    socket.on("room_member_joined", onMemberJoined);
    socket.on("room_member_left", onMemberLeft);
    socket.on("room_deleted", onRoomDeleted);

    async function joinAndLoad() {
      try {
        setLoadingMessages(true);
        const joined = await emitWithAck(socket, "join_room", {
          roomId,
          roomCode: activeRoom.room_code || "",
        });
        if (disposed) return;
        setPlaybackState(joined.state);
        const history = await emitWithAck(socket, "get_room_messages", { roomId, limit: 50 });
        if (!disposed) setMessages(history.messages || []);
      } catch (joinError) {
        if (!disposed) setError(joinError.message || "Không thể vào phòng thời gian thực.");
      } finally {
        if (!disposed) setLoadingMessages(false);
      }
    }
    joinAndLoad();

    return () => {
      disposed = true;
      socket.off("room_state", onRoomState);
      socket.off("playback_state", onPlaybackState);
      socket.off("new_message", onNewMessage);
      socket.off("room_member_joined", onMemberJoined);
      socket.off("room_member_left", onMemberLeft);
      socket.off("room_deleted", onRoomDeleted);
    };
  }, [socket, connected, activeRoom?.room_id, activeRoom?.room_code, user?.user_id]);

  async function joinRoom(room, suppliedRoomCode = "") {
    try {
      setJoiningRoomId(room.room_id);
      await apiRequest(`/rooms/${room.room_id}/join`, {
        method: "POST",
        body: { room_code: suppliedRoomCode },
      });
      const data = await apiRequest("/rooms");
      setRooms(data.rooms || []);
      setActiveRoom(data.rooms?.find((item) => item.room_id === room.room_id) || room);
      setRoomCodeDrafts((current) => ({ ...current, [room.room_id]: "" }));
      setJoinTargetRoom(null);
      showToast("Đã tham gia phòng công chiếu.");
    } catch (err) {
      showToast(err.message || "Không thể tham gia phòng.", "error");
    } finally {
      setJoiningRoomId(null);
    }
  }

  async function createRoom({ roomName, roomCode, songId }) {
    if (creatingRoom) return;
    try {
      setCreatingRoom(true);
      const data = await apiRequest("/rooms", {
        method: "POST",
        body: {
          room_name: roomName,
          song_id: songId,
          room_code: roomCode || null,
        },
      });
      setActiveRoom(data.room);
      setRooms((current) => [data.room, ...current]);
      setCreateDialogOpen(false);
      showToast("Đã tạo phòng công chiếu.");
      const refreshed = await apiRequest("/rooms");
      const roomList = refreshed.rooms || [];
      setRooms(roomList);
      setActiveRoom(roomList.find((room) => room.room_id === data.room.room_id) || data.room);
    } catch (err) {
      showToast(err.message || "Không thể tạo phòng.", "error");
    } finally {
      setCreatingRoom(false);
    }
  }

  async function leaveRoom() {
    if (!activeRoom) return;
    const roomId = activeRoom.room_id;
    let left = false;
    try {
      if (socketRef.current?.connected) {
        await emitWithAck(socketRef.current, "leave_room", { roomId });
        left = true;
      }
    } catch {
      // Fall back to the authenticated API if the socket is disconnected or has not joined yet.
    }

    if (!left) {
      try {
        await apiRequest(`/rooms/${roomId}/leave`, { method: "DELETE" });
        left = true;
      } catch (err) {
        showToast(err.message || "Không thể rời phòng.", "error");
        return;
      }
    }

    if (left) {
      setActiveRoom(null);
      setPlaybackState(null);
      setMessages([]);
      showToast("Đã rời phòng công chiếu.");
      await loadRooms();
    }
  }

  async function deleteRoom() {
    if (!activeRoom || !window.confirm("Kết thúc phòng và xóa lịch sử chat của phòng này?")) return;
    try {
      await apiRequest(`/rooms/${activeRoom.room_id}`, { method: "DELETE" });
      setRooms((current) => current.filter((room) => room.room_id !== activeRoom.room_id));
      setActiveRoom(null);
      setPlaybackState(null);
      setMessages([]);
      showToast("Đã kết thúc phòng công chiếu.");
    } catch (err) {
      showToast(err.message || "Không thể kết thúc phòng.", "error");
    }
  }

  async function sendMessage(event) {
    event.preventDefault();
    const content = message.trim();
    if (!content || !activeRoom || sending) return;
    try {
      setSending(true);
      const result = await emitWithAck(socketRef.current, "send_message", {
        roomId: activeRoom.room_id,
        content,
      });
      setMessages((current) => mergeMessage(current, result.message));
      setMessage("");
    } catch (err) {
      showToast(err.message || "Không thể gửi tin nhắn.", "error");
    } finally {
      setSending(false);
    }
  }

  async function sendPlaybackCommand(action, extra = {}) {
    return emitWithAck(socketRef.current, "playback_command", {
      roomId: activeRoom?.room_id,
      action,
      ...extra,
    });
  }

  if (loading) {
    return <div className="screening-loading-page">Đang tải dữ liệu phòng công chiếu...</div>;
  }

  const isMember = (room) => room.users?.some((member) => member.Useruser_id === user?.user_id);
  const isOwner = Number(activeRoom?.created_by) === Number(user?.user_id);

  return (
    <div className="screening-page">
      {error && (
        <div className="screening-error" role="alert">
          <span>{error}</span>
          <button type="button" onClick={() => setError("")} aria-label="Đóng thông báo">×</button>
        </div>
      )}

      {!activeRoom ? (
        <section className="screening-empty-room">
          <span className="screening-eyebrow">LISTEN TOGETHER</span>
          <h1>Phòng công chiếu</h1>
          <button className="screening-open-create" type="button" onClick={() => setCreateDialogOpen(true)}>
            Tạo phòng công chiếu
          </button>
          {songs.length === 0 && <p className="screening-form-hint">Cần có ít nhất một bài hát trong thư viện trước khi tạo phòng.</p>}
          {rooms.length === 0 ? (
            <EmptyState>Hiện chưa có phòng công chiếu nào. Hãy tạo phòng để bắt đầu nghe chung.</EmptyState>
          ) : (
            <>
              <p>Chọn phòng để tham gia hoặc tiếp tục nghe cùng mọi người.</p>
              <div className="screening-available-rooms">
                {rooms.map((room) => (
                  <article className="screening-available-room" key={room.room_id}>
                    <div><strong>{room.room_name}</strong><span>{room._count?.users || 0} thành viên</span></div>
                    {isMember(room) ? (
                      <button type="button" onClick={() => setActiveRoom(room)}>Vào phòng</button>
                    ) : room.has_room_code ? (
                      <button type="button" onClick={() => { setJoinTargetRoom(room); setRoomCodeDrafts((current) => ({ ...current, [room.room_id]: "" })); }}>
                        Nhập mã để vào
                      </button>
                    ) : (
                      <button type="button" disabled={joiningRoomId === room.room_id} onClick={() => joinRoom(room)}>
                        {joiningRoomId === room.room_id ? "Đang vào..." : "Tham gia"}
                      </button>
                    )}
                  </article>
                ))}
              </div>
            </>
          )}
        </section>
      ) : (
        <>
          <header className="screening-top">
            <div>
              <span className="screening-eyebrow">LISTEN TOGETHER</span>
              <h1>{activeRoom.room_name}</h1>
              <div className="screening-connection">
                <span className={`online-dot ${connected ? "connected" : "disconnected"}`} />
                {connected ? "Đang kết nối trực tiếp" : "Đang kết nối lại..."}
                <span className="screening-member-count">· {(activeRoom._count?.users || 0).toLocaleString("vi-VN")} người tham gia</span>
              </div>
            </div>
            <button className="screening-leave-room" type="button" onClick={isOwner ? deleteRoom : leaveRoom}>
              {isOwner ? "Kết thúc phòng" : "Rời phòng"}
            </button>
          </header>
          <div className="screening-content">
            <main className="screening-main">
              <RoomMusicPlayer
                song={playbackState?.song || activeRoom.song || null}
                playbackState={playbackState}
                isOwner={isOwner}
                connected={connected}
                songs={songs}
                onCommand={sendPlaybackCommand}
              />
            </main>
            <RoomChat
              messages={messages}
              message={message}
              onMessageChange={setMessage}
              onSend={sendMessage}
              loading={loadingMessages}
              sending={sending || !connected}
              currentUserId={user?.user_id}
              connected={connected}
            />
          </div>
        </>
      )}

      {createDialogOpen && (
        <RoomCreationPage
          songs={songs}
          creating={creatingRoom}
          onCancel={() => setCreateDialogOpen(false)}
          onCreate={createRoom}
        />
      )}

      {joinTargetRoom && (
        <div className="screening-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setJoinTargetRoom(null); }}>
          <form
            className="screening-code-dialog"
            onSubmit={(event) => {
              event.preventDefault();
              joinRoom(joinTargetRoom, roomCodeDrafts[joinTargetRoom.room_id] || "");
            }}
            role="dialog"
            aria-modal="true"
            aria-labelledby="screening-code-title"
          >
            <button className="screening-code-close" type="button" onClick={() => setJoinTargetRoom(null)} aria-label="Đóng">×</button>
            <span className="screening-eyebrow">PHÒNG CÓ MÃ BẢO VỆ</span>
            <h2 id="screening-code-title">Nhập mã vào phòng</h2>
            <p>{joinTargetRoom.room_name}</p>
            <input
              autoFocus
              required
              type="password"
              autoComplete="off"
              maxLength={100}
              value={roomCodeDrafts[joinTargetRoom.room_id] || ""}
              onChange={(event) => setRoomCodeDrafts((current) => ({ ...current, [joinTargetRoom.room_id]: event.target.value }))}
              placeholder="Mã phòng"
              aria-label="Mã vào phòng"
            />
            <div className="screening-code-actions">
              <button type="button" className="screening-code-cancel" onClick={() => setJoinTargetRoom(null)}>Hủy</button>
              <button type="submit" disabled={joiningRoomId === joinTargetRoom.room_id}>
                {joiningRoomId === joinTargetRoom.room_id ? "Đang kiểm tra..." : "Xác nhận và vào"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
