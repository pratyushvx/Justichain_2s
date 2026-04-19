import axios from "axios";
import { useEffect, useState } from "react";
import "../styles/police.css";
import policeBg from "../assets/police.png";

function PoliceDashboard() {
  const [user, setUser] = useState({ name: "" });
  const [cases, setCases] = useState([]);
  const [caseId, setCaseId] = useState("");
  const [note, setNote] = useState("");
  const [message, setMessage] = useState("");

  // 🔹 TAB STATE
  const [activeTab, setActiveTab] = useState("assign");

  // 🔥 NEW STATES (ADDED)
  const [selectedCase, setSelectedCase] = useState(null);
  const [evidenceList, setEvidenceList] = useState([]);

  /* =========================
     AUTH + LOAD CASES
  ========================= */
  useEffect(() => {
    const init = async () => {
      try {
        const me = await axios.get(
          "http://localhost:5000/api/auth/me",
          { withCredentials: true }
        );

        if (me.data.role !== "police") {
          window.location.href = "/";
          return;
        }

        setUser({ name: me.data.name });

        await loadCases();
      } catch {
        window.location.href = "/";
      }
    };

    init();
  }, []);

  const loadCases = async () => {
    try {
      const res = await axios.get(
        "http://localhost:5000/api/police/my-cases",
        { withCredentials: true }
      );
      setCases(Array.isArray(res.data) ? res.data : []);
    } catch {
      setCases([]);
    }
  };

  /* =========================
     ASSIGN CASE
  ========================= */
  const assignCase = async () => {
    try {
      const res = await axios.post(
        "http://localhost:5000/api/police/assign",
        { caseId },
        { withCredentials: true }
      );

      setMessage(res.data.msg);
      setCaseId("");
      await loadCases();
      setActiveTab("cases");
    } catch (err) {
      setMessage(err.response?.data?.msg || "Assignment failed");
    }
  };

  /* =========================
     ENTER COURTROOM
  ========================= */
  const enterCourtroom = async (id) => {
    try {
      await axios.post(
        "http://localhost:5000/api/police/enter-case",
        { caseId: id },
        { withCredentials: true }
      );

      sessionStorage.setItem("role", "police");
      window.location.href = `/courtroom/${id}`;
    } catch {
      alert("Not authorized or courtroom closed");
    }
  };

  /* =========================
     ADD NOTE
  ========================= */
  const addNote = async () => {
    try {
      await axios.post(
        "http://localhost:5000/api/police/add-note",
        { caseId, note },
        { withCredentials: true }
      );

      setMessage("Investigation note added");
      setNote("");
    } catch {
      setMessage("Failed to add note");
    }
  };

  /* =========================
     🔥 LOAD EVIDENCE (NEW)
  ========================= */
  const loadEvidence = async (id) => {
    try {
      const res = await axios.get(
        `http://localhost:5000/api/police/case-evidence/${id}`,
        { withCredentials: true }
      );

      setEvidenceList(res.data);
      setSelectedCase(id);
      setActiveTab("evidence");
    } catch {
      alert("Failed to load evidence");
    }
  };

  /* =========================
     🔥 VERIFY EVIDENCE (NEW)
  ========================= */
  const verifyEvidence = async (id, status) => {
    try {
      await axios.post(
        "http://localhost:5000/api/police/verify-evidence",
        { evidenceId: id, status },
        { withCredentials: true }
      );

      loadEvidence(selectedCase);
    } catch {
      alert("Verification failed");
    }
  };

  /* =========================
     RENDER
  ========================= */
  return (
    <div
      className="police-dashboard"
      style={{ backgroundImage: `url(${policeBg})` }}
    >
      {/* 🔹 NAVBAR */}
      <div className="police-navbar">
        <h2>Police</h2>

        <span className="welcome-text">
          Welcome, <b>{user.name}</b>
        </span>

        <div className="nav-links">
          <span
            className={activeTab === "cases" ? "active" : ""}
            onClick={() => setActiveTab("cases")}
          >
            My Cases
          </span>
        </div>

        <button
          className="logout-btn"
          onClick={async () => {
            await axios.post(
              "http://localhost:5000/api/auth/logout",
              {},
              { withCredentials: true }
            );
            window.location.href = "/";
          }}
        >
          Logout
        </button>
      </div>

      {/* 🔹 CONTENT */}
      <div className="dashboard-container">
        {message && <p className="success">{message}</p>}

        {/* MY CASES */}
        {activeTab === "cases" && (
          <>
            <h3>My Assigned Cases</h3>

            {cases.length === 0 && <p>No assigned cases yet</p>}

            {cases.map((c) => (
              <div key={c.caseId} className="case-card">
                <b>{c.caseId}</b> — {c.title}
                <br />
                Status: {c.status}
                <br /><br />

                <button onClick={() => enterCourtroom(c.caseId)}>
                  Enter Courtroom
                </button>

                {/* 🔥 NEW BUTTON */}
                <button onClick={() => loadEvidence(c.caseId)}>
                  View Evidence
                </button>
              </div>
            ))}
          </>
        )}

        {/* 🔥 NEW EVIDENCE TAB */}
        {activeTab === "evidence" && (
          <>
            <h3>Evidence for Case: {selectedCase}</h3>

            {evidenceList.length === 0 && <p>No evidence found</p>}

            {evidenceList.map((e) => (
              <div key={e._id} className="case-card">

                <b>{e.description}</b><br />
                Type: {e.type}<br />
                Uploaded By: {e.uploaderRole}<br />
                Status: {e.status}<br />

                <p>AI Score: {e.mlScores?.finalEvidenceScore || 0}</p>

                {e.filePath && (
                  <a href={`http://localhost:5000/${e.filePath}`} target="_blank">
                    View File
                  </a>
                )}

                <br /><br />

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
            ))}

            <button onClick={() => setActiveTab("cases")}>
              ⬅ Back
            </button>
          </>
        )}
      </div>
    </div>
  );
}

export default PoliceDashboard;