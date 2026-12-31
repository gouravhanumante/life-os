import assert from "node:assert/strict";
import { test } from "node:test";

import { useApp } from "./helpers.js";

const context = await useApp();

const post = (payload: object) =>
  context.app.inject({ method: "POST", url: "/workouts", payload });
const squat = { exercise: "Squat", reps: 5, weightKg: 102.5 };

test("a workout is stored and returned with its sets in order", async () => {
  const sets = [squat, { exercise: "Pull-up", reps: 8, weightKg: 0 }, squat];
  const created = await post({ performedOn: "2026-03-29", notes: "Felt good", sets });

  assert.equal(created.statusCode, 201);
  const { id, ...workout } = created.json();
  assert.deepEqual(workout, { performedOn: "2026-03-29", notes: "Felt good", sets });

  const fetched = await context.app.inject(created.headers.location as string);
  assert.deepEqual(fetched.json(), created.json());
});

test("exercise names are matched regardless of case and spaces", async () => {
  await post({ performedOn: "2026-01-01", sets: [{ ...squat, exercise: " bench press " }] });
  const second = await post({
    performedOn: "2026-01-02",
    sets: [
      { ...squat, exercise: "Bench Press" },
      { ...squat, exercise: "BENCH PRESS" },
    ],
  });

  assert.deepEqual(
    second.json().sets.map((set: { exercise: string }) => set.exercise),
    ["bench press", "bench press"],
  );
});

test("workouts are listed newest first within the date range", async () => {
  for (const day of ["2025-05-01", "2025-05-03", "2025-05-02", "2025-05-09"]) {
    await post({ performedOn: day, sets: [squat] });
  }
  const response = await context.app.inject("/workouts?from=2025-05-01&to=2025-05-03");

  assert.deepEqual(
    response.json().map((workout: { performedOn: string }) => workout.performedOn),
    ["2025-05-03", "2025-05-02", "2025-05-01"],
  );
});

test("editing a workout replaces its date, notes and sets", async () => {
  const created = await post({ performedOn: "2026-04-01", notes: "Typo", sets: [squat, squat] });
  const url = created.headers.location as string;
  const payload = {
    performedOn: "2026-04-02",
    sets: [{ exercise: "Deadlift", reps: 3, weightKg: 140 }],
  };
  const updated = await context.app.inject({ method: "PUT", url, payload });

  assert.equal(updated.statusCode, 200);
  assert.deepEqual(updated.json(), { id: created.json().id, notes: null, ...payload });
  assert.deepEqual((await context.app.inject(url)).json(), updated.json());
});

test("a rejected edit leaves the workout as it was", async () => {
  const created = await post({ performedOn: "2026-04-03", sets: [squat] });
  const url = created.headers.location as string;
  const payload = { performedOn: "2026-04-04", sets: [] };

  assert.equal((await context.app.inject({ method: "PUT", url, payload })).statusCode, 400);
  assert.deepEqual((await context.app.inject(url)).json(), created.json());
});

test("editing a workout that does not exist returns 404", async () => {
  const payload = { performedOn: "2026-04-01", sets: [squat] };
  const response = await context.app.inject({ method: "PUT", url: "/workouts/999999", payload });
  assert.equal(response.statusCode, 404);
});

test("a deleted workout is gone", async () => {
  const url = (await post({ performedOn: "2026-02-01", sets: [squat] })).headers
    .location as string;

  assert.equal((await context.app.inject({ method: "DELETE", url })).statusCode, 204);
  assert.equal((await context.app.inject(url)).statusCode, 404);
  assert.equal((await context.app.inject({ method: "DELETE", url })).statusCode, 404);
});

for (const [reason, payload] of Object.entries({
  "no sets": { performedOn: "2026-01-01", sets: [] },
  "a date that does not exist": { performedOn: "2026-02-30", sets: [squat] },
  "zero reps": { performedOn: "2026-01-01", sets: [{ ...squat, reps: 0 }] },
  "a negative weight": { performedOn: "2026-01-01", sets: [{ ...squat, weightKg: -1 }] },
  "reps as text": { performedOn: "2026-01-01", sets: [{ ...squat, reps: "5" }] },
  "a blank exercise": { performedOn: "2026-01-01", sets: [{ ...squat, exercise: " " }] },
  "an unknown field": { performedOn: "2026-01-01", sets: [squat], extra: true },
})) {
  test(`a workout with ${reason} is rejected`, async () => {
    assert.equal((await post(payload)).statusCode, 400);
  });
}

test("a malformed id is rejected", async () => {
  assert.equal((await context.app.inject("/workouts/abc")).statusCode, 400);
});
