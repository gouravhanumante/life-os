import pg from "pg";

// Keep dates as YYYY-MM-DD strings: a JS Date would shift them by timezone.
pg.types.setTypeParser(pg.types.builtins.DATE, (value) => value);
pg.types.setTypeParser(pg.types.builtins.NUMERIC, Number);
pg.types.setTypeParser(pg.types.builtins.INT8, Number);

export type Db = pg.Pool;

export function createDb(connectionString: string): Db {
  const db = new pg.Pool({ connectionString });
  // Without a listener, a dropped idle connection would crash the process.
  db.on("error", (error) => console.error("Idle database connection failed", error));
  return db;
}

export async function withTransaction<T>(
  db: Db,
  run: (client: pg.PoolClient) => Promise<T>,
): Promise<T> {
  const client = await db.connect();
  try {
    await client.query("BEGIN");
    const result = await run(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
