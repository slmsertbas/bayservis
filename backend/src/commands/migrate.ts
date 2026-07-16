import { loadConfig } from "../config/env.js";
import { runMigrations } from "../db/migrate.js";
import { createDatabase } from "../db/pool.js";

const config = loadConfig();
const database = createDatabase(config);

try {
  await runMigrations(database);
  console.log("BayServis database migrations are current.");
} finally {
  await database.close();
}
