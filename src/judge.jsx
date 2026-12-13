
import React, { useEffect, useState, useCallback } from "react";
import { API } from "./config";
import "./judge.css";

import { Client } from "@stomp/stompjs";
import SockJS from "sockjs-client";

const API_URL = API;

// Level / challenge label shown to the judge: "Level 0", "Level 1", "Level 2"
// (Round 1) or "Easy" / "Medium" / "Hard" (Round 2)
const formatLevel = (level) => {
  if (level === null || level === undefined || level === "") return "N/A";

  const value = String(level).trim();

  if (/^\d+$/.test(value)) return `Level ${value}`;

  return value.charAt(0).toUpperCase() + value.slice(1).toLowerCase();
};

// Convert old round names to the required display names
const formatRound = (round) => {
  if (!round) return "N/A";

  const value = String(round).trim().toUpperCase().replace(/[\s-]+/g, "_");

  if (
    value.includes("MORNING") ||
    value === "ROUND_I" ||
    value === "ROUND_1" ||
    value === "ROUND1"
  ) {
    return "ROUND I";
  }

  if (
    value.includes("EVENING") ||
    value === "ROUND_II" ||
    value === "ROUND_2" ||
    value === "ROUND2"
  ) {
    return "ROUND II";
  }

  return round;
};

function Judge() {
  const [alert, setAlert] = useState(null);
  const [submission, setSubmission] = useState(null);
  const [submissions, setSubmissions] = useState([]);
  const [watchCode, setWatchCode] = useState("");
  const [aiResult, setAiResult] = useState(null);
  const [evaluating, setEvaluating] = useState(false);
  const [manualScore, setManualScore] = useState("");
  const [scoreSaving, setScoreSaving] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState("CONNECTING");

  const token = localStorage.getItem("token");

  const authHeaders = {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };

  // LOAD SUBMISSIONS
  const loadSubmissions = useCallback(async () => {
    try {
      const response = await fetch(`${API_URL}/api/submissions`, {
        method: "GET",
        headers: authHeaders,
      });

      if (!response.ok) {
        throw new Error("Unable to load submissions");
      }

      const data = await response.json();
      const list = Array.isArray(data) ? data : [];

      const sorted = [...list].sort(
        (a, b) =>
          new Date(b.submittedAt || 0) -
          new Date(a.submittedAt || 0)
      );

      setSubmissions(sorted);

      setSubmission((current) => {
        const selected = current?.id
          ? sorted.find((item) => item.id === current.id)
          : null;

        const next = selected || sorted[0] || null;

        setManualScore(
          next?.score !== null && next?.score !== undefined
            ? String(next.score)
            : ""
        );

        return next;
      });
    } catch (error) {
      console.error("Submission loading error:", error);
    }
  }, [token]);

  useEffect(() => {
    loadSubmissions();
  }, [loadSubmissions]);

  // LIVE WEBSOCKET
  useEffect(() => {
    const stompClient = new Client({
      webSocketFactory: () => new SockJS(`${API_URL}/ws`),
      reconnectDelay: 5000,
      debug: () => {},

      onConnect: () => {
        setConnectionStatus("CONNECTED");

        stompClient.subscribe("/topic/submissions", (message) => {
          try {
            const data = JSON.parse(message.body);

            if (data.type !== "NEW_SUBMISSION") return;

            setSubmissions((previous) => {
              const exists = previous.some(
                (item) => item.id === data.id
              );

              const updated = exists
                ? previous.map((item) =>
                    item.id === data.id ? data : item
                  )
                : [data, ...previous];

              return updated.sort(
                (a, b) =>
                  new Date(b.submittedAt || 0) -
                  new Date(a.submittedAt || 0)
              );
            });

            setSubmission(data);
            setWatchCode(data.code || "");
            setManualScore(
              data.score !== null && data.score !== undefined
                ? String(data.score)
                : ""
            );
            setAiResult(null);
          } catch (error) {
            console.error("Submission WebSocket error:", error);
          }
        });

        stompClient.subscribe("/topic/alerts", (message) => {
          try {
            const data = JSON.parse(message.body);
            setAlert(data);
            localStorage.setItem("cheatAlert", JSON.stringify(data));
          } catch (error) {
            console.error("Alert WebSocket error:", error);
          }
        });
      },

      onStompError: (frame) => {
        console.error("STOMP ERROR:", frame);
        setConnectionStatus("ERROR");
      },

      onWebSocketClose: () => {
        setConnectionStatus("DISCONNECTED");
      },

      onWebSocketError: (error) => {
        console.error("WebSocket error:", error);
        setConnectionStatus("ERROR");
      },
    });

    stompClient.activate();

    return () => {
      stompClient.deactivate();
    };
  }, []);

  // LIVE CODE FALLBACK
  useEffect(() => {
    const watch = () => {
      const liveCode = localStorage.getItem("participantLiveCode");

      if (!liveCode) return;

      try {
        const data = JSON.parse(liveCode);

        if (
          !submission ||
          !data.participantId ||
          data.participantId === submission.participantId
        ) {
          setWatchCode(data.code || "");
        }
      } catch (error) {
        console.error("Live code error:", error);
      }
    };

    watch();

    const interval = setInterval(watch, 1000);

    return () => clearInterval(interval);
  }, [submission]);

  useEffect(() => {
    if (submission) {
      setWatchCode(submission.code || "");
    }
  }, [submission]);

  // SELECT SUBMISSION
  const selectSubmission = (item) => {
    setSubmission(item);
    setWatchCode(item.code || "");
    setAiResult(null);

    setManualScore(
      item.score !== null && item.score !== undefined
        ? String(item.score)
        : ""
    );
  };

  // SAVE SCORE TO BACKEND
  const saveScoreToBackend = async (submissionId, score) => {
    const response = await fetch(
      `${API_URL}/api/submissions/${submissionId}/score?score=${score}`,
      {
        method: "PUT",
        headers: authHeaders,
      }
    );

    if (!response.ok) {
      throw new Error("Score update failed");
    }

    const updated = await response.json();

    setSubmission(updated);

    setSubmissions((previous) =>
      previous.map((item) =>
        item.id === updated.id ? updated : item
      )
    );

    return updated;
  };

  // BASIC CODE REVIEW
  // This is a code-pattern review, not a real AI model.
  // It does not save or overwrite the manual score.
  const runAIEvaluation = () => {
    if (!submission) {
      window.alert("Waiting for participant submission.");
      return;
    }

    setEvaluating(true);
    setAiResult(null);

    window.setTimeout(() => {
      const code = submission.code || "";
      let score = 0;
      const corrections = [];

      const codeLength = code.trim().length;

      if (codeLength > 0) score += 20;
      if (codeLength > 50) score += 10;

      const openBraces = (code.match(/{/g) || []).length;
      const closeBraces = (code.match(/}/g) || []).length;

      if (openBraces === closeBraces) {
        score += 15;
      } else {
        corrections.push("Check opening and closing curly braces.");
      }

      const openParens = (code.match(/\(/g) || []).length;
      const closeParens = (code.match(/\)/g) || []).length;

      if (openParens === closeParens) {
        score += 10;
      } else {
        corrections.push("Check opening and closing parentheses.");
      }

      if (
        code.includes("function") ||
        code.includes("main") ||
        code.includes("class") ||
        code.includes("for") ||
        code.includes("while") ||
        code.includes("if")
      ) {
        score += 15;
      }

      if (
        code.includes("return") ||
        code.includes("console.log") ||
        code.includes("printf") ||
        code.includes("System.out")
      ) {
        score += 10;
      }

      if (
        code.includes("<html") ||
        code.includes("<div") ||
        code.includes("<body") ||
        code.includes("document.") ||
        code.includes("querySelector")
      ) {
        score += 10;
      }

      score = Math.min(score, 100);

      let correctedCode = code;

      if (openBraces !== closeBraces) {
        correctedCode +=
          "\n\n// Suggestion: Check missing or extra curly braces.";
      }

      if (openParens !== closeParens) {
        correctedCode +=
          "\n// Suggestion: Check missing or extra parentheses.";
      }

      setAiResult({
        score,
        correctedCode,
        status:
          corrections.length === 0
            ? "CODE LOOKS CORRECT"
            : "CORRECTIONS REQUIRED",
        corrections,
        evaluatedAt: new Date().toLocaleString(),
      });

      setEvaluating(false);
    }, 1000);
  };

  // MANUAL SCORE
  const saveManualScore = async () => {
    if (!submission) {
      window.alert("Select a submission first.");
      return;
    }

    if (manualScore.trim() === "") {
      window.alert("Enter a score.");
      return;
    }

    const score = Number(manualScore);

    if (!Number.isInteger(score) || score < 0 || score > 100) {
      window.alert("Enter a whole number between 0 and 100.");
      return;
    }

    if (!submission.id) {
      window.alert("Submission ID not available.");
      return;
    }

    setScoreSaving(true);

    try {
      const updated = await saveScoreToBackend(
        submission.id,
        score
      );

      setManualScore(String(updated.score));

      setAiResult((previous) =>
        previous
          ? {
              ...previous,
              status: "JUDGE EVALUATED",
            }
          : null
      );

      window.alert("Score saved successfully.");
    } catch (error) {
      console.error("Manual score error:", error);
      window.alert("Unable to save score. Please try again.");
    } finally {
      setScoreSaving(false);
    }
  };

  // LEADERBOARD
  const leaderboard = [...submissions]
    .filter(
      (item) =>
        String(item.status || "").toUpperCase() === "EVALUATED" &&
        item.score !== null &&
        item.score !== undefined
    )
    .sort(
      (a, b) => Number(b.score || 0) - Number(a.score || 0)
    )
    .map((item, index) => ({
      ...item,
      rank: index + 1,
    }));

  const winningTeam = leaderboard[0] || null;

  // LOGOUT
  const logout = () => {
    localStorage.removeItem("judgeLoggedIn");
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    window.location.href = "/";
  };

  // DISPLAY LEVELS
  const levels = Array.isArray(submission?.levels)
    ? submission.levels
    : [];

  return (
    <div className="judge-console">

      {/* HEADER */}
      <header className="judge-header">
        <div>
          <h1>JUDGE CONSOLE</h1>
          <span>SMART AI HACKATHON</span>
        </div>

        <div className="judge-header-right">
          <div className="judge-status">
            ●{" "}
            {connectionStatus === "CONNECTED"
              ? "LIVE MONITORING"
              : connectionStatus}
          </div>

          <button className="logout-button" onClick={logout}>
            LOGOUT
          </button>
        </div>
      </header>

      {/* ALERT */}
      {alert && (
        <div className="judge-alert">
          <div className="alert-symbol">⚠</div>

          <div>
            <strong>CHEATING ALERT DETECTED</strong>

            <p>
              Team: {alert.teamName || alert.team || "Unknown Team"}
            </p>

            <p>
              Participant: {alert.participantName || "Unknown Participant"}
            </p>

            <p>
              Activity: {alert.eventType || alert.type || "Suspicious Activity"}
            </p>

            <p>{alert.message || "Participant activity detected."}</p>

            <small>{alert.timestamp || alert.time || ""}</small>
          </div>
        </div>
      )}

      <div className="judge-grid">

        {/* PARTICIPANT MONITOR */}
        <section className="judge-card">
          <div className="card-title">
            <span>👁 PARTICIPANT MONITOR</span>
            <span className="live">● LIVE</span>
          </div>

          <div className="participant-info">
            <strong>
              {submission?.teamName || "WAITING FOR TEAM"}
            </strong>

            <span>
              {submission?.participantName || "Waiting for participant"}
            </span>
          </div>

          <div className="watch-screen">
            <div className="watch-bar">
              <span>
                {submission?.language || "CODE"}.solution
              </span>

              <span>WATCH MODE</span>
            </div>

            <pre>
              {watchCode || "// Waiting for participant code..."}
            </pre>
          </div>
        </section>

        {/* SUBMISSION REVIEW */}
        <section className="judge-card">
          <div className="card-title">
            <span>📤 SUBMISSION REVIEW</span>
          </div>

          {submission ? (
            <>
              <div className="submission-info">
                <p>
                  <b>Team:</b>{" "}
                  {submission.teamName || submission.team || "Unknown"}
                </p>

                <p>
                  <b>Participant:</b>{" "}
                  {submission.participantName || "Unknown"}
                </p>

                <p>
                  <b>Round:</b> {formatRound(submission.round)}
                </p>

                <p>
                  <b>Language:</b> {submission.language || "N/A"}
                </p>

                <p>
                  <b>Level:</b> {formatLevel(submission.level)}
                </p>

                <p>
                  <b>Status:</b>{" "}
                  <span className="submitted">
                    {submission.status || "SUBMITTED"}
                  </span>
                </p>
              </div>

              {levels.length > 0 ? (
                <div className="level-submissions">
                  {levels.map((level, index) => (
                    <div
                      className="level-submission"
                      key={`${level.level || "level"}-${index}`}
                    >
                      <h3>{formatLevel(level.level ?? index)}</h3>

                      <p><b>Question</b></p>
                      <pre>
                        {level.question || "No question available."}
                      </pre>

                      <p><b>Submitted Code</b></p>
                      <pre>
                        {level.code || "No code submitted."}
                      </pre>

                      <p><b>Output</b></p>
                      <pre>
                        {level.output || "No output available."}
                      </pre>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="submitted-code">
                  <pre>
                    {submission.code || "// No code submitted"}
                  </pre>
                </div>
              )}
            </>
          ) : (
            <div className="empty-state">
              Waiting for submission...
            </div>
          )}
        </section>

        {/* AI EVALUATION */}
        <section className="judge-card ai-evaluation-card">
          <div className="card-title">
            <span>🤖 AI EVALUATION</span>

            {aiResult && (
              <span className="ai-completed">
                ● COMPLETED
              </span>
            )}
          </div>

          <div className="ai-evaluation-content">
            {!aiResult ? (
              <>
                <div className="ai-description">
                  <div className="ai-icon">🤖</div>

                  <div>
                    <h3>AI Code Evaluation</h3>

                    <p>
                      Basic code-pattern review and suggestions.
                      Final score must be entered by the Judge.
                    </p>
                  </div>
                </div>

                <button
                  className="ai-evaluate-button"
                  onClick={runAIEvaluation}
                  disabled={evaluating || !submission}
                >
                  {evaluating
                    ? "AI EVALUATING..."
                    : "RUN AI EVALUATION"}
                </button>
              </>
            ) : (
              <>
                <div className="ai-result-grid">
                  <div className="ai-result-box">
                    <span>AI REVIEW SCORE</span>

                    <strong>
                      {aiResult.score}
                      <small>/100</small>
                    </strong>
                  </div>

                  <div className="ai-result-box">
                    <span>RANK</span>

                    <strong>
                      #
                      {leaderboard.find(
                        (item) => item.id === submission?.id
                      )?.rank || "-"}
                    </strong>
                  </div>
                </div>

                <div className="ai-status-box">
                  <span>REVIEW STATUS</span>
                  <strong>{aiResult.status}</strong>
                </div>

                {aiResult.corrections?.length > 0 && (
                  <div className="ai-status-box">
                    <span>SUGGESTIONS</span>

                    {aiResult.corrections.map((item, index) => (
                      <p key={index}>{item}</p>
                    ))}
                  </div>
                )}

                <div className="ai-corrected-code">
                  <div className="corrected-title">
                    CODE REVIEW
                  </div>

                  <pre>{aiResult.correctedCode}</pre>
                </div>

                <button
                  className="ai-evaluate-button"
                  onClick={runAIEvaluation}
                  disabled={evaluating}
                >
                  {evaluating
                    ? "AI EVALUATING..."
                    : "RE-EVALUATE CODE"}
                </button>
              </>
            )}
          </div>
        </section>

        {/* MANUAL SCORE */}
        <section className="judge-card score-card">
          <div className="card-title">
            <span>📝 JUDGE MANUAL EVALUATION</span>
          </div>

          <label htmlFor="manual-score">
            ENTER FINAL SCORE (0–100)
          </label>

          <input
            id="manual-score"
            type="number"
            min="0"
            max="100"
            step="1"
            value={manualScore}
            onChange={(e) => setManualScore(e.target.value)}
            placeholder="Enter score"
            disabled={!submission || scoreSaving}
          />

          <button
            className="score-button"
            onClick={saveManualScore}
            disabled={!submission || scoreSaving}
          >
            {scoreSaving ? "SAVING..." : "SAVE SCORE"}
          </button>

          {submission?.status === "EVALUATED" && (
            <p style={{ textAlign: "center", color: "#25d9a6" }}>
              Saved Score: {submission.score}/100
            </p>
          )}
        </section>

        {/* ALL SUBMISSIONS - every level is a separate entry */}
        <section className="judge-card">
          <div className="card-title">
            <span>📥 ALL SUBMISSIONS ({submissions.length})</span>
            <span className="live">● LIVE</span>
          </div>

          {submissions.length === 0 ? (
            <div className="empty-state">Waiting for submissions...</div>
          ) : (
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "8px",
                padding: "15px",
                maxHeight: "360px",
                overflowY: "auto",
              }}
            >
              {submissions.map((item) => (
                <div
                  key={item.id}
                  onClick={() => selectSubmission(item)}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: "12px",
                    padding: "10px 12px",
                    cursor: "pointer",
                    borderRadius: "8px",
                    border:
                      submission?.id === item.id
                        ? "1px solid #5665ff"
                        : "1px solid rgba(255,255,255,0.08)",
                  }}
                >
                  <div>
                    <strong>{item.teamName || "Unknown Team"}</strong>

                    <div style={{ fontSize: "13px", opacity: 0.8 }}>
                      {formatRound(item.round)} · {item.language || "N/A"} ·{" "}
                      {formatLevel(item.level)}
                    </div>
                  </div>

                  <strong>
                    {item.status === "EVALUATED"
                      ? `${item.score ?? 0}/100`
                      : "PENDING"}
                  </strong>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* LEADERBOARD */}
        <section className="judge-card">
          <div className="card-title">
            <span>🏆 LIVE LEADERBOARD</span>
            <span className="live">● LIVE</span>
          </div>

          {leaderboard.length === 0 ? (
            <div className="empty-state">
              Scores will appear here after Judge evaluation.
            </div>
          ) : (
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "10px",
                padding: "15px",
              }}
            >
              {leaderboard.map((item) => (
                <div
                  key={item.id}
                  onClick={() => selectSubmission(item)}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    padding: "12px",
                    cursor: "pointer",
                    border: "1px solid rgba(255,255,255,0.08)",
                    borderRadius: "8px",
                  }}
                >
                  <div>
                    <strong>
                      #{item.rank}{" "}
                      {item.teamName || item.team || "Unknown Team"}
                    </strong>

                    <div>
                      {item.participantName || "Participant"}
                    </div>
                  </div>

                  <strong>{item.score ?? 0}/100</strong>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* WINNING TEAM */}
        <section className="judge-card">
          <div className="card-title">
            🏆 CURRENT WINNER
          </div>

          {winningTeam ? (
            <div style={{ textAlign: "center", padding: "25px" }}>
              <div style={{ fontSize: "45px" }}>🏆</div>

              <h2>
                {winningTeam.teamName ||
                  winningTeam.team ||
                  "Unknown Team"}
              </h2>

              <p>
                {winningTeam.participantName || "Participant"}
              </p>

              <strong>{winningTeam.score ?? 0}/100</strong>

              <p>Rank #{winningTeam.rank}</p>
            </div>
          ) : (
            <div className="empty-state">
              Winner will appear after Judge evaluation.
            </div>
          )}
        </section>

      </div>
    </div>
  );
}

export default Judge;
