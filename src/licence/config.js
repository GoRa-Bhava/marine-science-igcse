/* Lemon Squeezy configuration for the licence gate.
 *
 * Live values (store created). No secret API key lives here (or anywhere in the
 * client): the licence activate/validate/deactivate endpoints authenticate with
 * the LICENCE KEY itself, which the buyer supplies. Everything below is public
 * (hosted-checkout URLs + variant ids).
 *
 * Mapping confirmed from the live checkout pages: 93e672c7… = Single, 725e4f77… =
 * Family. variant → maxProfiles is set in licence.js: Single (2217452) → 1,
 * Family (2217451) → 3; free/no-key → 1.
 *
 * Store switched test → live (2026-10-07): the live store reissued BOTH the
 * variant IDs (test 2209640/2209839 → live 2217452/2217451) and the hosted
 * checkout URLs (the test URLs be005b8b…/62c04385… opened the test checkout).
 * If LS reissues any of these again, update the four fields below.
 */
// The licence API base. One constant so a replacement service (our own Stripe-
// backed licence service) is switched in by changing this single value — the
// activate/validate/deactivate calls all read it. LS_SUNSET is the date the
// Lemon Squeezy API disappears: on or after it, while this base still points at
// LS, the app makes no LS calls at all (see licence.js).
// Live: points at our own Stripe-backed licence service (wildcat-licence) on
// Cloudflare. The service speaks the LS-compatible activate/validate/deactivate
// shape, so nothing else in licence.js changes. LS_SUNSET is now inert (the base
// is no longer Lemon Squeezy) but kept as a dormant safety.
export const LICENSE_API_BASE = "https://wildcat-licence-production.mywildcateducation.workers.dev/v1/licenses";
export const LS_SUNSET = "2027-04-01T00:00:00Z";

export const LICENCE_CONFIG = {
  storeDomain: "wildcateducation.lemonsqueezy.com",
  checkoutUrlSingle: "https://buy.stripe.com/00wcN59PgbTU0NmaURcIE07",
  checkoutUrlFamily: "https://buy.stripe.com/9B600j3qS7DE8fOfb7cIE0a",
  variantIdSingle: "2217452",
  variantIdFamily: "2217451",
  supportEmail: "support@wildcateducation.co.uk", // shown on activation-limit errors
};

// True once the owner has filled in real checkout URLs (used only to show a
// "coming soon" note on the buy buttons during the placeholder phase — never
// gates the activate flow, which works against a real key regardless).
export const CHECKOUT_READY = !/REPLACE/.test(LICENCE_CONFIG.checkoutUrlSingle + LICENCE_CONFIG.checkoutUrlFamily);

/* Owner comp access (private). Entering a key whose SHA-256 matches the hash
 * below unlocks every unit on that device as a Family entitlement, WITHOUT
 * contacting Lemon Squeezy — so the owner can use the full app before the store
 * is live, and on any device. Only the hash ships in the bundle: the plaintext
 * key is never present, so it can't be lifted from the JS and shared. This is
 * not a public bypass (a real buyer still activates a real LS key as normal).
 * Set to "" to disable. */
export const OWNER_KEY_SHA256 = "b63d13c7a94a338f6a98fcab4dd328bb54a3e5500a5ea7422a8f2875a71be2c6";
