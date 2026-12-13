import "./home.css";

function Home({ onEnter, onRegister }) {
  return (
    <div className="home-page">

      {/* Background */}
      <div className="bg-grid"></div>
      <div className="bg-glow glow-one"></div>
      <div className="bg-glow glow-two"></div>

      {/* Floating particles */}
      <div className="particles">
        <span></span>
        <span></span>
        <span></span>
        <span></span>
        <span></span>
        <span></span>
        <span></span>
        <span></span>
      </div>

      {/* HEADER */}
      <header className="home-header">

        <div className="brand">
          <img
            src="/hackathon-logo.png"
            alt="Hackathon Logo"
            className="hackathon-logo"
          />

          <div className="brand-text">
            <h2>HACKATHON</h2>
            <p>INNOVATE <b>•</b> BUILD <b>•</b> COMPETE</p>
          </div>
        </div>

        <div className="ai-platform">
          <span className="platform-dot"></span>
          AI POWERED PLATFORM
        </div>

      </header>

      {/* MAIN */}
      <main className="home-main">

        {/* LEFT CONTENT */}
        <section className="hero-content">

          <div className="hero-badge">
            <span>✦</span>
            AI POWERED
            <b>•</b>
            LIVE COMPETITION
          </div>

          <h1>
            SMART AI
            <br />
            <span>HACKATHON</span>
          </h1>

          <p className="hero-description">
            Intelligent competition environment
            <br />
            for participants, judges and administrators.
          </p>

          <button className="login-btn" onClick={onEnter}>
            <span>LOGIN</span>
            <strong>→</strong>
          </button>
          <button className="register-btn" onClick={onRegister}>
  <span>REGISTER</span>
  <strong>→</strong>
</button>

        </section>

        {/* RIGHT AI VISUAL */}
        <section className="ai-visual">

          <div className="orbit orbit-one"></div>
          <div className="orbit orbit-two"></div>
          <div className="orbit orbit-three"></div>

          <div className="ai-ring ring-one"></div>
          <div className="ai-ring ring-two"></div>

          {/* AI CORE */}
          <div className="ai-core">
            <div className="core-glow"></div>
            <span>AI</span>
          </div>

          {/* TOP NODE */}
          <div className="ai-node node-top">
            <div className="node-icon">◈</div>
            <span>AI PROCTORING</span>
          </div>

          {/* LEFT NODE */}
          <div className="ai-node node-left">
            <div className="node-icon">⌁</div>
            <span>SMART ANALYTICS</span>
          </div>

          {/* RIGHT NODE */}
          <div className="ai-node node-right">
            <div className="node-icon">✓</div>
            <span>LIVE EVALUATION</span>
          </div>

          {/* BOTTOM NODE */}
          <div className="ai-node node-bottom">
            <div className="node-icon">♙</div>
            <span>AI GUARDIAN</span>
          </div>

          {/* PLATFORM */}
          <div className="ai-platform-base">
            <div className="base-ring base-one"></div>
            <div className="base-ring base-two"></div>
            <div className="base-ring base-three"></div>
            <div className="base-light"></div>
          </div>

        </section>

      </main>

      {/* FOOTER FEATURES */}
      <footer className="home-footer">

        <div className="footer-item">
          <div className="footer-icon">◇</div>
          <div>
            <strong>SECURE ENVIRONMENT</strong>
            <span>Your data is protected</span>
          </div>
        </div>

        <div className="footer-divider"></div>

        <div className="footer-item">
          <div className="footer-icon">ϟ</div>
          <div>
            <strong>REAL-TIME MONITORING</strong>
            <span>Live tracking & analytics</span>
          </div>
        </div>

        <div className="footer-divider"></div>

        <div className="footer-item">
          <div className="footer-icon">◎</div>
          <div>
            <strong>AI MONITORED</strong>
            <span>Smart & fair competition</span>
          </div>
        </div>

        <div className="footer-divider"></div>

        <div className="footer-item">
          <div className="footer-icon">♢</div>
          <div>
            <strong>BUILT FOR INNOVATION</strong>
            <span>Building the future</span>
          </div>
        </div>

      </footer>

    </div>
  );
}

export default Home;

