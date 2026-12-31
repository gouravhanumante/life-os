import assert from "node:assert/strict";
import { test } from "node:test";

import { useApp } from "./helpers.js";

const context = await useApp();
const header = "date,workout,set,exercise,reps,weight_kg,notes\r\n";
const exportCsv = () => context.app.inject("/export/workouts.csv");

test("an export without workouts has only the header", async () => {
  const response = await exportCsv();
  assert.equal(response.headers["content-type"], "text/csv; charset=utf-8");
  assert.equal(response.body, header);
});

test("every set is a row, oldest first, with text quoted safely", async () => {
  for (const payload of [
    {
      performedOn: "2026-01-02",
      notes: 'Felt "strong", then\ntired',
      sets: [{ exercise: "=SUM(A1)", reps: 8, weightKg: 0 }],
    },
    {
      performedOn: "2026-01-01",
      sets: [
        { exercise: "Squat", reps: 5, weightKg: 102.5 },
        { exercise: "Squat", reps: 3, weightKg: 110 },
      ],
    },
  ]) {
    await context.app.inject({ method: "POST", url: "/workouts", payload });
  }

  assert.equal(
    (await exportCsv()).body,
    header +
      '2026-01-01,2,1,"Squat",5,102.5,""\r\n' +
      '2026-01-01,2,2,"Squat",3,110,""\r\n' +
      '2026-01-02,1,1,"\'=SUM(A1)",8,0,"Felt ""strong"", then\ntired"\r\n',
  );
});
