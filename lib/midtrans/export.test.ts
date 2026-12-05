import assert from "node:assert/strict";
import test from "node:test";

import { transactionsCsv, type PaidTransaction } from "./export";

const row: PaidTransaction = {
  paidAt: new Date("2026-10-25T13:03:12Z"),
  orderId: "COS-30-ONO-662f671e26",
  transactionId: "abc-123",
  paymentType: "qris",
  transactionStatus: "settlement",
  bookingStatus: "paid",
  name: 'Bagus "B" Hasta; test',
  email: "bagus@example.test",
  phone: "081339782823",
  night: "Friday 30 October",
  area: "Onomy Area",
  table: "Onomy 8",
  amountIdr: 650000,
};

test("the export is a semicolon CSV with Jakarta time and a plain amount", () => {
  const [header, line] = transactionsCsv([row]).replace("﻿", "").split("\r\n");
  assert.ok(header.startsWith('"Paid at (WIB)";"Booking code"'));
  assert.ok(line.startsWith('"2026-10-25 20:03:12";"COS-30-ONO-662f671e26"'));
  assert.ok(line.includes('"Bagus ""B"" Hasta; test"'));
  assert.ok(line.includes('="081339782823"'), "phone keeps its leading zero");
  assert.ok(line.endsWith(";650000"));
});

test("a guest can't smuggle a spreadsheet formula into the file", () => {
  const csv = transactionsCsv([{ ...row, name: '=HYPERLINK("http://x")', email: "@cmd", phone: "+1+1" }]);
  assert.ok(csv.includes(`"'=HYPERLINK(""http://x"")"`));
  assert.ok(csv.includes(`"'@cmd"`));
  assert.ok(csv.includes(`"'+1+1"`));
});
