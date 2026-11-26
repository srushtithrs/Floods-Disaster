const express = require("express");
const router = express.Router();
const volunteerController = require("../controllers/volunteerController");
const { authenticate, authorize } = require("../middleware/authMiddleware");

router.get("/", authenticate, volunteerController.getTasks);
router.post("/assign", authenticate, authorize("admin"), volunteerController.assignTask);
router.put("/:id/status", authenticate, volunteerController.updateTaskStatus);

module.exports = router;
