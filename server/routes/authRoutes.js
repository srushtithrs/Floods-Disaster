const express = require("express");
const router = express.Router();
const authController = require("../controllers/authController");
const { authenticate } = require("../middleware/authMiddleware");

router.post("/register", authController.register);
router.post("/login", authController.login);
router.post("/recover-password", authController.recoverPassword);
router.get("/me", authenticate, authController.getMe);
router.put("/profile", authenticate, authController.updateProfile);

module.exports = router;
