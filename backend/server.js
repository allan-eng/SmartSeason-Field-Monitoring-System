const express = require("express");
const cors = require("cors");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const app = express();
const PORT = process.env.PORT || 5000;
const JWT_SECRET = process.env.JWT_SECRET || "smartseason-secret";

app.use(cors());
app.use(express.json());

const STAGES = ["Planted", "Growing", "Ready", "Harvested"];

const users = [
  { id: 1, name: "Admin One", email: "admin@smartseason.com", role: "admin", passwordHash: "" },
  { id: 2, name: "Agent Ali", email: "agent1@smartseason.com", role: "agent", passwordHash: "" },
  { id: 3, name: "Agent Mona", email: "agent2@smartseason.com", role: "agent", passwordHash: "" },
];

const fields = [
  {
    id: 1,
    name: "North Field",
    cropType: "Wheat",
    plantingDate: "2026-03-01",
    currentStage: "Growing",
    assignedAgentId: 2,
    notes: [{ id: 1, text: "Healthy leaves observed.", createdAt: new Date().toISOString(), createdBy: 2 }],
  },
  {
    id: 2,
    name: "South Field",
    cropType: "Corn",
    plantingDate: "2026-04-05",
    currentStage: "Planted",
    assignedAgentId: 3,
    notes: [],
  },
];

function daysSince(dateString) {
  const plantedDate = new Date(dateString);
  const diff = Date.now() - plantedDate.getTime();
  return Math.floor(diff / (1000 * 60 * 60 * 24));
}

function computeFieldStatus(field) {
  if (field.currentStage === "Harvested") {
    return "Completed";
  }

  if (field.currentStage === "Growing" && daysSince(field.plantingDate) > 30) {
    return "At Risk";
  }

  return "Active";
}

function sanitizeUser(user) {
  return { id: user.id, name: user.name, email: user.email, role: user.role };
}

function decorateField(field) {
  return {
    ...field,
    status: computeFieldStatus(field),
    assignedAgent: sanitizeUser(users.find((u) => u.id === field.assignedAgentId)),
  };
}

function auth(req, res, next) {
  const token = req.headers.authorization?.replace("Bearer ", "");
  if (!token) {
    return res.status(401).json({ message: "Missing token." });
  }

  try {
    const payload = jwt.verify(token, JWT_SECRET);
    const user = users.find((u) => u.id === payload.userId);
    if (!user) {
      return res.status(401).json({ message: "Invalid token user." });
    }
    req.user = sanitizeUser(user);
    next();
  } catch (error) {
    return res.status(401).json({ message: "Invalid token." });
  }
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ message: "Insufficient permissions." });
    }
    next();
  };
}

app.get("/api/health", (req, res) => {
  res.json({ ok: true });
});

app.post("/api/auth/login", async (req, res) => {
  const { email, password } = req.body;
  const user = users.find((u) => u.email === email);
  if (!user) {
    return res.status(401).json({ message: "Invalid email or password." });
  }

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) {
    return res.status(401).json({ message: "Invalid email or password." });
  }

  const token = jwt.sign({ userId: user.id }, JWT_SECRET, { expiresIn: "8h" });
  return res.json({ token, user: sanitizeUser(user) });
});

app.get("/api/auth/me", auth, (req, res) => {
  res.json(req.user);
});

app.get("/api/agents", auth, requireRole("admin"), (req, res) => {
  res.json(users.filter((u) => u.role === "agent").map(sanitizeUser));
});

app.get("/api/fields", auth, (req, res) => {
  const data =
    req.user.role === "admin"
      ? fields.map(decorateField)
      : fields.filter((f) => f.assignedAgentId === req.user.id).map(decorateField);

  res.json(data);
});

app.post("/api/fields", auth, requireRole("admin"), (req, res) => {
  const { name, cropType, plantingDate, currentStage, assignedAgentId } = req.body;
  if (!name || !cropType || !plantingDate || !currentStage || !assignedAgentId) {
    return res.status(400).json({ message: "All fields are required." });
  }

  if (!STAGES.includes(currentStage)) {
    return res.status(400).json({ message: "Invalid stage." });
  }

  const assignedAgent = users.find((u) => u.id === Number(assignedAgentId) && u.role === "agent");
  if (!assignedAgent) {
    return res.status(400).json({ message: "Invalid agent selection." });
  }

  const newField = {
    id: fields.length ? Math.max(...fields.map((f) => f.id)) + 1 : 1,
    name,
    cropType,
    plantingDate,
    currentStage,
    assignedAgentId: Number(assignedAgentId),
    notes: [],
  };

  fields.push(newField);
  res.status(201).json(decorateField(newField));
});

app.put("/api/fields/:id/assign", auth, requireRole("admin"), (req, res) => {
  const field = fields.find((f) => f.id === Number(req.params.id));
  if (!field) {
    return res.status(404).json({ message: "Field not found." });
  }

  const { assignedAgentId } = req.body;
  const assignedAgent = users.find((u) => u.id === Number(assignedAgentId) && u.role === "agent");
  if (!assignedAgent) {
    return res.status(400).json({ message: "Invalid agent selection." });
  }

  field.assignedAgentId = Number(assignedAgentId);
  res.json(decorateField(field));
});

app.put("/api/fields/:id/update", auth, requireRole("agent", "admin"), (req, res) => {
  const field = fields.find((f) => f.id === Number(req.params.id));
  if (!field) {
    return res.status(404).json({ message: "Field not found." });
  }

  if (req.user.role === "agent" && field.assignedAgentId !== req.user.id) {
    return res.status(403).json({ message: "You can only update assigned fields." });
  }

  const { stage, note } = req.body;
  if (stage && !STAGES.includes(stage)) {
    return res.status(400).json({ message: "Invalid stage." });
  }

  if (stage) {
    field.currentStage = stage;
  }

  if (note && note.trim()) {
    field.notes.push({
      id: field.notes.length ? field.notes[field.notes.length - 1].id + 1 : 1,
      text: note.trim(),
      createdAt: new Date().toISOString(),
      createdBy: req.user.id,
    });
  }

  res.json(decorateField(field));
});

app.get("/api/dashboard", auth, (req, res) => {
  const scopedFields =
    req.user.role === "admin" ? fields : fields.filter((f) => f.assignedAgentId === req.user.id);
  const decorated = scopedFields.map(decorateField);

  const statusBreakdown = decorated.reduce(
    (acc, field) => {
      acc[field.status] = (acc[field.status] || 0) + 1;
      return acc;
    },
    { Active: 0, "At Risk": 0, Completed: 0 },
  );

  const stageBreakdown = decorated.reduce((acc, field) => {
    acc[field.currentStage] = (acc[field.currentStage] || 0) + 1;
    return acc;
  }, {});

  res.json({
    totalFields: decorated.length,
    statusBreakdown,
    stageBreakdown,
    fields: decorated,
  });
});

async function bootstrap() {
  const plainPassword = "password123";
  for (const user of users) {
    user.passwordHash = await bcrypt.hash(plainPassword, 10);
  }

  app.listen(PORT, () => {
    console.log(`Backend running at http://localhost:${PORT}`);
  });
}

bootstrap();
