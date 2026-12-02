import { Redis } from "ioredis";
const redis = process.env.REDIS_URL
  ? new Redis(process.env.REDIS_URL, {
      lazyConnect: true,
      maxRetriesPerRequest: 1,
    })
  : null;
redis?.on("error", () => {});
export async function cached<T>(
  key: string,
  fetch: () => Promise<T>,
  ttl = 60,
): Promise<T> {
  if (redis) {
    try {
      const value = await redis.get(key);
      if (value) return JSON.parse(value);
    } catch {}
  }
  const value = await fetch();
  if (redis) {
    try {
      await redis.set(key, JSON.stringify(value), "EX", ttl);
    } catch {}
  }
  return value;
}
export async function invalidateCatalog() {
  if (!redis) return;
  try {
    let cursor = "0";
    do {
      const result = await redis.scan(
        cursor,
        "MATCH",
        "catalog:*",
        "COUNT",
        100,
      );
      cursor = result[0];
      if (result[1].length) await redis.del(...result[1]);
    } while (cursor !== "0");
  } catch {}
}
