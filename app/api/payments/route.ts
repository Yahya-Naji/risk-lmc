import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { runPaymentVendorChecks } from "@/lib/vendor-detection";

// ─── SoD Detection Engine ─────────────────────────────────────────────────────
async function runSoDCheck(paymentId: string) {
  const payment = await prisma.paymentRecord.findUnique({
    where: { id: paymentId },
    include: {
      approvedBy: { select: { id: true, name: true } },
      invoice: {
        include: {
          postedBy: { select: { id: true, name: true } },
          vendor: {
            include: { createdBy: { select: { id: true, name: true } } },
          },
        },
      },
    },
  });
  if (!payment) return;

  const creatorId  = payment.invoice.vendor.createdById;
  const posterId   = payment.invoice.postedById;
  const approverId = payment.approvedById;

  const creatorName  = payment.invoice.vendor.createdBy.name;
  const posterName   = payment.invoice.postedBy?.name ?? "System";
  const approverName = payment.approvedBy.name;

  type SoDConflict = { type: string; severity: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL"; title: string; description: string };
  const conflicts: SoDConflict[] = [];

  if (creatorId === posterId && posterId === approverId) {
    conflicts.push({
      type: "FULL_CHAIN_VIOLATION",
      severity: "CRITICAL",
      title: "Full Payment Chain SoD Violation",
      description:
        `${creatorName} created vendor ${payment.invoice.vendor.name} (${payment.invoice.vendor.vendorCode}), ` +
        `posted invoice ${payment.invoice.invoiceNumber} (AED ${payment.invoice.amount.toLocaleString()}), ` +
        `AND approved payment ${payment.paymentNumber}. One person controlled the entire payment chain — ` +
        `this represents a critical segregation of duties failure with high fraud risk.`,
    });
  } else if (creatorId === approverId && creatorId !== posterId) {
    conflicts.push({
      type: "CREATOR_APPROVED_PAYMENT",
      severity: "CRITICAL",
      title: "Vendor Creator Approved Own Payment",
      description:
        `${creatorName} created vendor ${payment.invoice.vendor.name} (${payment.invoice.vendor.vendorCode}) ` +
        `and later approved payment ${payment.paymentNumber} (AED ${payment.amount.toLocaleString()}) ` +
        `on invoice ${payment.invoice.invoiceNumber} posted by ${posterName}. ` +
        `A vendor creator should never be the payment approver for that vendor.`,
    });
  } else if (posterId === approverId && posterId !== creatorId) {
    conflicts.push({
      type: "POSTER_APPROVED_PAYMENT",
      severity: "HIGH",
      title: "Invoice Poster Approved Own Payment",
      description:
        `${posterName} posted invoice ${payment.invoice.invoiceNumber} (AED ${payment.invoice.amount.toLocaleString()}) ` +
        `for vendor ${payment.invoice.vendor.name} and then approved payment ${payment.paymentNumber}. ` +
        `The same person should not post an invoice and approve its payment.`,
    });
  } else if (creatorId === posterId && posterId !== approverId) {
    conflicts.push({
      type: "CREATOR_POSTED_INVOICE",
      severity: "MEDIUM",
      title: "Vendor Creator Posted Invoice",
      description:
        `${creatorName} both created vendor ${payment.invoice.vendor.name} (${payment.invoice.vendor.vendorCode}) ` +
        `and posted invoice ${payment.invoice.invoiceNumber} (AED ${payment.invoice.amount.toLocaleString()}). ` +
        `Payment was approved by ${approverName}. Vendor creation and invoice posting should be segregated.`,
    });
  }

  for (const conflict of conflicts) {
    // Avoid duplicate alerts for the exact same payment
    const existing = await prisma.monitoringAlert.findFirst({
      where: { entityRef: paymentId, type: conflict.type },
    });
    if (existing) continue;

    const lastAlert = await prisma.monitoringAlert.findFirst({
      where: { alertId: { startsWith: "MON-" } },
      orderBy: { alertId: "desc" },
    });
    let nextNum = 1;
    if (lastAlert) {
      const match = lastAlert.alertId.match(/MON-(\d+)/);
      if (match) nextNum = parseInt(match[1]) + 1;
    }
    const alertId = `MON-${String(nextNum).padStart(3, "0")}`;

    await prisma.monitoringAlert.create({
      data: {
        alertId,
        type: conflict.type,
        title: conflict.title,
        description: conflict.description,
        severity: conflict.severity,
        entityType: "PAYMENT",
        entityRef: paymentId,
        metadata: {
          paymentNumber: payment.paymentNumber,
          paymentAmount: payment.amount,
          invoiceNumber: payment.invoice.invoiceNumber,
          invoiceAmount: payment.invoice.amount,
          vendorCode: payment.invoice.vendor.vendorCode,
          vendorName: payment.invoice.vendor.name,
          vendorCreatorId: creatorId,
          vendorCreatorName: creatorName,
          invoicePosterId: posterId,
          invoicePosterName: posterName,
          paymentApproverId: approverId,
          paymentApproverName: approverName,
        },
      },
    });
  }
}

// ─── Route Handlers ───────────────────────────────────────────────────────────
export async function GET() {
  const payments = await prisma.paymentRecord.findMany({
    include: {
      approvedBy: { select: { id: true, name: true, department: true } },
      invoice: {
        include: {
          vendor: {
            include: { createdBy: { select: { id: true, name: true } } },
          },
          postedBy: { select: { id: true, name: true } },
        },
      },
    },
    orderBy: { approvedAt: "desc" },
  });
  return NextResponse.json(payments);
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const { invoiceId, amount, currency, approvedById } = body;

  if (!invoiceId || !amount || !approvedById) {
    return NextResponse.json({ error: "invoiceId, amount, and approvedById are required" }, { status: 400 });
  }

  const lastPayment = await prisma.paymentRecord.findFirst({
    where: { paymentNumber: { startsWith: "PAY-" } },
    orderBy: { paymentNumber: "desc" },
  });
  let nextNum = 1;
  if (lastPayment) {
    const match = lastPayment.paymentNumber.match(/PAY-(\d+)/);
    if (match) nextNum = parseInt(match[1]) + 1;
  }
  const paymentNumber = `PAY-${String(nextNum).padStart(4, "0")}`;

  const payment = await prisma.paymentRecord.create({
    data: {
      paymentNumber,
      amount: parseFloat(amount),
      currency: currency || "AED",
      invoiceId,
      approvedById,
    },
  });

  // Update invoice status to PAID
  await prisma.invoiceRecord.update({
    where: { id: invoiceId },
    data: { status: "PAID" },
  });

  // Run SoD check asynchronously (fire and forget — alerts appear in monitoring)
  runSoDCheck(payment.id).catch(console.error);

  // Run vendor fraud checks (bank/address changes before payment)
  const vendorId = (await prisma.invoiceRecord.findUnique({
    where: { id: invoiceId },
    select: { vendorId: true },
  }))?.vendorId;
  if (vendorId) runPaymentVendorChecks(vendorId, payment.id).catch(console.error);

  return NextResponse.json(payment, { status: 201 });
}
