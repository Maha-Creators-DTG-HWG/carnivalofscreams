import { getDb } from "../db";
import { getSeat } from "../seats";
import { getNight, getTablePackage } from "../tables";

// Money Midtrans reported as received, as a spreadsheet for bookkeeping. A
// booking cancelled or left without a table afterwards still appears (the money
// came in), and its "Booking status" column says so.

export type PaidTransaction = {
  paidAt: Date | null;
  orderId: string;
  transactionId: string;
  paymentType: string;
  transactionStatus: string;
  bookingStatus: string;
  name: string;
  email: string;
  phone: string;
  night: string;
  area: string;
  table: string;
  amountIdr: number;
};

const PAID = ["settlement", "capture"];
// Not Midtrans money: booked by hand, referral codes and test rows.
const NOT_MIDTRANS = new Set(["manual", "referral", "test"]);
const PAGE = 1000;

type Row = {
  order_id: string;
  name: string;
  email: string;
  phone: string;
  night_id: string;
  package_id: string;
  seat_id: string | null;
  amount_idr: number;
  status: string;
  channel_id: string | null;
  transaction_status: string;
  paid_at: string | null;
};

/** Supabase answers at most 1000 rows at a time, so read until a short page. */
async function everyRow<T>(read: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>) {
  const rows: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await read(from, from + PAGE - 1);
    if (error) throw error;
    rows.push(...(data ?? []));
    if (!data || data.length < PAGE) return rows;
  }
}

export async function listPaidTransactions(): Promise<PaidTransaction[]> {
  const db = getDb();
  const reservations = (
    await everyRow<Row>((from, to) =>
      db
        .from("reservations")
        .select(
          "order_id, name, email, phone, night_id, package_id, seat_id, amount_idr, status, channel_id, transaction_status, paid_at",
        )
        .in("transaction_status", PAID)
        .order("paid_at", { ascending: true })
        .order("order_id", { ascending: true })
        .range(from, to)
        .returns<Row[]>(),
    )
  ).filter((row) => !NOT_MIDTRANS.has(row.channel_id ?? ""));

  // Midtrans' own transaction id, for matching against their dashboard.
  const ids = new Map<string, string>();
  const callbacks = await everyRow<{ order_id: string; transaction_id: string }>((from, to) =>
    db
      .from("midtrans_callbacks")
      .select("order_id, transaction_id")
      .not("transaction_id", "is", null)
      .not("order_id", "is", null)
      .order("id", { ascending: true })
      .range(from, to)
      .returns<{ order_id: string; transaction_id: string }[]>(),
  );
  for (const callback of callbacks) ids.set(callback.order_id, callback.transaction_id);

  return reservations.map((row) => ({
    paidAt: row.paid_at ? new Date(row.paid_at) : null,
    orderId: row.order_id,
    transactionId: ids.get(row.order_id) ?? "",
    paymentType: row.channel_id ?? "",
    transactionStatus: row.transaction_status,
    bookingStatus: row.status,
    name: row.name,
    email: row.email,
    phone: row.phone,
    night: getNight(row.night_id)?.label ?? row.night_id,
    area: getTablePackage(row.package_id)?.name ?? row.package_id,
    table: (row.seat_id && getSeat(row.seat_id)?.label) || "",
    amountIdr: row.amount_idr,
  }));
}

// "sv-SE" prints 2026-10-25 20:03:12, which every spreadsheet reads as a date.
const jakarta = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Asia/Jakarta",
  dateStyle: "short",
  timeStyle: "medium",
});

function cell(value: string | number) {
  if (typeof value === "number") return String(value);
  // Guests type these: a leading = + - @ would run as a formula in Excel.
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replaceAll('"', '""')}"`;
}

/** Long digit strings stay text; Excel would otherwise drop the leading 0. */
const digits = (value: string) => (/^\+?\d{8,}$/.test(value) ? `="${value}"` : cell(value));

/**
 * Semicolons, because Excel in an Indonesian locale splits on them; the byte
 * order mark makes it read the file as UTF-8. Google Sheets detects both.
 */
export function transactionsCsv(rows: PaidTransaction[]) {
  const header = [
    "Paid at (WIB)", "Booking code", "Midtrans transaction ID", "Payment method", "Midtrans status",
    "Booking status", "Name", "Email", "Phone", "Night", "Area", "Table", "Amount (IDR)",
  ];
  const lines = rows.map((row) =>
    [
      cell(row.paidAt ? jakarta.format(row.paidAt) : ""),
      cell(row.orderId),
      cell(row.transactionId),
      cell(row.paymentType),
      cell(row.transactionStatus),
      cell(row.bookingStatus),
      cell(row.name),
      cell(row.email),
      digits(row.phone),
      cell(row.night),
      cell(row.area),
      cell(row.table),
      cell(row.amountIdr),
    ].join(";"),
  );
  return `﻿${[header.map(cell).join(";"), ...lines].join("\r\n")}\r\n`;
}
