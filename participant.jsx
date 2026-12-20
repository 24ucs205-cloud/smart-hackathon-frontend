
import { useCallback, useEffect, useMemo, useState } from "react";
import { Client } from "@stomp/stompjs";
import SockJS from "sockjs-client";
import { API } from "./config";
import "./participant.css";

// =================================================
// ROUND 1 - COMMON QUESTIONS (same for C, C++ and Java)
// =================================================

const commonQuestions = {
  0: "Find the Largest Number: Write a program to find the largest element in an array without sorting the array.",
  1: "Factorial of a Number: Write a program to find the factorial of a given number.",
  2: "Reverse a Number: Write a program to reverse the digits of a given number.",
};

const morningQuestions = {
  C: commonQuestions,
  "C++": commonQuestions,
  Java: commonQuestions,
};

// =================================================
// ROUND 1 - STATIC INPUT FOR EACH QUESTION
// =================================================

const commonInputs = {
  0: "5\n12 45 7 89 23",
  1: "5",
  2: "12345",
};

const morningInputs = {
  C: commonInputs,
  "C++": commonInputs,
  Java: commonInputs,
};

// =================================================
// HELPERS - ROUND / STATUS NAMES USED BY THE BACKEND
// ROUND_I  = Round 1 (coding)   -> "Morning" inside this page
// ROUND_II = Round 2 (design)   -> "Evening" inside this page
// =================================================

const toPageRound = (value) => {
  const v = String(value || "").toUpperCase();
  if (v === "ROUND_I" || v === "MORNING") return "Morning";
  if (v === "ROUND_II" || v === "EVENING") return "Evening";
  return null;
};

const ACTIVE_STATUS_ROUND = {
  ROUND_I_ACTIVE: "Morning",
  MORNING_ACTIVE: "Morning",
  ROUND_II_ACTIVE: "Evening",
  EVENING_ACTIVE: "Evening",
};

const EVENING_LEVELS = ["easy", "medium", "hard"];

// =================================================
// MORNING STARTER CODE
// =================================================

const starterCode = {
  C: `#include <stdio.h>

int main() {
    // Write your Level solution here

    return 0;
}`,

  "C++": `#include <iostream>
using namespace std;

int main() {
    // Write your Level solution here

    return 0;
}`,

  Java: `import java.util.*;

public class Main {
    public static void main(String[] args) {
        // Write your Level solution here

    }
}`,
};

// =================================================
// EVENING QUESTIONS
// =================================================

const eveningQuestions = {
  easy: {
    title: "Square Design",
    text: "Recreate the given square design using HTML, CSS and JavaScript.",
    image: "/easy.png",
  },

  medium: {
    title: "Duck Design",
    text: "Recreate the given duck design using HTML, CSS and JavaScript.",
    image: "/medium.png",
  },

  hard: {
    title: "House Design",
    text: "Recreate the given house design using HTML, CSS and JavaScript.",
    image: "/hard.png",
  },
};

// =================================================
// EVENING STARTER CODE
// =================================================

const eveningStarter = `<!DOCTYPE html>
<html>
<head>
<style>

body {
    background: #ffffff;
    font-family: Arial, sans-serif;
    text-align: center;
    padding-top: 40px;
}

h1 {
    color: #7c3cff;
}

</style>
</head>

<body>

<h1>Hello Hackathon</h1>
<p>Write your solution here</p>

</body>
</html>`;

// =================================================
// PARTICIPANT
// =================================================

function Participant({ logout }) {

  const [round, setRound] = useState("Morning");
  const [language, setLanguage] = useState("C");
  const [level, setLevel] = useState(0);
  const [eveningLevel, setEveningLevel] = useState("easy");

  // Every level keeps its own code, so moving between levels never erases work.
  // Round 1 key: "<language>|<level>"   Round 2 key: "<challenge>"
  const [levelCodes, setLevelCodes] = useState({});
  const [levelOutputs, setLevelOutputs] = useState({});
  const [eveningCodes, setEveningCodes] = useState({});
  const [runCodes, setRunCodes] = useState({});

  const codeKey = `${language}|${level}`;

  const morningCode = levelCodes[codeKey] ?? starterCode[language];
  const setMorningCode = (value) =>
    setLevelCodes((previous) => ({ ...previous, [codeKey]: value }));

  const morningOutput =
    levelOutputs[codeKey] ?? "Click RUN to execute your solution.";
  const setMorningOutput = (value) =>
    setLevelOutputs((previous) => ({ ...previous, [codeKey]: value }));

  const eveningCode = eveningCodes[eveningLevel] ?? eveningStarter;
  const setEveningCode = (value) =>
    setEveningCodes((previous) => ({ ...previous, [eveningLevel]: value }));

  const runCode = runCodes[eveningLevel] ?? eveningStarter;
  const setRunCode = (value) =>
    setRunCodes((previous) => ({ ...previous, [eveningLevel]: value }));

  const [timeLeft, setTimeLeft] = useState(0);

  // STATIC INPUT FOR SELECTED QUESTION
  const customInput = morningInputs[language][level];

  const [isRunning, setIsRunning] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // { type: "success" | "error", text: string }
  const [submitMessage, setSubmitMessage] = useState(null);

  // Levels already stored in MongoDB: { "Morning|0": true, "Evening|easy": true }
  const [submittedLevels, setSubmittedLevels] = useState({});
  const [lockedLanguage, setLockedLanguage] = useState(null);

  const [competitionActive, setCompetitionActive] = useState(false);
  const [competitionEnded, setCompetitionEnded] = useState(false);
  const [lastEndedRound, setLastEndedRound] = useState(null);

  const [teamName, setTeamName] = useState("Loading...");

  // =================================================
  // LOAD LOGGED-IN PARTICIPANT TEAM NAME
  // =================================================

  useEffect(() => {
    const loadTeamName = async () => {
      try {
        const savedUser = localStorage.getItem("user");

        if (savedUser) {
          const user = JSON.parse(savedUser);

          const savedTeamName =
            user.teamName ||
            user.team?.teamName ||
            user.team?.name;

          if (savedTeamName) {
            setTeamName(savedTeamName);
            return;
          }
        }

        const token = localStorage.getItem("token");

        if (!token) {
          setTeamName("Team Not Assigned");
          return;
        }

        const response = await fetch(
          API + "/api/auth/me",
          {
            method: "GET",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
          }
        );

        if (!response.ok) {
          setTeamName("Team Not Assigned");
          return;
        }

        const user = await response.json();

        const backendTeamName =
          user.teamName ||
          user.team?.teamName ||
          user.team?.name;

        setTeamName(backendTeamName || "Team Not Assigned");

        localStorage.setItem("user", JSON.stringify(user));
      } catch (error) {
        console.error("Unable to load participant team name:", error);
        setTeamName("Team Not Assigned");
      }
    };

    loadTeamName();
  }, []);

  // =================================================
  // SEND PROCTORING ALERT TO BACKEND
  // =================================================

  const sendProctoringAlert = async (eventType, message) => {
    try {
      if (!competitionActive || competitionEnded) {
        return;
      }

      const token = localStorage.getItem("token");

      if (!token) {
        console.warn("No login token found. Proctoring alert was not sent.");
        return;
      }

      const response = await fetch(
        API + "/api/proctoring/events",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            eventType,
            message: `${message} | Team: ${teamName}`,
            metadata: {
              teamName,
              round: round === "Morning" ? "ROUND_I" : "ROUND_II",
              language:
                round === "Morning"
                  ? language
                  : "HTML/CSS/JavaScript",
            },
          }),
        }
      );

      if (!response.ok) {
        const errorText = await response.text();

        console.error(
          "Proctoring alert failed:",
          response.status,
          errorText
        );

        return;
      }

      const savedAlert = await response.json();
      console.log("PROCTORING ALERT SENT:", savedAlert);
    } catch (error) {
      console.error("Proctoring alert error:", error);
    }
  };

  // =================================================
  // TAB SWITCH + COPY + PASTE DETECTION
  // =================================================

  useEffect(() => {
    if (!competitionActive || competitionEnded) {
      return;
    }

    const handleVisibilityChange = () => {
      if (document.hidden) {
        sendProctoringAlert(
          "TAB_SWITCH",
          "Participant switched to another browser tab."
        );
      }
    };

    // Switched to another application / window (tab switch is handled above)
    let blurTimer = null;

    const handleBlur = () => {
      blurTimer = setTimeout(() => {
        if (!document.hidden) {
          sendProctoringAlert(
            "VISIBILITY_CHANGE",
            "Participant left the competition window (another application or window)."
          );
        }
      }, 400);
    };

    const handleFocus = () => {
      if (blurTimer) {
        clearTimeout(blurTimer);
        blurTimer = null;
      }
    };

    const handleCopy = () => {
      sendProctoringAlert("COPY", "Participant copied content.");
    };

    const handlePaste = () => {
      sendProctoringAlert("PASTE", "Participant pasted content.");
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("blur", handleBlur);
    window.addEventListener("focus", handleFocus);
    document.addEventListener("copy", handleCopy);
    document.addEventListener("paste", handlePaste);

    return () => {
      if (blurTimer) clearTimeout(blurTimer);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("blur", handleBlur);
      window.removeEventListener("focus", handleFocus);
      document.removeEventListener("copy", handleCopy);
      document.removeEventListener("paste", handlePaste);
    };
  }, [competitionActive, competitionEnded, teamName, round, language]);

  // =================================================
  // COMPETITION STATE (backend is the single source of truth)
  // Used by BOTH the WebSocket and the REST fallback below.
  // =================================================

  const applyCompetitionState = useCallback((data) => {
    if (!data) return;

    const status = data.status;
    const reportedRound = toPageRound(data.round || data.activeRound);

    if (ACTIVE_STATUS_ROUND[status]) {
      // A round is running: show ONLY that round
      setRound(ACTIVE_STATUS_ROUND[status]);
      setCompetitionActive(true);
      setCompetitionEnded(false);

      if (typeof data.remainingSeconds === "number") {
        setTimeLeft(data.remainingSeconds);
      }
      return;
    }

    if (status === "STOPPED" || status === "COMPLETED") {
      setCompetitionActive(false);
      setTimeLeft(0);
      setCompetitionEnded(true);

      if (reportedRound) {
        setLastEndedRound(reportedRound);
      }
      return;
    }

    // NOT_STARTED
    setCompetitionActive(false);
    setCompetitionEnded(false);
    setTimeLeft(0);
  }, []);

  // REST sync: on page load and every 5 seconds
  useEffect(() => {
    let cancelled = false;

    const syncStatus = async () => {
      try {
        const token = localStorage.getItem("token");
        if (!token) return;

        const response = await fetch(API + "/api/competition/status", {
          headers: { Authorization: `Bearer ${token}` },
        });

        if (!response.ok || cancelled) return;

        applyCompetitionState(await response.json());
      } catch (error) {
        console.warn("Competition status sync failed:", error);
      }
    };

    syncStatus();
    const interval = setInterval(syncStatus, 5000);

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [applyCompetitionState]);

  // WebSocket: instant updates when the admin starts / stops a round
  useEffect(() => {
    const client = new Client({
      webSocketFactory: () => new SockJS(API + "/ws"),
      reconnectDelay: 5000,

      onConnect: () => {
        client.subscribe("/topic/competition", (message) => {
          try {
            const data = JSON.parse(message.body);

            if (
              data.type === "COMPETITION_STATUS" ||
              data.type === "COMPETITION_STOPPED"
            ) {
              applyCompetitionState(data);
            }
          } catch (error) {
            console.error("Competition message error:", error);
          }
        });
      },

      onStompError: (frame) => {
        console.error("STOMP error:", frame.headers?.message);
      },

      onWebSocketError: (error) => {
        console.error("WebSocket error:", error);
      },
    });

    client.activate();

    return () => {
      client.deactivate();
    };
  }, [applyCompetitionState]);

  // =================================================
  // LOAD ALREADY SUBMITTED LEVELS (page refresh safe)
  // =================================================

  useEffect(() => {
    const loadMySubmissions = async () => {
      try {
        const token = localStorage.getItem("token");
        const savedUser = JSON.parse(localStorage.getItem("user") || "{}");
        const participantId = savedUser.id || savedUser._id || savedUser.userId;

        if (!token || !participantId) return;

        const response = await fetch(
          API + `/api/submissions/participant/${participantId}`,
          { headers: { Authorization: `Bearer ${token}` } }
        );

        if (!response.ok) return;

        const list = await response.json();
        if (!Array.isArray(list)) return;

        const done = {};
        const restoredCodes = {};
        const restoredEvening = {};
        let language = null;

        list.forEach((item) => {
          const pageRound = toPageRound(item.round);
          if (!pageRound || item.level === undefined) return;

          done[`${pageRound}|${item.level}`] = true;

          if (pageRound === "Morning") {
            language = item.language || language;
            restoredCodes[`${item.language}|${item.level}`] = item.code;
          } else {
            restoredEvening[item.level] = item.code;
          }
        });

        setSubmittedLevels(done);
        if (language) {
          setLockedLanguage(language);
          setLanguage(language);
        }

        // Do not overwrite anything the participant already typed
        setLevelCodes((previous) => ({ ...restoredCodes, ...previous }));
        setEveningCodes((previous) => ({ ...restoredEvening, ...previous }));
      } catch (error) {
        console.warn("Unable to load previous submissions:", error);
      }
    };

    loadMySubmissions();
  }, []);

  // =================================================
  // LOCAL TIMER DISPLAY
  // =================================================

  useEffect(() => {
    if (!competitionActive) {
      return;
    }

    const timer = setInterval(() => {
      setTimeLeft((previous) => {
        if (previous <= 1) {
          setCompetitionActive(false);
          setCompetitionEnded(true);
          return 0;
        }

        return previous - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [competitionActive]);

  // =================================================
  // FORMAT TIMER
  // =================================================

  const formattedTime = useMemo(() => {
    const hours = Math.floor(timeLeft / 3600);
    const minutes = Math.floor((timeLeft % 3600) / 60);
    const seconds = timeLeft % 60;

    return [hours, minutes, seconds]
      .map((value) => String(value).padStart(2, "0"))
      .join(":");
  }, [timeLeft]);

  // =================================================
  // CURRENT CODE
  // =================================================

  const currentCode =
    round === "Morning" ? morningCode : eveningCode;

  // =================================================
  // CODE CHANGE
  // =================================================

  const handleCodeChange = (event) => {
    const value = event.target.value;

    if (round === "Morning") {
      setMorningCode(value);
    } else {
      setEveningCode(value);
    }
  };

  // =================================================
  // RUN CODE
  // =================================================

  const handleRun = async () => {
    if (round === "Morning") {
      if (!morningCode.trim()) {
        setMorningOutput("Please write your solution first.");
        return;
      }

      if (isRunning) {
        return;
      }

      setIsRunning(true);
      setMorningOutput(
        `Compiling and executing ${language} code...\nPlease wait.`
      );

      try {
        const token = localStorage.getItem("token");

        const response = await fetch(
          API + "/api/submissions/run",
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              ...(token
                ? { Authorization: `Bearer ${token}` }
                : {}),
            },
            body: JSON.stringify({
              round: "ROUND_I",
              language,
              code: morningCode,
              input: customInput,
            }),
          }
        );

        const responseText = await response.text();

        let result;

        try {
          result = responseText ? JSON.parse(responseText) : {};
        } catch {
          throw new Error(
            responseText ||
              `Backend returned an invalid response (${response.status}).`
          );
        }

        if (!response.ok) {
          setMorningOutput(
            result.errorOutput ||
              result.message ||
              result.error ||
              `Execution request failed (${response.status}).`
          );
          return;
        }

        if (result.status === "SUCCESS") {
          const output =
            typeof result.output === "string"
              ? result.output
              : "";

          const errorOutput =
            typeof result.errorOutput === "string"
              ? result.errorOutput
              : "";

          setMorningOutput(
            output
              ? output
              : errorOutput
                ? `Program output is empty.\n\n${errorOutput}`
                : "(Program executed successfully with no output.)"
          );
        } else {
          const details =
            result.errorOutput ||
            result.output ||
            result.message ||
            "No error details were returned by the backend.";

          setMorningOutput(
            `${result.status || "EXECUTION_ERROR"}\n\n${details}`
          );
        }
      } catch (error) {
        console.error("Code execution error:", error);

        setMorningOutput(
          `Unable to execute the program.\n\n${error.message}\n\n` +
            "Check that Spring Boot is running and POST /api/submissions/run exists."
        );
      } finally {
        setIsRunning(false);
      }

      return;
    }

    if (round === "Evening") {
      setRunCode(eveningCode);
    }
  };

  // =================================================
  // QUESTIONS
  // =================================================

  const currentMorningQuestion = morningQuestions[language][level];
  const currentEveningQuestion = eveningQuestions[eveningLevel];

  // =================================================
  // SUBMIT
  // =================================================

  const showMessage = (type, text) => {
    setSubmitMessage({ type, text });
    setTimeout(() => setSubmitMessage(null), type === "success" ? 4000 : 6000);
  };

  const handleSubmit = async () => {
    if (isSubmitting) return;

    try {
      setSubmitMessage(null);

      if (!competitionActive || competitionEnded) {
        showMessage("error", "Submission failed: this round is not active.");
        return;
      }

      const token = localStorage.getItem("token");

      if (!token) {
        showMessage("error", "Please login again. No login token found.");
        return;
      }

      if (!currentCode.trim()) {
        showMessage("error", "Submission failed: code is empty.");
        return;
      }

      let savedUser = {};

      try {
        const savedUserText = localStorage.getItem("user");

        if (savedUserText) {
          savedUser = JSON.parse(savedUserText);
        }
      } catch (error) {
        console.warn("Unable to read saved user data:", error);
      }

      const participantId =
        savedUser.id ||
        savedUser._id ||
        savedUser.userId ||
        "";

      const participantName =
        savedUser.name ||
        savedUser.username ||
        savedUser.email ||
        "Participant";

      const teamId =
        savedUser.teamId ||
        savedUser.team?.id ||
        savedUser.team?._id ||
        "";

      const isMorning = round === "Morning";
      const levelValue = isMorning ? String(level) : eveningLevel;

      const submissionData = {
        participantId,
        participantName,
        teamId,
        teamName,
        round: isMorning ? "ROUND_I" : "ROUND_II",
        language: isMorning ? language : "HTML/CSS/JavaScript",
        level: levelValue,
        question: isMorning
          ? currentMorningQuestion
          : currentEveningQuestion.text,
        code: currentCode,
        output: isMorning
          ? morningOutput
          : "HTML/CSS/JavaScript preview generated.",
        score: 0,
        status: "SUBMITTED",
      };

      setIsSubmitting(true);

      const response = await fetch(API + "/api/submissions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(submissionData),
      });

      if (!response.ok) {
        let reason = "";

        try {
          const body = await response.json();
          reason = body.message || body.error || "";
        } catch {
          // response was not JSON
        }

        console.error("Submission failed:", response.status, reason);

        showMessage(
          "error",
          response.status === 401
            ? "Session expired. Please login again."
            : reason || `Submission failed (${response.status}).`
        );

        return;
      }

      const savedSubmission = await response.json();

      console.log("SUBMISSION SAVED SUCCESSFULLY:", savedSubmission);

      setSubmittedLevels((previous) => ({
        ...previous,
        [`${round}|${levelValue}`]: true,
      }));

      if (isMorning) {
        setLockedLanguage(language);
      }

      // Shown only AFTER the backend confirmed the save
      showMessage("success", "Submission Successful!");
    } catch (error) {
      console.error("Submission error:", error);
      showMessage(
        "error",
        "Cannot reach the server. Check that the backend is running."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  // =================================================
  // NEXT LEVEL
  // =================================================

  const isLastLevel =
    round === "Morning" ? level >= 2 : eveningLevel === "hard";

  const handleNext = () => {
    if (round === "Morning") {
      setLevel((previous) => Math.min(2, previous + 1));
    } else {
      const index = EVENING_LEVELS.indexOf(eveningLevel);
      setEveningLevel(
        EVENING_LEVELS[Math.min(EVENING_LEVELS.length - 1, index + 1)]
      );
    }
  };

  // =================================================
  // COMPETITION ENDED
  // =================================================

  if (!competitionActive) {
    const finished = competitionEnded && lastEndedRound === "Evening";
    const round1Over = competitionEnded && lastEndedRound === "Morning";

    return (
      <div className="competition-ended">
        <h1>
          {finished
            ? "THANK YOU"
            : round1Over
              ? "ROUND 1 ENDED"
              : "WAITING FOR ADMIN"}
        </h1>

        <p>
          {finished
            ? "Competition has ended."
            : round1Over
              ? "Please wait. Round 2 will open when the admin starts it."
              : "The round has not started yet. This page opens automatically when the admin starts Round 1."}
        </p>

        <button
          className="participant-logout"
          style={{ marginTop: 24 }}
          onClick={logout}
        >
          LOGOUT
        </button>
      </div>
    );
  }

  // =================================================
  // MAIN PAGE
  // =================================================

  return (
    <div className="participant-page">

      {/* HEADER */}

      <header className="participant-header">
        <div className="participant-brand">
          <img
            src="/hackathon-logo.png"
            alt="Hackathon Logo"
            className="participant-logo"
          />

          <div className="participant-brand-text">
            <strong>HACKATHON</strong>
            <span>PARTICIPANT TERMINAL</span>
          </div>
        </div>

        {/* ROUND INDICATOR - controlled by the admin, not clickable */}

        <div className="round-switch">
          <button
            className={round === "Morning" ? "selected" : ""}
            disabled
            style={{ cursor: "default" }}
          >
            {round === "Morning" ? "ROUND 1" : "ROUND 1 ✓"}
          </button>

          <button
            className={round === "Evening" ? "selected evening" : ""}
            disabled
            style={{ cursor: "default" }}
          >
            {round === "Evening" ? "ROUND 2" : "ROUND 2 🔒"}
          </button>
        </div>

        {/* TIMER */}

        <div className="participant-time">
          <span>TIME REMAINING</span>
          <strong>{formattedTime}</strong>
        </div>

        {/* LOGOUT */}

        <button className="participant-logout" onClick={logout}>
          LOGOUT
        </button>
      </header>

      {/* BODY */}

      <div className="participant-body">

        {/* SIDEBAR */}

        <aside className="participant-sidebar">
          {round === "Morning" ? (
            <>
              <div className="round-label">MORNING CHALLENGE</div>

              <h1>Coding Round</h1>

              <p>
                Choose one programming language and solve the three
                level challenges (the same questions for C, C++ and Java).
              </p>

              {/* LANGUAGE */}

              <section className="sidebar-section">
                <div className="section-label">
                  CHOOSE ONE LANGUAGE
                </div>

                <div className="language-list">
                  {["C", "C++", "Java"].map((item) => (
                    <button
                      key={item}
                      className={`language-button ${
                        language === item ? "active" : ""
                      }`}
                      onClick={() => setLanguage(item)}
                      disabled={lockedLanguage && lockedLanguage !== item}
                      title={
                        lockedLanguage && lockedLanguage !== item
                          ? `You already submitted using ${lockedLanguage}`
                          : ""
                      }
                    >
                      <span>{item}</span>
                      <small>PROGRAMMING</small>
                    </button>
                  ))}
                </div>
              </section>

              {/* LEVELS */}

              <section className="sidebar-section">
                <div className="section-label">CHALLENGE LEVELS</div>

                {[0, 1, 2].map((item) => (
                  <div
                    className={`question-row ${
                      level === item ? "active" : ""
                    }`}
                    key={item}
                  >
                    <button
                      className="level-button"
                      onClick={() => setLevel(item)}
                    >
                      <span>LEVEL {item}</span>
                      <small>
                        {submittedLevels[`Morning|${item}`] ? "SUBMITTED ✓" : "OPEN QUESTION"}
                      </small>
                    </button>

                    {level === item && (
                      <div className="question-box">
                        <strong>Question</strong>
                        <p>{currentMorningQuestion}</p>
                      </div>
                    )}
                  </div>
                ))}
              </section>

              {/* RULES */}

              <section className="rules-box">
                <div className="section-label">
                  MORNING ROUND RULES
                </div>

                <span>• Choose only one language.</span>
                <span>• Solve Level 0, Level 1 and Level 2.</span>
                <span>• Submit before the timer ends.</span>
                <span>• All activity is monitored.</span>
              </section>
            </>
          ) : (
            <>
              {/* EVENING SIDEBAR */}

              <div className="round-label">EVENING CHALLENGE</div>

              <h1>Design Round</h1>

              <p>
                Recreate the given image using HTML, CSS and JavaScript.
              </p>

              {/* EVENING LEVELS */}

              <section className="sidebar-section">
                <div className="section-label">
                  EVENING CHALLENGES
                </div>

                {["easy", "medium", "hard"].map((item) => (
                  <button
                    key={item}
                    className={`evening-button ${
                      eveningLevel === item ? "active" : ""
                    }`}
                    onClick={() => setEveningLevel(item)}
                  >
                    <span>{item.toUpperCase()}</span>
                    <small>
                      {submittedLevels[`Evening|${item}`] ? "SUBMITTED ✓" : "CHALLENGE"}
                    </small>
                  </button>
                ))}
              </section>

              {/* IMAGE QUESTION */}

              <section className="image-question">
                <div className="question-heading">
                  <strong>{currentEveningQuestion.title}</strong>
                  <span>HTML / CSS / JS</span>
                </div>

                <p>{currentEveningQuestion.text}</p>

                <img
                  src={currentEveningQuestion.image}
                  alt={`${eveningLevel} challenge`}
                  className="challenge-image"
                />
              </section>

              {/* RULES */}

              <section className="rules-box">
                <div className="section-label">
                  EVENING ROUND RULES
                </div>

                <span>• Use HTML, CSS and JavaScript.</span>
                <span>• Recreate the given image.</span>
                <span>• Maintain the design as closely as possible.</span>
                <span>• Submit before the timer ends.</span>
              </section>
            </>
          )}

          {/* TEAM */}

          <div className="team-box">
            <small>TEAM</small>
            <strong>{teamName}</strong>
            <span>2 / 2 MEMBERS</span>
          </div>
        </aside>

        {/* EDITOR */}

        <main className="editor-panel">
          <div className="editor-window">

            {/* TITLE BAR */}

            <div className="editor-titlebar">
              <div className="window-dots">
                <i></i>
                <i></i>
                <i></i>
              </div>

              <span className="file-name">
                {round === "Morning"
                  ? `src / ${
                      language === "Java"
                        ? "Main.java"
                        : language === "C++"
                          ? "main.cpp"
                          : "main.c"
                    }`
                  : "src / index.html"}
              </span>

              <span className="editor-state">● AUTOSAVE</span>
            </div>

            {/* EDITOR WORKSPACE */}

            <div className="editor-workspace">
              <div className="editor-content">

                {/* LINE NUMBERS */}

                <div className="line-numbers">
                  {Array.from(
                    {
                      length: Math.max(
                        24,
                        currentCode.split("\n").length
                      ),
                    },
                    (_, index) => (
                      <span key={index}>{index + 1}</span>
                    )
                  )}
                </div>

                {/* CODE EDITOR */}

                <textarea
                  className="code-editor"
                  value={currentCode}
                  onChange={handleCodeChange}
                  spellCheck="false"
                  autoCapitalize="off"
                  autoCorrect="off"
                  autoComplete="off"
                />
              </div>

              {/* OUTPUT PANEL */}

              <div className="output-section">

                <div className="output-header">
                  <span>OUTPUT</span>

                  <button
                    className="run-btn"
                    onClick={handleRun}
                    disabled={isRunning && round === "Morning"}
                  >
                    {isRunning && round === "Morning"
                      ? "⏳ RUNNING..."
                      : "▶ RUN"}
                  </button>
                </div>

                <div
                  className="output-preview"
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: "12px",
                    padding: "12px",
                    boxSizing: "border-box",
                  }}
                >

                  {/* EVENING OUTPUT */}

                  {round === "Evening" ? (
                    <iframe
                      title="Code Output"
                      srcDoc={runCode}
                      sandbox="allow-scripts"
                    />
                  ) : (
                    <>
                      {/* STATIC INPUT INSIDE OUTPUT PANEL */}

                      <div
                        style={{
                          display: "flex",
                          flexDirection: "column",
                          gap: "8px",
                        }}
                      >
                        <label
                          style={{
                            color: "#cbd5e1",
                            fontSize: "12px",
                            fontWeight: "600",
                          }}
                        >
                          INPUT
                        </label>

                        <textarea
                          id="program-input"
                          value={customInput}
                          readOnly
                          spellCheck="false"
                          style={{
                            width: "100%",
                            minHeight: "110px",
                            resize: "none",
                            boxSizing: "border-box",
                            padding: "12px",
                            background: "#0b1220",
                            color: "#e2e8f0",
                            border: "1px solid #475569",
                            borderRadius: "6px",
                            outline: "none",
                            fontFamily: "monospace",
                            fontSize: "13px",
                            lineHeight: "1.6",
                            cursor: "default",
                          }}
                        />
                      </div>

                      {/* PROGRAM OUTPUT */}

                      <div className="morning-output">
                        <span>PROGRAM OUTPUT</span>
                        <pre>{morningOutput}</pre>
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* EDITOR STATUS */}

            <div className="editor-status">
              <span>
                {round === "Morning"
                  ? language
                  : "HTML / CSS / JavaScript"}
              </span>

              <span>UTF-8</span>

              <span className="connected">● Connected</span>
            </div>
          </div>
        </main>
      </div>

      {/* FOOTER */}

      <footer className="participant-footer">
        <span className="secure-status">
          ● Secure coding environment active
        </span>

        <div className="submit-area">
          {submitMessage && (
            <span
              className="submit-success"
              style={{
                color: submitMessage.type === "success" ? "#16a34a" : "#ef4444",
                borderColor:
                  submitMessage.type === "success" ? "#16a34a" : "#ef4444",
                fontWeight: 800,
              }}
            >
              {submitMessage.text}
            </span>
          )}

          <button
            className="submit-button"
            onClick={handleSubmit}
            disabled={isSubmitting}
          >
            {isSubmitting ? "SUBMITTING..." : "SUBMIT SOLUTION →"}
          </button>

          <button
            className="submit-button next-button"
            onClick={handleNext}
            disabled={isLastLevel}
            title={isLastLevel ? "This is the last level" : "Go to the next level"}
          >
            NEXT →
          </button>
        </div>
      </footer>
    </div>
  );
}

export default Participant;
