import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";

import { useApp } from "./helpers.js";

const context = await useApp();

const put = (path: string, payload: object) =>
  context.app.inject({ method: "PUT", url: `/body-weight/${path}`, payload });
const overview = async () => (await context.app.inject("/body-weight")).json();

beforeEach(() => context.db.query("TRUNCATE body_weights, weight_goal"));

test("the overview is empty before anything is recorded", async () => {
  assert.deepEqual(await overview(), { goal: null, measurements: [] });
});

test("measuring twice on a day keeps the last value", async () => {
  await put("2026-01-01", { weightKg: 81 });
  await put("2026-01-02", { weightKg: 80.4 });
  const corrected = await put("2026-01-01", { weightKg: 80.9 });

  assert.equal(corrected.statusCode, 200);
  assert.deepEqual((await overview()).measurements, [
    { measuredOn: "2026-01-02", weightKg: 80.4 },
    { measuredOn: "2026-01-01", weightKg: 80.9 },
  ]);
});

test("the goal shows the change needed from the latest measurement", async () => {
  await put("goal", { targetKg: 80, targetDate: "2026-06-01" });
  assert.equal((await overview()).goal.changeNeededKg, null);

  // Recorded out of order: the latest day counts, not the last request.
  await put("2026-01-05", { weightKg: 78.5 });
  await put("2026-01-01", { weightKg: 82 });
  await put("goal", { targetKg: 75, targetDate: "2026-07-01" });

  assert.deepEqual((await overview()).goal, {
    targetKg: 75,
    targetDate: "2026-07-01",
    changeNeededKg: -3.5,
  });
});

test("a measurement can be deleted", async () => {
  await put("2026-01-01", { weightKg: 80 });
  const remove = () => context.app.inject({ method: "DELETE", url: "/body-weight/2026-01-01" });

  assert.equal((await remove()).statusCode, 204);
  assert.equal((await remove()).statusCode, 404);
});

test("invalid measurements and goals are rejected", async () => {
  for (const [path, payload] of [
    ["2026-02-30", { weightKg: 80 }],
    ["2026-01-01", { weightKg: 0 }],
    ["2026-01-01", { weightKg: "80" }],
    ["goal", { targetKg: 75 }],
  ] as const) {
    assert.equal((await put(path, payload)).statusCode, 400, `${path} ${JSON.stringify(payload)}`);
  }
});
