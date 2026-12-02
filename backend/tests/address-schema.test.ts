import { test } from "node:test";
import assert from "node:assert/strict";
import { addressSchema } from "../src/routes/shopping.js";

const address = {
  fullName: "Test Customer", phone: "9000000000", line1: "10 Test Avenue",
  city: "Test City", state: "Test State", pinCode: "110001",
};

test("saved database addresses with null optional fields work at checkout", () => {
  const parsed = addressSchema.parse({ ...address, alternatePhone: null, line2: null, landmark: null });
  assert.equal(parsed.alternatePhone, "");
  assert.equal(parsed.line2, "");
  assert.equal(parsed.landmark, "");
});

test("new addresses may omit optional fields without relaxing required validation", () => {
  assert.equal(addressSchema.parse(address).alternatePhone, "");
  assert.equal(addressSchema.safeParse({ ...address, phone: null }).success, false);
  assert.equal(addressSchema.safeParse({ ...address, alternatePhone: 123 }).success, false);
  assert.equal(addressSchema.safeParse({ ...address, alternatePhone: "1".repeat(16) }).success, false);
});

test("partial address edits do not clear omitted optional fields", () => {
  const parsed = addressSchema.partial().parse({ city: "New City" });
  for (const field of ["alternatePhone", "line2", "landmark"])
    assert.equal(Object.hasOwn(parsed, field), false);
});
