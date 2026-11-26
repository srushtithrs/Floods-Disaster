const express = require("express");
const router = express.Router();
const emergencyController = require("../controllers/emergencyController");
const { authenticate, optionalAuth } = require("../middleware/authMiddleware");

router.get("/", optionalAuth, emergencyController.getEmergencies);
router.get("/nearby-volunteers", optionalAuth, emergencyController.getNearbyVolunteers);
router.post("/classify", emergencyController.previewClassification);
router.post("/check-duplicate", optionalAuth, emergencyController.checkDuplicateSOS);
router.post("/", authenticate, emergencyController.createEmergency);
router.put("/:id/status", authenticate, emergencyController.updateEmergencyStatus);

module.exports = router;
