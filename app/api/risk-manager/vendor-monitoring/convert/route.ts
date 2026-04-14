import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function POST(req: NextRequest) {
  const body = await req.json();
  const { alertId, reportedById } = body;

  if (!alertId || !reportedById) {
    return NextResponse.json({ error: "alertId and reportedById are required" }, { status: 400 });
  }

  const alert = await prisma.monitoringAlert.findFirst({
    where: { alertId },
    include: { vendor: true },
  });

  if (!alert) return NextResponse.json({ error: "Alert not found" }, { status: 404 });
  if (alert.convertedToRisk) return NextResponse.json({ error: "Already converted to risk" }, { status: 409 });
  if (!alert.vendor) return NextResponse.json({ error: "No vendor linked to this alert" }, { status: 400 });

  // Get reporter info for department
  const reporter = await prisma.user.findUnique({
    where: { id: reportedById },
    select: { department: true, company: true },
  });

  // Generate risk ID
  const lastRisk = await prisma.risk.findFirst({
    where: { riskId: { startsWith: "RSK-" } },
    orderBy: { riskId: "desc" },
  });
  let nextNum = 1;
  if (lastRisk) {
    const match = lastRisk.riskId.match(/RSK-(\d+)/);
    if (match) nextNum = parseInt(match[1]) + 1;
  }
  const riskId = `RSK-${String(nextNum).padStart(3, "0")}`;

  const vendor = alert.vendor;
  const typeLabel: Record<string, string> = {
    DUPLICATE_VENDOR_BANK:       "Duplicate bank account detected",
    DUPLICATE_VENDOR_EMAIL:      "Duplicate email address detected",
    DUPLICATE_VENDOR_PHONE:      "Duplicate phone number detected",
    DUPLICATE_VENDOR_ADDRESS:    "Duplicate address detected",
    EMPLOYEE_CONFLICT_EMAIL:     "Employee–vendor email conflict detected",
    BANK_CHANGE_BEFORE_PAYMENT:  "Bank account changed before payment",
    ADDRESS_CHANGE_BEFORE_PAYMENT: "Address changed before payment",
    FREQUENT_VENDOR_CHANGES:     "Frequent vendor data changes",
  };
  const triggerLabel = typeLabel[alert.type] ?? alert.type.replace(/_/g, " ").toLowerCase();

  const description =
    `Suspicious vendor activity detected for vendor "${vendor.name}" (${vendor.vendorCode}). ` +
    `Alert: ${triggerLabel}. ${alert.description} ` +
    `This risk was escalated from vendor monitoring alert ${alertId} and requires investigation, ` +
    `vendor document verification, and review of related payment transactions.`;

  const risk = await prisma.risk.create({
    data: {
      riskId,
      title: `Suspicious Vendor Activity — ${vendor.name}`,
      description,
      category: "FINANCIAL",
      department: reporter?.department ?? "Finance",
      fraudRisk: true,
      fraudCategory1: "Vendor Fraud",
      fraudCategory2: triggerLabel,
      fraudDescription: alert.description,
      likelihood: 4,
      impact: 4,
      inherentScore: 16,
      riskLevel: "HIGH",
      reportedById,
      status: "SUBMITTED",
    },
  });

  // Update the alert
  await prisma.monitoringAlert.update({
    where: { id: alert.id },
    data: {
      riskId: risk.id,
      convertedToRisk: true,
      status: "RESOLVED",
      reviewedAt: new Date(),
      reviewedById: reportedById,
      reviewNotes: `Converted to risk ${riskId} by reviewer.`,
    },
  });

  return NextResponse.json({ risk, riskId }, { status: 201 });
}
