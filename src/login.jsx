import "./login.css";

function Login({
  selectedRole,
  setSelectedRole,
  email,
  setEmail,
  password,
  setPassword,
  login,
  error,
  backHome,
}) {
  return (
    <div className="login-page">

      {/* Background */}
      <div className="login-grid"></div>
      <div className="login-glow"></div>

      <div className="login-container">

        {/* Back Home */}
        <button
          className="back-button"
          onClick={backHome}
        >
          ← BACK TO HOME
        </button>

        {/* AI Logo */}
        <img
            src="/hackathon-logo.png"
            alt="Hackathon Logo"
            className="hackathon-logo"
          />

        {/* Portal */}
        <div className="portal-label">
          SECURE ACCESS PORTAL
        </div>

        <h1>
           HACKATHON<span></span>
        </h1>

        <p className="login-description">
          Select your role to access the hackathon platform.
        </p>

        {/* Role Label */}
        <div className="role-label">
          SELECT YOUR ROLE
        </div>

        {/* Role Cards */}
        <div className="role-grid">

          {/* ADMIN */}
          <button
            type="button"
            className={`role-card ${
              selectedRole === "admin" ? "active" : ""
            }`}
            onClick={() => setSelectedRole("admin")}
          >
            <div className="role-icon">⚙</div>

            <strong>ADMIN</strong>

           

            {selectedRole === "admin" && (
              <div className="role-check">✓</div>
            )}
          </button>

          {/* PARTICIPANT */}
          <button
            type="button"
            className={`role-card ${
              selectedRole === "participant" ? "active" : ""
            }`}
            onClick={() => setSelectedRole("participant")}
          >
            <div className="role-icon">♟</div>

            <strong>PARTICIPANT</strong>

            
            {selectedRole === "participant" && (
              <div className="role-check">✓</div>
            )}
          </button>

          {/* JUDGE */}
          <button
            type="button"
            className={`role-card ${
              selectedRole === "judge" ? "active" : ""
            }`}
            onClick={() => setSelectedRole("judge")}
          >
            <div className="role-icon">♟</div>

            <strong>JUDGE</strong>

            

            {selectedRole === "judge" && (
              <div className="role-check">✓</div>
            )}
          </button>

        </div>

        {/* Current Role */}
        <div className="signing-box">
          <span className="live-dot"></span>
          Signing in as{" "}
          <strong>
            {selectedRole.toUpperCase()}
          </strong>
        </div>

        {/* Username */}
        <label>
          EMAIL / USERNAME
        </label>

        <input
          type="text"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Enter your registered email"
        />

        {/* Password */}
        <label>
          PASSWORD
        </label>

        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Enter your password"
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              login();
            }
          }}
        />

        {/* Error */}
        {error && (
          <div className="login-error">
            {error}
          </div>
        )}

        {/* Login Button */}
        <button
          type="button"
          className="access-button"
          onClick={login}
        >
          ACCESS {selectedRole.toUpperCase()} PORTAL →
        </button>

        {/* Footer */}
        <div className="login-footer">
          🔒 Secure authentication • AI monitored ecosystem
        </div>

      </div>
    </div>
  );
}

export default Login;
