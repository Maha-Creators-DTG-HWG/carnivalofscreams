import assert from "node:assert/strict";
import test from "node:test";

import { isAdmin } from "./admin-access";

test("an account is an admin only when its app_metadata lists cos", () => {
  assert.equal(isAdmin({ app_metadata: { apps: ["cos"] } }), true);
  assert.equal(isAdmin({ app_metadata: { apps: ["dtg", "cos"] } }), true);
});

test("signed-in accounts from the other apps are not admins", () => {
  assert.equal(isAdmin({ app_metadata: { apps: ["dtg"] } }), false);
  assert.equal(isAdmin({ app_metadata: {} }), false);
  assert.equal(isAdmin({}), false);
  assert.equal(isAdmin({ app_metadata: { apps: "cos" } }), false);
});

test("anonymous or missing sessions are not admins", () => {
  assert.equal(isAdmin(null), false);
  assert.equal(isAdmin(undefined), false);
  assert.equal(isAdmin({ is_anonymous: true, app_metadata: { apps: ["cos"] } }), false);
});
