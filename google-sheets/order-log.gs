/**
 * Champion Roll Off & Disposal — order log for Google Sheets.
 *
 * Paste this into the sheet's script editor (Extensions > Apps Script).
 * Each order placed on championrolloff.com is added as a new row on the "Orders" tab.
 * Messages from the Contact page go to a "Messages" tab.
 *
 * The passphrase is NOT written in this file. Save it under
 * Project Settings > Script properties, with the name ORDER_LOG_TOKEN.
 */
var ORDER_COLUMNS = [
  ["Status", null], ["Received", "received"], ["Order #", "order-ref"], ["Name", "name"], ["Phone", "phone"], ["Email", "email"],
  ["Address", "address"], ["City", "city"], ["ZIP", "zip"], ["Area", "area"], ["Size", "size"], ["Material", "material"],
  ["Delivery date", "delivery-date"], ["Placement", "placement"], ["What's going in", "description"], ["Notes", "notes"],
  ["Price quoted", "quoted-price"], ["Payment", "payment-status"], ["Stax transaction", "transaction-id"],
  ["Stax customer", "stax-customer-id"], ["Stax card on file", "stax-payment-method-id"],
  ["Agreed to rental terms", "agreed-to-rental-agreement"], ["Card authorization", "card-authorization"],
  ["Agreement version", "agreement-version"], ["Agreed at", "agreed-at"], ["Office notes", null]
];
var STATUSES = ["New", "Confirmed", "Scheduled", "Delivered", "Picked up", "Cancelled"];

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    var body = JSON.parse(e.postData.contents);
    var token = PropertiesService.getScriptProperties().getProperty("ORDER_LOG_TOKEN");
    if (!token || body.token !== token) return reply({ ok: false, error: "not allowed" });
    lock.waitLock(20000);
    var row = body.row || {}, ss = SpreadsheetApp.getActiveSpreadsheet();
    if (row.form === "order") addOrder(ss, row); else addMessage(ss, row);
    return reply({ ok: true });
  } catch (err) {
    return reply({ ok: false, error: String(err) });
  } finally {
    try { lock.releaseLock(); } catch (x) {}
  }
}

function addOrder(ss, row) {
  var sh = ss.getSheetByName("Orders") || setUpOrders(ss);
  var when = row.received ? new Date(row.received) : new Date();
  var values = ORDER_COLUMNS.map(function (c) {
    if (c[0] === "Status") return "New";
    if (c[0] === "Received") return when;
    return c[1] ? text(row[c[1]]) : "";
  });
  sh.appendRow(values);
}

function addMessage(ss, row) {
  var sh = ss.getSheetByName("Messages");
  if (!sh) { sh = ss.insertSheet("Messages"); sh.appendRow(["Received", "Form", "Details"]); sh.setFrozenRows(1); sh.getRange("1:1").setFontWeight("bold"); }
  var details = Object.keys(row).filter(function (k) { return k !== "form" && k !== "received"; }).map(function (k) { return k + ": " + row[k]; }).join("\n");
  sh.appendRow([row.received ? new Date(row.received) : new Date(), text(row.form), text(details)]);
}

function setUpOrders(ss) {
  var sh = ss.insertSheet("Orders", 0);
  sh.appendRow(ORDER_COLUMNS.map(function (c) { return c[0]; }));
  sh.setFrozenRows(1); sh.setFrozenColumns(4);
  sh.getRange("1:1").setFontWeight("bold").setBackground("#072048").setFontColor("#ffffff");
  var rule = SpreadsheetApp.newDataValidation().requireValueInList(STATUSES, true).build();
  sh.getRange(2, 1, sh.getMaxRows() - 1, 1).setDataValidation(rule);
  sh.getRange("B:B").setNumberFormat("m/d/yyyy h:mm am/pm");
  return sh;
}

// Text from the website is stored as plain text, never as a formula.
function text(v) {
  v = v == null ? "" : String(v);
  return /^[=+\-@]/.test(v) ? "'" + v : v;
}

function reply(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

// Optional: run this once from the script editor to add a sample row and check the layout.
function addSampleOrder() {
  addOrder(SpreadsheetApp.getActiveSpreadsheet(), { form: "order", received: new Date().toISOString(), "order-ref": "SAMPLE", name: "Sample Customer", phone: "818-555-0100", zip: "91405", area: "San Fernando Valley", size: "25 yard", "delivery-date": "2027-01-05", "quoted-price": "$699", "payment-status": "sample only" });
}
