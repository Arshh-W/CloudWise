import { randomUUID } from "node:crypto";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import cors from "cors";
import dotenv from "dotenv";
import express from "express";
import { getPool } from "./db.js";
import { estimateWorkload, validateWorkload } from "./engine.js";

dotenv.config();
dotenv.config({ path: resolve(dirname(fileURLToPath(import.meta.url)), "../../.env.local") });

const app = express();
const port = Number(process.env.PORT) || 3001;

app.use(cors({ origin: process.env.CORS_ORIGIN || "*" }));
app.use(express.json({ limit: "32kb" }));

app.get("/", (_request, response) => {
  response.json({
    service: "CloudWise API",
    status: "ok",
    health: "/health",
    endpoints: {
      estimate: "POST /api/estimate",
      scenarios: "GET, POST /api/scenarios",
      scenario: "GET /api/scenarios/:id",
    },
  });
});

app.get("/health", (_request, response) => {
  response.json({
    roll_no: process.env.ROLL_NO || "PENDING",
    problem: 2,
    commit: (process.env.COMMIT_SHA || "local").slice(0, 7),
  });
});

app.post("/api/estimate", (request, response) => {
  const errors = validateWorkload(request.body);
  if (errors.length) {
    return response.status(400).json({ error: "Invalid workload.", details: errors });
  }
  return response.json(estimateWorkload(request.body));
});

app.post("/api/scenarios", async (request, response, next) => {
  const errors = validateWorkload(request.body);
  if (errors.length) {
    return response.status(400).json({ error: "Invalid workload.", details: errors });
  }
  try {
    const name = request.body.name?.trim() || "Untitled scenario";
    if (!name) {
      return response.status(400).json({ error: "Scenario name cannot be empty." });
    }
    const result = estimateWorkload(request.body);
    const id = randomUUID();
    const pool = getPool();
    const saved = await pool.query(
      `INSERT INTO scenarios (id, name, input_json, result_json)
       VALUES ($1, $2, $3::jsonb, $4::jsonb)
       RETURNING id, name, input_json, result_json, created_at`,
      [id, name, JSON.stringify(request.body), JSON.stringify(result)],
    );
    return response.status(201).json(saved.rows[0]);
  } catch (error) {
    return next(error);
  }
});

app.get("/api/scenarios", async (_request, response, next) => {
  try {
    const pool = getPool();
    const result = await pool.query(
      "SELECT id, name, created_at FROM scenarios ORDER BY created_at DESC LIMIT 100",
    );
    return response.json(result.rows);
  } catch (error) {
    return next(error);
  }
});

app.get("/api/scenarios/:id", async (request, response, next) => {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(request.params.id)) {
    return response.status(400).json({ error: "Scenario id must be a UUID." });
  }
  try {
    const pool = getPool();
    const result = await pool.query(
      "SELECT id, name, input_json, result_json, created_at FROM scenarios WHERE id = $1",
      [request.params.id],
    );
    if (!result.rowCount) {
      return response.status(404).json({ error: "Scenario not found." });
    }
    return response.json(result.rows[0]);
  } catch (error) {
    return next(error);
  }
});

app.use((_request, response) => {
  response.status(404).json({ error: "Route not found." });
});

app.use((error, _request, response, _next) => {
  if (error instanceof SyntaxError && error.status === 400 && "body" in error) {
    return response.status(400).json({ error: "Request body must contain valid JSON." });
  }
  const status = Number.isInteger(error.status) ? error.status : 500;
  if (status >= 500) {
    console.error("API request failed:", error.message);
  }
  response.status(status).json({
    error: status === 503 ? error.message : status === 500 ? "Internal server error." : error.message,
  });
});

if (process.env.NODE_ENV !== "test" && !process.env.VERCEL) {
  app.listen(port, () => {
    console.log(`CloudWise API listening on port ${port}`);
  });
}

export default app;
