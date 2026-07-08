import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

const DAY = 24 * 60 * 60 * 1000;
const NEW_VENDOR_WINDOW_DAYS = 30;
const BANK_FIELDS = ["bankAccountNumber", "iban", "swiftCode"];

// Continuous Control Monitoring — aggregates every live risk signal into one KRI payload.
export async function GET() {
  const now = Date.now();

  const [vendorAlerts, paymentAlerts, invoices, payments, vendors, vendorChanges] = await Promise.all([
    prisma.monitoringAlert.findMany({
      where: { entityType: "VENDOR" },
      include: { vendor: { select: { vendorCode: true, name: true } } },
      orderBy: { createdAt: "desc" },
    }),
    prisma.monitoringAlert.findMany({
      where: { entityType: "PAYMENT" },
      orderBy: { createdAt: "desc" },
    }),
    prisma.invoiceRecord.findMany({
      select: { id: true, invoiceNumber: true, amount: true, vendorId: true, note: true, postedAt: true,
        vendor: { select: { vendorCode: true, name: true } } },
    }),
    prisma.paymentRecord.findMany({
      include: { invoice: { select: { amount: true, vendorId: true, invoiceNumber: true,
        vendor: { select: { vendorCode: true, name: true, createdAt: true } } } },
        approvedBy: { select: { name: true } } },
    }),
    prisma.vendor.findMany({ select: { id: true, vendorCode: true, name: true, status: true, createdAt: true } }),
    prisma.vendorChangeLog.findMany({
      where: { changedAt: { gte: new Date(now - 30 * DAY) } },
      select: { vendorId: true, fieldName: true, changedAt: true },
    }),
  ]);

  const isOpen = (s: string) => s === "OPEN" || s === "UNDER_REVIEW";
  const vOpen = vendorAlerts.filter((a) => isOpen(a.status));
  const pOpen = paymentAlerts.filter((a) => isOpen(a.status));
  const byType = (arr: { type: string }[], t: string) => arr.filter((a) => a.type === t).length;

  // ── Computed signal: duplicate invoices ──
  // Same vendor + same amount AND posted within 14 days of each other. The time window
  // avoids flagging legitimate recurring calibration billing (same fee months apart).
  const DUP_WINDOW = 14 * DAY;
  const invGroups = new Map<string, typeof invoices>();
  for (const inv of invoices) {
    const k = `${inv.vendorId}|${inv.amount}`;
    const arr = invGroups.get(k);
    if (arr) arr.push(inv);
    else invGroups.set(k, [inv]);
  }
  const dupInvoiceGroups: typeof invoices[] = [];
  for (const g of invGroups.values()) {
    if (g.length < 2) continue;
    const sorted = [...g].sort((a, b) => a.postedAt.getTime() - b.postedAt.getTime());
    const near = sorted.filter((inv, i) =>
      (i > 0 && inv.postedAt.getTime() - sorted[i - 1].postedAt.getTime() <= DUP_WINDOW) ||
      (i < sorted.length - 1 && sorted[i + 1].postedAt.getTime() - inv.postedAt.getTime() <= DUP_WINDOW)
    );
    if (near.length > 1) dupInvoiceGroups.push(near);
  }
  const dupInvoiceCount = dupInvoiceGroups.reduce((s, g) => s + g.length, 0);

  // ── Computed signal: payments to new vendors (vendor created within window of approval) ──
  const newVendorPayments = payments.filter((p) => {
    const created = p.invoice.vendor.createdAt?.getTime();
    if (!created) return false;
    const diff = p.approvedAt.getTime() - created;
    return diff >= 0 && diff <= NEW_VENDOR_WINDOW_DAYS * DAY;
  });

  // ── Computed signal: recent vendor bank changes ──
  const bankChanges = vendorChanges.filter((c) => BANK_FIELDS.includes(c.fieldName));
  const bankChangeVendors = new Set(bankChanges.map((c) => c.vendorId));

  // ── Value at Risk: each flagged payment counted ONCE, bucketed by its primary breach ──
  // Priority high→low; a payment with multiple flags lands in its single most-severe bucket
  // so the segments are mutually exclusive and sum exactly to the total (no double-counting).
  const REASONS = [
    { key: "FULL_CHAIN_VIOLATION",     label: "SoD · full chain",          color: "#ef4444" },
    { key: "CREATOR_APPROVED_PAYMENT", label: "SoD · creator approved",    color: "#f43f5e" },
    { key: "POSTER_APPROVED_PAYMENT",  label: "SoD · poster approved",     color: "#f97316" },
    { key: "CREATOR_POSTED_INVOICE",   label: "SoD · creator posted",      color: "#eab308" },
    { key: "NEW_VENDOR",               label: "Payment to new vendor",     color: "#8b5cf6" },
  ];
  const payAlertTypes = new Map<string, string[]>();
  for (const a of pOpen) {
    const arr = payAlertTypes.get(a.entityRef) ?? [];
    arr.push(a.type);
    payAlertTypes.set(a.entityRef, arr);
  }
  const newVendorPayIds = new Set(newVendorPayments.map((p) => p.id));
  const primaryReason = (pid: string): string | null => {
    const types = payAlertTypes.get(pid) ?? [];
    for (const r of REASONS) {
      if (r.key === "NEW_VENDOR") continue;
      if (types.includes(r.key)) return r.key;
    }
    return newVendorPayIds.has(pid) ? "NEW_VENDOR" : null;
  };

  const segMap = new Map<string, number>();
  let flaggedPayTotal = 0;
  for (const p of payments) {
    const r = primaryReason(p.id);
    if (!r) continue;
    segMap.set(r, (segMap.get(r) ?? 0) + p.amount);
    flaggedPayTotal += p.amount;
  }
  // Duplicate-invoice exposure = the *extra* copies only (the potential double-payment), distinct money
  const dupExtra = dupInvoiceGroups.reduce((s, g) => s + (g.length - 1) * g[0].amount, 0);

  const segments = REASONS
    .filter((r) => (segMap.get(r.key) ?? 0) > 0)
    .map((r) => ({ label: r.label, value: segMap.get(r.key)!, color: r.color }));
  if (dupExtra > 0) segments.push({ label: "Duplicate invoice (double-pay)", value: dupExtra, color: "#0ea5e9" });

  const flaggedExposure = flaggedPayTotal + dupExtra;
  const totalPaymentsValue = payments.reduce((s, p) => s + p.amount, 0);
  const exposurePct = totalPaymentsValue ? Math.round((flaggedExposure / totalPaymentsValue) * 100) : 0;

  // Distinct vendors under review
  const flaggedVendorIds = new Set(vOpen.map((a) => a.vendorId).filter(Boolean) as string[]);

  const totalOpen = vOpen.length + pOpen.length;
  const criticalOpen = [...vOpen, ...pOpen].filter((a) => a.severity === "CRITICAL").length;

  // ── KRI tiles (mapped to LMC's continuous-monitoring areas) ──
  const kris = [
    { key: "sod", label: "SoD Violations", value: pOpen.length, area: "Approval Monitoring",
      severity: pOpen.length ? "CRITICAL" : "OK", sub: `${byType(pOpen, "FULL_CHAIN_VIOLATION")} full-chain`, drill: "/risk-manager/monitoring" },
    { key: "dupBank", label: "Duplicate Bank Accounts", value: byType(vOpen, "DUPLICATE_VENDOR_BANK"), area: "Vendor Master",
      severity: byType(vOpen, "DUPLICATE_VENDOR_BANK") ? "CRITICAL" : "OK", sub: "Ghost-vendor indicator", drill: "/risk-manager/vendor-monitoring" },
    { key: "dupVendor", label: "Duplicate Vendor Data", value: byType(vOpen, "DUPLICATE_VENDOR_PHONE") + byType(vOpen, "DUPLICATE_VENDOR_EMAIL") + byType(vOpen, "DUPLICATE_VENDOR_ADDRESS"),
      area: "Vendor Master", severity: "HIGH", sub: "Phone / email / address", drill: "/risk-manager/vendor-monitoring" },
    { key: "empConflict", label: "Employee–Vendor Conflicts", value: byType(vOpen, "EMPLOYEE_CONFLICT_EMAIL"), area: "Vendor Master",
      severity: byType(vOpen, "EMPLOYEE_CONFLICT_EMAIL") ? "HIGH" : "OK", sub: "Conflict of interest", drill: "/risk-manager/vendor-monitoring" },
    { key: "newVendorPay", label: "Payments to New Vendors", value: newVendorPayments.length, area: "Payment Monitoring",
      severity: newVendorPayments.length ? "MEDIUM" : "OK", sub: `Created ≤ ${NEW_VENDOR_WINDOW_DAYS}d before payment`, drill: "/risk-manager/monitoring" },
    { key: "dupInvoice", label: "Duplicate Invoices", value: dupInvoiceCount, area: "Invoice Processing",
      severity: dupInvoiceCount ? "HIGH" : "OK", sub: "Same vendor & amount", drill: "/risk-manager/monitoring" },
    { key: "bankChange", label: "Vendor Bank Changes (30d)", value: bankChangeVendors.size, area: "Vendor Master",
      severity: bankChangeVendors.size ? "MEDIUM" : "OK", sub: `${bankChanges.length} change(s)`, drill: "/risk-manager/vendor-monitoring" },
    { key: "payAfterBank", label: "Payments After Bank Change", value: byType(vOpen, "BANK_CHANGE_BEFORE_PAYMENT"), area: "Payment Runs",
      severity: byType(vOpen, "BANK_CHANGE_BEFORE_PAYMENT") ? "CRITICAL" : "OK", sub: "Bank changed pre-payment", drill: "/risk-manager/vendor-monitoring" },
  ];

  // ── Unified recent alert feed ──
  const feed = [...vendorAlerts, ...paymentAlerts]
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
    .slice(0, 12)
    .map((a) => ({
      alertId: a.alertId, type: a.type, title: a.title, severity: a.severity,
      status: a.status, entityType: a.entityType, createdAt: a.createdAt,
    }));

  // ── Severity breakdown (open only) ──
  const sevBreakdown = ["CRITICAL", "HIGH", "MEDIUM", "LOW"].map((s) => ({
    severity: s, count: [...vOpen, ...pOpen].filter((a) => a.severity === s).length,
  }));

  return NextResponse.json({
    headline: {
      totalOpen,
      criticalOpen,
      flaggedExposure,
      vendorsUnderReview: flaggedVendorIds.size,
      totalVendors: vendors.length,
      totalPayments: payments.length,
    },
    exposure: {
      total: flaggedExposure,
      totalPaymentsValue,
      pct: exposurePct,
      segments,
    },
    kris,
    feed,
    sevBreakdown,
    dupInvoiceGroups: dupInvoiceGroups.map((g) => ({
      vendor: g[0].vendor?.name, vendorCode: g[0].vendor?.vendorCode,
      amount: g[0].amount, invoices: g.map((i) => i.invoiceNumber),
    })),
    generatedAt: new Date().toISOString(),
  });
}
