import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const alertId = searchParams.get("alertId");
  const status  = searchParams.get("status");
  const type    = searchParams.get("type");

  // Single alert detail
  if (alertId) {
    const alert = await prisma.monitoringAlert.findUnique({
      where: { alertId },
      include: {
        assignedTo:  { select: { id: true, name: true, department: true } },
        reviewedBy:  { select: { id: true, name: true } },
      },
    });
    if (!alert) return NextResponse.json({ error: "Alert not found" }, { status: 404 });

    // Enrich with the full payment chain
    let chain = null;
    if (alert.entityType === "PAYMENT") {
      const payment = await prisma.paymentRecord.findUnique({
        where: { id: alert.entityRef },
        include: {
          approvedBy: { select: { id: true, name: true, department: true } },
          invoice: {
            include: {
              postedBy: { select: { id: true, name: true, department: true } },
              vendor: {
                include: { createdBy: { select: { id: true, name: true, department: true } } },
              },
            },
          },
        },
      });
      if (payment) {
        chain = {
          vendor: {
            code: payment.invoice.vendor.vendorCode,
            name: payment.invoice.vendor.name,
            category: payment.invoice.vendor.category,
            createdBy: payment.invoice.vendor.createdBy,
            createdAt: payment.invoice.vendor.createdAt,
          },
          invoice: {
            number: payment.invoice.invoiceNumber,
            amount: payment.invoice.amount,
            currency: payment.invoice.currency,
            postedBy: payment.invoice.postedBy,
            postedAt: payment.invoice.postedAt,
          },
          payment: {
            number: payment.paymentNumber,
            amount: payment.amount,
            currency: payment.currency,
            approvedBy: payment.approvedBy,
            approvedAt: payment.approvedAt,
          },
        };
      }
    }

    return NextResponse.json({ ...alert, chain });
  }

  // List alerts
  const where: Record<string, unknown> = {};
  if (status) where.status = status;
  if (type)   where.type   = type;

  const alerts = await prisma.monitoringAlert.findMany({
    where,
    include: {
      assignedTo: { select: { id: true, name: true } },
      reviewedBy: { select: { id: true, name: true } },
    },
    orderBy: [
      { status: "asc" },     // OPEN first
      { severity: "desc" },  // CRITICAL before LOW
      { createdAt: "desc" },
    ],
  });

  // Summary counts
  const total     = alerts.length;
  const open      = alerts.filter((a) => a.status === "OPEN").length;
  const critical  = alerts.filter((a) => a.severity === "CRITICAL").length;
  const confirmed = alerts.filter((a) => a.status === "CONFIRMED").length;
  const dismissed = alerts.filter((a) => a.status === "DISMISSED").length;

  return NextResponse.json({ alerts, summary: { total, open, critical, confirmed, dismissed } });
}

export async function PATCH(req: NextRequest) {
  const body = await req.json();
  const { alertId, status, reviewNotes, reviewedById, assignedToId } = body;

  if (!alertId || !status) {
    return NextResponse.json({ error: "alertId and status are required" }, { status: 400 });
  }

  const alert = await prisma.monitoringAlert.findUnique({ where: { alertId } });
  if (!alert) return NextResponse.json({ error: "Alert not found" }, { status: 404 });

  const updated = await prisma.monitoringAlert.update({
    where: { alertId },
    data: {
      status,
      reviewNotes:  reviewNotes  ?? alert.reviewNotes,
      reviewedById: reviewedById ?? alert.reviewedById,
      assignedToId: assignedToId ?? alert.assignedToId,
      reviewedAt:   ["CONFIRMED", "DISMISSED", "RESOLVED"].includes(status)
        ? new Date()
        : alert.reviewedAt,
    },
  });

  return NextResponse.json(updated);
}
