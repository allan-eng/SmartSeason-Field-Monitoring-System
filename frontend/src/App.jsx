import { useEffect, useMemo, useState } from "react";
import axios from "axios";
import "./App.css";

const API_BASE_URL = "http://localhost:5000/api";
const STAGES = ["Planted", "Growing", "Ready", "Harvested"];

const api = axios.create({ baseURL: API_BASE_URL });

function StatCard({ label, value }) {
  return (
    <div className="stat-card">
      <p>{label}</p>
      <h3>{value}</h3>
    </div>
  );
}

function App() {
  const [email, setEmail] = useState("admin@smartseason.com");
  const [password, setPassword] = useState("password123");
  const [token, setToken] = useState("");
  const [user, setUser] = useState(null);
  const [fields, setFields] = useState([]);
  const [agents, setAgents] = useState([]);
  const [summary, setSummary] = useState({ totalFields: 0, statusBreakdown: {} });
  const [newField, setNewField] = useState({
    name: "",
    cropType: "",
    plantingDate: "",
    currentStage: "Planted",
    assignedAgentId: "",
  });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const authHeaders = useMemo(
    () => ({ headers: { Authorization: `Bearer ${token}` } }),
    [token],
  );

  async function login(event) {
    event.preventDefault();
    setError("");
    try {
      const { data } = await api.post("/auth/login", { email, password });
      setToken(data.token);
      setUser(data.user);
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Login failed.");
    }
  }

  async function loadData() {
    if (!token) return;
    setLoading(true);
    try {
      const [fieldsRes, dashboardRes] = await Promise.all([
        api.get("/fields", authHeaders),
        api.get("/dashboard", authHeaders),
      ]);
      setFields(fieldsRes.data);
      setSummary(dashboardRes.data);

      if (user?.role === "admin") {
        const agentsRes = await api.get("/agents", authHeaders);
        setAgents(agentsRes.data);
      }
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Failed to load data.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, [token, user?.role]);

  function logout() {
    setToken("");
    setUser(null);
    setFields([]);
    setAgents([]);
    setSummary({ totalFields: 0, statusBreakdown: {} });
  }

  async function createField(event) {
    event.preventDefault();
    setError("");
    try {
      await api.post("/fields", newField, authHeaders);
      setNewField({
        name: "",
        cropType: "",
        plantingDate: "",
        currentStage: "Planted",
        assignedAgentId: "",
      });
      await loadData();
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Failed to create field.");
    }
  }

  async function assignField(fieldId, agentId) {
    setError("");
    try {
      await api.put(`/fields/${fieldId}/assign`, { assignedAgentId: Number(agentId) }, authHeaders);
      await loadData();
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Failed to reassign field.");
    }
  }

  async function updateField(fieldId, stage, note) {
    setError("");
    try {
      await api.put(`/fields/${fieldId}/update`, { stage, note }, authHeaders);
      await loadData();
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Failed to update field.");
    }
  }

  if (!token || !user) {
    return (
      <main className="container">
        <h1>SmartSeason Field Monitoring</h1>
        <p>Sign in as Admin or Agent.</p>
        <form className="card" onSubmit={login}>
          <label>Email</label>
          <input value={email} onChange={(e) => setEmail(e.target.value)} />
          <label>Password</label>
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
          <button type="submit">Login</button>
          <small>Admin: admin@smartseason.com | Agent: agent1@smartseason.com</small>
          {error ? <p className="error">{error}</p> : null}
        </form>
      </main>
    );
  }

  return (
    <main className="container">
      <div className="topbar">
        <div>
          <h1>SmartSeason Dashboard</h1>
          <p>
            Logged in as {user.name} ({user.role})
          </p>
        </div>
        <button onClick={logout}>Logout</button>
      </div>

      {error ? <p className="error">{error}</p> : null}
      {loading ? <p>Loading...</p> : null}

      <section className="grid stats">
        <StatCard label="Total Fields" value={summary.totalFields || 0} />
        <StatCard label="Active" value={summary.statusBreakdown?.Active || 0} />
        <StatCard label="At Risk" value={summary.statusBreakdown?.["At Risk"] || 0} />
        <StatCard label="Completed" value={summary.statusBreakdown?.Completed || 0} />
      </section>

      {user.role === "admin" ? (
        <section className="card">
          <h2>Create Field</h2>
          <form className="grid form-grid" onSubmit={createField}>
            <input
              placeholder="Field name"
              value={newField.name}
              onChange={(e) => setNewField({ ...newField, name: e.target.value })}
              required
            />
            <input
              placeholder="Crop type"
              value={newField.cropType}
              onChange={(e) => setNewField({ ...newField, cropType: e.target.value })}
              required
            />
            <input
              type="date"
              value={newField.plantingDate}
              onChange={(e) => setNewField({ ...newField, plantingDate: e.target.value })}
              required
            />
            <select
              value={newField.currentStage}
              onChange={(e) => setNewField({ ...newField, currentStage: e.target.value })}
            >
              {STAGES.map((stage) => (
                <option key={stage}>{stage}</option>
              ))}
            </select>
            <select
              value={newField.assignedAgentId}
              onChange={(e) => setNewField({ ...newField, assignedAgentId: Number(e.target.value) })}
              required
            >
              <option value="">Assign agent</option>
              {agents.map((agent) => (
                <option key={agent.id} value={agent.id}>
                  {agent.name}
                </option>
              ))}
            </select>
            <button type="submit">Create Field</button>
          </form>
        </section>
      ) : null}

      <section className="card">
        <h2>{user.role === "admin" ? "All Fields" : "My Assigned Fields"}</h2>
        <div className="field-list">
          {fields.map((field) => (
            <article key={field.id} className="field-item">
              <h3>
                {field.name} ({field.cropType})
              </h3>
              <p>Planting Date: {field.plantingDate}</p>
              <p>Stage: {field.currentStage}</p>
              <p>
                Status: <strong>{field.status}</strong>
              </p>
              <p>Assigned Agent: {field.assignedAgent?.name || "Unassigned"}</p>

              {user.role === "admin" ? (
                <select
                  value={field.assignedAgentId}
                  onChange={(e) => assignField(field.id, e.target.value)}
                >
                  {agents.map((agent) => (
                    <option key={agent.id} value={agent.id}>
                      {agent.name}
                    </option>
                  ))}
                </select>
              ) : null}

              {(user.role === "agent" || user.role === "admin") && (
                <div className="update-block">
                  <select
                    value={field.currentStage}
                    onChange={(e) => updateField(field.id, e.target.value, "")}
                  >
                    {STAGES.map((stage) => (
                      <option key={stage}>{stage}</option>
                    ))}
                  </select>
                  <input
                    placeholder="Add note and press Enter"
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && e.currentTarget.value.trim()) {
                        updateField(field.id, field.currentStage, e.currentTarget.value);
                        e.currentTarget.value = "";
                      }
                    }}
                  />
                </div>
              )}

              {field.notes?.length ? (
                <ul>
                  {field.notes.map((note) => (
                    <li key={note.id}>{note.text}</li>
                  ))}
                </ul>
              ) : (
                <small>No observations yet.</small>
              )}
            </article>
          ))}
          {!fields.length ? <p>No fields found.</p> : null}
        </div>
      </section>
    </main>
  );
}

export default App;
