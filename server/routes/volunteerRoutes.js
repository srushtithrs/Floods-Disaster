const express = require("express");
const router = express.Router();
const volunteerController = require("../controllers/volunteerController");
const { authenticate, authorize } = require("../middleware/authMiddleware");

router.get("/", authenticate, volunteerController.getVolunteers);
router.post("/apply", authenticate, volunteerController.applyVolunteer);
router.put("/:id", authenticate, volunteerController.updateVolunteerStatus);
router.get("/recommend/:requestId", authenticate, authorize("admin"), volunteerController.getRecommendationsForRequest);

module.exports = router;
