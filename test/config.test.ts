import assert from "node:assert/strict";
import { test } from "node:test";

import { readConfig } from "../src/config.js";

const DATABASE_URL = "postgres://localhost/fitness";
const defaults = { databaseUrl: DATABASE_URL, host: "127.0.0.1", port: 3400 };

test("only the database URL is required", () => {
  assert.deepEqual(readConfig({ DATABASE_URL }), defaults);
  assert.throws(() => readConfig({}), /DATABASE_URL/);
});

test("empty values fall back to the defaults", () => {
  assert.deepEqual(readConfig({ DATABASE_URL, HOST: "", PORT: "" }), defaults);
});

test("the host and port can be set", () => {
  const config = readConfig({ DATABASE_URL, HOST: "0.0.0.0", PORT: "8080" });
  assert.deepEqual(config, { ...defaults, host: "0.0.0.0", port: 8080 });
});

for (const PORT of ["abc", "0", "65536", "-1", "80.5", "0x50"]) {
  test(`PORT=${PORT} is rejected`, () => {
    assert.throws(() => readConfig({ DATABASE_URL, PORT }), /PORT must be/);
  });
}
