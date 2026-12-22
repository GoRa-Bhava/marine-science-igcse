import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  PRINTABLES_ADDON_URL, FREE_PRINTABLES, FREE_PRINTABLES_COUNT,
  bundleOffer, showActivationOffer,
} from "../links.js";

const SET_URL = "https://wildcateducation.lemonsqueezy.com/checkout/buy/printables-addon";

test("the add-on link ships set to the live Stripe checkout; an empty arg still hides the button", () => {
  assert.match(PRINTABLES_ADDON_URL, /^https:\/\/buy\.stripe\.com\//, "ships the live Stripe add-on checkout");
  const o = bundleOffer({ activated: true, addonUrl: "" });
  assert.equal(o.kind, "none", "no bundle button at all while the add-on link is unset");
  assert.equal(o.url, undefined);
});

test("when the add-on link is set and the app is activated, the £20 add-on button renders", () => {
  const o = bundleOffer({ activated: true, addonUrl: SET_URL });
  assert.equal(o.kind, "addon");
  assert.equal(o.price, "£20");
  assert.equal(o.url, SET_URL);
  assert.match(o.label, /£20/);
});

test("when the app is not activated, the unlock-first line renders — no checkout link, no price button", () => {
  // Whether or not the add-on link is set, a free user is sent to the unlock
  // screen first; the bundle carries no £20 or £30 checkout URL here.
  for (const addonUrl of ["", SET_URL]) {
    const o = bundleOffer({ activated: false, addonUrl });
    assert.equal(o.kind, "unlock");
    assert.equal(o.url, undefined, "no checkout link for a not-activated user");
    assert.match(o.label, /Unlock the full app/i);
    assert.doesNotMatch(o.label, /£30/);
  }
});

test("the post-activation offer shows once only, and only when the add-on link is set", () => {
  // Not yet seen + link set → show.
  assert.equal(showActivationOffer({ seen: false, addonUrl: SET_URL }), true);
  // Already seen → never again.
  assert.equal(showActivationOffer({ seen: true, addonUrl: SET_URL }), false);
  // Link empty → never, regardless of the seen flag.
  assert.equal(showActivationOffer({ seen: false, addonUrl: "" }), false);
});

test("there are 17 free sheets, all hosted on the website over https", () => {
  assert.equal(FREE_PRINTABLES_COUNT, 17);
  const all = FREE_PRINTABLES.flatMap((g) => g.items);
  assert.equal(all.length, 17);
  for (const it of all) {
    assert.match(it.href, /^https:\/\/www\.wildcateducation\.co\.uk\/printables\/free\//, `${it.file} is a website URL`);
    assert.match(it.file, /\.pdf$/);
  }
});

test("the string £30 appears nowhere in the app source — app users only ever see £20", () => {
  const files = [
    new URL("../links.js", import.meta.url),
    new URL("./ReaderApp.jsx", import.meta.url),
  ];
  for (const f of files) {
    assert.doesNotMatch(readFileSync(f, "utf8"), /£30/, `${f.pathname} must not mention £30`);
  }
});

test("the service worker precache list contains no .pdf files", () => {
  const sw = readFileSync(new URL("../../public/sw.js", import.meta.url), "utf8");
  assert.doesNotMatch(sw, /\.pdf/i, "no PDF is ever precached (free sheets live off-origin and open in a new tab)");
});
