import { createHash } from "node:crypto";
import type { Database } from "./pool.js";
import { migrations } from "./migrations.js";

interface MigrationLogger {
  info: (context: Record<string, unknown>, message: string) => void;
}

export async function runMigrations(database: Database, logger?: MigrationLogger): Promise<void> {
  const client = await database.pool.connect();
  try {
    await client.query("SELECT pg_advisory_lock(5020260716)");
    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        id TEXT PRIMARY KEY,
        checksum TEXT NOT NULL,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await client.query("ALTER TABLE schema_migrations ADD COLUMN IF NOT EXISTS checksum TEXT");

    const applied = await client.query<{ id: string; checksum: string | null }>("SELECT id, checksum FROM schema_migrations");
    const appliedById = new Map(applied.rows.map((row) => [row.id, row.checksum]));

    for (const migration of migrations) {
      const checksum = createHash("sha256").update(migration.sql).digest("hex");
      const recordedChecksum = appliedById.get(migration.id);
      if (recordedChecksum) {
        if (recordedChecksum !== checksum) {
          throw new Error(`Migration ${migration.id} differs from the checksum recorded in the database. Add a new migration instead of changing an applied migration.`);
        }
        continue;
      }
      if (appliedById.has(migration.id)) {
        throw new Error(`Migration ${migration.id} has no checksum. Verify the database history before continuing.`);
      }
      logger?.info({ migration: migration.id }, "Applying database migration");
      await client.query("BEGIN");
      try {
        await client.query(migration.sql);
        await client.query("INSERT INTO schema_migrations (id, checksum) VALUES ($1, $2)", [migration.id, checksum]);
        await client.query("COMMIT");
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      }
    }
  } finally {
    await client.query("SELECT pg_advisory_unlock(5020260716)").catch(() => undefined);
    client.release();
  }
}
