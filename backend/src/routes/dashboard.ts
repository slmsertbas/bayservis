import type { FastifyInstance } from "fastify";
import type { ApiDependencies } from "../types/api.js";
import { shopIdFrom } from "./helpers.js";

const operationsRoles = ["owner", "admin", "service_advisor", "technician"] as const;

export async function registerDashboardRoutes(app: FastifyInstance, dependencies: ApiDependencies): Promise<void> {
  app.get("/v1/shops/:shopId/dashboard", async (request) => {
    const shopId = shopIdFrom(request);
    const actor = await dependencies.requireActor(request, shopId, operationsRoles);
    const summary = await dependencies.database.pool.query<{
      completed_work_orders: number;
      current_month_revenue_minor: number;
      average_work_order_minor: number;
    }>(
      `
        SELECT
          COUNT(*) FILTER (WHERE work_orders.operational_status = 'completed') AS completed_work_orders,
          COALESCE((
            SELECT SUM(payments.amount_minor)::BIGINT
            FROM payments
            INNER JOIN invoices ON invoices.id = payments.invoice_id AND invoices.shop_id = payments.shop_id
            INNER JOIN work_orders ON work_orders.id = invoices.work_order_id AND work_orders.shop_id = invoices.shop_id
            WHERE payments.shop_id = $1
              AND DATE_TRUNC('month', TIMEZONE((SELECT time_zone FROM shops WHERE id = $1), payments.paid_at))
                = DATE_TRUNC('month', TIMEZONE((SELECT time_zone FROM shops WHERE id = $1), NOW()))
              AND ($2::BOOLEAN = FALSE OR work_orders.assigned_membership_id = $3)
          ), 0)::BIGINT AS current_month_revenue_minor,
          COALESCE(AVG(latest_quote.total_minor), 0)::BIGINT AS average_work_order_minor
        FROM work_orders
        LEFT JOIN LATERAL (
          SELECT quote_versions.total_minor
          FROM quotes
          INNER JOIN quote_versions ON quote_versions.quote_id = quotes.id AND quote_versions.shop_id = quotes.shop_id
          WHERE quotes.shop_id = work_orders.shop_id AND quotes.work_order_id = work_orders.id
          ORDER BY quote_versions.version_number DESC
          LIMIT 1
        ) AS latest_quote ON TRUE
        WHERE work_orders.shop_id = $1
          AND ($2::BOOLEAN = FALSE OR work_orders.assigned_membership_id = $3)
      `,
      [shopId, actor.role === "technician", actor.membershipId],
    );
    const attention = await dependencies.database.pool.query<{
      id: string;
      number: number;
      operational_status: string;
      customer_name: string;
      vehicle: string;
      total_minor: number | null;
    }>(
      `
        SELECT work_orders.id, work_orders.number, work_orders.operational_status,
          customers.name AS customer_name,
          CONCAT(vehicles.make, ' ', vehicles.model) AS vehicle,
          latest_quote.total_minor
        FROM work_orders
        INNER JOIN customers ON customers.id = work_orders.customer_id AND customers.shop_id = work_orders.shop_id
        INNER JOIN vehicles ON vehicles.id = work_orders.vehicle_id AND vehicles.shop_id = work_orders.shop_id
        LEFT JOIN LATERAL (
          SELECT quote_versions.total_minor
          FROM quotes
          INNER JOIN quote_versions ON quote_versions.quote_id = quotes.id AND quote_versions.shop_id = quotes.shop_id
          WHERE quotes.shop_id = work_orders.shop_id AND quotes.work_order_id = work_orders.id
          ORDER BY quote_versions.version_number DESC
          LIMIT 1
        ) AS latest_quote ON TRUE
        WHERE work_orders.shop_id = $1
          AND work_orders.operational_status IN ('awaiting_approval', 'waiting_parts')
          AND ($2::BOOLEAN = FALSE OR work_orders.assigned_membership_id = $3)
        ORDER BY work_orders.promised_at NULLS LAST, work_orders.created_at ASC
        LIMIT 10
      `,
      [shopId, actor.role === "technician", actor.membershipId],
    );
    const metrics = summary.rows[0] ?? { completed_work_orders: 0, current_month_revenue_minor: 0, average_work_order_minor: 0 };
    return {
      data: {
        metrics: {
          currentMonthRevenueMinor: metrics.current_month_revenue_minor,
          completedWorkOrders: metrics.completed_work_orders,
          averageWorkOrderMinor: Math.round(metrics.average_work_order_minor),
        },
        attention: attention.rows.map((row) => ({
          workOrderId: row.id,
          number: row.number,
          operationalStatus: row.operational_status,
          customerName: row.customer_name,
          vehicle: row.vehicle,
          totalMinor: row.total_minor,
        })),
      },
    };
  });
}
