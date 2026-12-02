import { app } from "./app.js";
import { config } from "./config.js";
import { db } from "./db.js";
import { deliverEmails } from "./services/email.js";
await db.$connect();
const server = app.listen(config.PORT, "0.0.0.0", () =>
  console.log(`Saphire API ready on http://localhost:${config.PORT}`),
);
const worker = setInterval(() => deliverEmails().catch(console.error), 30000);
async function stop() {
  clearInterval(worker);
  server.close();
  await db.$disconnect();
  process.exit(0);
}
process.on("SIGTERM", stop);
process.on("SIGINT", stop);
