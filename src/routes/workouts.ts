import type { FastifyInstance } from "fastify";
import type { PoolClient } from "pg";

import { type Db, withTransaction } from "../db.js";
import { date, idParams, type IdParams } from "./schemas.js";

interface WorkoutBody {
  performedOn: string;
  notes?: string;
  sets: { exercise: string; reps: number; weightKg: number }[];
}

const workoutBody = {
  type: "object",
  additionalProperties: false,
  required: ["performedOn", "sets"],
  properties: {
    performedOn: date,
    notes: { type: "string", maxLength: 2000 },
    sets: {
      type: "array",
      minItems: 1,
      maxItems: 200,
      items: {
        type: "object",
        additionalProperties: false,
        required: ["exercise", "reps", "weightKg"],
        properties: {
          exercise: { type: "string", maxLength: 100, pattern: "\\S" },
          reps: { type: "integer", minimum: 1, maximum: 1000 },
          // 0 is a bodyweight set.
          weightKg: { type: "number", minimum: 0, maximum: 1000 },
        },
      },
    },
  },
} as const;

const selectWorkouts = `
  SELECT w.id,
         w.performed_on AS "performedOn",
         w.notes,
         json_agg(
           json_build_object('exercise', e.name, 'reps', s.reps, 'weightKg', s.weight_kg)
           ORDER BY s.position
         ) AS sets
    FROM workouts w
    JOIN workout_sets s ON s.workout_id = w.id
    JOIN exercises e ON e.id = s.exercise_id`;

async function insertSets(
  client: PoolClient,
  workoutId: number | string,
  sets: WorkoutBody["sets"],
): Promise<void> {
  const names = sets.map((set) => set.exercise.trim());
  // Sorted, so two requests adding the same exercises can't deadlock.
  await client.query(
    `INSERT INTO exercises (name)
     SELECT name FROM unnest($1::text[]) AS name ORDER BY lower(name)
     ON CONFLICT (lower(name)) DO NOTHING`,
    [names],
  );
  await client.query(
    `INSERT INTO workout_sets (workout_id, position, exercise_id, reps, weight_kg)
     SELECT $1, s.position, e.id, s.reps, s.weight_kg
       FROM unnest($2::text[], $3::int[], $4::numeric[])
            WITH ORDINALITY AS s (name, reps, weight_kg, position)
       JOIN exercises e ON lower(e.name) = lower(s.name)`,
    [workoutId, names, sets.map((set) => set.reps), sets.map((set) => set.weightKg)],
  );
}

export function workoutRoutes(app: FastifyInstance, db: Db): void {
  app.post<{ Body: WorkoutBody }>(
    "/workouts",
    { schema: { body: workoutBody } },
    async (request, reply) => {
      const { performedOn, notes, sets } = request.body;

      const id = await withTransaction(db, async (client) => {
        const workout = await client.query<{ id: number }>(
          "INSERT INTO workouts (performed_on, notes) VALUES ($1, $2) RETURNING id",
          [performedOn, notes ?? null],
        );
        const workoutId = workout.rows[0]!.id;
        await insertSets(client, workoutId, sets);
        return workoutId;
      });

      const { rows } = await db.query(`${selectWorkouts} WHERE w.id = $1 GROUP BY w.id`, [id]);
      return reply.code(201).header("location", `/workouts/${id}`).send(rows[0]);
    },
  );

  app.get<{ Querystring: { from?: string; to?: string } }>(
    "/workouts",
    {
      schema: {
        querystring: {
          type: "object",
          additionalProperties: false,
          properties: { from: date, to: date },
        },
      },
    },
    async (request) => {
      const { from, to } = request.query;
      const { rows } = await db.query(
        `${selectWorkouts}
          WHERE ($1::date IS NULL OR w.performed_on >= $1)
            AND ($2::date IS NULL OR w.performed_on <= $2)
          GROUP BY w.id
          ORDER BY w.performed_on DESC, w.id DESC
          LIMIT 100`,
        [from ?? null, to ?? null],
      );
      return rows;
    },
  );

  app.get<{ Params: IdParams }>(
    "/workouts/:id",
    { schema: { params: idParams } },
    async (request, reply) => {
      const { rows } = await db.query(`${selectWorkouts} WHERE w.id = $1 GROUP BY w.id`, [
        request.params.id,
      ]);
      return rows[0] ?? reply.code(404).send({ message: "Workout not found" });
    },
  );

  app.put<{ Params: IdParams; Body: WorkoutBody }>(
    "/workouts/:id",
    { schema: { params: idParams, body: workoutBody } },
    async (request, reply) => {
      const { id } = request.params;
      const { performedOn, notes, sets } = request.body;

      const found = await withTransaction(db, async (client) => {
        const { rowCount } = await client.query(
          "UPDATE workouts SET performed_on = $2, notes = $3 WHERE id = $1",
          [id, performedOn, notes ?? null],
        );
        if (!rowCount) return false;
        await client.query("DELETE FROM workout_sets WHERE workout_id = $1", [id]);
        await insertSets(client, id, sets);
        return true;
      });
      if (!found) return reply.code(404).send({ message: "Workout not found" });

      const { rows } = await db.query(`${selectWorkouts} WHERE w.id = $1 GROUP BY w.id`, [id]);
      return rows[0];
    },
  );

  app.delete<{ Params: IdParams }>(
    "/workouts/:id",
    { schema: { params: idParams } },
    async (request, reply) => {
      const { rowCount } = await db.query("DELETE FROM workouts WHERE id = $1", [
        request.params.id,
      ]);
      return rowCount
        ? reply.code(204).send()
        : reply.code(404).send({ message: "Workout not found" });
    },
  );
}
