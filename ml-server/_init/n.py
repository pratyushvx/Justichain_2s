import google.generativeai as genai
import json
import re

genai.configure(api_key="AIzaSyB53DHKVmN2y58JPvYOtGSPNNjXb-p9qMg")
model = genai.GenerativeModel("gemini-2.5-flash")


# ============================================================
# 🧠 STEP 1: AI REASONING — Gemini analyses ONLY, no verdict
# ============================================================
def get_ai_reasoning(case_summary, previous_ml_analyses=None):
    evidence            = case_summary.get("evidence", [])
    verified_evidence   = [e for e in evidence if e.get("verified") is True]
    unverified_evidence = [e for e in evidence if e.get("verified") is not True]
    hearing_number      = case_summary.get("hearingNumber", 1)

    # ── Build previous hearing context ──────────────────────────────
    previous_context = ""
    if previous_ml_analyses and len(previous_ml_analyses) > 0:
        previous_context = "\n=========================================\n"
        previous_context += "PREVIOUS HEARING SCORES (for reference only):\n"
        previous_context += "=========================================\n"
        for past in previous_ml_analyses:
            h_num   = past.get("hearingNumber", "?")
            c_cred  = past.get("aiCitizenCredibility", 0.50)
            o_cred  = past.get("aiOpponentCredibility", 0.50)
            ev_str  = past.get("aiEvidenceScore", 0.50)
            winner  = past.get("winner", "UNDECIDED")
            explanation = past.get("explanation", "")
            previous_context += (
                f"\nHearing #{h_num}:\n"
                f"  Citizen Credibility  : {c_cred}\n"
                f"  Opponent Credibility : {o_cred}\n"
                f"  Evidence Strength    : {ev_str}\n"
                f"  Hearing Winner       : {winner}\n"
                f"  Explanation          : {explanation}\n"
            )
        previous_context += (
            "\nUse history to detect PATTERN CHANGES.\n"
            "Score THIS hearing independently based only on THIS hearing's statements.\n"
        )

    # ── FIXED PROMPT: clearer contradiction rules, wider score range ─
    prompt = f"""
You are a neutral Legal Analysis AI for a judicial system.
Analyze the statements and evidence from THIS hearing only.
You do NOT decide the final winner — a rule engine does that.

=========================================
OUTPUT RULES (MUST FOLLOW):
=========================================
1. Return ONLY raw JSON. No prose, no markdown, no code fences, no explanation outside JSON.
2. All numeric credibility/evidence scores MUST be floats between 0.30 and 0.85.
   - Use 0.50 ONLY when a party has ZERO statements AND ZERO evidence.
   - Otherwise spread scores meaningfully — do NOT cluster everything near 0.50.
   - Strong verified evidence → 0.70–0.85. Weak/unverified → 0.30–0.45. Mixed → 0.46–0.69.
3. Contradiction flags are BOOLEAN: true or false. Use the nested format exactly as shown.
4. Contradiction detection guidelines:
   - citizen_vs_opponent : citizen and opponent make OPPOSING factual claims about the same event/object.
   - citizen_vs_lawyer   : citizen's own words conflict with what their lawyer argues.
   - citizen_vs_police   : citizen's claim is directly denied or countered by a police report.
   - lawyer_vs_opponent  : lawyer's argument directly challenges opponent's stated facts.
   - lawyer_vs_police    : lawyer's claim conflicts with police findings.
   - opponent_vs_police  : opponent's claim is directly denied or countered by police.
   - citizen_internal    : citizen contradicts themselves across multiple statements.
   - opponent_internal   : opponent contradicts themselves across multiple statements.
   - lawyer_internal     : lawyer contradicts themselves across multiple statements.
   - police_internal     : police contradicts themselves across multiple statements.
   ⚠ Be LIBERAL in detecting contradictions. If two parties make OPPOSING claims about
     the SAME fact (ownership, boundary, date, event), mark it as true.
     Silence or non-response is NOT a contradiction.
5. Lawyer statements ALWAYS support the citizen side.
6. Police is authoritative ONLY when their evidence is verified.
7. VERIFIED evidence significantly boosts the submitting party's evidence score.
8. UNVERIFIED evidence slightly lowers the submitting party's evidence score.

=========================================
CURRENT HEARING: #{hearing_number}
=========================================
{previous_context}

STATEMENTS THIS HEARING:
{json.dumps(case_summary.get("messages", []), indent=2)}

-----------------------------------------
VERIFIED EVIDENCE ({len(verified_evidence)} items):
{json.dumps(verified_evidence, indent=2)}

UNVERIFIED EVIDENCE ({len(unverified_evidence)} items):
{json.dumps(unverified_evidence, indent=2)}
-----------------------------------------

=========================================
SCORING SCALE — credibility & evidence scores:
=========================================
0.30–0.39 : Severely unreliable, caught lying, or heavily contradicted
0.40–0.44 : Highly inconsistent, implausible, or self-contradicting
0.45–0.49 : Weak, vague, unsupported claims
0.50–0.54 : Neutral — no strong signal either way
0.55–0.59 : Moderately consistent or supported
0.60–0.64 : Well-supported with corroborating context
0.65–0.75 : Strongly supported by verified evidence
0.76–0.85 : Exceptional — multiple independently verified items that directly prove claim

Evidence score rules (per party):
  - ALL evidence verified      → 0.70–0.85
  - Mixed verified/unverified  → 0.52–0.69
  - ALL evidence unverified    → 0.35–0.48
  - No evidence submitted      → exactly 0.50

IMPORTANT: Do NOT give all parties the same score. The scores must reflect real
differences between parties based on what was said and what evidence was submitted.

=========================================
REQUIRED JSON SCHEMA — copy structure exactly:
=========================================
{{
  "statement_scores": [
    {{
      "sender": "<citizen|opponent|lawyer|police>",
      "text": "<statement text, max 120 chars, truncate with ...>",
      "credibility": <float 0.30–0.85>
    }}
  ],
  "contradictions": {{
    "citizen_vs_opponent":  {{ "exists": <true|false> }},
    "citizen_vs_lawyer":    {{ "exists": <true|false> }},
    "citizen_vs_police":    {{ "exists": <true|false> }},
    "lawyer_vs_opponent":   {{ "exists": <true|false> }},
    "lawyer_vs_police":     {{ "exists": <true|false> }},
    "opponent_vs_police":   {{ "exists": <true|false> }},
    "citizen_internal":     {{ "exists": <true|false> }},
    "opponent_internal":    {{ "exists": <true|false> }},
    "lawyer_internal":      {{ "exists": <true|false> }},
    "police_internal":      {{ "exists": <true|false> }}
  }},
  "credibility": {{
    "citizen":  <float 0.30–0.85>,
    "opponent": <float 0.30–0.85>,
    "lawyer":   <float 0.30–0.85>,
    "police":   <float 0.30–0.85>
  }},
  "evidenceAnalysis": {{
    "citizen":  <float 0.30–0.85>,
    "opponent": <float 0.30–0.85>,
    "lawyer":   <float 0.30–0.85>,
    "police":   <float 0.30–0.85>
  }},
  "reasoning": {{
    "citizen":       "<one sentence: why this credibility score>",
    "opponent":      "<one sentence: why this credibility score>",
    "lawyer":        "<one sentence: why this credibility score>",
    "police":        "<one sentence: why this credibility score>",
    "evidence_note": "<one sentence: overall evidence quality this hearing>",
    "pattern_note":  "<one sentence: how this hearing compares to previous ones, or First hearing if none>"
  }},
  "verdict_statement": "<2-3 sentence formal legal summary. State which party has stronger credibility, why, and what the evidence shows. Do NOT use I recommend or I suggest. Write as a neutral court observation.>"
}}
"""

    response = model.generate_content(prompt)

    try:
        text = response.text.strip()
        if "```" in text:
            text = re.sub(r"```json|```", "", text).strip()
        match = re.search(r"\{.*\}", text, re.DOTALL)
        if match:
            text = match.group(0)

        parsed = json.loads(text)

        # ── Clamp scores to [0.30, 0.85] ───────────────────────────
        for section in ("credibility", "evidenceAnalysis"):
            for party in parsed.get(section, {}):
                raw = parsed[section][party]
                parsed[section][party] = round(max(0.30, min(0.85, float(raw))), 2)

        for stmt in parsed.get("statement_scores", []):
            if "credibility" in stmt:
                stmt["credibility"] = round(max(0.30, min(0.85, float(stmt["credibility"]))), 2)

        # ── Warn if scores are suspiciously flat (all near 0.50) ───
        cred_vals = list(parsed.get("credibility", {}).values())
        if cred_vals and max(cred_vals) - min(cred_vals) < 0.05:
            print("⚠ WARNING: AI returned flat credibility scores — all near same value.")

        return parsed

    except Exception as e:
        print("AI Parse Error:", e)
        return _fallback_ai_response()


def _fallback_ai_response():
    return {
        "statement_scores": [],
        "contradictions": {
            "citizen_vs_opponent": {"exists": False},
            "citizen_vs_lawyer":   {"exists": False},
            "citizen_vs_police":   {"exists": False},
            "lawyer_vs_opponent":  {"exists": False},
            "lawyer_vs_police":    {"exists": False},
            "opponent_vs_police":  {"exists": False},
            "citizen_internal":    {"exists": False},
            "opponent_internal":   {"exists": False},
            "lawyer_internal":     {"exists": False},
            "police_internal":     {"exists": False}
        },
        "credibility": {
            "citizen": 0.50, "opponent": 0.50,
            "lawyer":  0.50, "police":   0.50
        },
        "evidenceAnalysis": {
            "citizen": 0.50, "opponent": 0.50,
            "lawyer":  0.50, "police":   0.50
        },
        "reasoning": {
            "citizen":      "Fallback – AI parse failed.",
            "opponent":     "Fallback – AI parse failed.",
            "lawyer":       "Fallback – AI parse failed.",
            "police":       "Fallback – AI parse failed.",
            "evidence_note":"AI output could not be parsed.",
            "pattern_note": "AI output could not be parsed."
        }
    }


# ============================================================
# ⚖️ STEP 2: RULE-BASED SCORING ENGINE
# ============================================================
def apply_scoring(ai, hearing_number=1, evidence_list=None, previous_ml_analyses=None):

    contradictions_raw = ai.get("contradictions", {})
    cred               = ai.get("credibility", {})
    ev                 = ai.get("evidenceAnalysis", {})

    def get_contradiction(key):
        val = contradictions_raw.get(key, False)
        if isinstance(val, dict):
            return val.get("exists", False)
        return bool(val)

    citizenDelta  = 0.0
    opponentDelta = 0.0
    logs          = []

    # ── DAMPING FACTOR ────────────────────────────────────────────────
    damping_map = {1: 0.60, 2: 0.75, 3: 0.90}   # slightly higher so scores actually move
    damping = damping_map.get(hearing_number, 1.0)
    logs.append(f"Hearing #{hearing_number} – damping {int(damping*100)}% applied")

    # ── PREVIOUS HEARING TREND BONUS ─────────────────────────────────
    if previous_ml_analyses and len(previous_ml_analyses) >= 2:
        recent = previous_ml_analyses[-2:]
        citizen_winning_trend = all(
            p.get("aiCitizenCredibility", 0.5) > p.get("aiOpponentCredibility", 0.5)
            for p in recent
        )
        opponent_winning_trend = all(
            p.get("aiOpponentCredibility", 0.5) > p.get("aiCitizenCredibility", 0.5)
            for p in recent
        )
        if citizen_winning_trend:
            citizenDelta += 0.05
            logs.append("Citizen consistent credibility trend → +0.05 continuity bonus")
        elif opponent_winning_trend:
            opponentDelta += 0.05
            logs.append("Opponent consistent credibility trend → +0.05 continuity bonus")

    # ── A. CONTRADICTION RULES ────────────────────────────────────────

    if get_contradiction("citizen_vs_lawyer"):
        citizenDelta -= 0.30
        logs.append("Citizen contradicts own lawyer → -0.30")

    if get_contradiction("citizen_internal"):
        citizenDelta -= 0.25
        logs.append("Citizen self-contradicts → -0.25")

    if get_contradiction("opponent_internal"):
        opponentDelta -= 0.25
        logs.append("Opponent self-contradicts → -0.25")

    if get_contradiction("citizen_vs_opponent"):
        if cred.get("citizen", 0.5) > cred.get("opponent", 0.5):
            citizenDelta  += 0.40
            opponentDelta -= 0.40
            logs.append("Citizen wins head-on contradiction → Citizen +0.40 / Opponent -0.40")
        else:
            citizenDelta  -= 0.40
            opponentDelta += 0.40
            logs.append("Opponent wins head-on contradiction → Opponent +0.40 / Citizen -0.40")

    if get_contradiction("lawyer_vs_opponent"):
        citizenDelta += 0.20
        logs.append("Lawyer contradicts opponent → Citizen +0.20")

    if get_contradiction("citizen_vs_police"):
        citizenDelta -= 0.50
        logs.append("Police report contradicts citizen → Citizen -0.50")

    if get_contradiction("opponent_vs_police"):
        opponentDelta -= 0.50
        logs.append("Police report contradicts opponent → Opponent -0.50")

    if get_contradiction("lawyer_vs_police"):
        citizenDelta -= 0.20
        logs.append("Police contradicts lawyer → Citizen -0.20")

    # ── B. CREDIBILITY DIFFERENTIAL BONUS ────────────────────────────
    # NEW: Even without contradictions, a clear credibility gap gives a bonus
    c_cred = cred.get("citizen", 0.5)
    o_cred = cred.get("opponent", 0.5)
    cred_diff = c_cred - o_cred

    if cred_diff >= 0.15:
        citizenDelta += 0.20
        logs.append(f"Citizen credibility significantly higher ({c_cred:.2f} vs {o_cred:.2f}) → +0.20")
    elif cred_diff >= 0.08:
        citizenDelta += 0.10
        logs.append(f"Citizen credibility moderately higher ({c_cred:.2f} vs {o_cred:.2f}) → +0.10")
    elif cred_diff <= -0.15:
        opponentDelta += 0.20
        logs.append(f"Opponent credibility significantly higher ({o_cred:.2f} vs {c_cred:.2f}) → +0.20")
    elif cred_diff <= -0.08:
        opponentDelta += 0.10
        logs.append(f"Opponent credibility moderately higher ({o_cred:.2f} vs {c_cred:.2f}) → +0.10")
    else:
        logs.append(f"Credibility near-equal ({c_cred:.2f} vs {o_cred:.2f}) → no bonus")

    # ── C. EVIDENCE SCORING ───────────────────────────────────────────
    verified_by_party   = {}
    unverified_by_party = {}

    for item in (evidence_list or []):
        submitter   = item.get("submitter", "unknown").lower()
        is_verified = item.get("verified", False)
        verified_by_party.setdefault(submitter, 0)
        unverified_by_party.setdefault(submitter, 0)
        if is_verified:
            verified_by_party[submitter] += 1
        else:
            unverified_by_party[submitter] += 1

    def evidence_delta(party, ai_score):
        v     = verified_by_party.get(party, 0)
        u     = unverified_by_party.get(party, 0)
        total = v + u

        if total > 0:
            if v > 0 and u == 0:
                delta = 0.35
                logs.append(f"{party.capitalize()}: all {v} evidence VERIFIED → +{delta}")
                return delta
            elif v > 0:
                delta = 0.15
                logs.append(f"{party.capitalize()}: {v} verified / {u} unverified → +{delta}")
                return delta
            else:
                delta = -0.30
                logs.append(f"{party.capitalize()}: all {u} evidence UNVERIFIED → {delta}")
                return delta
        else:
            # ── FIXED: use a lower threshold so AI score actually fires ──
            if ai_score >= 0.60:       # was > 0.70 before — too high, never triggered
                delta = 0.25
                logs.append(f"{party.capitalize()} AI evidence {ai_score:.2f} (high) → +{delta}")
                return delta
            elif ai_score >= 0.50:
                delta = 0.10
                logs.append(f"{party.capitalize()} AI evidence {ai_score:.2f} (moderate) → +{delta}")
                return delta
            elif ai_score < 0.45:
                delta = -0.20
                logs.append(f"{party.capitalize()} AI evidence {ai_score:.2f} (weak) → {delta}")
                return delta
            else:
                logs.append(f"{party.capitalize()} AI evidence {ai_score:.2f} → neutral 0.0")
                return 0.0

    citizenDelta  += evidence_delta("citizen",  ev.get("citizen",  0.5))
    opponentDelta += evidence_delta("opponent", ev.get("opponent", 0.5))
    citizenDelta  += evidence_delta("lawyer",   ev.get("lawyer",   0.5))

    # Police evidence
    p_v     = verified_by_party.get("police", 0)
    p_u     = unverified_by_party.get("police", 0)
    p_total = p_v + p_u
    police_score = ev.get("police", 0.5)

    if p_total > 0:
        if p_v > 0:
            if get_contradiction("opponent_vs_police"):
                citizenDelta  += 0.20
                opponentDelta -= 0.20
                logs.append("Police verified + contradicts opponent → Citizen +0.20 / Opponent -0.20")
            elif get_contradiction("citizen_vs_police"):
                citizenDelta  -= 0.20
                opponentDelta += 0.20
                logs.append("Police verified + contradicts citizen → Opponent +0.20 / Citizen -0.20")
            else:
                citizenDelta += 0.10
                logs.append("Police verified, no direct contradiction → Citizen +0.10")
        else:
            logs.append("Police evidence unverified → no authority impact")
    elif police_score >= 0.60:    # lowered from 0.68
        if get_contradiction("opponent_vs_police"):
            citizenDelta  += 0.20
            opponentDelta -= 0.20
            logs.append(f"Police AI {police_score:.2f} + contradicts opponent → Citizen +0.20 / Opponent -0.20")
        elif get_contradiction("citizen_vs_police"):
            citizenDelta  -= 0.20
            opponentDelta += 0.20
            logs.append(f"Police AI {police_score:.2f} + contradicts citizen → Opponent +0.20 / Citizen -0.20")
        else:
            citizenDelta += 0.10
            logs.append(f"Police AI {police_score:.2f}, no contradiction → Citizen +0.10")

    # ── D. APPLY DAMPING ──────────────────────────────────────────────
    citizenDelta  = round(citizenDelta  * damping, 3)
    opponentDelta = round(opponentDelta * damping, 3)
    logs.append(f"After damping ×{damping:.2f} → Citizen Δ={citizenDelta:+.3f} / Opponent Δ={opponentDelta:+.3f}")

    # ── E. COMPUTE RUNNING SCORES ─────────────────────────────────────
    if previous_ml_analyses and len(previous_ml_analyses) > 0:
        last = previous_ml_analyses[-1]
        prev_citizen_score  = last.get("citizenCredibility",  0.5)
        prev_opponent_score = last.get("opponentCredibility", 0.5)
        logs.append(
            f"Previous running scores → Citizen: {prev_citizen_score:.3f} / "
            f"Opponent: {prev_opponent_score:.3f}"
        )
    else:
        prev_citizen_score  = 0.5
        prev_opponent_score = 0.5
        logs.append("First hearing — base scores set to 0.50")

    new_citizen_score  = round(max(0.0, min(1.0, prev_citizen_score  + citizenDelta)), 3)
    new_opponent_score = round(max(0.0, min(1.0, prev_opponent_score + opponentDelta)), 3)
    confidence         = round(abs(new_citizen_score - new_opponent_score), 3)

    logs.append(
        f"New running scores → Citizen: {new_citizen_score:.3f} / "
        f"Opponent: {new_opponent_score:.3f} | Confidence: {confidence:.3f}"
    )

    # ── F. BUILD ML ANALYSIS RECORD ───────────────────────────────────
    contradiction_detected = any([
        get_contradiction("citizen_vs_opponent"),
        get_contradiction("citizen_vs_police"),
        get_contradiction("opponent_vs_police"),
        get_contradiction("citizen_internal"),
        get_contradiction("opponent_internal"),
    ])

    contradiction_keys = [
        "citizen_vs_opponent", "citizen_vs_lawyer", "citizen_vs_police",
        "lawyer_vs_opponent", "lawyer_vs_police", "opponent_vs_police",
        "citizen_internal", "opponent_internal", "lawyer_internal", "police_internal"
    ]
    contradiction_count = sum(1 for k in contradiction_keys if get_contradiction(k))
    contradiction_score = round(contradiction_count / len(contradiction_keys), 2)

    evidence_strength = round(
        (ev.get("citizen", 0.5) + ev.get("opponent", 0.5) +
         ev.get("lawyer",  0.5) + ev.get("police",  0.5)) / 4, 2
    )

    if new_citizen_score > new_opponent_score + 0.05:
        hearing_winner = "CITIZEN"
    elif new_opponent_score > new_citizen_score + 0.05:
        hearing_winner = "OPPONENT"
    else:
        hearing_winner = "UNDECIDED"

    reasoning = ai.get("reasoning", {})

    ml_analysis_record = {
        "hearingNumber":          hearing_number,
        "citizenCredibility":     new_citizen_score,
        "opponentCredibility":    new_opponent_score,
        "evidenceStrength":       evidence_strength,
        "contradictionDetected":  contradiction_detected,
        "winner":                 hearing_winner,
        "explanation":            reasoning.get("pattern_note", ""),

        "aiPrediction":           hearing_winner,
        "aiConfidence":           confidence,
        "aiEvidenceScore":        evidence_strength,
        "aiCitizenCredibility":   round(cred.get("citizen",  0.50), 2),
        "aiOpponentCredibility":  round(cred.get("opponent", 0.50), 2),
        "aiPoliceReliability":    round(cred.get("police",   0.50), 2),
        "aiContradictionScore":   contradiction_score,
        "aiRecommendation":       reasoning.get("evidence_note", ""),
        "verdictStatement":       ai.get("verdict_statement", ""),

        "aiSuggestion": {
            "contradictions":   contradictions_raw,
            "credibility":      cred,
            "evidenceAnalysis": ev,
            "reasoning":        reasoning
        },
        "fullResponse": {
            "statement_scores": ai.get("statement_scores", []),
            "score_breakdown":  logs,
            "delta_scores": {
                "citizen":  citizenDelta,
                "opponent": opponentDelta
            }
        }
    }

    return {
        "mlAnalysisRecord": ml_analysis_record,
        "runningScores": {
            "citizen":  new_citizen_score,
            "opponent": new_opponent_score
        },
        "deltaScores": {
            "citizen":  citizenDelta,
            "opponent": opponentDelta
        },
        "scoreBreakdown": logs,
        "contradictions": {k: get_contradiction(k) for k in contradiction_keys},
        "confidence":    confidence,
        "hearingWinner": hearing_winner
    }


# ============================================================
# 🚀 MAIN ENTRY POINT
# ============================================================
def generate_ai_analysis(case_summary, previous_ml_analyses=None):
    evidence_list  = case_summary.get("evidence", [])
    hearing_number = case_summary.get("hearingNumber", 1)

    ai = get_ai_reasoning(case_summary, previous_ml_analyses=previous_ml_analyses)

    result = apply_scoring(
        ai,
        hearing_number=hearing_number,
        evidence_list=evidence_list,
        previous_ml_analyses=previous_ml_analyses
    )

    return result


# ============================================================
# 🧪 TEST
# ============================================================
if __name__ == "__main__":

    hearing_1 = {
        "hearingNumber": 1,
        "messages": [
            {"sender": "citizen",  "text": "The opponent stole land from me. I have a registered deed."},
            {"sender": "opponent", "text": "The land is mine. I have lived here for 20 years."},
            {"sender": "lawyer",   "text": "My client has a registered deed from 2005 proving ownership."},
            {"sender": "police",   "text": "Site inspection confirms boundary encroachment by opponent."}
        ],
        "evidence": [
            {"id": "E001", "submitter": "citizen",  "type": "document", "description": "Land deed 2005",         "verified": True},
            {"id": "E002", "submitter": "lawyer",   "type": "document", "description": "Municipal boundary map", "verified": True},
            {"id": "E003", "submitter": "opponent", "type": "photo",    "description": "Old photo of wall",      "verified": False},
            {"id": "E004", "submitter": "police",   "type": "report",   "description": "Inspection report",      "verified": True}
        ]
    }

    print("\n========== HEARING 1 ==========")
    result_1 = generate_ai_analysis(hearing_1, previous_ml_analyses=[])
    print("Hearing Winner :", result_1["hearingWinner"])
    print("Running Scores :", result_1["runningScores"])
    print("Delta Scores   :", result_1["deltaScores"])
    print("Breakdown:")
    for log in result_1["scoreBreakdown"]:
        print(" ", log)

    saved_analyses = [result_1["mlAnalysisRecord"]]

    hearing_2 = {
        "hearingNumber": 2,
        "messages": [
            {"sender": "citizen",  "text": "I submitted additional survey records proving the boundary."},
            {"sender": "opponent", "text": "Those survey records are outdated and irrelevant."},
            {"sender": "lawyer",   "text": "The survey records are certified and submitted to court."},
            {"sender": "police",   "text": "Survey department confirms citizen's boundary as per 2023 resurvey."}
        ],
        "evidence": [
            {"id": "E005", "submitter": "citizen", "type": "document", "description": "2023 survey report",        "verified": True},
            {"id": "E006", "submitter": "lawyer",  "type": "document", "description": "Court-certified survey",    "verified": True},
            {"id": "E007", "submitter": "police",  "type": "report",   "description": "2023 resurvey confirmation", "verified": True}
        ]
    }

    print("\n========== HEARING 2 ==========")
    result_2 = generate_ai_analysis(hearing_2, previous_ml_analyses=saved_analyses)
    print("Hearing Winner :", result_2["hearingWinner"])
    print("Running Scores :", result_2["runningScores"])
    print("Delta Scores   :", result_2["deltaScores"])
    print("Breakdown:")
    for log in result_2["scoreBreakdown"]:
        print(" ", log)

    saved_analyses.append(result_2["mlAnalysisRecord"])

    hearing_3 = {
        "hearingNumber": 3,
        "messages": [
            {"sender": "citizen",  "text": "I request final judgement based on all evidence submitted."},
            {"sender": "opponent", "text": "I now present a counter-deed that shows ownership transferred to me."},
            {"sender": "lawyer",   "text": "The counter-deed is dated AFTER the dispute was filed — it is fabricated."},
            {"sender": "police",   "text": "Registrar office confirms counter-deed was registered during active dispute — flagged suspicious."}
        ],
        "evidence": [
            {"id": "E008", "submitter": "opponent", "type": "document", "description": "Counter deed (post-dispute)", "verified": False},
            {"id": "E009", "submitter": "police",   "type": "report",   "description": "Registrar flag report",       "verified": True}
        ]
    }

    print("\n========== HEARING 3 ==========")
    result_3 = generate_ai_analysis(hearing_3, previous_ml_analyses=saved_analyses)
    print("Hearing Winner :", result_3["hearingWinner"])
    print("Running Scores :", result_3["runningScores"])
    print("Delta Scores   :", result_3["deltaScores"])
    print("Breakdown:")
    for log in result_3["scoreBreakdown"]:
        print(" ", log)

    print("\n========== FINAL SUMMARY ==========")
    final = result_3["runningScores"]
    if final["citizen"] > final["opponent"] + 0.1:
        verdict = "✅ CITIZEN WINS"
    elif final["opponent"] > final["citizen"] + 0.1:
        verdict = "✅ OPPONENT WINS"
    else:
        verdict = "⚖️ TOO CLOSE — Judge discretion required"
    print(f"Citizen Score  : {final['citizen']:.3f}")
    print(f"Opponent Score : {final['opponent']:.3f}")
    print(f"Verdict        : {verdict}")