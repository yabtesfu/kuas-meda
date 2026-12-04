import { test } from "node:test";
import assert from "node:assert/strict";
import {
  accountMatches,
  crc16CcittFalse,
  decideReceipt,
  namesMatch,
  parseCbeReceipt,
  parseTelebirrReceipt,
  paidToUs,
  paymentCode,
  readReceiptInput,
  telebirrQrReference,
} from "../../lib/payments/receipts.ts";

function telebirrQr(ref, { crc } = {}) {
  const refHex = Buffer.from(ref, "latin1").toString("hex");
  const inner = `000A${refHex}`;
  const body = `8018000206010291020131` + `81${String(inner.length).padStart(2, "0")}${inner}6304`;
  const sum = crc ?? crc16CcittFalse(body).toString(16).toUpperCase().padStart(4, "0");
  return Buffer.from(body + sum, "latin1").toString("base64");
}

test("cheki's documented synthetic QR gives its transaction number", () => {
  const qr = "ODAxODAwMDIwNjAxMDI5MTAyMDEzMTgxMjQwMDBBNDE0MjQzMzE0NDMyNDUzMzQ2MzQ2MzA0RTk2OQ==";
  assert.equal(telebirrQrReference(qr), "ABC1D2E3F4");
});

test("a Telebirr QR with a wrong checksum or junk is not a receipt", () => {
  assert.equal(telebirrQrReference(telebirrQr("XKJ0L9N8M7")), "XKJ0L9N8M7");
  assert.equal(telebirrQrReference(telebirrQr("XKJ0L9N8M7", { crc: "0000" })), null);
  assert.equal(telebirrQrReference("aGVsbG8gd29ybGQ="), null);
  assert.equal(telebirrQrReference(""), null);
});

test("a receipt is found in links, the QR, an SMS or a bare reference", () => {
  assert.deepEqual(readReceiptInput("https://mbreciept.cbe.com.et/fHCxExampleRcpt01"), { bank: "cbe", ref: "fHCxExampleRcpt01" });
  assert.deepEqual(readReceiptInput("see https://mbreciept.cbe.com.et/v2-AbCdEf123456 thanks"), { bank: "cbe", ref: "v2-AbCdEf123456" });
  assert.deepEqual(readReceiptInput("https://transactioninfo.ethiotelecom.et/receipt/abc1d2e3f4"), { bank: "telebirr", ref: "ABC1D2E3F4" });
  assert.deepEqual(readReceiptInput("https://apps.cbe.com.et:100/?id=FT26SAMPLE0100006171"), { bank: "cbe-ft", ref: "FT26SAMPLE01" });
  assert.deepEqual(readReceiptInput(telebirrQr("XKJ0L9N8M7")), { bank: "telebirr", ref: "XKJ0L9N8M7" });
  assert.deepEqual(
    readReceiptInput("Dear Customer, You have transferred ETB 5.00 to Commercial Bank of Ethiopia. Your transaction number is ABC1D2E3F4. Thank you"),
    { bank: "telebirr", ref: "ABC1D2E3F4" },
  );
  assert.deepEqual(readReceiptInput("  ABC1D2E3F4. "), { bank: "telebirr", ref: "ABC1D2E3F4" });
  assert.deepEqual(readReceiptInput("ft26sample01"), { bank: "cbe-ft", ref: "FT26SAMPLE01" });
  assert.deepEqual(readReceiptInput("Your account was debited ETB 5.00 Ref No FT26SAMPLE01 at 10:00"), { bank: "cbe-ft", ref: "FT26SAMPLE01" });
  assert.deepEqual(readReceiptInput("fHCxExampleRcpt01"), { bank: "cbe", ref: "fHCxExampleRcpt01" });
});

test("text with no receipt in it is turned away", () => {
  assert.equal(readReceiptInput(""), null);
  assert.equal(readReceiptInput("I paid already, thanks"), null);
  assert.equal(readReceiptInput("1000529922292"), null);
  assert.equal(readReceiptInput("https://example.com/receipt/ABC1D2E3F4x"), null);
});

const cbeBody = {
  id: "FT26SAMPLE01",
  debitAccountHolder: "Mr Abebe Kebede Tesfaye",
  creditAccountHolder: "KUAS MEDA TEST ACCOUNT",
  debitAccountNo: "1****1685",
  creditAccountNo: "1****6171",
  amountCredited: "1,250.00",
  creditCurrency: "ETB",
  dateTimes: ["2026-11-29T10:15:00"],
  paymentDetails: ["KM3F9A21 field booking"],
};

test("CBE's answer reads as a receipt in santim at Addis Ababa time", () => {
  assert.deepEqual(parseCbeReceipt(cbeBody), {
    bank: "cbe",
    transactionRef: "FT26SAMPLE01",
    amountSantim: 125000,
    currency: "ETB",
    payerName: "Mr Abebe Kebede Tesfaye",
    receiverName: "KUAS MEDA TEST ACCOUNT",
    receiverAccount: "1****6171",
    paidAt: "2026-11-29T10:15:00+03:00",
    status: null,
    reason: "KM3F9A21 field booking",
  });
  assert.equal(parseCbeReceipt({ foo: "bar" }), null);
  assert.equal(parseCbeReceipt({ ...cbeBody, amountCredited: "0" }), null);
});

// The page's layout as the verifiers describe it: label cells followed by
// their values, and the invoice row's three labels before three values.
const telebirrPage = `<html><body><h3>telebirr Receipt</h3>
<table>
<tr><td>የከፋይ ስም/Payer Name</td><td>Abebe Kebede</td></tr>
<tr><td>የከፋይ ቴሌብር ቁ./Payer telebirr no.</td><td>2519****1234</td></tr>
<tr><td>የገንዘብ ተቀባይ ስም/Credited Party name</td><td>Commercial Bank of Ethiopia</td></tr>
<tr><td>የገንዘብ ተቀባይ ቴሌብር ቁ./Credited party account no</td><td>0003</td></tr>
<tr><td>የክፍያው ሁኔታ/transaction status</td><td>Completed</td></tr>
<tr><td>የባንክ አካውንት ቁጥር/Bank account number</td><td>1000000006171    KUAS MEDA TEST ACCOUNT</td></tr>
</table>
<table>
<tr><td class="receipttableTd">የክፍያ ቁጥር/Invoice No.</td><td class="receipttableTd">የክፍያ ቀን/Payment date</td><td class="receipttableTd">የተከፈለው መጠን/Settled Amount</td></tr>
<tr><td class="receipttableTd receipttableTd2">ABC1D2E3F4</td><td class="receipttableTd receipttableTd2">29-11-2026 10:15:00</td><td class="receipttableTd receipttableTd2">5.00 Birr</td></tr>
<tr><td class="receipttableTd1">የአገልግሎት ክፍያ/Service fee</td><td class="receipttableTd receipttableTd2">0.87 Birr</td></tr>
<tr><td>ጠቅላላ የተከፈለ/Total Paid Amount</td><td>6.00 Birr</td></tr>
<tr><td>የክፍያ ምክንያት/Payment Reason</td><td>KM3F9A21</td></tr>
</table></body></html>`;

test("Telebirr's page reads as a receipt, with the bank account it was sent to", () => {
  assert.deepEqual(parseTelebirrReceipt(telebirrPage), {
    bank: "telebirr",
    transactionRef: "ABC1D2E3F4",
    amountSantim: 500,
    currency: "ETB",
    payerName: "Abebe Kebede",
    receiverName: "KUAS MEDA TEST ACCOUNT",
    receiverAccount: "1000000006171",
    paidAt: "2026-11-29T10:15:00+03:00",
    status: "Completed",
    reason: "KM3F9A21",
  });
  assert.equal(parseTelebirrReceipt("<html>This request is not correct</html>"), null);
  assert.equal(parseTelebirrReceipt("<html><body>Something else</body></html>"), null);
});

// The live page as served on 2026-12-04, with made up values: its label cells
// are never closed and the bank account sits in a <label>.
const telebirrLivePage = `<html><body><div>telebirr Transaction information</div><table>
<tr><td style="width: 300px;">የከፋይ ስም/Payer Name
<td style="text-align: left">Abebe Kebede</td></tr>
<tr><td class="auto-style2">የገንዘብ ተቀባይ ቴሌብር ቁ./Credited party account no
</td><td class="auto-style3" style="text-align: left"> 0003 </td></tr>
<tr><td style="text-align: left; width: 300px;">የክፍያው ሁኔታ/transaction status
<td style="text-align: left">Completed</td></tr>
<tr id="referencenumber"><td style="text-align: left; width: 300px;">የባንክ አካውንት ቁጥር/Bank account number
<td style="text-align: left"><label id="paid_reference_number">1000000006171   KUAS MEDA TEST ACCOUNT</label></td></tr>
</table><table>
<tr><td>የክፍያ ቁጥር/Invoice No.</td><td>የክፍያ ቀን/Payment date</td><td>የተከፈለው መጠን/Settled Amount</td></tr>
<tr><td>ABC1D2E3F4</td><td>29-11-2026 10:15:00</td><td>5 Birr</td></tr>
</table><table>
<tr><td>የደንበኛ መልዕክት/Customer Note</td><td>KM3F9A21</td></tr>
</table></body></html>`;

test("the live Telebirr page, with its unclosed cells, reads the bank account and status", () => {
  const r = parseTelebirrReceipt(telebirrLivePage);
  assert.equal(r.receiverAccount, "1000000006171");
  assert.equal(r.receiverName, "KUAS MEDA TEST ACCOUNT");
  assert.equal(r.status, "Completed");
  assert.equal(r.amountSantim, 500);
  assert.equal(r.transactionRef, "ABC1D2E3F4");
  assert.equal(r.paidAt, "2026-11-29T10:15:00+03:00");
});

const ours = { cbeAccount: "1000000006171", name: "Kuas Meda Test Account", telebirrPhone: null };

test("accounts match in full, masked, or as a phone", () => {
  assert.equal(accountMatches("1000000006171", ours.cbeAccount), "full");
  assert.equal(accountMatches("1****6171", ours.cbeAccount), "masked");
  assert.equal(accountMatches("1****6172", ours.cbeAccount), "no");
  assert.equal(accountMatches("2****6171", ours.cbeAccount), "no");
  assert.equal(accountMatches("****6171", ours.cbeAccount), "no");
  assert.equal(accountMatches("2519****1234", "0911221234"), "masked");
  assert.equal(accountMatches("251911221234", "0911221234"), "full");
  assert.equal(accountMatches(null, ours.cbeAccount), "no");
});

test("names match when every printed word is ours, in order", () => {
  assert.equal(namesMatch("KUAS MEDA TEST ACCOUNT", ours.name), true);
  assert.equal(namesMatch("Mr Kuas Meda", ours.name), true);
  assert.equal(namesMatch("MEDA KUAS", ours.name), false);
  assert.equal(namesMatch("KUAS", ours.name), false);
  assert.equal(namesMatch("ABEBE KEBEDE", ours.name), false);
});

test("money counts as ours only when the receipt names our account", () => {
  const cbe = parseCbeReceipt(cbeBody);
  assert.equal(paidToUs(cbe, ours), true);
  assert.equal(paidToUs({ ...cbe, receiverName: "SOMEONE ELSE" }, ours), false);
  assert.equal(paidToUs({ ...cbe, receiverAccount: "1****9999" }, ours), false);
  const tele = parseTelebirrReceipt(telebirrPage);
  assert.equal(paidToUs(tele, ours), true);
  assert.equal(paidToUs({ ...tele, receiverAccount: "1000000009999" }, ours), false);
  const wallet = { ...tele, receiverAccount: "2519****1234", receiverName: "Kuas Meda Test" };
  assert.equal(paidToUs(wallet, ours), false);
  assert.equal(paidToUs(wallet, { ...ours, telebirrPhone: "0911221234" }), true);
});

test("the payment code is short and comes from the reference", () => {
  assert.equal(paymentCode("km_3f9a21c0ffee00112233"), "KM3F9A21");
});

const expected = { amountSantim: 125000, createdAt: "2026-11-29T07:10:00Z", code: "KM3F9A21", to: ours };
const now = new Date("2026-11-29T07:20:00Z");

test("a completed transfer to our account after the payment started pays on its own", () => {
  assert.deepEqual(decideReceipt(parseCbeReceipt(cbeBody), expected, now), { result: "paid" });
  assert.deepEqual(decideReceipt(parseTelebirrReceipt(telebirrPage), { ...expected, amountSantim: 500 }, now), { result: "paid" });
});

test("the amount does not decide: the database owes back too much or too little", () => {
  assert.equal(decideReceipt({ ...parseCbeReceipt(cbeBody), amountSantim: 100 }, expected, now).result, "paid");
});

test("a transfer to another account, unfinished or in another currency is refused", () => {
  const cbe = parseCbeReceipt(cbeBody);
  assert.equal(decideReceipt({ ...cbe, receiverAccount: "1****9999" }, expected, now).result, "reject");
  assert.equal(decideReceipt({ ...cbe, status: "Pending" }, expected, now).result, "reject");
  assert.equal(decideReceipt({ ...cbe, currency: "USD" }, expected, now).result, "reject");
});

test("an old transfer is refused, and an odd time goes to an admin", () => {
  const cbe = parseCbeReceipt(cbeBody);
  assert.equal(decideReceipt({ ...cbe, paidAt: "2026-11-28T10:00:00+03:00" }, expected, now).result, "reject");
  assert.equal(decideReceipt({ ...cbe, paidAt: "2026-11-29T10:05:00+03:00" }, expected, now).result, "paid");
  assert.equal(decideReceipt({ ...cbe, paidAt: null }, expected, now).result, "review");
  assert.equal(decideReceipt({ ...cbe, paidAt: "2026-11-30T10:00:00+03:00" }, expected, now).result, "review");
});
