import { useEffect, useState } from "react";
import MLOutput from "../components/MLOutput";

/* ─────────────────────────────────────────────
   MLOutputPage
   Route: /ml-output/:caseId
   Reads ml_output from localStorage and renders
   the full ML dashboard.
───────────────────────────────────────────── */
export default function MLOutputPage() {
  const caseId = window.location.pathname.split("/")[2] || "";
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    try {
      const raw = localStorage.getItem(`ml_output_${caseId}`);
      if (!raw) {
        setError("No AI analysis found. Please generate it from the courtroom first.");
        return;
      }
      const parsed = JSON.parse(raw);
      setData(parsed);
    } catch {
      setError("Failed to load AI analysis. The data may be corrupted.");
    }
  }, [caseId]);

  return (
    <div style={{ minHeight: "100vh", background: "#020617", color: "#e2e8f0" }}>

      {/* ── Top navigation bar ── */}
      <nav style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        padding: "14px 28px",
        background: "rgba(2,6,23,0.95)",
        borderBottom: "1px solid rgba(99,102,241,0.2)",
        backdropFilter: "blur(12px)",
        position: "sticky",
        top: 0,
        zIndex: 100,
      }}>
        {/* Left: brand + case badge */}
        <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
          <div style={{
            fontSize: "1.05rem",
            fontWeight: 800,
            letterSpacing: "-0.01em",
            color: "#c7d2fe",
          }}>
            🏛️ DIGITAL COURT
          </div>

          {caseId && (
            <div style={{
              padding: "3px 12px",
              background: "rgba(99,102,241,0.15)",
              border: "1px solid rgba(99,102,241,0.3)",
              borderRadius: "999px",
              fontSize: "0.75rem",
              color: "#a5b4fc",
              fontWeight: 600,
            }}>
              Case #{caseId}
            </div>
          )}
        </div>

        {/* Right: navigation buttons */}
        <div style={{ display: "flex", gap: "10px" }}>
          <button
            onClick={() => { window.close(); }}
            style={navBtn()}
          >
            ✕ Close Tab
          </button>
          <button
            onClick={() => { window.location.href = `/hearings/${caseId}`; }}
            style={navBtn("#0f172a", "#0f766e")}
          >
            📜 Hearing History
          </button>
        </div>
      </nav>

      {/* ── Main content ── */}
      {error ? (
        <EmptyState message={error} caseId={caseId} />
      ) : data ? (
        <MLOutput data={data} />
      ) : (
        <LoadingState />
      )}
    </div>
  );
}

/* ── Helper: nav button style factory ── */
function navBtn() {
  return {
    background: "transparent",
    color: "#94a3b8",
    padding: "8px 16px",
    border: "1px solid rgba(148,163,184,0.2)",
    borderRadius: "8px",
    cursor: "pointer",
    fontSize: "0.8rem",
    fontWeight: 600,
    transition: "all 0.2s",
    outline: "none",
  };
}

/* ── Loading skeleton ── */
function LoadingState() {
  return (
    <div style={{
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center",
      height: "60vh",
      gap: "16px",
    }}>
      <div style={{
        width: "48px",
        height: "48px",
        borderRadius: "50%",
        border: "3px solid rgba(99,102,241,0.15)",
        borderTop: "3px solid #6366f1",
        animation: "spin 0.8s linear infinite",
      }} />
      <p style={{ color: "#475569", fontSize: "0.9rem", margin: 0 }}>
        Loading AI analysis…
      </p>
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}

/* ── Empty / error state ── */
function EmptyState({ message, caseId }) {
  return (
    <div style={{
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center",
      height: "65vh",
      gap: "16px",
      padding: "24px",
      textAlign: "center",
    }}>
      <span style={{ fontSize: "3.5rem", opacity: 0.4 }}>🤖</span>
      <p style={{ color: "#64748b", fontSize: "1rem", maxWidth: "400px", margin: 0 }}>
        {message}
      </p>
      <button
        onClick={() => { window.close(); }}
        style={{
          marginTop: "8px",
          background: "linear-gradient(135deg,#6366f1,#818cf8)",
          color: "white",
          padding: "10px 24px",
          border: "none",
          borderRadius: "8px",
          cursor: "pointer",
          fontWeight: 700,
          fontSize: "0.85rem",
        }}
      >
        ✕ Close Tab
      </button>
    </div>
  );
}
