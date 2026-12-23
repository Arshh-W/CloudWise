import assert from "node:assert/strict";
import { after, test } from "node:test";

process.env.NODE_ENV = "test";
const { default: app } = await import("../src/index.js");
const server = app.listen(0);
await new Promise((resolve, reject) => {
  server.once("listening", resolve);
  server.once("error", reject);
});
const baseUrl = `http://127.0.0.1:${server.address().port}`;

after(() => new Promise((resolve) => server.close(resolve)));

test("GET / returns API status and endpoint guidance", async () => {
  const response = await fetch(`${baseUrl}/`);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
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
