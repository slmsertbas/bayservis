import { createHash } from "node:crypto";
import type { FastifyInstance } from "fastify";
import { migrations } from "../db/migrations.js";
import type { Database } from "../db/pool.js";

export async function registerHealthRoutes(app: FastifyInstance, database: Database): Promise<void> {
  app.get("/healthz", async () => ({ status: "ok" }));

  app.get("/readyz", async (_request, reply) => {
    await database.pool.query("SELECT 1");
    const latestMigration = migrations.at(-1);
    if (latestMigration) {
      const migration = await database.pool.query<{ id: string; checksum: string }>("SELECT id, checksum FROM schema_migrations WHERE id = $1", [latestMigration.id]);
      const expectedChecksum = createHash("sha256").update(latestMigration.sql).digest("hex");
      if (!migration.rows[0] || migration.rows[0].checksum !== expectedChecksum) {
        throw new Error("Database migrations are not current.");
      }
    }
    return reply.send({ status: "ready" });
  });
}
