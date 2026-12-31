import type { FastifyInstance } from "fastify";
import pg from "pg";

import type { Db } from "../db.js";
import { idParams, type IdParams } from "./schemas.js";

const uniqueViolation = "23505";

export function exerciseRoutes(app: FastifyInstance, db: Db): void {
  app.get("/exercises", async () => {
    const { rows } = await db.query(
      `SELECT e.id,
              e.name,
              count(s.workout_id) AS sets,
              max(w.performed_on) AS "lastPerformedOn"
         FROM exercises e
         LEFT JOIN workout_sets s ON s.exercise_id = e.id
         LEFT JOIN workouts w ON w.id = s.workout_id
        GROUP BY e.id
        ORDER BY lower(e.name)`,
    );
    return rows;
  });

  app.patch<{ Params: IdParams; Body: { name: string } }>(
    "/exercises/:id",
    {
      schema: {
        params: idParams,
        body: {
          type: "object",
          additionalProperties: false,
          required: ["name"],
          properties: { name: { type: "string", maxLength: 100, pattern: "\\S" } },
        },
      },
    },
    async (request, reply) => {
      try {
        const { rows } = await db.query(
          "UPDATE exercises SET name = $2 WHERE id = $1 RETURNING id, name",
          [request.params.id, request.body.name.trim()],
        );
        return rows[0] ?? reply.code(404).send({ message: "Exercise not found" });
      } catch (error) {
        if (error instanceof pg.DatabaseError && error.code === uniqueViolation) {
          return reply.code(409).send({ message: "Another exercise already has this name" });
        }
        throw error;
      }
    },
  );
}
