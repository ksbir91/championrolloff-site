// Runs automatically on Netlify each time a form is submitted.
// Sends every order (and contact message) to the office Google Sheet as a new row.
// Needs two environment variables in Netlify: ORDER_LOG_URL (the Google Apps Script web-app address)
// and ORDER_LOG_TOKEN (the passphrase saved in that script). Without them it does nothing.
const FIELDS = ["order-ref", "name", "phone", "email", "address", "city", "zip", "area", "size", "material", "delivery-date", "placement", "description", "notes", "quoted-price", "payment-status", "transaction-id", "stax-customer-id", "stax-payment-method-id", "agreed-to-rental-agreement", "card-authorization", "agreement-version", "agreed-at"];

exports.handler = async (event) => {
  const url = process.env.ORDER_LOG_URL, token = process.env.ORDER_LOG_TOKEN;
  if (!url || !token) return { statusCode: 200, body: "order log not configured" };
  let p;
  try { p = JSON.parse(event.body).payload; } catch (e) { return { statusCode: 400, body: "bad payload" }; }
  const d = p.data || {}, form = p.form_name || d["form-name"] || "";
  const row = { form, received: p.created_at || new Date().toISOString() };
  if (form === "order") FIELDS.forEach((k) => (row[k] = d[k] == null ? "" : String(d[k])));
  else Object.keys(d).forEach((k) => { if (!["bot-field", "form-name", "ip", "user_agent", "referrer"].includes(k)) row[k] = String(d[k]); });
  try {
    const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token, row }) });
    const t = await r.text();
    if (!r.ok || !/"ok":\s*true/.test(t)) { console.error("order log failed", r.status, t.slice(0, 200)); return { statusCode: 502, body: "order log failed" }; }
  } catch (e) { console.error("order log error", e.message); return { statusCode: 502, body: "order log error" }; }
  return { statusCode: 200, body: "logged" };
};
