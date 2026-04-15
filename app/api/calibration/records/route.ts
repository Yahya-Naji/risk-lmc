import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const equipmentId = searchParams.get("equipmentId");

  const where: Record<string, unknown> = {};
  if (equipmentId) where.equipmentId = equipmentId;

  const records = await prisma.calibrationRecord.findMany({
    where,
    include: {
      equipment: { select: { equipmentCode: true, name: true, department: true } },
      createdBy: { select: { id: true, name: true } },
    },
    orderBy: { calibrationDate: "desc" },
  });

  return NextResponse.json(records);
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const { equipmentId, calibrationDate, performedBy, certificateNumber, result,
          remarks, evidenceFile, evidenceFileName, createdById } = body;

  if (!equipmentId || !calibrationDate || !performedBy || !createdById) {
    return NextResponse.json(
      { error: "equipmentId, calibrationDate, performedBy, and createdById are required" },
      { status: 400 }
    );
  }

  const equip = await prisma.equipment.findUnique({ where: { id: equipmentId } });
  if (!equip) return NextResponse.json({ error: "Equipment not found" }, { status: 404 });

  // Sequential record ID
  const lastRecord = await prisma.calibrationRecord.findFirst({
    where: { recordId: { startsWith: "CAL-" } },
    orderBy: { recordId: "desc" },
  });
  let nextNum = 1;
  if (lastRecord) {
    const match = lastRecord.recordId.match(/CAL-(\d+)/);
    if (match) nextNum = parseInt(match[1]) + 1;
  }
  const recordId = `CAL-${String(nextNum).padStart(3, "0")}`;

  // Calculate next due date from calibration date + frequency (null for non-temporal)
  const calDate = new Date(calibrationDate);
  let dueDate: Date | null = null;
  if (!equip.isNonTemporal && equip.calibrationFrequencyDays) {
    dueDate = new Date(calDate);
    dueDate.setDate(dueDate.getDate() + equip.calibrationFrequencyDays);
  }

  const record = await prisma.calibrationRecord.create({
    data: {
      recordId,
      equipmentId,
      calibrationDate: calDate,
      dueDate:         dueDate ?? calDate, // fallback to calDate for non-temporal
      performedBy,
      certificateNumber: certificateNumber || null,
      result: result || "PENDING",
      remarks: remarks || null,
      evidenceFile: evidenceFile || null,
      evidenceFileName: evidenceFileName || null,
      createdById,
    },
    include: {
      equipment: { select: { equipmentCode: true, name: true } },
      createdBy: { select: { id: true, name: true } },
    },
  });

  // Update equipment's last calibration + next due date (temporal only)
  await prisma.equipment.update({
    where: { id: equipmentId },
    data: {
      lastCalibrationDate:    calDate,
      nextCalibrationDueDate: dueDate,
    },
  });

  // Resolve any existing OVERDUE / UPCOMING_DUE / CERTIFICATE_MISSING alerts for this equipment
  await prisma.calibrationAlert.updateMany({
    where: {
      equipmentId,
      alertType: { in: ["OVERDUE", "UPCOMING_DUE", "CERTIFICATE_MISSING"] },
      status:    { in: ["OPEN", "UNDER_REVIEW"] },
    },
    data: { status: "RESOLVED", resolvedAt: new Date() },
  });

  // If result is FAIL, create a new alert
  if (result === "FAIL") {
    const lastAlert = await prisma.calibrationAlert.findFirst({
      where: { alertId: { startsWith: "CALRT-" } },
      orderBy: { alertId: "desc" },
    });
    let alertNum = 1;
    if (lastAlert) {
      const m = lastAlert.alertId.match(/CALRT-(\d+)/);
      if (m) alertNum = parseInt(m[1]) + 1;
    }
    await prisma.calibrationAlert.create({
      data: {
        alertId:     `CALRT-${String(alertNum).padStart(3, "0")}`,
        equipmentId,
        alertType:   "CERTIFICATE_MISSING",
        severity:    "HIGH",
        message:     `Calibration FAILED for ${equip.name} (${equip.equipmentCode}) on ${calDate.toDateString()}. Immediate recalibration required.`,
        assignedToId: equip.responsibleUserId || null,
      },
    });
  }

  return NextResponse.json(record, { status: 201 });
}
