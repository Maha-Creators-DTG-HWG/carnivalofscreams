import { requireAdmin } from "@/lib/admin-auth";
import { insertAuditLogSafe } from "@/lib/audit";
import { listPaidTransactions, transactionsCsv } from "@/lib/midtrans/export";

export const dynamic = "force-dynamic";

// Downloads every successful Midtrans payment. It holds guest contacts, so it is
// admin only and each download is written to the audit log.
export async function GET() {
  const admin = await requireAdmin("/admin/midtrans");
  let rows;
  try {
    rows = await listPaidTransactions();
  } catch (error) {
    console.error("[admin] transaction export failed", error);
    return new Response("Could not export. Try again.", { status: 500 });
  }
  await insertAuditLogSafe({
    event: "admin.export.midtrans",
    path: "/admin/midtrans/export",
    payload: { admin, rows: rows.length },
  });
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());
  return new Response(transactionsCsv(rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="cos-midtrans-paid-${day}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
