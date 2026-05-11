import { useEffect, useMemo, useState } from "react";
import "./style.css";

const API_BASE = "http://localhost:5000/api";

function formatDuration(seconds = 0) {
  const total = Math.max(0, Number(seconds) || 0);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  if (hours) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}

function normalizeDomain(value = "") {
  return value
    .replace(/^https?:\/\//i, "")
    .replace(/^www\./i, "")
    .split("/")[0]
    .trim()
    .toLowerCase();
}

async function api(path, options = {}) {
  const { authToken } = await chrome.storage.local.get("authToken");
  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
      ...(options.headers || {}),
    },
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || "Request failed");
  return data;
}

function AuthView({ onLogin }) {
  const [mode, setMode] = useState("login");
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [error, setError] = useState("");

  async function submit(event) {
    event.preventDefault();
    setError("");

    try {
      const path = mode === "login" ? "/auth/login" : "/auth/register";
      const data = await api(path, {
        method: "POST",
        body: JSON.stringify(form),
      });

      await chrome.storage.local.set({
        authToken: data.token,
        user: data.user,
        preferences: data.user.preferences,
      });

      chrome.runtime.sendMessage({ type: "REFRESH_PREFERENCES" });
      onLogin(data.user);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <main className="shell auth">
      <h1>Productivity Tracker</h1>
      <p>Sign in to sync preferences, blocked sites, and reports across devices.</p>

      <form onSubmit={submit}>
        {mode === "register" && (
          <label>
            Name
            <input
              value={form.name}
              onChange={(event) => setForm({ ...form, name: event.target.value })}
              required
            />
          </label>
        )}
        <label>
          Email
          <input
            type="email"
            value={form.email}
            onChange={(event) => setForm({ ...form, email: event.target.value })}
            required
          />
        </label>
        <label>
          Password
          <input
            type="password"
            value={form.password}
            onChange={(event) => setForm({ ...form, password: event.target.value })}
            minLength={6}
            required
          />
        </label>
        {error && <div className="error">{error}</div>}
        <button type="submit">{mode === "login" ? "Login" : "Create account"}</button>
      </form>

      <button className="link" onClick={() => setMode(mode === "login" ? "register" : "login")}>
        {mode === "login" ? "Need an account?" : "Already registered?"}
      </button>
    </main>
  );
}

function Dashboard({ user, onLogout }) {
  const [preferences, setPreferences] = useState(user.preferences || {});
  const [blockedInput, setBlockedInput] = useState("");
  const [productiveInput, setProductiveInput] = useState("");
  const [report, setReport] = useState(null);
  const [message, setMessage] = useState("");

  const totalSites = useMemo(() => report?.sites || [], [report]);

  async function loadReport() {
    await chrome.runtime.sendMessage({ type: "SYNC_NOW" });
    const data = await api("/reports/daily");
    setReport(data);
  }

  async function savePreferences(nextPreferences) {
    const saved = await api("/preferences", {
      method: "PUT",
      body: JSON.stringify(nextPreferences),
    });

    setPreferences(saved);
    await chrome.storage.local.set({ preferences: saved });
    chrome.runtime.sendMessage({ type: "REFRESH_PREFERENCES" });
    setMessage("Preferences synced");
    setTimeout(() => setMessage(""), 1800);
  }

  function addSite(type, value) {
    const domain = normalizeDomain(value);
    if (!domain) return;

    const key = type === "blocked" ? "blockedSites" : "productiveSites";
    const next = {
      ...preferences,
      [key]: [...new Set([...(preferences[key] || []), domain])],
    };

    savePreferences(next);
    if (type === "blocked") setBlockedInput("");
    if (type === "productive") setProductiveInput("");
  }

  function removeSite(type, domain) {
    const key = type === "blocked" ? "blockedSites" : "productiveSites";
    savePreferences({
      ...preferences,
      [key]: (preferences[key] || []).filter((site) => site !== domain),
    });
  }

  async function logout() {
    await chrome.storage.local.remove(["authToken", "user", "preferences"]);
    onLogout();
  }

  useEffect(() => {
    loadReport().catch(() => setReport(null));
  }, []);

  return (
    <main className="shell">
      <header className="topbar">
        <div>
          <span className="eyebrow">Daily report</span>
          <h1>{report ? `${report.productivityScore}% productive` : "Today"}</h1>
        </div>
        <button className="ghost" onClick={logout}>Logout</button>
      </header>

      <section className="metrics">
        <article>
          <span>Total</span>
          <strong>{formatDuration(report?.totalSeconds)}</strong>
        </article>
        <article>
          <span>Productive</span>
          <strong>{formatDuration(report?.productiveSeconds)}</strong>
        </article>
        <article>
          <span>Distracting</span>
          <strong>{formatDuration(report?.distractingSeconds)}</strong>
        </article>
      </section>

      <section className="panel">
        <div className="panel-head">
          <h2>Distracting sites</h2>
          <button className="small" onClick={loadReport}>Sync</button>
        </div>
        <div className="row">
          <input
            placeholder="youtube.com"
            value={blockedInput}
            onChange={(event) => setBlockedInput(event.target.value)}
          />
          <button onClick={() => addSite("blocked", blockedInput)}>Block</button>
        </div>
        <div className="chips">
          {(preferences.blockedSites || []).map((site) => (
            <button key={site} onClick={() => removeSite("blocked", site)}>{site}</button>
          ))}
        </div>
      </section>

      <section className="panel">
        <h2>Productive sites</h2>
        <div className="row">
          <input
            placeholder="github.com"
            value={productiveInput}
            onChange={(event) => setProductiveInput(event.target.value)}
          />
          <button onClick={() => addSite("productive", productiveInput)}>Add</button>
        </div>
        <div className="chips positive">
          {(preferences.productiveSites || []).map((site) => (
            <button key={site} onClick={() => removeSite("productive", site)}>{site}</button>
          ))}
        </div>
      </section>

      <section className="panel">
        <h2>Top sites today</h2>
        <div className="site-list">
          {totalSites.length === 0 && <p className="muted">No browsing data synced yet.</p>}
          {totalSites.slice(0, 6).map((site) => (
            <div className="site-row" key={site.domain}>
              <span>{site.domain}</span>
              <strong>{formatDuration(site.seconds)}</strong>
            </div>
          ))}
        </div>
      </section>

      {message && <div className="toast">{message}</div>}
    </main>
  );
}

export default function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    chrome.storage.local.get("user").then(({ user: storedUser }) => {
      setUser(storedUser || null);
      setLoading(false);
    });
  }, []);

  if (loading) return <main className="shell">Loading...</main>;
  if (!user) return <AuthView onLogin={setUser} />;
  return <Dashboard user={user} onLogout={() => setUser(null)} />;
}
