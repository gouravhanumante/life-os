import { buildApp } from "./app.js";
import { createDb } from "./db.js";
import { migrate } from "./migrate.js";

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  console.error("Missing environment variable DATABASE_URL, see .env.example");
  process.exit(1);
}

const db = createDb(databaseUrl);
const app = buildApp(db, { logger: true });
app.addHook("onClose", () => db.end());

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.once(signal, () => void app.close());
}

const applied = await migrate(db);
app.log.info({ applied }, "database is up to date");

await app.listen({
  host: process.env.HOST ?? "127.0.0.1",
  port: Number(process.env.PORT ?? 3400),
});
