import Fastify, { type FastifyInstance } from "fastify";

import type { Db } from "./db.js";
import { exerciseRoutes } from "./routes/exercises.js";
import { progressRoutes } from "./routes/progress.js";
import { bodyWeightRoutes } from "./routes/body-weight.js";
import { exportRoutes } from "./routes/export.js";
import { workoutRoutes } from "./routes/workouts.js";

export function buildApp(db: Db, options: { logger?: boolean } = {}): FastifyInstance {
  const app = Fastify({
    logger: options.logger ?? false,
    // Reject wrong types and unknown fields instead of silently fixing them.
    ajv: { customOptions: { coerceTypes: false, removeAdditional: false } },
  });

  app.get("/health", async (_request, reply) => {
    try {
      await db.query("SELECT 1");
      return { status: "ok" };
    } catch (error) {
      app.log.error(error);
      return reply.code(503).send({ status: "database unavailable" });
    }
  });

  exerciseRoutes(app, db);
  workoutRoutes(app, db);
  progressRoutes(app, db);
  bodyWeightRoutes(app, db);
  exportRoutes(app, db);

  return app;
}
