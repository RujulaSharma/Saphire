import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
mkdirSync(".local", { recursive: true });
const password = randomBytes(24).toString("hex");
const admin = randomBytes(16).toString("base64url") + "!Aa1";
if (existsSync("backend/.env")) {
  console.log("Existing backend/.env preserved.");
  process.exit(0);
}
const database = {
  user: "saphire",
  password,
  port: 55432,
  databaseDir: ".local/postgres",
};
writeFileSync(".local/database.json", JSON.stringify(database));
writeFileSync(
  ".local/admin.txt",
  `Development only\nEmail: admin@saphire.local\nPassword: ${admin}\n`,
);
const url = `postgresql://saphire:${password}@127.0.0.1:55432/saphire?schema=public`;
writeFileSync(
  "backend/.env",
  `DATABASE_URL=${url}\nDIRECT_URL=${url}\nJWT_SECRET=${randomBytes(48).toString("hex")}\nPORT=4100\nFRONTEND_URL=http://localhost:3000\nNODE_ENV=development\nALLOW_DEV_PAYMENTS=true\nADMIN_EMAIL=admin@saphire.local\nADMIN_PASSWORD=${admin}\n`,
);
console.log(
  "Created ignored local credentials. Admin credentials: .local/admin.txt",
);
