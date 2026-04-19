import axios from "axios";
import { useEffect, useState } from "react";
import styles from "../styles/CitizenDashboard.module.css";
import citizenBg from "../assets/background.png";
import EvidencePanel from "../components/EvidencePanel";

/* ─────────────────────────────────────────
   Score bar — animates on mount
───────────────────────────────────────── */
function ScoreBar({ value = 0, color, label }) {
  const [width, setWidth] = useState(0);
  const pct = Math.round((value ?? 0) * 100);

  useEffect(() => {
    const t = setTimeout(() => setWidth(pct), 120);
    return () => clearTimeout(t);
  }, [pct]);

  return (
    <div style={{ marginBottom: "10px" }}>
      <div style={{
        display: "flex", justifyContent: "space-between",
        fontSize: "12px", marginBottom: "4px", color: "#475569"
      }}>
        <span style={{ fontWeight: 600 }}>{label}</span>
        <span style={{ fontWeight: 700, color }}>{pct}%</span>
      </div>
      <div style={{
        height: "10px", background: "#e2e8f0",
        borderRadius: "99px", overflow: "hidden"
      }}>
        <div style={{
          height: "100%", width: `${width}%`,
          background: color, borderRadius: "99px",
          transition: "width 0.9s cubic-bezier(0.25,1,0.5,1)"
        }} />
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────
   Hearing score row inside the history table
───────────────────────────────────────── */
function HearingRow({ h, index }) {
  const winnerColor =
    h.hearingWinner === "CITIZEN" ? "#16a34a" :
      h.hearingWinner === "OPPONENT" ? "#dc2626" :
        "#64748b";

  return (
    <tr style={{ borderBottom: "1px solid #f1f5f9" }}>
      <td style={{ padding: "10px 8px", fontWeight: 600, color: "#6366f1" }}>
        #{h.hearingNumber ?? index + 1}
      </td>
      <td style={{ padding: "10px 8px" }}>
        <ScoreBar value={h.citizenScore} color="#22c55e" label="" />
        <span style={{ fontSize: "11px", color: "#64748b" }}>
          {Math.round((h.citizenScore ?? 0) * 100)}%
        </span>
      </td>
      <td style={{ padding: "10px 8px" }}>
        <ScoreBar value={h.opponentScore} color="#ef4444" label="" />
        <span style={{ fontSize: "11px", color: "#64748b" }}>
          {Math.round((h.opponentScore ?? 0) * 100)}%
        </span>
      </td>
      <td style={{ padding: "10px 8px" }}>
        <span style={{
          padding: "3px 8px", borderRadius: "99px", fontSize: "11px",
          fontWeight: 700, background: winnerColor + "22", color: winnerColor
        }}>
          {h.hearingWinner ?? "UNDECIDED"}
        </span>
      </td>
      <td style={{ padding: "10px 8px", fontSize: "11px", color: "#64748b" }}>
        {h.contradictionFound ? "⚠️ Yes" : "✅ No"}
      </td>
      <td style={{ padding: "10px 8px", fontSize: "11px", color: "#64748b" }}>
        {h.timestamp ? new Date(h.timestamp).toLocaleDateString() : "—"}
      </td>
    </tr>
  );
}

/* ─────────────────────────────────────────
   Case Score Card — shown in "Your Cases" tab
   and in dedicated "My Scores" tab
───────────────────────────────────────── */
function CaseScoreCard({ caseId, title }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);

  const fetchScores = async () => {
    if (data) { setOpen(o => !o); return; }
    setLoading(true);
    try {
      const res = await axios.get(
        `http://localhost:5000/api/citizen/case-scores/${caseId}`,
        { withCredentials: true }
      );
      setData(res.data);
      setOpen(true);
    } catch {
      setData({ error: true });
    } finally {
      setLoading(false);
    }
  };

  const latest = data?.latestScores;
  const history = data?.scoreHistory ?? [];

  const verdictColor =
    latest?.hearingWinner === "CITIZEN" ? "#16a34a" :
      latest?.hearingWinner === "OPPONENT" ? "#dc2626" :
        "#6366f1";

  return (
    <div style={{
      marginTop: "12px",
      border: "1px solid #e2e8f0",
      borderRadius: "12px",
      overflow: "hidden"
    }}>
      {/* ── Trigger button ── */}
      <button
        onClick={fetchScores}
        style={{
          width: "100%", padding: "10px 14px",
          background: open ? "#eef2ff" : "#f8fafc",
          border: "none", cursor: "pointer",
          display: "flex", justifyContent: "space-between",
          alignItems: "center", fontWeight: 600,
          fontSize: "13px", color: "#4338ca"
        }}
      >
        <span>📊 {title || caseId} — Score Tracker</span>
        <span>{loading ? "⏳" : open ? "▲" : "▼"}</span>
      </button>

      {/* ── Expanded content ── */}
      {open && data && !data.error && (
        <div style={{ padding: "16px", background: "#fff" }}>

          {/* Latest scores */}
          {latest ? (
            <div style={{
              display: "grid", gridTemplateColumns: "1fr 1fr",
              gap: "12px", marginBottom: "20px"
            }}>
              {/* Citizen score */}
              <div style={{
                background: "#f0fdf4", border: "1px solid #bbf7d0",
                borderRadius: "10px", padding: "14px"
              }}>
                <p style={{ margin: 0, fontSize: "11px", color: "#16a34a", fontWeight: 700 }}>
                  YOUR SCORE
                </p>
                <p style={{
                  margin: "6px 0 0", fontSize: "28px",
                  fontWeight: 800, color: "#15803d"
                }}>
                  {Math.round((latest.citizenScore ?? 0) * 100)}%
                </p>
                <ScoreBar value={latest.citizenScore} color="#22c55e" label="" />
              </div>

              {/* Opponent score */}
              <div style={{
                background: "#fef2f2", border: "1px solid #fecaca",
                borderRadius: "10px", padding: "14px"
              }}>
                <p style={{ margin: 0, fontSize: "11px", color: "#dc2626", fontWeight: 700 }}>
                  OPPONENT SCORE
                </p>
                <p style={{
                  margin: "6px 0 0", fontSize: "28px",
                  fontWeight: 800, color: "#b91c1c"
                }}>
                  {Math.round((latest.opponentScore ?? 0) * 100)}%
                </p>
                <ScoreBar value={latest.opponentScore} color="#ef4444" label="" />
              </div>

              {/* Current status */}
              <div style={{
                gridColumn: "1 / -1",
                background: verdictColor + "11",
                border: `1px solid ${verdictColor}44`,
                borderRadius: "10px", padding: "12px",
                display: "flex", justifyContent: "space-between",
                alignItems: "center"
              }}>
                <div>
                  <p style={{ margin: 0, fontSize: "11px", color: "#64748b", fontWeight: 600 }}>
                    CURRENT STANDING
                  </p>
                  <p style={{
                    margin: "4px 0 0", fontSize: "16px",
                    fontWeight: 800, color: verdictColor
                  }}>
                    {latest.hearingWinner === "CITIZEN" ? "✅ You are leading" :
                      latest.hearingWinner === "OPPONENT" ? "⚠️ Opponent leading" :
                        "⚖️ Undecided — too close"}
                  </p>
                </div>
                <div style={{ textAlign: "right" }}>
                  <p style={{ margin: 0, fontSize: "11px", color: "#64748b" }}>Confidence</p>
                  <p style={{
                    margin: 0, fontSize: "18px",
                    fontWeight: 800, color: verdictColor
                  }}>
                    {Math.round((latest.confidence ?? 0) * 100)}%
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div style={{
              padding: "20px", textAlign: "center",
              color: "#94a3b8", background: "#f8fafc",
              borderRadius: "10px", marginBottom: "16px"
            }}>
              <p style={{ margin: 0, fontSize: "15px" }}>🤖 No AI analysis yet</p>
              <p style={{ margin: "6px 0 0", fontSize: "12px" }}>
                Scores appear after the judge runs AI suggestion during a hearing
              </p>
            </div>
          )}

          {/* Hearing history table */}
          {history.length > 0 && (
            <>
              <p style={{
                fontSize: "12px", fontWeight: 700,
                color: "#475569", marginBottom: "8px", textTransform: "uppercase"
              }}>
                Score History Across Hearings
              </p>
              <div style={{ overflowX: "auto" }}>
                <table style={{
                  width: "100%", borderCollapse: "collapse",
                  fontSize: "12px"
                }}>
                  <thead>
                    <tr style={{ background: "#f8fafc" }}>
                      {["Hearing", "Your Score", "Opponent", "Standing", "Contradiction", "Date"].map(h => (
                        <th key={h} style={{
                          padding: "8px", textAlign: "left",
                          fontSize: "10px", fontWeight: 700,
                          color: "#94a3b8", textTransform: "uppercase"
                        }}>
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {history.map((h, i) => (
                      <HearingRow key={i} h={h} index={i} />
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mini trend indicator */}
              {history.length >= 2 && (() => {
                const first = history[0].citizenScore ?? 0.5;
                const last = history[history.length - 1].citizenScore ?? 0.5;
                const diff = last - first;
                const improving = diff > 0.02;
                const declining = diff < -0.02;
                return (
                  <div style={{
                    marginTop: "12px", padding: "10px 14px",
                    background: improving ? "#f0fdf4" : declining ? "#fef2f2" : "#f8fafc",
                    borderRadius: "8px", fontSize: "12px",
                    color: improving ? "#15803d" : declining ? "#b91c1c" : "#64748b",
                    fontWeight: 600
                  }}>
                    {improving
                      ? `📈 Your score improved by ${Math.round(diff * 100)}% across hearings`
                      : declining
                        ? `📉 Your score dropped by ${Math.round(Math.abs(diff) * 100)}% across hearings`
                        : "➡️ Your score has been consistent across hearings"}
                  </div>
                );
              })()}
            </>
          )}
        </div>
      )}

      {open && data?.error && (
        <p style={{ padding: "12px", color: "#ef4444", fontSize: "12px" }}>
          Failed to load scores. Try again.
        </p>
      )}
    </div>
  );
}


/* ─────────────────────────────────────────
   MAIN DASHBOARD
───────────────────────────────────────── */
function CitizenDashboard() {

  const [user, setUser] = useState({ name: "" });
  const [cases, setCases] = useState([]);
  const [caseId, setCaseId] = useState("");
  const [historyCaseId, setHistoryCaseId] = useState("");
  const [selectedCaseId, setSelectedCaseId] = useState(null);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [pincode, setPincode] = useState("");

  const [predictedCaseType, setPredictedCaseType] = useState("");
  const [predictionConfidence, setPredictionConfidence] = useState(null);

  const [lawyerSuggestions, setLawyerSuggestions] = useState({});
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [activeTab, setActiveTab] = useState("register");

  /* ── Auth ── */
  useEffect(() => {
    const init = async () => {
      try {
        const me = await axios.get(
          "http://localhost:5000/api/auth/me",
          { withCredentials: true }
        );
        if (me.data.role !== "citizen") { window.location.href = "/"; return; }
        setUser({ name: me.data.name });
        loadCases();
      } catch { window.location.href = "/"; }
    };
    init();
  }, []);

  const loadCases = async () => {
    try {
      const res = await axios.get(
        "http://localhost:5000/api/citizen/my-cases",
        { withCredentials: true }
      );
      setCases(Array.isArray(res.data) ? res.data : []);
    } catch { setCases([]); }
  };

  /* ── ML predict ── */
  const predictCaseType = async () => {
    setError("");
    if (!description) { setError("Enter description first"); return; }
    try {
      const res = await axios.post(
        "http://localhost:5000/api/citizen/predict-case-type",
        { description },
        { withCredentials: true }
      );
      setPredictedCaseType(res.data.predictedType);
      setPredictionConfidence(res.data.confidence);
    } catch { setError("ML prediction failed"); }
  };

  /* ── Register case ── */
  const registerCase = async () => {
    setError(""); setSuccess("");
    if (!title || !description || !predictedCaseType) {
      setError("Fill title, description and predict case type");
      return;
    }
    try {
      await axios.post(
        "http://localhost:5000/api/citizen/register-case",
        {
          title, description, caseType: predictedCaseType, pincode,
          predictedCaseType, predictionConfidence
        },
        { withCredentials: true }
      );
      setSuccess("Case registered successfully");
      setTitle(""); setDescription(""); setPincode("");
      setPredictedCaseType(""); setPredictionConfidence(null);
      loadCases();
      setActiveTab("cases");
    } catch { setError("Failed to register case"); }
  };

  /* ── Lawyers ── */
  const loadLawyerSuggestions = async (caseId) => {
    if (lawyerSuggestions[caseId]) return;
    const res = await axios.get(
      `http://localhost:5000/api/citizen/suggest-lawyers/${caseId}`,
      { withCredentials: true }
    );
    setLawyerSuggestions(prev => ({ ...prev, [caseId]: res.data || [] }));
  };

  const sendLawyerRequest = async (lawyerId, caseId) => {
    await axios.post(
      "http://localhost:5000/api/citizen/send-lawyer-request",
      { lawyerId, caseId },
      { withCredentials: true }
    );
    alert("Request sent");
  };

  /* ── Enter court ── */
  const enterCourt = async () => {
    try {
      await axios.post(
        "http://localhost:5000/api/citizen/enter-case",
        { caseId },
        { withCredentials: true }
      );
      sessionStorage.setItem("role", "citizen");
      window.location.href = `/courtroom/${caseId}`;
    } catch (err) { setError(err.response?.data?.msg || "Unauthorized or closed"); }
  };

  /* ── Hearing history ── */
  const viewHearingHistory = async () => {
    setError("");
    if (!historyCaseId) { setError("Enter Case ID"); return; }
    try {
      await axios.post(
        "http://localhost:5000/api/citizen/verify-case",
        { caseId: historyCaseId },
        { withCredentials: true }
      );
      window.location.href = `/hearings/${historyCaseId}`;
    } catch (err) { setError(err.response?.data?.msg || "Failed to verify case"); }
  };

  /* ── Render ── */
  return (
    <div
      className={styles.citizenDashboard}
      style={{ backgroundImage: `url(${citizenBg})` }}
    >

      {/* NAVBAR */}
      <div className={styles.citizenNavbar}>
        <h2>Citizen</h2>
        <span className={styles.welcomeText}>Welcome, <b>{user.name}</b></span>
        <div className={styles.navLinks}>
          {[
            ["register", "Register Case"],
            ["enter", "Enter Courtroom"],
            ["scores", "📊 My Scores"],        // ← NEW TAB
            ["history", "Hearing History"],
            ["cases", "Your Cases"],
          ].map(([tab, label]) => (
            <span
              key={tab}
              className={activeTab === tab ? styles.active : ""}
              onClick={() => setActiveTab(tab)}
            >
              {label}
            </span>
          ))}
        </div>
        <button
          className={styles.logoutBtn}
          onClick={async () => {
            await axios.post("http://localhost:5000/api/auth/logout", {}, { withCredentials: true });
            window.location.href = "/";
          }}
        >
          Logout
        </button>
      </div>

      {/* CONTENT */}
      <div className={styles.dashboardContainer}>

        {/* ── HEARING HISTORY ── */}
        {activeTab === "history" && (
          <div className={styles.tabContent}>
            <h3>View Hearing History</h3>
            <input value={historyCaseId} onChange={e => setHistoryCaseId(e.target.value)} placeholder="Enter Case ID" />
            <button onClick={viewHearingHistory}>View History</button>
            {error && <p className={styles.error}>{error}</p>}
          </div>
        )}

        {/* ── ENTER COURT ── */}
        {activeTab === "enter" && (
          <div className={styles.tabContent}>
            <h3>Enter Courtroom</h3>
            <input value={caseId} onChange={e => setCaseId(e.target.value)} placeholder="Enter Case ID" />
            <button onClick={enterCourt}>Enter</button>
            {error && <p className={styles.error}>{error}</p>}
          </div>
        )}

        {/* ── REGISTER CASE ── */}
        {activeTab === "register" && (
          <div className={styles.tabContent}>
            <h3>Register New Case</h3>
            <input placeholder="Title" value={title} onChange={e => setTitle(e.target.value)} />
            <textarea rows={4} value={description} onChange={e => setDescription(e.target.value)} placeholder="Case description..." />
            <button style={{ marginTop: "10px" }} onClick={predictCaseType}>
              🔍 Predict Case Type
            </button>
            {predictedCaseType && (
              <div style={{ marginTop: "15px" }}>
                <label><b>Case Type (AI Detected)</b></label>
                <input value={predictedCaseType} readOnly style={{ background: "#f1f5f9" }} />
                <p><b>Confidence:</b> {(predictionConfidence * 100).toFixed(2)}%</p>
              </div>
            )}
            <input placeholder="Pincode" value={pincode} onChange={e => setPincode(e.target.value)} />
            <button className={styles.secondary} onClick={registerCase}>Submit Case</button>
            {success && <p className={styles.success}>{success}</p>}
            {error && <p className={styles.error}>{error}</p>}
          </div>
        )}

        {/* ══════════════════════════════════════════════
            ✅ NEW TAB — MY SCORES
            Shows running score tracker for every case
        ══════════════════════════════════════════════ */}
        {activeTab === "scores" && (
          <div className={styles.tabContent}>
            <h3>📊 My Case Scores</h3>
            <p style={{ color: "#64748b", fontSize: "13px", marginBottom: "16px" }}>
              AI credibility scores update after each hearing when the judge
              runs the AI analysis. Scores carry forward across hearings.
            </p>

            {cases.length === 0 ? (
              <p className={styles.emptyState}>No cases registered yet.</p>
            ) : (
              cases.map(c => (
                <CaseScoreCard
                  key={c.caseId}
                  caseId={c.caseId}
                  title={c.title}
                />
              ))
            )}
          </div>
        )}

        {/* ── CASE LIST ── */}
        {activeTab === "cases" && (
          <div className={styles.tabContent}>
            <h3>Your Cases</h3>

            {cases.length === 0 ? (
              <p className={styles.emptyState}>No cases registered yet.</p>

            ) : selectedCaseId ? (
              <div>
                <button onClick={() => setSelectedCaseId(null)} style={{ marginBottom: "10px" }}>
                  ← Back to Cases
                </button>
                <EvidencePanel caseId={selectedCaseId} role="citizen" />
              </div>

            ) : (
              cases.map(c => (
                <div key={c.caseId} className={styles.caseCard}>

                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span className={styles.caseId}>{c.caseId}</span>
                    <button
                      onClick={() => setSelectedCaseId(c.caseId)}
                      style={{ padding: "4px 8px", fontSize: "11px", background: "#e2e8f0", color: "#1e293b", border: "none", borderRadius: "4px", cursor: "pointer" }}
                    >
                      📂 Evidence
                    </button>
                  </div>

                  <h4 className={styles.caseTitle}>{c.title}</h4>
                  <p className={styles.caseDetails}>
                    Type: {c.caseType} | Status:{" "}
                    <span className={styles.caseStatus}>{c.status}</span>
                  </p>

                  {c.predictedCaseType && (
                    <p>
                      <b>AI Prediction:</b> {c.predictedCaseType}
                      ({(c.predictionConfidence * 100).toFixed(1)}%)
                    </p>
                  )}

                  {/* ✅ Inline score preview on each case card */}
                  <CaseScoreCard caseId={c.caseId} title="View Score Tracker" />

                  {!c.lawyerId && (
                    <div className={styles.caseActions}>
                      <button onClick={() => loadLawyerSuggestions(c.caseId)}>
                        👨‍⚖️ Suggest Lawyers
                      </button>
                    </div>
                  )}

                  {lawyerSuggestions[c.caseId]?.map(l => (
                    <div key={l._id} className={styles.lawyerCard}>
                      <div className={styles.lawyerInfo}>
                        <div className={styles.lawyerAvatar}>{l.name.charAt(0).toUpperCase()}</div>
                        <div className={styles.lawyerDetails}>
                          <h4>{l.name}</h4>
                          <p>Specialty: {l.specialty || "General Law"}</p>
                        </div>
                      </div>
                      <button onClick={() => sendLawyerRequest(l._id, c.caseId)}>
                        Send Request
                      </button>
                    </div>
                  ))}
                </div>
              ))
            )}
          </div>
        )}

      </div>
    </div>
  );
}

export default CitizenDashboard;