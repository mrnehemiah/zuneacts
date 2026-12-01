import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const marketplaceApplicationUrl = "https://mrnehemiah.github.io/seller-application.html";

test("Seller login and approved-application gate link to the Marketplace seller application", () => {
  const login = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const setup = readFileSync(new URL("../store-setup.js", import.meta.url), "utf8");

  assert.ok(login.includes(marketplaceApplicationUrl), "Seller login must use the published Marketplace application URL");
  assert.ok(setup.includes(marketplaceApplicationUrl), "Store setup must use the published Marketplace application URL");
  assert.ok(!login.includes("Z-marketing-/seller-application.html"));
  assert.ok(!setup.includes("Z-marketing-/seller-application.html"));
});
