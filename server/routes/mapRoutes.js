const express = require("express");
const router = express.Router();
const mapController = require("../controllers/mapController");
const { authenticate, authorize, optionalAuth } = require("../middleware/authMiddleware");

router.get("/", optionalAuth, mapController.getMapData);
router.post("/camps", authenticate, authorize("admin"), mapController.createCamp);

module.exports = router;
