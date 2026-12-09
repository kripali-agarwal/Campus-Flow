
import { useState, useEffect } from "react";
import { login, getMyProfile } from "./services/api";
import Dashboard from "./components/Dashboard";

function App() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [user, setUser] = useState(null);
  const [checkingSession, setCheckingSession] = useState(true);

  useEffect(() => {
    async function restoreSession() {
      const token = localStorage.getItem("campusflow_token");

      if (token) {
        try {
          const profile = await getMyProfile(token);
          setUser(profile);
        } catch {
          localStorage.removeItem("campusflow_token");
        }
      }

      setCheckingSession(false);
    }

    restoreSession();
  }, []);

  async function handleLogin(event) {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      const tokenData = await login(email, password);
      const profile = await getMyProfile(tokenData.access_token);

      localStorage.setItem("campusflow_token", tokenData.access_token);
      setUser(profile);
    } catch (err) {
      setError(err.message || "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }

  function handleLogout() {
    localStorage.removeItem("campusflow_token");
    setUser(null);
    setEmail("");
    setPassword("");
    setError("");
  }

  if (checkingSession) {
    return (
      <main
        style={{
          minHeight: "100vh",
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          fontFamily: "Arial, sans-serif",
        }}
      >
        <div style={{ textAlign: "center" }}>
          <h1>CampusFlow</h1>
          <p>Checking your session...</p>
        </div>
      </main>
    );
  }

  if (user) {
    return <Dashboard user={user} onLogout={handleLogout} />;
  }

  return (
    <main>
      <h1>CampusFlow</h1>
      <p>School Indent Management System</p>

      <form onSubmit={handleLogin}>
        <div>
          <label htmlFor="email">Email address</label>
          <input
            id="email"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
        </div>

        <div>
          <label htmlFor="password">Password</label>
          <input
            id="password"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />
        </div>

        {error && (
          <div
            role="alert"
            style={{
              color: "#b91c1c",
              backgroundColor: "#fee2e2",
              padding: "12px",
              borderRadius: "8px",
              marginTop: "12px",
            }}
          >
            {error}
          </div>
        )}

        <button type="submit" disabled={loading}>
          {loading ? "Logging in..." : "Log in"}
        </button>
      </form>
    </main>
  );
}

export default App;
