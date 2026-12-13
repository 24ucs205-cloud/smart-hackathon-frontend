
 // ============================================================
 // App.jsx
 // SMART AI HACKATHON 2026
 // ============================================================

import { useEffect, useState } from "react";
import { API } from "./config";

import Home from "./home";
import Login from "./login";
import Participant from "./participant";
import Judge from "./judge";
import Admin from "./admin";

import { Client } from "@stomp/stompjs";
import SockJS from "sockjs-client";

import "./App.css";
import "./register.css";

// ============================================================
// BACKEND URL
// ============================================================

const API_BASE = API;

// ============================================================
// MAIN APP
// ============================================================

function App() {
  const [page, setPage] = useState("home");

  const [selectedRole, setSelectedRole] =
    useState("participant");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");

  // ==========================================================
  // LOGIN
  // ==========================================================

  const handleLogin = async () => {
    setLoginError("");

    if (!email.trim() || !password.trim()) {
      setLoginError("Please enter email and password.");
      return;
    }

    try {
      const response = await fetch(
        `${API_BASE}/api/auth/login`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            email: email.trim(),
            password: password,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Invalid email or password"
        );
      }

      // Save authentication details
      localStorage.setItem("token", data.token || "");
      localStorage.setItem("user", JSON.stringify(data));

      // Role from backend
      const role = String(data.role || "").toUpperCase();

      setLoginError("");

      if (role === "ADMIN") {
        setPage("admin");
      } else if (role === "JUDGE") {
        setPage("judge");
      } else if (role === "PARTICIPANT") {
        setPage("participant");
      } else {
        setLoginError("Unknown user role.");
      }
    } catch (error) {
      console.error("Login error:", error);

      setLoginError(
        error.message || "Unable to connect to backend."
      );
    }
  };

  // ==========================================================
  // LOGOUT
  // ==========================================================

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");

    setEmail("");
    setPassword("");
    setLoginError("");
    setSelectedRole("participant");

    setPage("home");
  };

  // ==========================================================
  // HOME
  // ==========================================================

  if (page === "home") {
    return (
      <Home
        onEnter={() => setPage("login")}
        onRegister={() => setPage("register")}
      />
    );
  }

  // ==========================================================
  // LOGIN
  // ==========================================================

  if (page === "login") {
    return (
      <Login
        selectedRole={selectedRole}
        setSelectedRole={setSelectedRole}
        email={email}
        setEmail={setEmail}
        password={password}
        setPassword={setPassword}
        login={handleLogin}
        error={loginError}
        backHome={() => setPage("home")}
      />
    );
  }

  // ==========================================================
  // ADMIN
  // ==========================================================

  if (page === "admin") {
    return (
      <Admin
        logout={handleLogout}
        openProctoring={() => setPage("proctoring")}
        openLiveIntelligence={() => setPage("live-intelligence")}
        openQuestionGenerator={() => setPage("question-generator")}
        openCertificate={() => setPage("certificate")}
      />
    );
  }

  // ==========================================================
  // PARTICIPANT
  // ==========================================================

  if (page === "participant") {
    return (
      <Participant logout={handleLogout} />
    );
  }

  // ==========================================================
  // JUDGE
  // ==========================================================

  if (page === "judge") {
    return (
      <Judge logout={handleLogout} />
    );
  }

  // ==========================================================
  // AI PROCTORING
  // ==========================================================

  if (page === "proctoring") {
    return (
      <AIProctoring
        goBack={() => setPage("admin")}
      />
    );
  }

  // ==========================================================
  // LIVE INTELLIGENCE
  // ==========================================================

  if (page === "live-intelligence") {
    return (
      <LiveIntelligence
        goBack={() => setPage("admin")}
      />
    );
  }

  // ==========================================================
  // AI QUESTION GENERATOR
  // ==========================================================

  if (page === "question-generator") {
    return (
      <AIQuestionGenerator
        goBack={() => setPage("admin")}
      />
    );
  }

  // ==========================================================
  // AI CERTIFICATE
  // ==========================================================

  if (page === "certificate") {
    return (
      <AICertificate
        goBack={() => setPage("admin")}
      />
    );
  }

  // ==========================================================
  // REGISTRATION
  // ==========================================================

  if (page === "register") {
    return (
      <Registration
        backToLogin={() => setPage("login")}
      />
    );
  }

  return null;
}

// ============================================================
// AI PROCTORING
// ============================================================

function AIProctoring({ goBack }) {
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadAlerts = async () => {
      try {
        const token = localStorage.getItem("token");

        const response = await fetch(
          `${API_BASE}/api/proctoring/alerts`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );

        if (response.ok) {
          const data = await response.json();

          if (Array.isArray(data)) {
            setAlerts(data);
          }
        }
      } catch (error) {
        console.error("Unable to load proctoring alerts:", error);
      } finally {
        setLoading(false);
      }
    };

    loadAlerts();
  }, []);

  useEffect(() => {
    const token = localStorage.getItem("token");

    if (!token) return;

    const client = new Client({
      webSocketFactory: () => new SockJS(`${API_BASE}/ws`),

      connectHeaders: {
        Authorization: `Bearer ${token}`,
      },

      reconnectDelay: 5000,

      onConnect: () => {
        console.log("AI Proctoring WebSocket connected");

        client.subscribe("/topic/alerts", (message) => {
          try {
            const incoming = JSON.parse(message.body);

            setAlerts((previous) => [
              incoming,
              ...previous,
            ]);
          } catch (error) {
            console.error("Alert parsing error:", error);
          }
        });
      },

      onStompError: (frame) => {
        console.error("WebSocket error:", frame);
      },
    });

    client.activate();

    return () => {
      client.deactivate();
    };
  }, []);

  const clearAllAlerts = () => {
    setAlerts([]);
  };

  const getAlertMessage = (alert) =>
    alert.message ||
    alert.description ||
    alert.event ||
    alert.type ||
    "Suspicious activity detected";

  const getAlertLevel = (alert) =>
    (alert.severity || alert.level || "HIGH")
      .toString()
      .toUpperCase();

  const getParticipantName = (alert) =>
    alert.participantName ||
    alert.teamName ||
    "Participant";

  const getTime = (alert) => {
    if (alert.createdAt) {
      try {
        return new Date(alert.createdAt).toLocaleTimeString();
      } catch {
        return "LIVE";
      }
    }

    return "LIVE";
  };

  return (
    <div className="ai-page">
      <header className="ai-header">
        <div>
          <span className="section-label">AI SECURITY</span>
          <h1>AI Proctoring</h1>
          <p>Monitor participant activity during the competition.</p>
        </div>

        <button className="ai-back" onClick={goBack}>
          ← BACK
        </button>
      </header>

      <main className="ai-content">
        <section className="proctor-status-grid">
          <div className="ai-stat-card">
            <span>MONITORING</span>
            <strong>ACTIVE</strong>
            <small>REAL-TIME</small>
          </div>

          <div className="ai-stat-card">
            <span>PARTICIPANTS</span>
            <strong>48</strong>
            <small>MONITORED</small>
          </div>

          <div className="ai-stat-card">
            <span>SUSPICIOUS EVENTS</span>
            <strong>{alerts.length.toString().padStart(2, "0")}</strong>
            <small>DETECTED</small>
          </div>

          <div className="ai-stat-card danger">
            <span>HIGH ALERTS</span>
            <strong>
              {alerts.filter((item) => getAlertLevel(item) === "HIGH").length}
            </strong>
            <small>REQUIRES REVIEW</small>
          </div>
        </section>

        <section className="ai-panel">
          <span className="section-label">SECURITY MONITOR</span>
          <h2>Participant Activity</h2>

          <div className="proctor-features">
            <div>
              <span>👁️</span>
              <h3>Tab Monitoring</h3>
              <p>Detect browser tab switching.</p>
            </div>

            <div>
              <span>📋</span>
              <h3>Copy Detection</h3>
              <p>Detect copy operations.</p>
            </div>

            <div>
              <span>📌</span>
              <h3>Paste Detection</h3>
              <p>Detect paste operations.</p>
            </div>

            <div>
              <span>🖥️</span>
              <h3>Focus Monitoring</h3>
              <p>Detect window focus changes.</p>
            </div>
          </div>
        </section>

        <section className="ai-panel">
          <div className="proctor-log-header">
            <div>
              <span className="section-label">LIVE ACTIVITY LOG</span>
              <h2>Security Events</h2>
            </div>

            <button
              className="clear-alerts-btn"
              onClick={clearAllAlerts}
              disabled={alerts.length === 0}
            >
              CLEAR ALL
            </button>
          </div>

          {loading ? (
            <div className="empty-log">
              Loading security events...
            </div>
          ) : alerts.length === 0 ? (
            <div className="empty-log">
              <span>🛡️</span>
              <h3>No Active Alerts</h3>
              <p>All security events have been cleared.</p>
            </div>
          ) : (
            <div className="log-list">
              {alerts.map((alert, index) => {
                const level = getAlertLevel(alert);

                return (
                  <div
                    className="log-item"
                    key={alert.id || alert._id || index}
                  >
                    <div className="log-icon">
                      {level === "HIGH" ? "⚠️" : "ℹ️"}
                    </div>

                    <div className="log-text">
                      <strong>{getAlertMessage(alert)}</strong>
                      <small>
                        {getParticipantName(alert)} • {getTime(alert)}
                      </small>
                    </div>

                    <span className={level === "HIGH" ? "high-alert" : "medium-alert"}>
                      {level}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="ai-panel">
          <span className="section-label">SECURITY REPORT</span>
          <h2>Admin & Judge Review</h2>

          <div className="live-info">
            <div>
              <span>TOTAL ALERTS</span>
              <strong>{alerts.length}</strong>
            </div>

            <div>
              <span>HIGH PRIORITY</span>
              <strong>
                {alerts.filter((item) => getAlertLevel(item) === "HIGH").length}
              </strong>
            </div>

            <div>
              <span>REPORT STATUS</span>
              <strong className="live-text">● LIVE</strong>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}

// ============================================================
// LIVE INTELLIGENCE
// ============================================================

function LiveIntelligence({ goBack }) {
  const [activeStudents, setActiveStudents] = useState(24);
  const [submissions, setSubmissions] = useState(96);
  const [completed, setCompleted] = useState(18);
  const [alerts, setAlerts] = useState(3);

  useEffect(() => {
    const token = localStorage.getItem("token");

    if (!token) return;

    const client = new Client({
      webSocketFactory: () => new SockJS(`${API_BASE}/ws`),

      connectHeaders: {
        Authorization: `Bearer ${token}`,
      },

      reconnectDelay: 5000,

      onConnect: () => {
        client.subscribe("/topic/competition", (message) => {
          try {
            const data = JSON.parse(message.body);

            if (data.activeStudents !== undefined) {
              setActiveStudents(data.activeStudents);
            }

            if (data.submissions !== undefined) {
              setSubmissions(data.submissions);
            }

            if (data.completed !== undefined) {
              setCompleted(data.completed);
            }
          } catch (error) {
            console.error(error);
          }
        });

        client.subscribe("/topic/alerts", () => {
          setAlerts((previous) => previous + 1);
        });

        client.subscribe("/topic/submissions", () => {
          setSubmissions((previous) => previous + 1);
        });
      },
    });

    client.activate();

    return () => {
      client.deactivate();
    };
  }, []);

  return (
    <div className="ai-page">
      <header className="ai-header">
        <div>
          <span className="section-label">REAL-TIME ANALYTICS</span>
          <h1>Live Intelligence</h1>
          <p>Monitor the competition in real-time.</p>
        </div>

        <button className="ai-back" onClick={goBack}>
          ← BACK
        </button>
      </header>

      <main className="ai-content">
        <section className="live-grid">
          <div className="live-card">
            <span>👨‍💻</span>
            <small>ACTIVE STUDENTS</small>
            <strong>{activeStudents}</strong>
            <em>LIVE</em>
          </div>

          <div className="live-card">
            <span>📤</span>
            <small>SUBMISSIONS</small>
            <strong>{submissions}</strong>
            <em>LIVE</em>
          </div>

          <div className="live-card">
            <span>✅</span>
            <small>COMPLETED</small>
            <strong>{completed}</strong>
            <em>FINISHED</em>
          </div>

          <div className="live-card danger">
            <span>⚠️</span>
            <small>AI ALERTS</small>
            <strong>{alerts}</strong>
            <em>REVIEW</em>
          </div>
        </section>

        <section className="ai-panel">
          <span className="section-label">COMPETITION STATUS</span>
          <h2>Live Competition Monitor</h2>

          <div className="live-progress">
            <div className="progress-header">
              <span>COMPETITION PROGRESS</span>
              <strong>68%</strong>
            </div>

            <div className="progress-bar">
              <div className="progress-fill" style={{ width: "68%" }} />
            </div>
          </div>

          <div className="live-info">
            <div>
              <span>ROUND</span>
              <strong> ROUND I</strong>
            </div>

            <div>
              <span>LANGUAGES</span>
              <strong>C / C++ / JAVA</strong>
            </div>

            <div>
              <span>STATUS</span>
              <strong className="live-text">● RUNNING</strong>
            </div>
          </div>
        </section>

        <section className="ai-panel">
          <span className="section-label">LIVE DASHBOARD</span>
          <h2>Competition Intelligence</h2>

          <div className="proctor-features">
            <div>
              <span>👥</span>
              <h3>Active Students</h3>
              <p>Students currently participating.</p>
            </div>

            <div>
              <span>💻</span>
              <h3>Live Submissions</h3>
              <p>Code submissions received in real-time.</p>
            </div>

            <div>
              <span>🏆</span>
              <h3>Completed</h3>
              <p>Students who completed the competition.</p>
            </div>

            <div>
              <span>🛡️</span>
              <h3>AI Alerts</h3>
              <p>Suspicious activity detected by proctoring.</p>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}

// ============================================================
// AI QUESTION GENERATOR
// ============================================================

function AIQuestionGenerator({ goBack }) {
  const [language, setLanguage] = useState("Java");
  const [difficulty, setDifficulty] = useState("Medium");
  const [question, setQuestion] = useState("");

  const questions = {
    C: {
      Easy: "Write a C program to check whether a number is even or odd.",
      Medium: "Write a C program to find the second largest element in an array without sorting the array.",
      Hard: "Write a C program to implement a singly linked list with insertion, deletion and searching."
    },

    "C++": {
      Easy: "Write a C++ program to find the largest element in an array.",
      Medium: "Implement merge sort in C++ and display the sorted array.",
      Hard: "Implement Dijkstra's shortest path algorithm in C++."
    },

    Java: {
      Easy: "Write a Java program to check whether a number is palindrome.",
      Medium: "Write a Java program to count the frequency of each character in a string.",
      Hard: "Implement a Binary Search Tree in Java with insertion, deletion and traversal."
    },

    HTML: {
      Easy: "Create a student registration form using HTML.",
      Medium: "Create a responsive hackathon dashboard using HTML.",
      Hard: "Create a complete hackathon registration website using semantic HTML."
    },

    CSS: {
      Easy: "Create a centered login card using CSS.",
      Medium: "Create a responsive two-column dashboard using CSS Grid.",
      Hard: "Create a complete responsive hackathon dashboard using CSS Grid and Flexbox."
    },

    JavaScript: {
      Easy: "Create a JavaScript counter application.",
      Medium: "Create a JavaScript calculator with basic arithmetic operations.",
      Hard: "Create a complete JavaScript quiz application with timer and score calculation."
    },
  };

  const generateQuestion = () => {
    setQuestion(questions[language][difficulty]);
  };

  return (
    <div className="ai-page">
      <header className="ai-header">
        <div>
          <span className="section-label">AI CHALLENGE ENGINE</span>
          <h1>AI Question Generator</h1>
          <p>Generate coding challenges for the competition.</p>
        </div>

        <button className="ai-back" onClick={goBack}>
          ← BACK
        </button>
      </header>

      <main className="ai-content">
        <section className="generator-panel">
          <div className="generator-controls">
            <div>
              <label>PROGRAMMING LANGUAGE</label>

              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
              >
                <option>C</option>
                <option>C++</option>
                <option>Java</option>
                <option>HTML</option>
                <option>CSS</option>
                <option>JavaScript</option>
              </select>
            </div>

            <div>
              <label>DIFFICULTY</label>

              <select
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value)}
              >
                <option>Easy</option>
                <option>Medium</option>
                <option>Hard</option>
              </select>
            </div>

            <button className="generate-btn" onClick={generateQuestion}>
              🤖 GENERATE QUESTION
            </button>
          </div>

          <div className="question-output">
            {question ? (
              <div className="generated-question">
                <span className="question-number">
                  AI GENERATED CHALLENGE
                </span>

                <h2>{question}</h2>

                <div className="live-info">
                  <div>
                    <span>LANGUAGE</span>
                    <strong>{language}</strong>
                  </div>

                  <div>
                    <span>DIFFICULTY</span>
                    <strong>{difficulty}</strong>
                  </div>
                </div>
              </div>
            ) : (
              <div className="empty-question">
                <span>🤖</span>
                <h3>Ready to Generate</h3>
                <p>
                  Select language and difficulty, then click Generate Question.
                </p>
              </div>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}

// ============================================================
// AI CERTIFICATE GENERATOR
// ============================================================

function AICertificate({ goBack }) {
  const COMPETITION_NAME = "SMART AI HACKATHON 2026";
  const COLLEGE_NAME = "AYYA NADAR JANAKI AMMAL COLLEGE";

  const [name, setName] = useState("");
  const [department, setDepartment] = useState("");
  const [teamName, setTeamName] = useState("");
  const [rank, setRank] = useState("");
  const [score, setScore] = useState("");
  const [prize, setPrize] = useState("");

  const [certificateId] = useState(
    () =>
      `SAH-2026-${Date.now().toString().slice(-8)}`
  );

  const [generated, setGenerated] = useState(false);

  const issueDate = new Date().toLocaleDateString(
    "en-IN",
    {
      day: "2-digit",
      month: "long",
      year: "numeric",
    }
  );

  const generateCertificate = () => {
    if (!name.trim()) {
      alert("Please enter participant name.");
      return;
    }

    if (!department.trim()) {
      alert("Please enter department.");
      return;
    }

    if (!rank.trim()) {
      alert("Please enter rank.");
      return;
    }

    if (!score.trim()) {
      alert("Please enter score.");
      return;
    }

    if (!prize.trim()) {
      alert("Please enter prize.");
      return;
    }

    setGenerated(true);

    setTimeout(() => {
      window.print();
    }, 200);
  };

  return (
    <div className="ai-page certificate-page">
      <header className="ai-header certificate-screen-header">
        <div>
          <span className="section-label">CERTIFICATE ENGINE</span>
          <h1>AI Certificate Generator</h1>
          <p>
            Generate achievement certificates based on participant rank and score.
          </p>
        </div>

        <button className="ai-back" onClick={goBack}>
          ← BACK
        </button>
      </header>

      <main className="certificate-layout">
        <section className="certificate-form">
          <span className="section-label">PARTICIPANT DETAILS</span>
          <h2>Certificate Information</h2>

          <label>PARTICIPANT NAME</label>
          <input
            type="text"
            placeholder="Enter participant name"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />

          <label>DEPARTMENT</label>
          <input
            type="text"
            placeholder="Example: Computer Science"
            value={department}
            onChange={(e) => setDepartment(e.target.value)}
          />

          <label>TEAM NAME</label>
          <input
            type="text"
            placeholder="Enter team name"
            value={teamName}
            onChange={(e) => setTeamName(e.target.value)}
          />

          <label>RANK</label>
          <input
            type="number"
            min="1"
            placeholder="Enter rank"
            value={rank}
            onChange={(e) => setRank(e.target.value)}
          />

          <label>SCORE</label>
          <input
            type="number"
            min="0"
            placeholder="Enter score"
            value={score}
            onChange={(e) => setScore(e.target.value)}
          />

          <label>PRIZE</label>
          <input
            type="text"
            placeholder="Example: First Prize"
            value={prize}
            onChange={(e) => setPrize(e.target.value)}
          />

          <button
            className="certificate-btn"
            onClick={generateCertificate}
          >
            🏆 GENERATE CERTIFICATE
          </button>
        </section>

        <section className="certificate-preview">
          <div className="certificate-print-area">
            <div className="certificate">
              <div className="certificate-border">
                <div className="certificate-top">
                  <div className="certificate-logo-mark">

<img
            src="/hackathon-logo.png"
            alt="Hackathon Logo"
            className="participant-logo"
          />

                  </div>

                  <div>
                    <div className="certificate-college">
                      {COLLEGE_NAME}
                    </div>

                    <div className="certificate-competition">
                      {COMPETITION_NAME}
                    </div>
                  </div>
                </div>

                <div className="certificate-title-area">
                  <div className="certificate-line"></div>
                  
                  <h2>CERTIFICATE</h2>
              
                  <div className="certificate-line"></div>
                </div>

                <div className="certificate-body">
                  <p className="presented-text">
                    This certificate is proudly presented to
                  </p>

                  <h2 className="recipient-name">
                    {name || "PARTICIPANT NAME"}
                  </h2>

                  <div className="recipient-underline"></div>

                  <p className="department-text">
                    {department || "DEPARTMENT NAME"}
                  </p>

                  <p className="achievement-text">
                    For outstanding performance and achievement in the
                    <strong> {COMPETITION_NAME}</strong>
                    {teamName
                      ? ` as a member of ${teamName}.`
                      : "."}
                  </p>
                </div>

                <div className="certificate-details">
                  <div className="certificate-detail-box">
                    <span>RANK</span>
                    <strong>{rank || "--"}</strong>
                  </div>

                  <div className="certificate-detail-box">
                    <span>SCORE</span>
                    <strong>{score || "--"}</strong>
                  </div>

                  <div className="certificate-detail-box">
                    <span>PRIZE</span>
                    <strong>{prize || "--"}</strong>
                  </div>
                </div>

                <div className="certificate-bottom">
                  <div className="signature-block">
                    <div className="signature-line"></div>
                    
                    
                  </div>

                  <div className="certificate-seal"></div>

                  <div className="signature-block">
                    <div className="signature-line"></div>
                    
                    
                  </div>
                </div>

                <div className="certificate-meta">
                  
                  <span>Date: {issueDate}</span>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}

// ============================================================
// REGISTRATION
// ============================================================

const initialForm = {
  participant1: "",
  registerNumber1: "",
  year1: "",
  email1: "",
  phone1: "",

  participant2: "",
  registerNumber2: "",
  year2: "",
  email2: "",
  phone2: "",

  department: "",
  teamName: "",

  password1: "",
};

function Registration({ backToLogin }) {
  const [form, setForm] = useState(initialForm);
  const [errors, setErrors] = useState({});

  const [notice, setNotice] = useState({
    show: false,
    type: "",
    text: "",
  });

  const [loading, setLoading] = useState(false);

  const handleChange = (event) => {
    const { name, value } = event.target;

    let nextValue = value;

    if (name === "phone1" || name === "phone2") {
      nextValue = value.replace(/\D/g, "").slice(0, 10);
    }

    setForm((previous) => ({
      ...previous,
      [name]: nextValue,
    }));

    setErrors((previous) => ({
      ...previous,
      [name]: "",
    }));

    if (notice.show) {
      setNotice({
        show: false,
        type: "",
        text: "",
      });
    }
  };

  const validate = () => {
    const nextErrors = {};

    const requiredText = [
      ["participant1", "Enter participant 1 name"],
      ["registerNumber1", "Enter participant 1 register number"],
      ["participant2", "Enter participant 2 name"],
      ["registerNumber2", "Enter participant 2 register number"],
      ["teamName", "Enter team name"],
      ["password1", "Enter password"],
    ];

    requiredText.forEach(([key, message]) => {
      if (!form[key] || !form[key].trim()) {
        nextErrors[key] = message;
      }
    });

    if (!form.year1) {
      nextErrors.year1 = "Select participant 1 year";
    }

    if (!form.year2) {
      nextErrors.year2 = "Select participant 2 year";
    }

    if (!form.email1.trim()) {
      nextErrors.email1 = "Enter participant 1 email";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email1.trim())) {
      nextErrors.email1 = "Enter a valid email address";
    }

    if (!form.email2.trim()) {
      nextErrors.email2 = "Enter participant 2 email";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email2.trim())) {
      nextErrors.email2 = "Enter a valid email address";
    }

    if (!form.phone1.trim()) {
      nextErrors.phone1 = "Enter participant 1 phone number";
    } else if (form.phone1.length !== 10) {
      nextErrors.phone1 = "Phone number must be 10 digits";
    }

    if (!form.phone2.trim()) {
      nextErrors.phone2 = "Enter participant 2 phone number";
    } else if (form.phone2.length !== 10) {
      nextErrors.phone2 = "Phone number must be 10 digits";
    }

    if (!form.department) {
      nextErrors.department = "Select your department";
    }

    if (form.password1 && form.password1.length < 6) {
      nextErrors.password1 = "Password must contain at least 6 characters";
    }

    setErrors(nextErrors);

    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    setNotice({
      show: false,
      type: "",
      text: "",
    });

    if (!validate()) {
      setNotice({
        show: true,
        type: "error",
        text: "Please fill all required fields correctly.",
      });

      return;
    }

    setLoading(true);

    try {
      const response = await fetch(
        `${API_BASE}/api/auth/register`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            participant1: form.participant1.trim(),
            registerNumber1: form.registerNumber1.trim(),
            year1: form.year1,
            email1: form.email1.trim(),
            phone1: form.phone1,
            participant2: form.participant2.trim(),
            registerNumber2: form.registerNumber2.trim(),
            year2: form.year2,
            email2: form.email2.trim(),
            phone2: form.phone2,
            department: form.department,
            teamName: form.teamName.trim(),
            password1: form.password1,
          }),
        }
      );

      let data = {};

      try {
        data = await response.json();
      } catch {
        data = {};
      }

      if (!response.ok) {
        throw new Error(
          data.message || data.error || "Registration failed."
        );
      }

      setNotice({
        show: true,
        type: "success",
        text: "🎉 Team registration successful! You can now login.",
      });

      setForm(initialForm);
      setErrors({});
    } catch (error) {
      console.error("Registration error:", error);

      setNotice({
        show: true,
        type: "error",
        text: error.message || "Unable to connect to backend.",
      });
    } finally {
      setLoading(false);
    }
  };

  const fieldClass = (name) =>
    errors[name] ? "invalid" : "";

  return (
    <>
      <div className="bg-animation">
        <div className="orb orb1"></div>
        <div className="orb orb2"></div>
        <div className="orb orb3"></div>
      </div>

      <main className="auth-wrapper">
        <section className="auth-card">
          <div className="brand">
            <img
              src="/hackathon-logo.png"
              alt="Hackathon logo"
              className="hackathon-logo"
            />

            <h1>HACKATHON</h1>

            <p className="tagline">
              Innovate • Build • Compete
            </p>
          </div>

          <h2 className="form-title">
            Hackathon Registration Form
          </h2>

          <p className="form-subtitle">
            Register your team to participate in the hackathon
          </p>

          <form
            id="registerForm"
            noValidate
            onSubmit={handleSubmit}
          >
            <div className="section-title">
              Participant 1 Details
            </div>

            <div className="form-group">
              <label htmlFor="participant1">Enter your Name</label>
              <input
                type="text"
                id="participant1"
                name="participant1"
                value={form.participant1}
                onChange={handleChange}
                className={fieldClass("participant1")}
              />
              <span className="error-message">{errors.participant1}</span>
            </div>

            <div className="form-group">
              <label htmlFor="registerNumber1">Enter your Register Number</label>
              <input
                type="text"
                id="registerNumber1"
                name="registerNumber1"
                value={form.registerNumber1}
                onChange={handleChange}
                className={fieldClass("registerNumber1")}
              />
              <span className="error-message">{errors.registerNumber1}</span>
            </div>

            <div className="form-group">
              <label htmlFor="year1">Enter your year</label>
              <select
                id="year1"
                name="year1"
                value={form.year1}
                onChange={handleChange}
                className={fieldClass("year1")}
              >
                <option value="">-- Select Year --</option>
                <option value="1st Year">1st Year</option>
                <option value="2nd Year">2nd Year</option>
                <option value="3rd Year">3rd Year</option>
                <option value="4th Year">4th Year</option>
              </select>
              <span className="error-message">{errors.year1}</span>
            </div>

            <div className="form-group">
              <label htmlFor="email1">Enter your Email Address</label>
              <input
                type="email"
                id="email1"
                name="email1"
                value={form.email1}
                onChange={handleChange}
                className={fieldClass("email1")}
              />
              <span className="error-message">{errors.email1}</span>
            </div>

            <div className="form-group">
              <label htmlFor="phone1">Enter your Phone Number</label>
              <input
                type="tel"
                id="phone1"
                name="phone1"
                maxLength="10"
                value={form.phone1}
                onChange={handleChange}
                className={fieldClass("phone1")}
              />
              <span className="error-message">{errors.phone1}</span>
            </div>

            <div className="section-title">
              Participant 2 Details
            </div>

            <div className="form-group">
              <label htmlFor="participant2">Enter your Name</label>
              <input
                type="text"
                id="participant2"
                name="participant2"
                value={form.participant2}
                onChange={handleChange}
                className={fieldClass("participant2")}
              />
              <span className="error-message">{errors.participant2}</span>
            </div>

            <div className="form-group">
              <label htmlFor="registerNumber2">Enter your Register Number</label>
              <input
                type="text"
                id="registerNumber2"
                name="registerNumber2"
                value={form.registerNumber2}
                onChange={handleChange}
                className={fieldClass("registerNumber2")}
              />
              <span className="error-message">{errors.registerNumber2}</span>
            </div>

            <div className="form-group">
              <label htmlFor="year2">Participant 2 Year</label>
              <select
                id="year2"
                name="year2"
                value={form.year2}
                onChange={handleChange}
                className={fieldClass("year2")}
              >
                <option value="">-- Select Year --</option>
                <option value="1st Year">1st Year</option>
                <option value="2nd Year">2nd Year</option>
                <option value="3rd Year">3rd Year</option>
                <option value="4th Year">4th Year</option>
              </select>
              <span className="error-message">{errors.year2}</span>
            </div>

            <div className="form-group">
              <label htmlFor="email2">Enter your Email Address</label>
              <input
                type="email"
                id="email2"
                name="email2"
                value={form.email2}
                onChange={handleChange}
                className={fieldClass("email2")}
              />
              <span className="error-message">{errors.email2}</span>
            </div>

            <div className="form-group">
              <label htmlFor="phone2">Enter your Phone Number</label>
              <input
                type="tel"
                id="phone2"
                name="phone2"
                maxLength="10"
                value={form.phone2}
                onChange={handleChange}
                className={fieldClass("phone2")}
              />
              <span className="error-message">{errors.phone2}</span>
            </div>

            <div className="section-title">
              Academic Details
            </div>

            <div className="form-group">
              <label htmlFor="department">Department</label>
              <select
                id="department"
                name="department"
                value={form.department}
                onChange={handleChange}
                className={fieldClass("department")}
              >
                <option value="">-- Select Department --</option>
                <option value="Computer Science">Computer Science</option>
                <option value="BCA">BCA</option>
                <option value="Data Science">Data Science</option>
                <option value="Information Technology">Information Technology</option>
                <option value="Artificial Intelligence">Artificial Intelligence</option>
                <option value="OTHER">Other</option>
              </select>
              <span className="error-message">{errors.department}</span>
            </div>

            <div className="section-title">
              Team Details
            </div>

            <div className="form-group">
              <label htmlFor="teamName">Enter your Team Name</label>
              <input
                type="text"
                id="teamName"
                name="teamName"
                value={form.teamName}
                onChange={handleChange}
                className={fieldClass("teamName")}
              />
              <span className="error-message">{errors.teamName}</span>
            </div>

            <div className="section-title">
              Account Password
            </div>

            <div className="form-group">
              <label htmlFor="password1">Create Password</label>
              <input
                type="password"
                id="password1"
                name="password1"
                value={form.password1}
                onChange={handleChange}
                className={fieldClass("password1")}
                placeholder="Create login password"
              />
              <span className="error-message">{errors.password1}</span>
            </div>

            <button
              type="submit"
              className="btn-primary"
              id="registerBtn"
              disabled={loading}
            >
              <span id="btnText">
                {loading ? "Registering..." : "REGISTER TEAM"}
              </span>

              <span
                className={`spinner ${loading ? "show" : ""}`}
              ></span>
            </button>

            {notice.show && (
              <div
                id="formNotice"
                className={`notice-box show ${notice.type}`}
              >
                {notice.text}
              </div>
            )}
          </form>

          <p className="switch-link">
            Already have an account?{" "}
            <button
              type="button"
              className="register-back-link"
              onClick={backToLogin}
            >
              Login
            </button>
          </p>

          <p className="footer">
            © 2026 Hackathon • All Rights Reserved
          </p>
        </section>
      </main>
    </>
  );
}

// ============================================================
// EXPORT
// ============================================================

export default App;
