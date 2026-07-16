import { createApp } from "./app.js";
import { loadEnvironmentFile } from "./config/load-env.js";
import { loadConfig } from "./config/env.js";
import { createDatabase } from "./db/pool.js";

loadEnvironmentFile();
const config = loadConfig();
const database = createDatabase(config);
const app = await createApp(config, database);

const shutdown = async (signal: string) => {
  app.log.info({ signal }, "Shutting down BayServis API");
  await app.close();
  await database.close();
  process.exit(0);
};

process.once("SIGINT", () => void shutdown("SIGINT"));
process.once("SIGTERM", () => void shutdown("SIGTERM"));

try {
  await app.listen({ host: config.host, port: config.port });
} catch (error) {
  app.log.error(error, "Unable to start BayServis API");
  await database.close();
  process.exit(1);
}
