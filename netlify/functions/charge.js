// Charges a customer's card through Stax for a dumpster order.
// The browser never sends a price: the total is looked up here from
// data/settings.json using the ZIP code and size, so it can't be changed.
// Needs the private key in Netlify > Site settings > Environment variables:
//   STAX_API_KEY   (required)  your Stax API key
//   STAX_PRE_AUTH  (optional)  "true" = hold the money and capture it later in Stax Pay
//   STAX_API_URL   (optional)  defaults to https://apiprod.fattlabs.com
const cfg = require("../../data/settings.json");

const SIZES = [3, 6, 10, 25, 40];
const HEAVY = "Dirt / concrete / asphalt";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const reply = (statusCode, body) => ({ statusCode, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

function firstError(d) {
  if (!d || typeof d !== "object") return "";
  if (typeof d.message === "string") return d.message;
  for (const v of Object.values(d)) if (Array.isArray(v) && typeof v[0] === "string") return v[0];
  return "";
}

exports.handler = async (event) => {
  if (event.httpMethod !== "POST") return reply(405, { error: "Method not allowed" });
  const key = process.env.STAX_API_KEY;
  if (!key || !(cfg.payments && cfg.payments.online_payments)) return reply(503, { error: "Online payment isn't available right now. Please call or text us." });

  let b;
  try { b = JSON.parse(event.body || "{}"); } catch { return reply(400, { error: "Bad request" }); }
  const zip = String(b.zip || ""), size = Number(b.size), pm = String(b.payment_method_id || ""), orderId = String(b.order_id || "");
  const area = cfg.areas.find((a) => (String(a.zip_codes).match(/\b\d{5}\b/g) || []).includes(zip));
  if (!area) return reply(400, { error: "We don't deliver to that ZIP code yet." });
  if (!SIZES.includes(size)) return reply(400, { error: "Please pick a dumpster size." });
  if (b.material === HEAVY && size !== 10) return reply(400, { error: "Dirt, concrete and asphalt go in the 10-yard low-boy only." });
  if (b.agreed !== true || b.card_auth !== true) return reply(400, { error: "Please agree to the rental agreement and authorize the card." });
  if (!/^[\w-]{8,64}$/.test(pm) || !UUID.test(orderId)) return reply(400, { error: "Bad request" });

  const total = Number(area[`price_${size}_yard`]);
  if (!(total > 0)) return reply(500, { error: "Price not found. Please call or text us." });

  let r, d;
  try {
    r = await fetch((process.env.STAX_API_URL || "https://apiprod.fattlabs.com") + "/charge", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        payment_method_id: pm,
        total,
        pre_auth: process.env.STAX_PRE_AUTH === "true",
        idempotency_id: orderId,
        meta: {
          reference: orderId.slice(0, 8).toUpperCase(),
          agreement: `Accepted ${cfg.agreement_version || "2026"} rental agreement and card authorization online at ${String(b.agreed_at || "").slice(0, 30)}`,
          memo: `${size}-yard dumpster, ZIP ${zip} (${area.name})`,
          lineItems: [{ item: `${size} yard dumpster rental`, details: `${area.name}, ZIP ${zip}`, quantity: 1, price: total }],
        },
      }),
    });
    d = await r.json().catch(() => ({}));
  } catch {
    return reply(502, { error: "We couldn't reach the card processor. You have not been charged — please try again or call us." });
  }
  if (!r.ok || d.success === false) return reply(402, { error: firstError(d) || "Your card was declined. You have not been charged." });
  return reply(200, { ok: true, transaction_id: d.id, total, reference: orderId.slice(0, 8).toUpperCase() });
};
