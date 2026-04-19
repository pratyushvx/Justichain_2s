const express = require("express");
const auth = require("../middleware/auth");
const Case = require("../models/Case");
const Evidence = require("../models/Evidence");

const router = express.Router();

/**
 * 🔹 GET: Police Dashboard – My Assigned Cases
 */
router.get("/my-cases", auth, async (req, res) => {
  if (req.user.role !== "police") {
    return res.status(403).json({ msg: "Access denied" });
  }

  const cases = await Case.find({
    policeId: req.user.id
  }).sort({ createdAt: -1 });

  res.json(cases);
});

/**
 * 🔹 POST: Self-Assign Case
 */
router.post("/assign", auth, async (req, res) => {
  if (req.user.role !== "police") {
    return res.status(403).json({ msg: "Access denied" });
  }

  const { caseId } = req.body;

  const c = await Case.findOne({ caseId });
  if (!c) return res.status(404).json({ msg: "Case not found" });

  if (c.policeId) {
    return res.status(400).json({ msg: "Already assigned" });
  }

  c.policeId = req.user.id;
  c.status = "INVESTIGATION";

  await c.save();

  res.json({ msg: "Assigned successfully" });
});

/**
 * 🔥 GET CASE EVIDENCE
 */
router.get("/case-evidence/:caseId", auth, async (req, res) => {
  if (req.user.role !== "police") {
    return res.status(403).json({ msg: "Access denied" });
  }

  const { caseId } = req.params;

  const c = await Case.findOne({ caseId });
  if (!c) return res.status(404).json({ msg: "Case not found" });

  if (String(c.policeId) !== String(req.user.id)) {
    return res.status(403).json({ msg: "Not assigned to this case" });
  }

  const evidence = await Evidence.find({ caseId }).sort({ createdAt: -1 });

  res.json(evidence);
});

/**
 * 🔥 POLICE VERIFY EVIDENCE (FIXED)
 */
router.post("/verify-evidence", auth, async (req, res) => {
  try {
    if (req.user.role !== "police") {
      return res.status(403).json({ msg: "Access denied" });
    }

    const { evidenceId, status } = req.body;

    if (!["VERIFIED", "REJECTED", "SUSPICIOUS"].includes(status)) {
      return res.status(400).json({ msg: "Invalid status" });
    }

    const evidence = await Evidence.findById(evidenceId);
    if (!evidence) {
      return res.status(404).json({ msg: "Evidence not found" });
    }

    const c = await Case.findOne({ caseId: evidence.caseId });

    if (!c) {
      return res.status(404).json({ msg: "Case not found" });
    }

    // ✅ FIXED SAFE CHECK (MAIN BUG FIX)
    if (c.policeId && String(c.policeId) !== String(req.user.id)) {
      return res.status(403).json({ msg: "Not authorized for this case" });
    }

    evidence.status = status;
    evidence.verifiedBy = req.user.id;
    evidence.verifiedAt = new Date();

    await evidence.save();

    res.json({
      success: true,
      msg: "Evidence verified successfully",
      evidence
    });

  } catch (err) {
    console.error("Verify Error:", err);
    res.status(500).json({ msg: "Server Error" });
  }
});

/**
 * 🏛️ ENTER COURTROOM
 */
router.post("/enter-case", auth, async (req, res) => {
  if (req.user.role !== "police") {
    return res.status(403).json({ msg: "Access denied" });
  }

  const { caseId } = req.body;

  const c = await Case.findOne({ caseId });
  if (!c) return res.status(404).json({ msg: "Case not found" });

  if (String(c.policeId) !== String(req.user.id)) {
    return res.status(403).json({ msg: "Not assigned" });
  }

  if (!c.courtroomOpen || !c.courtRoomId) {
    return res.status(403).json({ msg: "Courtroom closed" });
  }

  res.json({ success: true });
});

/**
 * 📝 ADD NOTE
 */
router.post("/add-note", auth, async (req, res) => {
  if (req.user.role !== "police") {
    return res.status(403).json({ msg: "Access denied" });
  }

  const { caseId, note } = req.body;

  const c = await Case.findOne({ caseId });
  if (!c) return res.status(404).json({ msg: "Case not found" });

  c.investigationNotes.push({ note });
  await c.save();

  res.json({ msg: "Note added" });
});

module.exports = router;