import { readFileSync, writeFileSync } from "node:fs";
import pg from "pg";
const options = JSON.parse(readFileSync(".local/database.json", "utf8"));
const client = new pg.Client({
  user: options.user,
  password: options.password,
  port: options.port,
  host: "127.0.0.1",
  database: "postgres",
});
await client.connect();
const existing = await client.query(
  "SELECT 1 FROM pg_database WHERE datname='saphire_utf8'",
);
if (!existing.rows.length)
  await client.query(
    "CREATE DATABASE saphire_utf8 WITH TEMPLATE template0 ENCODING 'UTF8' LC_COLLATE 'C' LC_CTYPE 'C'",
  );
await client.end();
const env = readFileSync("backend/.env", "utf8").replaceAll(
  "/saphire?schema=public",
  "/saphire_utf8?schema=public",
);
writeFileSync("backend/.env", env);
console.log(
  "Created UTF-8 local development database. Existing database preserved.",
);
