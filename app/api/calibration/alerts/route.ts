import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const equipmentId = searchParams.get("equipmentId");
  const status      = searchParams.get("status");

  const where: Record<string, unknown> = {};
  if (equipmentId) where.equipmentId = equipmentId;
  if (status)      where.status      = status;

  const alerts = await prisma.calibrationAlert.findMany({
    where,
    include: {
      equipment:  { select: { equipmentCode: true, name: true, department: true, location: true } },
      assignedTo: { select: { id: true, name: true } },
    },
    orderBy: [{ severity: "desc" }, { createdAt: "desc" }],
  });

  return NextResponse.json(alerts);
}

export async function PATCH(req: NextRequest) {
  const body = await req.json();
  const { alertId, status, assignedToId } = body;

  if (!alertId || !status) {
    return NextResponse.json({ error: "alertId and status are required" }, { status: 400 });
  }

  const alert = await prisma.calibrationAlert.findUnique({ where: { alertId } });
  if (!alert) return NextResponse.json({ error: "Alert not found" }, { status: 404 });

  const updated = await prisma.calibrationAlert.update({
    where: { alertId },
    data: {
      status,
      assignedToId: assignedToId ?? alert.assignedToId,
      resolvedAt: status === "RESOLVED" ? new Date() : alert.resolvedAt,
    },
  });

  return NextResponse.json(updated);
}
