import { useState, useEffect } from "react";
import axios from "axios";
import "../styles/evidence.css";

const EvidencePanel = ({ caseId, role, isOpen }) => {

    const [evidenceList, setEvidenceList] = useState([]);
    const [summary, setSummary] = useState({});
    const [loading, setLoading] = useState(true);

    const [file, setFile] = useState(null);
    const [type, setType] = useState("PDF");
    const [desc, setDesc] = useState("");
    const [uploading, setUploading] = useState(false);

    useEffect(() => {
        if (caseId) loadEvidence();
    }, [caseId, isOpen]);

    const loadEvidence = async () => {
        try {
            setLoading(true);
            const res = await axios.get(
                `http://localhost:5000/api/evidence/${caseId}`,
                { withCredentials: true }
            );
            setEvidenceList(res.data.evidence);
            setSummary(res.data.summary);
        } catch (err) {
            console.error("Failed to load evidence", err);
        } finally {
            setLoading(false);
        }
    };

    const handleUpload = async (e) => {
        e.preventDefault();

        if (type !== "STATEMENT" && !file) {
            alert("File required for PDF/Image");
            return;
        }

        const formData = new FormData();
        formData.append("caseId", caseId);
        formData.append("type", type);
        formData.append("description", desc);
        if (file) formData.append("file", file);

        try {
            setUploading(true);

            await axios.post(
                "http://localhost:5000/api/evidence/upload",
                formData,
                { withCredentials: true }
            );

            alert("Evidence submitted. Awaiting police verification.");

            setFile(null);
            setDesc("");
            loadEvidence();

        } catch (err) {
            console.error(err);
            alert(err?.response?.data?.msg || "Upload failed");
        } finally {
            setUploading(false);
        }
    };

    const verifyEvidence = async (id, status) => {
        try {
            await axios.post(
                "http://localhost:5000/api/evidence/police-verify",
                { evidenceId: id, status },
                { withCredentials: true }
            );

            loadEvidence();

        } catch (err) {
            console.error("Verification failed", err);
        }
    };

    return (
        <div className="evidence-panel">

            {/* HEADER */}
            <div className="evidence-header">
                <h3>🔎 Evidence Dashboard</h3>

                <div style={{ fontSize: "13px", color: "#64748b" }}>
                    Total: <b>{summary.totalEvidence || 0}</b> |
                    Avg Score: <b>{summary.avgEvidenceScore || 0}</b>
                </div>
            </div>

            {/* UPLOAD */}
            <div className="upload-zone">
                <h4>📤 Submit Evidence</h4>
                <p style={{ fontSize: "12px", color: "#94a3b8" }}>
                    Evidence will be verified by Police authority
                </p>

                <form onSubmit={handleUpload}>
                    <div className="upload-inputs">

                        <select
                            value={type}
                            onChange={(e) => setType(e.target.value)}
                        >
                            <option value="PDF">Document (PDF)</option>
                            <option value="IMAGE">Image</option>
                            <option value="STATEMENT">Statement</option>
                        </select>

                        {type !== "STATEMENT" && (
                            <input
                                type="file"
                                onChange={(e) => setFile(e.target.files[0])}
                                accept={type === "PDF" ? ".pdf" : "image/*"}
                            />
                        )}

                        <input
                            type="text"
                            placeholder="Enter description"
                            value={desc}
                            onChange={(e) => setDesc(e.target.value)}
                            required
                        />

                        <button disabled={uploading}>
                            {uploading ? "Uploading..." : "Upload"}
                        </button>
                    </div>
                </form>
            </div>

            {/* EVIDENCE LIST */}
            <div className="evidence-grid">

                {loading && <p>Loading evidence...</p>}

                {!loading && evidenceList.length === 0 && (
                    <p>No evidence submitted yet.</p>
                )}

                {evidenceList.map((e) => (

                    <div key={e._id} className="evidence-card">

                        {/* STATUS */}
                        <div className={`status-indicator status-${e.status?.toLowerCase()}`}>
                            {e.status}
                        </div>

                        {/* BADGE */}
                        <div
                            style={{
                                marginBottom: "6px",
                                padding: "4px 10px",
                                borderRadius: "999px",
                                fontSize: "11px",
                                fontWeight: 600,
                                display: "inline-block",
                                background:
                                    e.status === "VERIFIED"
                                        ? "rgba(52,211,153,0.12)"
                                        : e.status === "REJECTED"
                                            ? "rgba(248,113,113,0.12)"
                                            : "rgba(251,191,36,0.12)",
                                color:
                                    e.status === "VERIFIED"
                                        ? "#34d399"
                                        : e.status === "REJECTED"
                                            ? "#f87171"
                                            : "#fbbf24",
                                border: "1px solid currentColor"
                            }}
                        >
                            {e.status === "VERIFIED"
                                ? "✅ Verified"
                                : e.status === "REJECTED"
                                    ? "❌ Rejected"
                                    : "⚠ Pending / Suspicious"}
                        </div>

                        {/* PREVIEW */}
                        <div className="evidence-preview">
                            {e.type === "PDF"
                                ? "📄"
                                : e.type === "IMAGE"
                                    ? "🖼️"
                                    : "📝"}
                        </div>

                        {/* CONTENT */}
                        <div className="evidence-info">

                            <h4>{e.description || "No description"}</h4>

                            <div className="meta-badges">
                                <span className="badge">
                                    {e.type}
                                </span>

                                <span className="badge">
                                    {(e.uploaderRole || "unknown").toUpperCase()}
                                </span>
                            </div>

                            {/* ML SCORE */}
                            <div className="ml-score-box">

                                <div className="score-row">
                                    <span>Authenticity</span>
                                    <span>
                                        {Math.round((e.mlScores?.authenticityScore || 0) * 100)}%
                                    </span>
                                </div>

                                <div className="score-row">
                                    <span>Consistency</span>
                                    <span>
                                        {Math.round((e.mlScores?.consistencyScore || 0) * 100)}%
                                    </span>
                                </div>

                                <div className="main-score">
                                    <span>AI TRUST</span>
                                    <span>
                                        {e.mlScores?.finalEvidenceScore || 0}
                                    </span>
                                </div>

                            </div>

                            {/* FILE LINK */}
                            {e.filePath && (
                                <a
                                    href={`http://localhost:5000/${e.filePath}`}
                                    target="_blank"
                                    rel="noreferrer"
                                >
                                    View File
                                </a>
                            )}

                            {/* POLICE ACTIONS */}
                            {role === "police" && (
                                <div style={{ marginTop: "10px", display: "flex", gap: "6px" }}>
                                    <button onClick={() => verifyEvidence(e._id, "VERIFIED")}>
                                        ✔ Verify
                                    </button>

                                    <button onClick={() => verifyEvidence(e._id, "REJECTED")}>
                                        ❌ Reject
                                    </button>

                                    <button onClick={() => verifyEvidence(e._id, "SUSPICIOUS")}>
                                        ⚠ Suspicious
                                    </button>
                                </div>
                            )}

                            <div style={{ fontSize: "11px", color: "#94a3b8" }}>
                                {new Date(e.createdAt).toLocaleString()}
                            </div>

                        </div>

                    </div>
                ))}

            </div>

        </div>
    );
};

export default EvidencePanel;