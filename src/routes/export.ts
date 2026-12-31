import type { FastifyInstance } from "fastify";

import type { Db } from "../db.js";

/** Quotes a text cell, and stops spreadsheets from running it as a formula. */
function textCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replaceAll('"', '""')}"`;
}

export function exportRoutes(app: FastifyInstance, db: Db): void {
  app.get("/export/workouts.csv", async (_request, reply) => {
    const { rows } = await db.query<{
      date: string;
      workout: number;
      position: number;
      exercise: string;
      reps: number;
      weight: number;
      notes: string | null;
    }>(
      `SELECT w.performed_on AS date, w.id AS workout, s.position, e.name AS exercise,
              s.reps, s.weight_kg AS weight, w.notes
         FROM workouts w
         JOIN workout_sets s ON s.workout_id = w.id
         JOIN exercises e ON e.id = s.exercise_id
        ORDER BY w.performed_on, w.id, s.position`,
    );
    const lines = rows.map((row) =>
      [
        row.date,
        row.workout,
        row.position,
        textCell(row.exercise),
        row.reps,
        row.weight,
        textCell(row.notes ?? ""),
      ].join(","),
    );

    return reply
      .type("text/csv; charset=utf-8")
      .header("content-disposition", 'attachment; filename="workouts.csv"')
      .send(["date,workout,set,exercise,reps,weight_kg,notes", ...lines, ""].join("\r\n"));
  });
}
