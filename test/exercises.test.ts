import assert from "node:assert/strict";
import { test } from "node:test";

import { useApp } from "./helpers.js";

const context = await useApp();

for (const [performedOn, exercises] of [
  ["2026-01-01", ["Sqaut", "Bench press"]],
  ["2026-01-08", ["Sqaut", "Sqaut"]],
] as const) {
  const sets = exercises.map((exercise) => ({ exercise, reps: 5, weightKg: 60 }));
  await context.app.inject({ method: "POST", url: "/workouts", payload: { performedOn, sets } });
}

const list = async () => (await context.app.inject("/exercises")).json();
const rename = (id: number, name: string) =>
  context.app.inject({ method: "PATCH", url: `/exercises/${id}`, payload: { name } });

test("exercises are listed by name with their use", async () => {
  const [bench, squat] = await list();
  assert.deepEqual(
    { ...bench, id: 0 },
    { id: 0, name: "Bench press", sets: 1, lastPerformedOn: "2026-01-01" },
  );
  assert.deepEqual(
    { ...squat, id: 0 },
    { id: 0, name: "Sqaut", sets: 3, lastPerformedOn: "2026-01-08" },
  );
});

test("renaming to a name that is taken is refused, whatever its case", async () => {
  const [, squat] = await list();
  assert.equal((await rename(squat.id, "BENCH PRESS")).statusCode, 409);
});

test("renaming fixes the name in existing workouts", async () => {
  const [, squat] = await list();
  const response = await rename(squat.id, " Squat ");

  assert.deepEqual(response.json(), { id: squat.id, name: "Squat" });
  const [latest] = (await context.app.inject("/workouts")).json();
  assert.equal(latest.sets[0].exercise, "Squat");
});

test("only the case of a name can be changed too", async () => {
  const [bench] = await list();
  assert.equal((await rename(bench.id, "Bench Press")).statusCode, 200);
});

test("a blank name and an unknown exercise are rejected", async () => {
  assert.equal((await rename(1, " ")).statusCode, 400);
  assert.equal((await rename(999999, "Row")).statusCode, 404);
});
