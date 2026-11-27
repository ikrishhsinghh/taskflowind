const express = require("express");
const router = express.Router();
const authenticateUser = require("../middlewares/authMiddleware");
const { compareTaskEstimates } = require("../controllers/taskSenseController");

router.post("/tasksense/compare", authenticateUser, compareTaskEstimates);

module.exports = router;
