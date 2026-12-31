import assert from "node:assert/strict";
import { test } from "node:test";

import { buildApp } from "../src/app.js";
import { createDb } from "../src/db.js";
import { migrate } from "../src/migrate.js";
import { useApp } from "./helpers.js";

const context = await useApp();

test("health reports ok when the database answers", async () => {
  const response = await context.app.inject("/health");
  assert.equal(response.statusCode, 200);
  assert.deepEqual(response.json(), { status: "ok" });
});

test("health reports 503 when the database is unreachable", async () => {
  const db = createDb("postgres://nobody@127.0.0.1:1/none");
  const response = await buildApp(db).inject("/health");
  assert.equal(response.statusCode, 503);
  await db.end();
});

test("migrations are applied only once", async () => {
  assert.deepEqual(await migrate(context.db), []);
});
