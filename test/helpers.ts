import { randomUUID } from "node:crypto";
import { after } from "node:test";

import type { FastifyInstance } from "fastify";

import { buildApp } from "../src/app.js";
import { createDb, type Db } from "../src/db.js";
import { migrate } from "../src/migrate.js";

const adminUrl =
  process.env.DATABASE_URL ?? "postgres://fitness:fitness@localhost:5544/fitness";

/** Gives a test file its own database, so files can run in parallel. */
export async function useApp(): Promise<{ app: FastifyInstance; db: Db }> {
  const name = `test_${randomUUID().replaceAll("-", "")}`;
  const url = new URL(adminUrl);
  url.pathname = name;

  const admin = createDb(adminUrl);
  const db = createDb(url.href);
  const app = buildApp(db);

  after(async () => {
    await app.close();
    await db.end();
    await admin.query(`DROP DATABASE IF EXISTS ${name}`);
    await admin.end();
  });

  await admin.query(`CREATE DATABASE ${name}`);
  await migrate(db);
  return { app, db };
}
