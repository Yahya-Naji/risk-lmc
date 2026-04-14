import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const status   = searchParams.get("status")   || undefined;
  const severity = searchParams.get("severity") || undefined;
  const type     = searchParams.get("type")     || undefined;

  const where = {
    entityType: "VENDOR",
    ...(status   ? { status:   status   as never } : {}),
    ...(severity ? { severity: severity as never } : {}),
    ...(type     ? { type }                        : {}),
  };

  const alerts = await prisma.monitoringAlert.findMany({
    where,
    include: {
      vendor: {
        select: {
          id: true, vendorCode: true, name: true, legalName: true,
          email: true, phone: true, category: true, status: true,
          bankAccountNumber: true, iban: true, city: true, country: true,
          createdBy: { select: { id: true, name: true, department: true } },
        },
      },
      assignedTo: { select: { id: true, name: true } },
      reviewedBy: { select: { id: true, name: true } },
    },
    orderBy: [
      { status: "asc" },      // OPEN first
      { severity: "desc" },
      { createdAt: "desc" },
    ],
  });

  const all = await prisma.monitoringAlert.findMany({ where: { entityType: "VENDOR" } });
  const summary = {
    total:     all.length,
    open:      all.filter((a) => a.status === "OPEN").length,
    critical:  all.filter((a) => a.severity === "CRITICAL").length,
    high:      all.filter((a) => a.severity === "HIGH").length,
    confirmed: all.filter((a) => a.status === "CONFIRMED").length,
    dismissed: all.filter((a) => a.status === "DISMISSED").length,
    resolved:  all.filter((a) => a.status === "RESOLVED").length,
  };

  return NextResponse.json({ alerts, summary });
}

export async function PATCH(req: NextRequest) {
  const body = await req.json();
  const { alertId, status, reviewNotes, reviewedById, assignedToId } = body;

  if (!alertId) return NextResponse.json({ error: "alertId required" }, { status: 400 });

  const alert = await prisma.monitoringAlert.findFirst({ where: { alertId } });
  if (!alert) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const terminal = ["CONFIRMED", "DISMISSED", "RESOLVED"];
  const updated = await prisma.monitoringAlert.update({
    where: { id: alert.id },
    data: {
      status:      status      ?? alert.status,
      reviewNotes: reviewNotes ?? alert.reviewNotes,
      reviewedById: reviewedById ?? alert.reviewedById,
      assignedToId: assignedToId ?? alert.assignedToId,
      reviewedAt:  status && terminal.includes(status) ? new Date() : alert.reviewedAt,
    },
  });

  return NextResponse.json(updated);
}
