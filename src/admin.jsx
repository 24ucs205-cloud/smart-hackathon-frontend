import { useEffect, useState } from "react";
import { API } from "./config";
import { Client } from "@stomp/stompjs";
import SockJS from "sockjs-client";
import "./admin.css";

function Admin({
  logout,
  openProctoring,
  openLiveIntelligence,
  openQuestionGenerator,
  openCertificate,
}) {
  const [dashboard, setDashboard] = useState({
    participants: 0,
    teams: 0,
    judges: 0,
    aiAlerts: 0,
  });

  const [loading, setLoading] = useState(true);

  const [proctoringAlerts, setProctoringAlerts] = useState([]);

  const [competitionStatus, setCompetitionStatus] = useState("NOT_STARTED");
  const [activeRound, setActiveRound] = useState(null);
  const [timeLeft, setTimeLeft] = useState(0);
  const [competitionLoading, setCompetitionLoading] = useState(false);

  const formatTime = (seconds) => {
    const safeSeconds = Math.max(0, Number(seconds) || 0);
    const hours = Math.floor(safeSeconds / 3600);
    const minutes = Math.floor((safeSeconds % 3600) / 60);
    const secs = safeSeconds % 60;

    return [
      hours.toString().padStart(2, "0"),
      minutes.toString().padStart(2, "0"),
      secs.toString().padStart(2, "0"),
    ].join(":");
  };

  const getResponseData = async (response) => {
    const text = await response.text();

    if (!text || !text.trim()) {
      return {};
    }

    try {
      return JSON.parse(text);
    } catch (error) {
      console.warn("Response is not valid JSON:", text);
      return {};
    }
  };

  useEffect(() => {
    const loadDashboard = async () => {
      try {
        const token = localStorage.getItem("token");

        const dashboardResponse = await fetch(
          API + "/api/admin/dashboard",
          {
            method: "GET",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
          }
        );

        if (!dashboardResponse.ok) {
          throw new Error(
            `Dashboard request failed: ${dashboardResponse.status}`
          );
        }

        const dashboardData = await getResponseData(dashboardResponse);

        console.log("Admin dashboard data:", dashboardData);

        let alertsData = [];

        try {
          const alertsResponse = await fetch(
            API + "/api/proctoring/alerts",
            {
              method: "GET",
              headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${token}`,
              },
            }
          );

          if (alertsResponse.ok) {
            const responseData = await getResponseData(alertsResponse);

            if (Array.isArray(responseData)) {
              alertsData = responseData;
              setProctoringAlerts(responseData);
            }
          }
        } catch (alertError) {
          console.error("Proctoring alerts load error:", alertError);
        }

        setDashboard({
          participants: Number(dashboardData.participants) || 0,
          teams: Number(dashboardData.teams) || 0,
          judges: Number(dashboardData.judges) || 0,
          aiAlerts: Array.isArray(alertsData) ? alertsData.length : 0,
        });
      } catch (error) {
        console.error("Admin dashboard error:", error);
      } finally {
        setLoading(false);
      }
    };

    loadDashboard();
  }, []);

  useEffect(() => {
    console.log("ADMIN PROCTORING WEBSOCKET STARTED");

    const client = new Client({
      webSocketFactory: () => new SockJS(API + "/ws"),
      reconnectDelay: 5000,

      onConnect: () => {
        console.log("Admin Proctoring WebSocket connected");

        client.subscribe("/topic/alerts", (message) => {
          try {
            if (!message.body) {
              console.warn("Empty alert message received");
              return;
            }

            const alert = JSON.parse(message.body);

            console.log("🔥 LIVE PROCTORING ALERT:", alert);

            setProctoringAlerts((previousAlerts) => {
              const alreadyExists = previousAlerts.some(
                (item) =>
                  item.id &&
                  alert.id &&
                  item.id === alert.id
              );

              if (alreadyExists) {
                console.log("Duplicate alert ignored:", alert.id);
                return previousAlerts;
              }

              return [alert, ...previousAlerts];
            });

            setDashboard((previous) => ({
              ...previous,
              aiAlerts: Number(previous.aiAlerts || 0) + 1,
            }));
          } catch (error) {
            console.error("❌ Proctoring alert parse error:", error);
          }
        });
      },

      onStompError: (frame) => {
        console.error("❌ Admin Proctoring STOMP error:", frame);
      },

      onWebSocketError: (error) => {
        console.error("❌ Admin Proctoring WebSocket error:", error);
      },

      onDisconnect: () => {
        console.log("Admin Proctoring WebSocket disconnected");
      },
    });

    client.activate();

    return () => {
      client.deactivate();
    };
  }, []);

  useEffect(() => {
    console.log("ADMIN COMPETITION WEBSOCKET STARTED");

    const client = new Client({
      webSocketFactory: () => new SockJS(API + "/ws"),
      reconnectDelay: 5000,

      onConnect: () => {
        console.log("Admin Competition WebSocket connected");

        client.subscribe("/topic/competition", (message) => {
          try {
            if (!message.body) {
              return;
            }

            const data = JSON.parse(message.body);

            console.log("LIVE COMPETITION UPDATE:", data);

            if (data.type === "COMPETITION_STOPPED") {
              setCompetitionStatus("STOPPED");
              setActiveRound(null);
              setTimeLeft(0);
              return;
            }

            if (data.type === "COMPETITION_STATUS") {
              const status = data.status || "NOT_STARTED";
              const round = data.round || data.activeRound || null;
              const remaining = Number(data.remainingSeconds) || 0;

              setCompetitionStatus(status);
              setActiveRound(round);
              setTimeLeft(remaining);
            }
          } catch (error) {
            console.error("Competition WebSocket parse error:", error);
          }
        });
      },

      onStompError: (frame) => {
        console.error("Competition STOMP error:", frame);
      },

      onWebSocketError: (error) => {
        console.error("Competition WebSocket error:", error);
      },
    });

    client.activate();

    return () => {
      client.deactivate();
    };
  }, []);

  useEffect(() => {
    const loadCompetitionStatus = async () => {
      try {
        const token = localStorage.getItem("token");

        const response = await fetch(
          API + "/api/competition/status",
          {
            method: "GET",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
          }
        );

        if (!response.ok) {
          throw new Error(
            `Competition status failed: ${response.status}`
          );
        }

        const data = await getResponseData(response);

        console.log("Competition status:", data);

        setCompetitionStatus(data.status || "NOT_STARTED");
        setActiveRound(data.activeRound || data.round || null);
        setTimeLeft(Number(data.remainingSeconds) || 0);
      } catch (error) {
        console.error("Competition status error:", error);
      }
    };

    loadCompetitionStatus();
  }, []);

  const runCompetitionAction = async (
    endpoint,
    actionLabel,
    fallbackStatus,
    fallbackRound
  ) => {
    try {
      setCompetitionLoading(true);

      const token = localStorage.getItem("token");

      const response = await fetch(
        `${API}/api/competition/${endpoint}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await getResponseData(response);

      if (!response.ok) {
        throw new Error(
          data.message || data.error || `Failed to ${actionLabel}`
        );
      }

      setCompetitionStatus(data.status || fallbackStatus);

      setActiveRound(
        data.activeRound || data.round || fallbackRound
      );

      setTimeLeft(Number(data.remainingSeconds) || 0);
    } catch (error) {
      console.error(`${actionLabel} error:`, error);
      alert(error.message || `Failed to ${actionLabel}`);
    } finally {
      setCompetitionLoading(false);
    }
  };

  const startRoundI = () =>
    runCompetitionAction(
      "start-round-i",
      "start Round I",
      "ROUND_I_ACTIVE",
      "ROUND_I"
    );

  const startRoundII = () =>
    runCompetitionAction(
      "start-round-ii",
      "start Round II",
      "ROUND_II_ACTIVE",
      "ROUND_II"
    );

  const stopRoundI = () =>
    runCompetitionAction(
      "stop-round-i",
      "stop Round I",
      "STOPPED",
      null
    );

  const stopRoundII = () =>
    runCompetitionAction(
      "stop-round-ii",
      "stop Round II",
      "STOPPED",
      null
    );

  const participantCount = loading ? "..." : dashboard.participants;
  const teamCount = loading ? "..." : dashboard.teams;
  const judgeCount = loading ? "..." : dashboard.judges;
  const alertCount = proctoringAlerts.length;

  return (
    <div className="admin-page">
      <header className="admin-header">
        <div className="admin-brand">
          <img
            src="/hackathon-logo.png"
            alt="Hackathon Logo"
            className="hackathon-logo"
          />

          <div>
            <h2>HACKATHON</h2>
            <span>ADMIN CONTROL CENTER</span>
          </div>
        </div>

        <button className="admin-logout" onClick={logout}>
          LOGOUT
        </button>
      </header>

      <main className="admin-content">
        <div className="admin-title">
          <div>
            <span className="section-label">COMMAND CENTER</span>
            <h1>Competition Dashboard</h1>
            <p>
              Manage the complete Smart AI Hackathon ecosystem.
            </p>
          </div>
        </div>

        <section className="stats-grid">
          <div className="stat-card">
            <span>PARTICIPANTS</span>
            <strong>{participantCount}</strong>
            <small>REGISTERED</small>
          </div>

          <div className="stat-card">
            <span>TEAMS</span>
            <strong>{teamCount}</strong>
            <small>ACTIVE TEAMS</small>
          </div>

          <div className="stat-card">
            <span>JUDGES</span>
            <strong>{judgeCount}</strong>
            <small>AVAILABLE</small>
          </div>

          <div className="stat-card danger">
            <span>AI ALERTS</span>
            <strong>{alertCount}</strong>
            <small>REQUIRES REVIEW</small>
          </div>
        </section>
                <section className="competition-panel">
          <span className="section-label">
            COMPETITION CONTROL
          </span>

          <h2>Competition Ready</h2>

          <div className="timer-area">
            <span>TIME REMAINING</span>

            <strong>{formatTime(timeLeft)}</strong>

            <small>
              {competitionStatus === "ROUND_I_ACTIVE"
                ? "Round I Active"
                : competitionStatus === "ROUND_II_ACTIVE"
                ? "Round II Active"
                : competitionStatus === "STOPPED"
                ? "Competition Stopped"
                : competitionStatus === "COMPLETED"
                ? "Competition Completed"
                : "Select a competition round"}
            </small>
          </div>

          <div className="competition-buttons">
            <button
              className="morning-button"
              onClick={startRoundI}
              disabled={
                competitionLoading ||
                competitionStatus === "ROUND_I_ACTIVE" ||
                competitionStatus === "ROUND_II_ACTIVE"
              }
            >
              ▶ START ROUND I
              <small>60 MINUTES</small>
            </button>

            <button
              className="stop-button"
              onClick={stopRoundI}
              disabled={
                competitionLoading ||
                competitionStatus !== "ROUND_I_ACTIVE"
              }
            >
              ■ STOP ROUND I
            </button>

            <button
              className="evening-button"
              onClick={startRoundII}
              disabled={
                competitionLoading ||
                competitionStatus === "ROUND_I_ACTIVE" ||
                competitionStatus === "ROUND_II_ACTIVE"
              }
            >
              ▶ START ROUND II
              <small>60 MINUTES</small>
            </button>

            <button
              className="stop-button"
              onClick={stopRoundII}
              disabled={
                competitionLoading ||
                competitionStatus !== "ROUND_II_ACTIVE"
              }
            >
              ■ STOP ROUND II
            </button>
          </div>
        </section>

        <section className="module-section">
          <div className="module-heading">
            <span className="section-label">LIVE MONITORING</span>
            <h2>AI Proctoring Alerts</h2>
            <p>
              Real-time suspicious activity signals from participants.
            </p>
          </div>

          <div className="proctoring-alerts">
            {proctoringAlerts.length === 0 ? (
              <div className="no-alerts">
                ✓ No proctoring alerts
              </div>
            ) : (
              proctoringAlerts.slice(0, 8).map((alert, index) => (
                <div
                  className="proctoring-alert"
                  key={
                    alert.id ||
                    `${alert.timestamp}-${index}`
                  }
                >
                  <div className="alert-main">
                    <strong>
                      {alert.eventType || "SECURITY EVENT"}
                    </strong>

                    <span>
                      Team:{" "}
                      {alert.teamName || "Unknown Team"}
                    </span>

                    <span>
                      Participant:{" "}
                      {alert.participantName ||
                        alert.participantId ||
                        "Unknown"}
                    </span>
                  </div>

                  <div className="alert-message">
                    {alert.message ||
                      "Security event detected."}
                  </div>

                  <div className="alert-meta">
                    <span>
                      {alert.timestamp
                        ? new Date(
                            alert.timestamp
                          ).toLocaleTimeString()
                        : "Now"}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        <section className="module-section">
          <div className="module-heading">
            <span className="section-label">
              INTELLIGENT CONTROL
            </span>

            <h2>AI & Competition Modules</h2>

            <p>
              Powerful AI tools for competition management.
            </p>
          </div>

          <div className="module-grid">
            <Module
              icon="🛡️"
              title="AI PROCTORING"
              text="Monitor participant activity."
              onClick={openProctoring}
              special
            />

            <Module
              icon="📡"
              title="LIVE INTELLIGENCE"
              text="Monitor live competition analytics."
              onClick={openLiveIntelligence}
              special
            />

            <Module
              icon="🏆"
              title="AI CERTIFICATE"
              text="Generate certificates based on rank and score."
              onClick={openCertificate}
              special
            />
          </div>
        </section>

        <section className="module-section">
          <div className="module-heading">
            <span className="section-label">
              ECOSYSTEM MANAGEMENT
            </span>

            <h2>Competition Management</h2>
          </div>

          <div className="management-grid">
            <Management
              icon="👥"
              title="PARTICIPANTS"
              number={participantCount}
              text="Manage participants"
            />

            <Management
              icon="👨‍👩‍👧"
              title="TEAMS"
              number={teamCount}
              text="Manage teams"
            />

            <Management
              icon="⚖️"
              title="JUDGES"
              number={judgeCount}
              text="Manage judges"
            />

            <Management
              icon="📤"
              title="SUBMISSIONS"
              number="96"
              text="Review submissions"
            />
          </div>
        </section>

        <section className="round-info">
          <div className="round-card morning">
            <span>ROUND 01</span>

            <h3>ROUND I</h3>

            <p>Programming Competition</p>

            <div className="round-details">
              <span>⏱ 60 MINUTES</span>
              <span>💻 C / C++ / JAVA</span>
            </div>
          </div>

          <div className="round-card evening">
            <span>ROUND 02</span>

            <h3>ROUND II</h3>

            <p>Web Development Challenge</p>

            <div className="round-details">
              <span>⏱ 60 MINUTES</span>
              <span>🌐 HTML / CSS / JS</span>
            </div>
          </div>
        </section>
      </main>
            <footer className="admin-footer">
        <span>● SECURE ADMIN ENVIRONMENT</span>
        <span>AI MONITORED</span>
        <span>REAL-TIME INTELLIGENCE</span>
      </footer>
    </div>
  );
}

function Module({
  icon,
  title,
  text,
  onClick,
  special,
}) {
  return (
    <div
      className={`admin-module ${
        special ? "special-module" : ""
      }`}
    >
      <div className="module-icon">
        {icon}
      </div>

      <h3>{title}</h3>

      <p>{text}</p>

      <button
        className="open-module-btn"
        onClick={onClick}
      >
        OPEN MODULE →
      </button>
    </div>
  );
}

function Management({
  icon,
  title,
  number,
  text,
}) {
  return (
    <div className="management-card">
      <div className="management-icon">
        {icon}
      </div>

      <div>
        <span>{title}</span>
        <strong>{number}</strong>
        <small>{text}</small>
      </div>
    </div>
  );
}

export default Admin;