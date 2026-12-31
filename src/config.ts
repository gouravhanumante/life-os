export interface Config {
  databaseUrl: string;
  host: string;
  port: number;
}

/** Reads the settings, treating an empty value like `PORT=` as not set. */
export function readConfig(env: NodeJS.ProcessEnv): Config {
  const databaseUrl = env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error("Missing environment variable DATABASE_URL, see .env.example");
  }

  const port = env.PORT || "3400";
  if (!/^\d{1,5}$/.test(port) || Number(port) < 1 || Number(port) > 65535) {
    throw new Error(`PORT must be a number from 1 to 65535, not "${port}"`);
  }

  return { databaseUrl, host: env.HOST || "127.0.0.1", port: Number(port) };
}
