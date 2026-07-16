import { Pool, type PoolClient, type QueryResultRow, types } from "pg";
import type { AppConfig } from "../config/env.js";

// The API validates and bounds monetary values before storing them, so safe-number
// parsing keeps JSON responses ergonomic without allowing floating-point totals.
types.setTypeParser(20, (value) => Number(value));

export interface Database {
  pool: Pool;
  close: () => Promise<void>;
}

export function createDatabase(config: AppConfig): Database {
  const pool = new Pool({
    connectionString: config.databaseUrl,
    max: config.databasePoolMax,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 5_000,
    application_name: "bayservis-api",
  });
  pool.on("error", (error) => {
    // Idle-client errors must be observed or Node treats them as uncaught exceptions.
    console.error("BayServis database pool idle-client error", {
      name: error.name,
      code: "code" in error ? error.code : undefined,
    });
  });

  return {
    pool,
    close: () => pool.end(),
  };
}

export async function withTransaction<T>(database: Database, callback: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await database.pool.connect();
  try {
    await client.query("BEGIN");
    const result = await callback(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function queryOne<T extends QueryResultRow>(client: PoolClient, text: string, values: unknown[] = []): Promise<T | null> {
  const result = await client.query<T>(text, values);
  return result.rows[0] ?? null;
}
