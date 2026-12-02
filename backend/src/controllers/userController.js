const prisma = require("../config/prisma");
const cloudinary = require("../config/cloudinary");
const {
  isObject,
  normalizeText,
  normalizeAvatarUrl,
  parseBirthDate,
} = require("../utils/accountValidation");

const updateProfile = async (req, res, next) => {
  try {
    if (!isObject(req.body))
      return res
        .status(400)
        .json({ message: "Dữ liệu cập nhật không hợp lệ." });

    const allowed = new Set([
      "full_name",
      "nickname",
      "avatar_url",
      "dateOfBirth",
    ]);
    if (Object.keys(req.body).some((key) => !allowed.has(key))) {
      return res
        .status(400)
        .json({ message: "Có trường thông tin không được phép cập nhật." });
    }
    if (!Object.keys(req.body).length)
      return res
        .status(400)
        .json({ message: "Không có thông tin cần cập nhật." });

    const data = {};
    if (req.body.full_name !== undefined) {
      const value = normalizeText(req.body.full_name, { required: true });
      if (!value.valid)
        return res
          .status(400)
          .json({ message: "Họ và tên phải có từ 1 đến 255 ký tự." });
      data.full_name = value.value;
    }
    if (req.body.nickname !== undefined) {
      const value = normalizeText(req.body.nickname, { nullable: true });
      if (!value.valid)
        return res
          .status(400)
          .json({ message: "Tên hiển thị không hợp lệ (tối đa 255 ký tự)." });
      data.nickname = value.value;
    }
    if (req.body.avatar_url !== undefined) {
      const value = normalizeAvatarUrl(req.body.avatar_url);
      if (!value.valid)
        return res.status(400).json({
          message:
            "Đường dẫn ảnh đại diện phải là URL HTTP/HTTPS hợp lệ và không quá 255 ký tự.",
        });
      data.avatar_url = value.value;
    }
    if (req.body.dateOfBirth !== undefined) {
      const value = parseBirthDate(req.body.dateOfBirth);
      if (!value.valid)
        return res.status(400).json({
          message: "Ngày sinh không hợp lệ hoặc nằm trong tương lai.",
        });
      data.dateOfBirth = value.value;
    }

    const user = await prisma.user.update({
      where: { user_id: req.user.user_id },
      data,
      select: {
        user_id: true,
        full_name: true,
        email: true,
        dateOfBirth: true,
        avatar_url: true,
        nickname: true,
        created_at: true,
      },
    });
    return res.json({ user });
  } catch (error) {
    next(error);
  }
};

const uploadAvatarToCloudinary = (buffer, userId) => new Promise((resolve, reject) => {
  const upload = cloudinary.uploader.upload_stream(
    {
      folder: "music_application/avatars",
      public_id: `user_${userId}`,
      overwrite: true,
      resource_type: "image",
      transformation: [{ width: 512, height: 512, crop: "fill", gravity: "auto" }],
    },
    (error, result) => {
      if (error) return reject(error);
      resolve(result);
    },
  );
  upload.end(buffer);
});

const uploadAvatar = async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: "Vui lòng chọn ảnh đại diện." });
    }

    const uploaded = await uploadAvatarToCloudinary(
      req.file.buffer,
      req.user.user_id,
    );
    if (!uploaded?.secure_url) {
      return res.status(502).json({ message: "Không thể tải ảnh đại diện lên." });
    }

    const user = await prisma.user.update({
      where: { user_id: req.user.user_id },
      data: { avatar_url: uploaded.secure_url },
      select: {
        user_id: true,
        full_name: true,
        email: true,
        dateOfBirth: true,
        avatar_url: true,
        nickname: true,
        created_at: true,
      },
    });

    return res.json({ user });
  } catch (error) {
    next(error);
  }
};

module.exports = { updateProfile, uploadAvatar };
