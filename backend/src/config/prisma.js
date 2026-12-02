const path = require("path");
const { PrismaClient } = require("@prisma/client");
const { PrismaMariaDb } = require("@prisma/adapter-mariadb");

// Load backend/.env here as well so this module works when invoked directly
// (for example by scripts or tests), not only through src/index.js.
require("dotenv").config({ path: path.resolve(__dirname, "../../.env") });

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  throw new Error(
    "DATABASE_URL chưa được cấu hình. Hãy kiểm tra file backend/.env.",
  );
}

let url;
try {
  url = new URL(databaseUrl);
} catch {
  throw new Error(
    "DATABASE_URL không hợp lệ. Dùng định dạng mysql://user:password@host:3306/database.",
  );
}

if (
  !["mysql:", "mariadb:"].includes(url.protocol) ||
  !url.hostname ||
  !url.pathname.slice(1)
) {
  throw new Error(
    "DATABASE_URL cần có giao thức mysql/mariadb, host và tên database.",
  );
}

const adapter = new PrismaMariaDb({
  host: url.hostname === "localhost" ? "127.0.0.1" : url.hostname,
  port: Number(url.port || 3306),
  user: decodeURIComponent(url.username),
  password: decodeURIComponent(url.password),
  database: url.pathname.replace(/^\//, ""),
  // Required by MySQL 8+ accounts using caching_sha2_password.
  allowPublicKeyRetrieval: true,
  connectionLimit: 10,
});

const prisma = new PrismaClient({ adapter });

module.exports = prisma;
