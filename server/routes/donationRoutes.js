const express = require("express");
const router = express.Router();
const donationController = require("../controllers/donationController");
const { authenticate, authorize } = require("../middleware/authMiddleware");

router.get("/", authenticate, donationController.getDonations);
router.post("/", authenticate, donationController.createDonation);
router.put("/:id/status", authenticate, authorize("admin"), donationController.updateDonationStatus);

module.exports = router;
