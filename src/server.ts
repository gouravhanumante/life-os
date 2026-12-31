import { buildApp } from "./app.js";
import { type Config, readConfig } from "./config.js";
import { createDb } from "./db.js";
import { migrate } from "./migrate.js";

let config: Config;
try {
  config = readConfig(process.env);
} catch (error) {
  console.error((error as Error).message);
  process.exit(1);
}

const db = createDb(config.databaseUrl);
const app = buildApp(db, { logger: true });
app.addHook("onClose", () => db.end());

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.once(signal, () => void app.close());
}

const applied = await migrate(db);
app.log.info({ applied }, "database is up to date");

await app.listen({ host: config.host, port: config.port });
