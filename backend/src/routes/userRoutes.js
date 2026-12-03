const router = require("express").Router();
const { requireAuth } = require("../middlewares/auth");
const { uploadAvatar } = require("../middlewares/uploadAvatar");
const userController = require("../controllers/userController");

router.patch("/me", requireAuth, userController.updateProfile);
router.post(
  "/me/avatar",
  requireAuth,
  (req, res, next) => {
    uploadAvatar.single("avatar")(req, res, (error) => {
      if (error) return res.status(400).json({ message: error.message });
      next();
    });
  },
  userController.uploadAvatar,
);

module.exports = router;
