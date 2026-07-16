import { parseArgs } from "node:util";
import { randomUUID } from "node:crypto";
import { loadEnvironmentFile } from "../config/load-env.js";
import { loadConfig } from "../config/env.js";
import { createDatabase, queryOne, withTransaction } from "../db/pool.js";

const { values } = parseArgs({
  options: {
    "shop-name": { type: "string" },
    "owner-sub": { type: "string" },
    "owner-name": { type: "string" },
    "owner-email": { type: "string" },
  },
  strict: true,
});

if (!values["shop-name"] || !values["owner-sub"] || !values["owner-name"]) {
  throw new Error("Usage: npm run bootstrap -- --shop-name <name> --owner-sub <oidc-sub> --owner-name <name> [--owner-email <email>]");
}

loadEnvironmentFile();
const config = loadConfig();
const database = createDatabase(config);

try {
  const result = await withTransaction(database, async (client) => {
    await client.query("SELECT pg_advisory_xact_lock(hashtextextended($1, 0))", [`bootstrap:${values["owner-sub"]}:${values["shop-name"]}`]);
    const existingUser = await queryOne<{ id: string }>(client, "SELECT id FROM app_users WHERE external_subject = $1 FOR UPDATE", [values["owner-sub"]]);
    const userId = existingUser?.id ?? randomUUID();
    if (existingUser) {
      await client.query(
        "UPDATE app_users SET display_name = $2, email = COALESCE($3, email), updated_at = NOW() WHERE id = $1",
        [userId, values["owner-name"], values["owner-email"] ?? null],
      );
    } else {
      await client.query(
        "INSERT INTO app_users (id, external_subject, display_name, email) VALUES ($1, $2, $3, $4)",
        [userId, values["owner-sub"], values["owner-name"], values["owner-email"] ?? null],
      );
    }

    const existingOwnership = await queryOne<{ shop_id: string; membership_id: string }>(
      client,
      `SELECT shops.id AS shop_id, memberships.id AS membership_id
       FROM shops
       INNER JOIN shop_memberships AS memberships ON memberships.shop_id = shops.id
       WHERE shops.name = $1 AND memberships.user_id = $2 AND memberships.role = 'owner'
       LIMIT 1
       FOR UPDATE OF shops, memberships`,
      [values["shop-name"], userId],
    );
    if (existingOwnership) {
      return { shopId: existingOwnership.shop_id, membershipId: existingOwnership.membership_id, userId, reused: true };
    }

    const shopId = randomUUID();
    const membershipId = randomUUID();
    await client.query("INSERT INTO shops (id, name) VALUES ($1, $2)", [shopId, values["shop-name"]]);
    await client.query("INSERT INTO shop_counters (shop_id) VALUES ($1)", [shopId]);
    await client.query("INSERT INTO shop_memberships (id, shop_id, user_id, role) VALUES ($1, $2, $3, 'owner')", [membershipId, shopId, userId]);
    return { shopId, membershipId, userId, reused: false };
  });

  console.log(JSON.stringify(result));
} finally {
  await database.close();
}
