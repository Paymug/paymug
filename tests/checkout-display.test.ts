import assert from "node:assert/strict";
import test from "node:test";
import {
  getCheckoutDisplayOptions,
  opensProviderPage,
  parseCheckoutDisplay,
} from "../src/lib/checkout-display.utils";

const cardProvider = { cardForm: true };
const hostedProvider = {};
const bankProvider = { transfer: {} };

test("card providers offer all four ways, hosted ones only the provider's page", () => {
  assert.deepEqual(getCheckoutDisplayOptions(cardProvider), [
    "inline",
    "popup",
    "same_tab",
    "new_tab",
  ]);
  assert.deepEqual(getCheckoutDisplayOptions(hostedProvider), [
    "same_tab",
    "new_tab",
  ]);
});

test("bank transfers have no choice", () => {
  assert.deepEqual(getCheckoutDisplayOptions(bankProvider), []);
  assert.equal(parseCheckoutDisplay("new_tab", bankProvider), undefined);
});

test("nothing saved, or something the provider cannot do, means no choice", () => {
  assert.equal(parseCheckoutDisplay(undefined, cardProvider), undefined);
  assert.equal(parseCheckoutDisplay(null, cardProvider), undefined);
  assert.equal(parseCheckoutDisplay("sideways", cardProvider), undefined);
  assert.equal(parseCheckoutDisplay("inline", hostedProvider), undefined);
  assert.equal(parseCheckoutDisplay("popup", hostedProvider), undefined);
});

test("a supported choice is kept", () => {
  assert.equal(parseCheckoutDisplay("inline", cardProvider), "inline");
  assert.equal(parseCheckoutDisplay("new_tab", hostedProvider), "new_tab");
});

test("only the tab choices use the provider's page", () => {
  assert.equal(opensProviderPage("same_tab"), true);
  assert.equal(opensProviderPage("new_tab"), true);
  assert.equal(opensProviderPage("inline"), false);
  assert.equal(opensProviderPage("popup"), false);
  assert.equal(opensProviderPage(undefined), false);
});

test("Stripe offers the card form and its page", () => {
  assert.deepEqual(getCheckoutDisplayOptions({ embeddedCheckout: true }), [
    "inline",
    "popup",
    "same_tab",
    "new_tab",
  ]);
  assert.equal(parseCheckoutDisplay("popup", { embeddedCheckout: true }), "popup");
});
