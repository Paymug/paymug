import assert from "node:assert/strict";
import { test } from "node:test";
import { renderCheckoutReminderEmail } from "../src/lib/checkout-reminder-email";

const values = {
  name: null,
  email: "a@b.co",
  productName: "<Pro> $& kit",
  storeName: "Shop",
  checkoutUrl: "https://x.co/buy/1?amount=5&a=1",
};

test("default template fills values and escapes HTML", () => {
  const email = renderCheckoutReminderEmail({}, values);
  assert.equal(email.subject, "Still interested in <Pro> $& kit?");
  assert.match(email.text, /^Hi there,/);
  assert.match(email.html, /&lt;Pro&gt; \$&amp; kit/);
  assert.match(email.html, />Continue checkout<\/a>/);
});

test("custom template keeps unknown tags and always has the link", () => {
  const email = renderCheckoutReminderEmail(
    { subject: "Hi {{ email }}", body: "<b>{{nope}}</b>\nbye" },
    values,
  );
  assert.equal(email.subject, "Hi a@b.co");
  assert.match(email.html, /&lt;b&gt;\{\{nope\}\}&lt;\/b&gt;<br>bye/);
  assert.match(email.text, /https:\/\/x\.co\/buy\/1\?amount=5&a=1$/);
});
