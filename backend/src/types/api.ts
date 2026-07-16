import type { AppConfig } from "../config/env.js";
import type { createAuthenticator } from "../auth/authenticator.js";
import type { Database } from "../db/pool.js";

export interface ApiDependencies {
  config: AppConfig;
  database: Database;
  requireActor: ReturnType<typeof createAuthenticator>;
}
