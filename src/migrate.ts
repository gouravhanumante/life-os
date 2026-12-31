import { readdir, readFile } from "node:fs/promises";

import { type Db, withTransaction } from "./db.js";

const migrationsDir = new URL("../migrations/", import.meta.url);

/** Applies the SQL files that have not run yet, in file name order. */
export async function migrate(db: Db): Promise<string[]> {
  const files = (await readdir(migrationsDir)).filter((f) => f.endsWith(".sql")).sort();

  return withTransaction(db, async (client) => {
    // Two instances starting together must not apply the same file twice.
    await client.query("SELECT pg_advisory_xact_lock(727274)");
    await client.query(
      `CREATE TABLE IF NOT EXISTS schema_migrations (
         name text PRIMARY KEY,
         applied_at timestamptz NOT NULL DEFAULT now()
       )`,
    );
    const { rows } = await client.query<{ name: string }>("SELECT name FROM schema_migrations");
    const applied = new Set(rows.map((row) => row.name));
    const pending = files.filter((file) => !applied.has(file));

    for (const file of pending) {
      await client.query(await readFile(new URL(file, migrationsDir), "utf8"));
      await client.query("INSERT INTO schema_migrations (name) VALUES ($1)", [file]);
    }
    return pending;
  });
}
