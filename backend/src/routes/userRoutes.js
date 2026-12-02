const router = require("express").Router();
const { requireAuth } = require("../middlewares/auth");
const userController = require("../controllers/userController");

router.patch("/me", requireAuth, userController.updateProfile);

module.exports = router;
