import assert from "node:assert/strict";
import { before, test } from "node:test";

import { useApp } from "./helpers.js";

const context = await useApp();
const get = (url: string) => context.app.inject(url);

before(async () => {
  const set = (exercise: string, reps: number, weightKg: number) => ({ exercise, reps, weightKg });
  const workouts = [
    // Sunday, then the Monday that starts the next week.
    { performedOn: "2026-01-04", sets: [set("Squat", 5, 100), set("Squat", 3, 110)] },
    { performedOn: "2026-01-05", sets: [set("Squat", 5, 110), set("Pull-up", 8, 0)] },
    { performedOn: "2026-01-20", sets: [set("Squat", 5, 110), set("Squat", 10, 62.5)] },
  ];
  for (const payload of workouts) {
    const response = await context.app.inject({ method: "POST", url: "/workouts", payload });
    assert.equal(response.statusCode, 201);
  }
});

test("a personal best is the heaviest set, then the most reps, then the earliest", async () => {
  assert.deepEqual((await get("/progress/personal-bests")).json(), [
    { exercise: "Pull-up", weightKg: 0, reps: 8, performedOn: "2026-01-05" },
    { exercise: "Squat", weightKg: 110, reps: 5, performedOn: "2026-01-05" },
  ]);
});

test("weekly totals start on Monday and include weeks without a workout", async () => {
  const response = await get("/progress/weekly?from=2026-01-01&to=2026-01-20");
  assert.deepEqual(response.json(), [
    { weekStart: "2025-12-29", workouts: 1, sets: 2, volumeKg: 830 },
    { weekStart: "2026-01-05", workouts: 1, sets: 2, volumeKg: 550 },
    { weekStart: "2026-01-12", workouts: 0, sets: 0, volumeKg: 0 },
    { weekStart: "2026-01-19", workouts: 1, sets: 2, volumeKg: 1175 },
  ]);
});

test("weekly totals leave out workouts outside the range", async () => {
  const response = await get("/progress/weekly?from=2026-01-19&to=2026-01-19");
  assert.deepEqual(response.json(), [
    { weekStart: "2026-01-19", workouts: 0, sets: 0, volumeKg: 0 },
  ]);
});

for (const query of [
  "",
  "?from=2026-01-01",
  "?from=2026-02-01&to=2026-01-01",
  "?from=2000-01-01&to=2026-01-01",
  "?from=x&to=y",
]) {
  test(`weekly totals reject the range "${query}"`, async () => {
    assert.equal((await get(`/progress/weekly${query}`)).statusCode, 400);
  });
}
