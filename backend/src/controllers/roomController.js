const prisma = require("../config/prisma");
const { getSocketServer } = require("../sockets/registry");
const { roomSocketKey } = require("../sockets/socket.utils");

const validId = (v) =>
  Number.isInteger(Number(v)) && Number(v) > 0 ? Number(v) : null;

const getRooms = async (req, res, next) => {
  try {
    const rooms = await prisma.room.findMany({
      include: {
        user: {
          select: {
            user_id: true,
            full_name: true,
          },
        },
        // Chỉ lấy thông tin thành viên hiện tại.
        // Không tải toàn bộ danh sách thành viên của từng phòng.
        users: {
          where: {
            Useruser_id: req.user.user_id,
          },
          select: {
            Useruser_id: true,
            Roomroom_id: true,
            role: true,
          },
        },
        song: {
          include: { album: true },
        },
        _count: {
          select: {
            users: true,
            messages: true,
          },
        },
      },
      orderBy: {
        created_at: "desc",
      },
    });

    // Never expose the secret itself in the room list; clients only need to know whether it is required.
    const visibleRooms = rooms.map(({ room_code, ...room }) => ({
      ...room,
      has_room_code: Boolean(room_code),
    }));
    return res.json({ rooms: visibleRooms });
  } catch (error) {
    next(error);
  }
};

const getRoomMembers = async (req, res, next) => {
  try {
    const roomId = validId(req.params.id);
    if (!roomId) {
      return res.status(400).json({
        message: "ID phòng không hợp lệ.",
      });
    }
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(
      50,
      Math.max(1, Number.parseInt(req.query.limit, 10) || 20),
    );
    const search = String(req.query.search || "").trim();
    // Chỉ thành viên của phòng mới được xem danh sách.
    const currentMember = await prisma.user_Room.findUnique({
      where: {
        Useruser_id_Roomroom_id: {
          Useruser_id: req.user.user_id,
          Roomroom_id: roomId,
        },
      },
    });
    if (!currentMember) {
      return res.status(403).json({ message: "Bạn chưa tham gia phòng." });
    }

    const where = {
      Roomroom_id: roomId,
      ...(search
        ? {
            user: {
              full_name: {
                contains: search,
              },
            },
          }
        : {}),
    };
    const total = await prisma.user_Room.count({ where });
    const members = await prisma.user_Room.findMany({
      where,
      include: {
        user: {
          select: {
            user_id: true,
            full_name: true,
            avatar_url: true,
          },
        },
      },
      orderBy: [{ role: "asc" }, { jointed_at: "asc" }],
      skip: (page - 1) * limit,
      take: limit,
    });

    return res.json({
      members,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    next(error);
  }
};

const createRoom = async (req, res, next) => {
  try {
    const room_name = String(req.body.room_name || "").trim();
    const songId = validId(req.body.song_id);
    const room_code = typeof req.body.room_code === "string"
      ? req.body.room_code.trim()
      : "";
    if (!room_name)
      return res
        .status(400)
        .json({ message: "Tên phòng không được để trống." });
    if (room_name.length > 100) {
      return res.status(400).json({ message: "Tên phòng tối đa 100 ký tự." });
    }
    if (room_code.length > 100) {
      return res.status(400).json({ message: "Mã phòng tối đa 100 ký tự." });
    }
    if (!songId) {
      return res.status(400).json({ message: "Vui lòng chọn bài hát cho phòng." });
    }

    const song = await prisma.song.findUnique({ where: { song_id: songId } });
    if (!song) {
      return res.status(404).json({ message: "Không tìm thấy bài hát." });
    }

    const room = await prisma.room.create({
      data: {
        room_name,
        room_code: room_code || null,
        created_by: req.user.user_id,
        songId,
        users: {
          create: {
            Useruser_id: req.user.user_id,
            jointed_at: new Date(),
            role: "host",
          },
        },
      },
      include: { users: true, song: { include: { album: true } } },
    });

    return res.status(201).json({ room });
  } catch (error) {
    next(error);
  }
};

const joinRoom = async (req, res, next) => {
  try {
    const roomId = validId(req.params.id);
    if (!roomId)
      return res.status(400).json({ message: "ID phòng không hợp lệ." });

    const room = await prisma.room.findUnique({
      where: { room_id: roomId },
      select: { room_id: true, room_code: true, created_by: true },
    });
    if (!room)
      return res.status(404).json({ message: "Không tìm thấy phòng." });

    const suppliedRoomCode = typeof req.body?.room_code === "string"
      ? req.body.room_code.trim()
      : "";
    if (room.room_code && room.room_code !== suppliedRoomCode) {
      return res.status(403).json({ message: "Mã vào phòng không đúng." });
    }

    const role = room.created_by === req.user.user_id ? "host" : "member";
    const member = await prisma.user_Room.upsert({
      where: {
        Useruser_id_Roomroom_id: {
          Useruser_id: req.user.user_id,
          Roomroom_id: roomId,
        },
      },
      create: {
        Useruser_id: req.user.user_id,
        Roomroom_id: roomId,
        jointed_at: new Date(),
        role,
      },
      update: { role },
    });

    return res.json({ member });
  } catch (error) {
    next(error);
  }
};

const leaveRoom = async (req, res, next) => {
  try {
    const roomId = validId(req.params.id);
    if (!roomId)
      return res.status(400).json({ message: "ID phòng không hợp lệ." });

    const room = await prisma.room.findUnique({ where: { room_id: roomId } });
    if (!room)
      return res.status(404).json({ message: "Không tìm thấy phòng." });

    const isOwner = room.created_by === req.user.user_id;

    if (isOwner) {
      return res.status(409).json({
        message:
          "Chủ phòng không thể rời phòng. Hãy xóa phòng hoặc chuyển quyền quản lý.",
      });
    }

    const result = await prisma.user_Room.deleteMany({
      where: { Useruser_id: req.user.user_id, Roomroom_id: roomId },
    });

    const io = getSocketServer();
    if (io) {
      const roomKey = roomSocketKey(roomId);
      const socketsInRoom = await io.in(roomKey).fetchSockets();
      const userSockets = socketsInRoom.filter(
        (roomSocket) => Number(roomSocket.data.userId) === req.user.user_id,
      );
      await Promise.all(
        userSockets.map((roomSocket) => io.in(roomSocket.id).socketsLeave(roomKey)),
      );
      if (result.count > 0) {
        io.to(roomKey).emit("room_member_left", {
          roomId,
          userId: req.user.user_id,
        });
      }
    }

    return res.json({ message: "Đã rời phòng." });
  } catch (error) {
    next(error);
  }
};

const getRoomMessages = async (req, res, next) => {
  try {
    const roomId = validId(req.params.id);
    if (!roomId)
      return res.status(400).json({ message: "ID phòng không hợp lệ." });

    const member = await prisma.user_Room.findUnique({
      where: {
        Useruser_id_Roomroom_id: {
          Useruser_id: req.user.user_id,
          Roomroom_id: roomId,
        },
      },
    });

    if (!member)
      return res.status(403).json({ message: "Bạn chưa tham gia phòng." });

    const messages = await prisma.message.findMany({
      where: { Roomroom_id: roomId },
      include: {
        sender: {
          select: { user_id: true, full_name: true, avatar_url: true },
        },
        receiver: { select: { user_id: true, full_name: true } },
      },
      orderBy: { created_at: "asc" },
      take: 300,
    });

    return res.json({ messages });
  } catch (error) {
    next(error);
  }
};

const sendRoomMessage = async (req, res, next) => {
  try {
    const roomId = validId(req.params.id);
    const content = String(req.body.content || "").trim();

    if (!roomId)
      return res.status(400).json({ message: "ID phòng không hợp lệ." });
    if (!content || content.length > 255) {
      return res
        .status(400)
        .json({ message: "Tin nhắn phải từ 1 đến 255 ký tự." });
    }

    const member = await prisma.user_Room.findUnique({
      where: {
        Useruser_id_Roomroom_id: {
          Useruser_id: req.user.user_id,
          Roomroom_id: roomId,
        },
      },
    });

    if (!member)
      return res.status(403).json({ message: "Bạn chưa tham gia phòng." });

    const message = await prisma.message.create({
      data: {
        content,
        created_at: new Date(),
        sender_id: req.user.user_id,
        Roomroom_id: roomId,
      },
      include: {
        sender: {
          select: { user_id: true, full_name: true, avatar_url: true },
        },
      },
    });

    return res.status(201).json({ message });
  } catch (error) {
    next(error);
  }
};

const deleteRoom = async (req, res, next) => {
  try {
    const roomId = validId(req.params.id);
    if (!roomId)
      return res.status(400).json({ message: "ID phòng không hợp lệ." });

    const room = await prisma.room.findUnique({ where: { room_id: roomId } });
    if (!room)
      return res.status(404).json({ message: "Không tìm thấy phòng." });

    await prisma.$transaction(async (tx) => {
      await tx.message.deleteMany({ where: { Roomroom_id: roomId } });
      await tx.user_Room.deleteMany({ where: { Roomroom_id: roomId } });
      await tx.room.delete({ where: { room_id: roomId } });
    });
    getSocketServer()?.to(roomSocketKey(roomId)).emit("room_deleted", { roomId });
    return res.json({ message: "Đã xóa phòng." });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getRooms,
  getRoomMembers,
  createRoom,
  joinRoom,
  leaveRoom,
  getRoomMessages,
  sendRoomMessage,
  deleteRoom,
};
