const express = require("express");
const router = express.Router();
const resourceController = require("../controllers/resourceController");
const { authenticate, authorize } = require("../middleware/authMiddleware");

router.get("/", resourceController.getResources);
router.post("/", authenticate, authorize("admin"), resourceController.createResource);
router.put("/:id", authenticate, authorize("admin"), resourceController.updateResource);

module.exports = router;
