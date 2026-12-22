import { test } from "node:test";
import assert from "node:assert/strict";
import { isEntitled, isUnlocked, maxProfilesForVariant, tierForVariant, graceExpired, maxProfilesOf, GRACE_MS, activate, validate } from "./licence.js";
import { LICENCE_CONFIG, LICENSE_API_BASE, LS_SUNSET } from "./config.js";

const NOW = 1_000_000_000_000;           // well before LS_SUNSET
const AFTER_SUNSET = Date.parse(LS_SUNSET) + 1000;
const fresh = (over = {}) => ({ key: "K", instanceId: "i", valid: true, maxProfiles: 1, lastValidatedAt: NOW, ...over });

// Swap global.fetch for one test. Returns a restore fn and a record of calls.
function mockFetch(impl) {
  const prev = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, opts) => { calls.push(url); return impl(url, opts); };
  return { calls, restore: () => { globalThis.fetch = prev; } };
}
const jsonRes = (status, body) => ({ ok: status >= 200 && status < 300, status, json: async () => body });

test("isUnlocked: Unit 1 is free with no entitlement; other units need a valid one", () => {
  assert.equal(isUnlocked(1, null, NOW), true, "Unit 1 free");
  assert.equal(isUnlocked(2, null, NOW), false, "Unit 2 locked without entitlement");
  assert.equal(isUnlocked(6, fresh(), NOW), true, "Unit 6 unlocked with a valid entitlement");
});

test("lifetime entitlement stays unlocked forever (no offline-grace lock)", () => {
  assert.equal(isEntitled(fresh({ lastValidatedAt: NOW - GRACE_MS - 999 * 24 * 3600e3 }), NOW), true, "stale by years, still unlocked");
  assert.equal(isEntitled(fresh({ valid: false }), NOW), false, "explicitly invalid → locked");
  assert.equal(isEntitled(null, NOW), false);
  assert.equal(isEntitled({ key: "", valid: true }, NOW), false, "no key");
});

test("school entitlement locks only once the device clock passes expiresAt", () => {
  const exp = new Date(NOW + 10 * 24 * 3600e3).toISOString();
  assert.equal(isEntitled(fresh({ expiresAt: exp }), NOW), true, "before expiry");
  assert.equal(isEntitled(fresh({ expiresAt: exp }), NOW + 20 * 24 * 3600e3), false, "after expiry");
});

test("graceExpired still flags a valid-but-stale entitlement (soft prompt only)", () => {
  assert.equal(graceExpired(fresh(), NOW), false);
  assert.equal(graceExpired(fresh({ lastValidatedAt: NOW - GRACE_MS - 1 }), NOW), true);
});

test("variant → tier/maxProfiles (family = 3, single/free = 1)", () => {
  assert.equal(maxProfilesForVariant(LICENCE_CONFIG.variantIdFamily, "Family"), 3);
  assert.equal(tierForVariant(LICENCE_CONFIG.variantIdFamily), "family");
  assert.equal(maxProfilesForVariant(LICENCE_CONFIG.variantIdSingle, "Single"), 1);
  assert.equal(maxProfilesOf(null), 1);
});

// ---- validate(): the never-lock rules, with a mocked fetch + injectable clock ----

test("validate: a network error keeps the device unlocked (offline, cached kept)", async () => {
  const m = mockFetch(async () => { throw new Error("ENOTFOUND"); });
  try {
    const r = await validate(fresh(), NOW);
    assert.deepEqual(r, { offline: true });
  } finally { m.restore(); }
});

test("validate: a 500 keeps the device unlocked (no lock on server error)", async () => {
  const m = mockFetch(async () => jsonRes(500, {}));
  try {
    const r = await validate(fresh(), NOW);
    assert.deepEqual(r, { offline: true });
  } finally { m.restore(); }
});

test("validate: 200 valid:false but status active does NOT lock", async () => {
  const m = mockFetch(async () => jsonRes(200, { valid: false, license_key: { status: "active" } }));
  try {
    const r = await validate(fresh(), NOW);
    assert.equal(r.entitlement.valid, true, "ambiguous valid:false left unlocked");
  } finally { m.restore(); }
});

test("validate: 200 valid:false with status disabled locks (refund)", async () => {
  const m = mockFetch(async () => jsonRes(200, { valid: false, license_key: { status: "disabled" } }));
  try {
    const r = await validate(fresh(), NOW);
    assert.equal(r.entitlement.valid, false, "explicit disabled → locked");
    assert.equal(isEntitled(r.entitlement, NOW), false);
  } finally { m.restore(); }
});

test("validate uses LICENSE_API_BASE for the request URL", async () => {
  const m = mockFetch(async () => jsonRes(200, { valid: true }));
  try {
    await validate(fresh(), NOW);
    assert.ok(m.calls[0].startsWith(LICENSE_API_BASE), `called ${m.calls[0]}`);
  } finally { m.restore(); }
});

// Once LICENSE_API_BASE points at our own service (not Lemon Squeezy) the LS
// sunset guard is inert: the old sunset date no longer blocks calls.
test("validate: the old LS sunset date no longer blocks a call (base is our own service)", async () => {
  const m = mockFetch(async () => jsonRes(200, { valid: true }));
  try {
    await validate(fresh(), AFTER_SUNSET);
    assert.equal(m.calls.length, 1, "a normal call is made even after the old sunset date");
    assert.ok(m.calls[0].startsWith(LICENSE_API_BASE), `called ${m.calls[0]}`);
  } finally { m.restore(); }
});

test("activate: the old LS sunset date no longer blocks activation (base is our own service)", async () => {
  const m = mockFetch(async () => jsonRes(200, { activated: true, license_key: { status: "active" }, instance: { id: "x" }, meta: { variant_id: 2217452, variant_name: "Single" } }));
  try {
    const r = await activate("NOT-OWNER-KEY", "device", AFTER_SUNSET);
    assert.equal(m.calls.length, 1, "activation calls the service after the old sunset date");
    assert.ok(m.calls[0].startsWith(LICENSE_API_BASE));
    assert.notEqual(r.code, "sunset", "no sunset short-circuit once off Lemon Squeezy");
  } finally { m.restore(); }
});
