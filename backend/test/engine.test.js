import test from "node:test";
import assert from "node:assert/strict";
import { estimateWorkload, validateWorkload } from "../src/engine.js";

const workload = (rps) => ({
  rps,
  users: 100,
  storageGb: 25,
  transferOutGb: 40,
  osLevelControl: false,
  onCampusData: false,
});

test("scale-up takes effect in the following hour and records an SLA breach", () => {
  const result = estimateWorkload(workload([450, 450, ...Array(22).fill(0)]));
  const hours = result.elasticity.hours;
  assert.equal(hours[0].activeInstances, 1);
  assert.equal(hours[0].slaBreach, true);
  assert.equal(hours[1].activeInstances, hours[0].neededInstances);
  assert.equal(result.elasticity.slaBreachHours, 1);
});

test("monthly billing uses 720 hours and applies the reserved discount", () => {
  const result = estimateWorkload(workload(Array(24).fill(100)));
  const options = result.costBreakdown.options;
  assert.equal(result.costBreakdown.periodHours, 720);
  assert.equal(options.find((option) => option.id === "onDemandIaas").compute, 5760);
  assert.equal(options.find((option) => option.id === "reservedIaas").compute, 3456);
  assert.equal(options.find((option) => option.id === "onDemandIaas").storage, 50);
  assert.equal(options.find((option) => option.id === "onDemandIaas").transfer, 200);
});

test("validation rejects malformed curves, negative quantities and non-booleans", () => {
  const bad = workload(Array(23).fill(0));
  bad.users = -1;
  bad.onCampusData = "yes";
  assert.equal(validateWorkload(bad).length, 3);
});
