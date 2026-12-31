import type { FastifyInstance } from "fastify";

import type { Db } from "../db.js";
import { date } from "./schemas.js";

const maxRangeMs = 3660 * 24 * 60 * 60 * 1000;

export function progressRoutes(app: FastifyInstance, db: Db): void {
  app.get("/progress/personal-bests", async () => {
    // Ties go to more reps, then to the day it was first achieved.
    const { rows } = await db.query(
      `SELECT DISTINCT ON (lower(e.name))
              e.name AS exercise,
              s.weight_kg AS "weightKg",
              s.reps,
              w.performed_on AS "performedOn"
         FROM workout_sets s
         JOIN exercises e ON e.id = s.exercise_id
         JOIN workouts w ON w.id = s.workout_id
        ORDER BY lower(e.name), s.weight_kg DESC, s.reps DESC, w.performed_on, w.id`,
    );
    return rows;
  });

  app.get<{ Querystring: { from: string; to: string } }>(
    "/progress/weekly",
    {
      schema: {
        querystring: {
          type: "object",
          additionalProperties: false,
          required: ["from", "to"],
          properties: { from: date, to: date },
        },
      },
    },
    async (request, reply) => {
      const { from, to } = request.query;
      if (from > to) {
        return reply.code(400).send({ message: "from must not be after to" });
      }
      if (Date.parse(to) - Date.parse(from) > maxRangeMs) {
        return reply.code(400).send({ message: "The range can span 10 years at most" });
      }
      // Weeks start on Monday, and weeks without a workout are included as zeros.
      const { rows } = await db.query(
        `SELECT week::date AS "weekStart",
                count(DISTINCT w.id) AS workouts,
                count(s.workout_id) AS sets,
                coalesce(sum(s.reps * s.weight_kg), 0) AS "volumeKg"
           FROM generate_series(
                  date_trunc('week', $1::date::timestamp),
                  $2::date::timestamp,
                  interval '1 week'
                ) AS week
           LEFT JOIN workouts w
             ON w.performed_on >= week::date
            AND w.performed_on < week::date + 7
            AND w.performed_on BETWEEN $1::date AND $2::date
           LEFT JOIN workout_sets s ON s.workout_id = w.id
          GROUP BY week
          ORDER BY week`,
        [from, to],
      );
      return rows;
    },
  );
}
