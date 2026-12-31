import type { FastifyInstance } from "fastify";

import type { Db } from "../db.js";
import { date } from "./schemas.js";

const weight = { type: "number", minimum: 20, maximum: 500 } as const;
const dateParams = {
  type: "object",
  required: ["date"],
  properties: { date },
} as const;

export function bodyWeightRoutes(app: FastifyInstance, db: Db): void {
  // PUT, so correcting a day's measurement replaces it.
  app.put<{ Params: { date: string }; Body: { weightKg: number } }>(
    "/body-weight/:date",
    {
      schema: {
        params: dateParams,
        body: {
          type: "object",
          additionalProperties: false,
          required: ["weightKg"],
          properties: { weightKg: weight },
        },
      },
    },
    async (request) => {
      const { rows } = await db.query(
        `INSERT INTO body_weights (measured_on, weight_kg) VALUES ($1, $2)
         ON CONFLICT (measured_on) DO UPDATE SET weight_kg = excluded.weight_kg
         RETURNING measured_on AS "measuredOn", weight_kg AS "weightKg"`,
        [request.params.date, request.body.weightKg],
      );
      return rows[0];
    },
  );

  app.delete<{ Params: { date: string } }>(
    "/body-weight/:date",
    { schema: { params: dateParams } },
    async (request, reply) => {
      const { rowCount } = await db.query("DELETE FROM body_weights WHERE measured_on = $1", [
        request.params.date,
      ]);
      return rowCount
        ? reply.code(204).send()
        : reply.code(404).send({ message: "Measurement not found" });
    },
  );

  app.put<{ Body: { targetKg: number; targetDate: string } }>(
    "/body-weight/goal",
    {
      schema: {
        body: {
          type: "object",
          additionalProperties: false,
          required: ["targetKg", "targetDate"],
          properties: { targetKg: weight, targetDate: date },
        },
      },
    },
    async (request) => {
      const { rows } = await db.query(
        `INSERT INTO weight_goal (target_kg, target_date) VALUES ($1, $2)
         ON CONFLICT (only_row) DO UPDATE
           SET target_kg = excluded.target_kg, target_date = excluded.target_date
         RETURNING target_kg AS "targetKg", target_date AS "targetDate"`,
        [request.body.targetKg, request.body.targetDate],
      );
      return rows[0];
    },
  );

  app.get("/body-weight", async () => {
    const measurements = await db.query(
      `SELECT measured_on AS "measuredOn", weight_kg AS "weightKg"
         FROM body_weights ORDER BY measured_on DESC LIMIT 366`,
    );
    const goal = await db.query(
      `SELECT target_kg AS "targetKg",
              target_date AS "targetDate",
              target_kg - (SELECT weight_kg FROM body_weights
                            ORDER BY measured_on DESC LIMIT 1) AS "changeNeededKg"
         FROM weight_goal`,
    );
    return { goal: goal.rows[0] ?? null, measurements: measurements.rows };
  });
}
