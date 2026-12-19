import { env } from "./config/env";
import { app } from "./app";
import { verifyTransport } from "./mail/transport";
import { logger } from "./utils/logger";

async function main() {
  await verifyTransport();

  app.listen(env.PORT, () => {
    logger.info(`TestPilot API listening on port ${env.PORT}`);
  });
}

main().catch((err) => {
  logger.error({ err }, "failed to start server");
  process.exit(1);
});
