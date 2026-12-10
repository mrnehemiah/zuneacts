import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const source = readFileSync(new URL("../supabase/functions/seller-portal-auth/index.ts", import.meta.url), "utf8");
const helper = source.split("function getRateLimitClientIp(req: Request) {")[1]?.split("\n}")[0] ?? "";
assert.ok(helper.includes('req.headers.get("cf-connecting-ip")'), "Rate limiting must use the Cloudflare-provided client IP.");
assert.ok(!helper.includes("x-forwarded-for"), "Do not trust caller-supplied X-Forwarded-For for security rate limits.");
assert.ok(helper.includes('|| "unknown"'), "Missing trusted client IP must fail closed to a shared per-store/action bucket.");
assert.ok(source.includes("const ip = getRateLimitClientIp(req);"), "Rate-limit key must use the trusted IP helper.");
console.log("Seller Portal trusted client-IP rate-limit checks passed.");
