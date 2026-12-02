import EmbeddedPostgres from "embedded-postgres";
import { existsSync, readFileSync } from "node:fs";
if (!existsSync(".local/database.json"))
  throw new Error("Run npm run setup:local first.");
const options = JSON.parse(readFileSync(".local/database.json", "utf8"));
const pg = new EmbeddedPostgres({
  ...options,
  initdbFlags: ["--encoding=UTF8", "--locale=C"],
  persistent: true,
  onLog: () => {},
  onError: console.error,
});
if (!existsSync(`${options.databaseDir}/PG_VERSION`)) await pg.initialise();
await pg.start();
const client = pg.getPgClient();
await client.connect();
const { rows } = await client.query(
  "SELECT 1 FROM pg_database WHERE datname = 'saphire'",
);
await client.end();
if (!rows.length) {
  const creator = pg.getPgClient();
  await creator.connect();
  await creator.query(
    "CREATE DATABASE saphire WITH TEMPLATE template0 ENCODING 'UTF8' LC_COLLATE 'C' LC_CTYPE 'C'",
  );
  await creator.end();
}
console.log(`SAPHIRE PostgreSQL ready at 127.0.0.1:${options.port}`);
const stop = async () => {
  await pg.stop();
  process.exit(0);
};
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
setInterval(() => {}, 60000);
