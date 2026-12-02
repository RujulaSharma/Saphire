import "dotenv/config";
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { PrismaClient } from "@prisma/client";
const schema = `saphire_test_${randomBytes(6).toString("hex")}`;
const original = process.env.DATABASE_URL;
if (!original)
  throw new Error("Set DATABASE_URL before running integration tests.");
const url = new URL(original);
url.searchParams.set("schema", schema);
const env = {
  ...process.env,
  DATABASE_URL: url.href,
  DIRECT_URL: url.href,
  NODE_ENV: "test",
  ALLOW_DEV_PAYMENTS: "true",
};
function run(command, args) {
  const result = spawnSync(command, args, {
    env,
    stdio: "inherit",
    shell: process.platform === "win32",
  });
  if (result.status !== 0)
    throw new Error(`${command} ${args.join(" ")} failed.`);
}
const db = new PrismaClient({ datasourceUrl: original });
let failed = false;
try {
  run("npx", ["prisma", "migrate", "deploy"]);
  run("npx", ["tsx", "prisma/seed.ts"]);
  run("node", ["--import", "tsx", "--test", "tests/commerce.test.ts"]);
} catch (error) {
  failed = true;
  console.error(error.message);
} finally {
  if (!/^saphire_test_[a-f0-9]{12}$/.test(schema))
    throw new Error("Invalid test schema name.");
  await db.$executeRawUnsafe(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
  await db.$disconnect();
}
process.exit(failed ? 1 : 0);
