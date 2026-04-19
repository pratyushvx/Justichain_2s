from flask import Flask, request, jsonify
from _init.n import generate_ai_analysis
from Judge_Decision.judge_system import JudgeSystem
from case_classifier.predict_model import CaseTypePredictor  # ✅ FIX ADDED
import json
import os

app = Flask(__name__)

judge_system = JudgeSystem()

# ✅ FIX: Initialize case predictor
case_predictor = CaseTypePredictor()

PREDICTIONS_FILE = os.path.join(os.path.dirname(__file__), "predictions.json")


def save_prediction(case_id, result):
    """Append the prediction result to predictions.json."""
    records = []

    if os.path.exists(PREDICTIONS_FILE):
        try:
            with open(PREDICTIONS_FILE, "r") as f:
                records = json.load(f)
        except Exception:
            records = []

    records.append({"case_id": case_id, "result": result})

    with open(PREDICTIONS_FILE, "w") as f:
        json.dump(records, f, indent=2)

    print(f"✅ Prediction saved to {PREDICTIONS_FILE}")


@app.route("/")
def home():
    print("✔ Home route called")
    return jsonify({
        "status": "ML server running",
        "service": "AI Judicial Assistant"
    })


@app.route("/predict_case_type", methods=["POST"])
def predict_case_type():

    print("\n========== /predict_case_type called ==========")

    data = request.json
    print("Incoming data:", data)

    if not data or "text" not in data:
        print("❌ Missing text field")
        return jsonify({"error": "text field required"}), 400

    text = data["text"]
    print("Text received:", text)

    result = case_predictor.predict(text)

    print("Prediction result:", result)

    return jsonify({
        "predictedType": result.get("case_type", "UNKNOWN"),
        "confidence": result.get("confidence", 0)
    })


@app.route("/predict", methods=["POST"])
def predict_verdict():

    try:

        print("\n================ NEW /predict REQUEST ================")

        data = request.json
        print("Incoming payload:")
        print(data)

        messages     = data.get("messages", [])
        evidence     = data.get("evidence", [])
        hearings     = data.get("hearings", [])
        admin_review = data.get("adminReview", {})
        previous_ai  = data.get("previousAIAnalysis", None)

        # ---------------------------
        # FIX 1: Use caseId from payload – prevent duplicate creation
        # ---------------------------
        case_id = data.get("caseId") or ("temp_" + str(abs(hash(str(sorted(data.keys())))) % 100000))
        print(f"Using case_id: {case_id}")

        # ---------------------------
        # EXTRACT STATEMENTS
        # ---------------------------
        citizen_stmt = opponent_stmt = lawyer_stmt = police_report = ""

        for msg in messages:
            sender = msg.get("sender", msg.get("from", "")).lower()
            text   = msg.get("text", "")

            if sender == "citizen":
                citizen_stmt = text
            elif sender == "opponent":
                opponent_stmt = text
            elif sender == "lawyer":
                lawyer_stmt = text
            elif sender == "police":
                police_report = text

        # FIX 2: Safe fallback when opponent hasn't spoken yet
        if not opponent_stmt.strip():
            opponent_stmt = "No statement provided by opponent."
            print("⚠️  Opponent statement missing – using placeholder")

        # ---------------------------
        # BUILD CASE SUMMARY
        # ---------------------------
        hearing_number = len(data.get("hearings", [])) + 1  # 1-indexed current hearing

        summary = {
            "citizen_text":  citizen_stmt,
            "opponent_text": opponent_stmt,
            "lawyer_text":   lawyer_stmt,
            "police_text":   police_report,
            "evidence":      evidence,           # raw list with verified flag
            "hearings":      hearings,
            "adminReview":   admin_review,
            "hearingNumber": hearing_number      # passed to scoring engine for damping
        }

        print(f"\nCase summary built (hearing #{hearing_number}):", summary)

        # ---------------------------
        # PROCESS EVIDENCE
        # ---------------------------
        evidence_list = [{
            "type":        ev.get("type", "other"),
            "description": ev.get("description", ""),
            "verified":    ev.get("verified", False),
            "submitter":   ev.get("submitter", "unknown")
        } for ev in evidence]

        # ---------------------------
        # FIX 3: Guard against duplicate case creation
        # ---------------------------
        existing_cases = getattr(judge_system, "cases", {})
        if case_id not in existing_cases:
            judge_system.start_case(case_id, "GENERAL")
            print(f"✅ Case {case_id} started")
        else:
            print(f"ℹ️  Case {case_id} already exists – skipping start_case")

        hearing_data = {
            "citizen_statement":  citizen_stmt,
            "opponent_statement": opponent_stmt,
            "lawyer_statement":   lawyer_stmt,
            "police_report":      police_report,
            "new_evidence":       evidence_list
        }

        judge_result = judge_system.process_hearing(case_id, hearing_data)

        # ---------------------------
        # AI ANALYSIS
        # ---------------------------
        print("\n➡ Calling generate_ai_analysis ...")

        previous_ml_analyses = data.get("previousMlAnalyses", [])

        ai_result = generate_ai_analysis(
            summary,
            previous_ml_analyses
        ) or {}

        # ---------------------------
        # BUILD RESPONSE
        # Flask returns deltas + AI analysis only.
        # Node.js is the single source of truth for final verdict.
        # ---------------------------
        cred   = ai_result.get("credibility_scores", {})
        deltas = ai_result.get("delta_scores", {})
        finals = ai_result.get("final_scores", {})   # indicative only

        result = {
            "case_summary": summary,

            # Contradiction matrix
            "contradiction_analysis": {
                "detected": any(ai_result.get("contradictions", {}).values()),
                "details":  ai_result.get("contradictions", {})
            },

            # Credibility from Gemini (informational)
            "credibility_scores": {
                "citizen":  cred.get("citizen",  0.50),
                "opponent": cred.get("opponent", 0.50),
                "lawyer":   cred.get("lawyer",   0.50),
                "police":   cred.get("police",   0.50)
            },

            # ✅ DELTAS — Node.js reads these
            "delta_scores": {
                "citizen":  deltas.get("citizen",  0),
                "opponent": deltas.get("opponent", 0)
            },

            # Indicative scores (for ML dashboard visuals only)
            "final_scores": {
                "citizen":  finals.get("citizen",  0.5),
                "opponent": finals.get("opponent", 0.5)
            },

            # NOTE: decision_fusion is intentionally omitted here.
            # Node.js computes the authoritative verdict using the
            # thresholds: >=0.85 WIN, <=0.30 LOSS, else NEXT_HEARING
            "decision_fusion": {
                "winner":     "DETERMINED_BY_NODE",
                "confidence": ai_result.get("confidence", 0)
            },

            # Explainable score breakdown
            "score_breakdown": ai_result.get("score_breakdown", []),
            "verdict_statement": ai_result.get(
    "mlAnalysisRecord", {}
).get("verdictStatement", ""),


            # Full raw AI output
            "ai_suggestion": ai_result
        }

        print("\n✅ FINAL RESPONSE:")
        print(result)

        # Save result
        save_prediction(case_id, result)

        return jsonify(result)

    except Exception as e:

        print("\n❌ ERROR OCCURRED:")
        print(e)

        return jsonify({"error": str(e)}), 500


if __name__ == "__main__":

    print("🚀 ML Server Started on http://localhost:8000")

    app.run(
        host="0.0.0.0",
        port=8000,
        debug=True
    )