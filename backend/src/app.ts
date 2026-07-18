import cors from "@fastify/cors";
import Fastify, { LogController, type FastifyInstance } from "fastify";
import { createAuthenticator } from "./auth/authenticator.js";
import type { AppConfig } from "./config/env.js";
import type { Database } from "./db/pool.js";
import { registerErrorHandler } from "./http/errors.js";
import { registerCustomerRoutes } from "./routes/customers.js";
import { registerAppointmentRoutes } from "./routes/appointments.js";
import { registerDashboardRoutes } from "./routes/dashboard.js";
import { registerHealthRoutes } from "./routes/health.js";
import { registerInspectionRoutes } from "./routes/inspections.js";
import { registerInvoiceRoutes } from "./routes/invoices.js";
import { registerPublicApprovalRoutes } from "./routes/public-approvals.js";
import { registerQuoteRoutes } from "./routes/quotes.js";
import { registerSettingsRoutes } from "./routes/settings.js";
import { registerWorkOrderRoutes } from "./routes/work-orders.js";
import type { ApiDependencies } from "./types/api.js";

export async function createApp(config: AppConfig, database: Database): Promise<FastifyInstance> {
  const app = Fastify({
    logger: { level: config.logLevel },
    requestIdHeader: "x-request-id",
    trustProxy: config.trustedProxyCidrs.length > 0 ? config.trustedProxyCidrs : false,
    logController: new LogController({
      requestIdLogLabel: "requestId",
      disableRequestLogging: true,
    }),
  });
  const dependencies: ApiDependencies = {
    config,
    database,
    requireActor: createAuthenticator(config, database),
  };

  if (config.corsOrigin) {
    await app.register(cors, { origin: config.corsOrigin, credentials: false });
  }

  app.setErrorHandler(registerErrorHandler);
  app.addHook("onResponse", async (request, reply) => {
    app.log.info({
      requestId: request.id,
      method: request.method,
      route: request.routeOptions.url,
      statusCode: reply.statusCode,
      responseTime: reply.elapsedTime,
    }, "Request completed");
  });
  await registerHealthRoutes(app, database);
  app.get("/", async () => ({ service: "bayservis-api", version: "v1" }));
  await registerCustomerRoutes(app, dependencies);
  await registerDashboardRoutes(app, dependencies);
  await registerAppointmentRoutes(app, dependencies);
  await registerWorkOrderRoutes(app, dependencies);
  await registerInspectionRoutes(app, dependencies);
  await registerQuoteRoutes(app, dependencies);
  await registerInvoiceRoutes(app, dependencies);
  await registerPublicApprovalRoutes(app, dependencies);
  await registerSettingsRoutes(app, dependencies);
  return app;
}
