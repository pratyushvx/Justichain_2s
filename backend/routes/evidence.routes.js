const express = require("express");
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const auth = require("../middleware/auth");
const Evidence = require("../models/Evidence");
const Case = require("../models/Case");
const CourtroomSession = require("../models/CourtroomSession");
const mlService = require("../services/mlService");

const router = express.Router();

/* ================= STORAGE CONFIG ================= */

const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        const { caseId, type } = req.body;

        const safeCaseId = caseId || "uncategorized";
        const safeType = type ? type.toLowerCase() : "other";

        const dir = `uploads/cases/${safeCaseId}/${safeType}`;

        if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
        }

        cb(null, dir);
    },

    filename: (req, file, cb) => {
        const uniqueSuffix =
            Date.now() + "-" + Math.round(Math.random() * 1e9);
        cb(
            null,
            file.fieldname +
            "-" +
            uniqueSuffix +
            path.extname(file.originalname)
        );
    },
});

const upload = multer({
    storage,
    limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
});

/* =======================================================
   UPLOAD EVIDENCE (Instant response, ML in background)
======================================================= */

router.post("/upload", auth, upload.single("file"), async (req, res) => {
    try {
        const { caseId, type, description } = req.body;

        // ✅ SAFE VALIDATION (fix for opponent issue)
        if (type !== "STATEMENT" && !req.file) {
            return res
                .status(400)
                .json({ msg: "File is required for this evidence type" });
        }

        const c = await Case.findOne({ caseId });
        if (!c) return res.status(404).json({ msg: "Case not found" });

        // ✅ SAFE USER HANDLING
        const userId = req.user?.id || null;
        const userRole = req.user?.role || "opponent";

        const newEvidence = await Evidence.create({
            caseId,
            uploadedBy: userId,
            uploaderRole: userRole,
            type,
            description,
            filePath: req.file ? req.file.path : null,
            fileName: req.file ? req.file.originalname : null,
            extractedText:
                type === "STATEMENT" ? description : null,
            metadata: req.file
                ? {
                    mimeType: req.file.mimetype,
                    sizeKB: Math.round(req.file.size / 1024),
                }
                : {},
            status: "PENDING_VERIFICATION",
            mlScores: {},
        });

        /* ===== ML RUNS IN BACKGROUND ===== */
        mlService
            .analyzeEvidence(newEvidence._id)
            .catch((err) =>
                console.error("Background ML Error:", err)
            );

        /* ===== RETURN IMMEDIATELY ===== */
        res.json({
            success: true,
            evidence: newEvidence,
        });

    } catch (err) {
        console.error("Upload Error:", err);
        res.status(500).json({ msg: "Server Error" });
    }
});

/* =======================================================
   POLICE VERIFY EVIDENCE
======================================================= */

router.post("/police-verify", auth, async (req, res) => {
    try {
        // ✅ Only police allowed
        if (req.user?.role !== "police") {
            return res.status(403).json({ msg: "Only police can verify evidence" });
        }

        const { evidenceId, status } = req.body;

        if (!["VERIFIED", "REJECTED", "SUSPICIOUS"].includes(status)) {
            return res.status(400).json({ msg: "Invalid status" });
        }

        const updated = await Evidence.findByIdAndUpdate(
            evidenceId,
            {
                status,
                verifiedBy: req.user.id,
                verifiedAt: new Date()
            },
            { new: true }
        );

        res.json({ success: true, evidence: updated });

    } catch (err) {
        console.error("Police Verify Error:", err);
        res.status(500).json({ msg: "Server Error" });
    }
});

/* =======================================================
   GET EVIDENCE FOR CASE
======================================================= */

router.get("/:caseId", auth, async (req, res) => {
    try {
        const { caseId } = req.params;

        const evidenceList = await Evidence.find({
            caseId,
        })
            .sort({ createdAt: -1 })
            .populate("uploadedBy", "name role");

        const c = await Case.findOne({
            caseId,
        }).select("evidenceSummary");

        res.json({
            evidence: evidenceList,
            summary: c?.evidenceSummary || {},
        });

    } catch (err) {
        console.error("Fetch Evidence Error:", err);
        res.status(500).json({ msg: "Server Error" });
    }
});

module.exports = router;