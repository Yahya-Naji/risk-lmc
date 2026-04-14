import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

function calcStatus(equip: { calibrationRequired: boolean; nextCalibrationDueDate: Date | null }) {
  if (!equip.calibrationRequired) return "NOT_REQUIRED";
  if (!equip.nextCalibrationDueDate) return "NEVER_CALIBRATED";
  const now   = new Date();
  const due   = new Date(equip.nextCalibrationDueDate);
  const diffMs = due.getTime() - now.getTime();
  const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
  if (diffDays < 0)  return "OVERDUE";
  if (diffDays <= 7) return "DUE_SOON";
  return "COMPLIANT";
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const code       = searchParams.get("code");
  const department = searchParams.get("department");
  const status     = searchParams.get("status");

  if (code) {
    const equip = await prisma.equipment.findUnique({
      where: { equipmentCode: code },
      include: {
        responsibleUser: { select: { id: true, name: true, department: true } },
        calibrationRecords: {
          orderBy: { calibrationDate: "desc" },
          include: { createdBy: { select: { id: true, name: true } } },
        },
        calibrationAlerts: {
          where: { status: { in: ["OPEN", "UNDER_REVIEW"] } },
          orderBy: { createdAt: "desc" },
        },
      },
    });
    if (!equip) return NextResponse.json({ error: "Equipment not found" }, { status: 404 });

    const now = new Date();
    const dueDate = equip.nextCalibrationDueDate ? new Date(equip.nextCalibrationDueDate) : null;
    const daysUntilDue = dueDate
      ? Math.ceil((dueDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
      : null;

    return NextResponse.json({ ...equip, calibrationStatus: calcStatus(equip), daysUntilDue });
  }

  const where: Record<string, unknown> = { isActive: true };
  if (department) where.department = department;

  const equipList = await prisma.equipment.findMany({
    where,
    include: {
      responsibleUser: { select: { id: true, name: true } },
      _count: { select: { calibrationRecords: true, calibrationAlerts: true } },
    },
    orderBy: { nextCalibrationDueDate: "asc" },
  });

  const enriched = equipList.map((e) => ({
    ...e,
    calibrationStatus: calcStatus(e),
  }));

  // Apply status filter after enrichment
  const filtered = status
    ? enriched.filter((e) => e.calibrationStatus === status)
    : enriched;

  // Stats
  const total          = enriched.length;
  const overdue        = enriched.filter((e) => e.calibrationStatus === "OVERDUE").length;
  const dueSoon        = enriched.filter((e) => e.calibrationStatus === "DUE_SOON").length;
  const compliant      = enriched.filter((e) => e.calibrationStatus === "COMPLIANT").length;
  const neverCalibrated = enriched.filter((e) => e.calibrationStatus === "NEVER_CALIBRATED").length;
  const departments    = [...new Set(equipList.map((e) => e.department))].sort();

  return NextResponse.json({ equipment: filtered, stats: { total, overdue, dueSoon, compliant, neverCalibrated }, departments });
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const { name, location, department, category, calibrationFrequencyDays, manufacturer, model,
          serialNumber, oemStandard, responsibleUserId } = body;

  if (!name || !location || !department || !category || !calibrationFrequencyDays) {
    return NextResponse.json({ error: "name, location, department, category, calibrationFrequencyDays are required" }, { status: 400 });
  }

  const lastEquip = await prisma.equipment.findFirst({
    where: { equipmentCode: { startsWith: "EQP-" } },
    orderBy: { equipmentCode: "desc" },
  });
  let nextNum = 1;
  if (lastEquip) {
    const match = lastEquip.equipmentCode.match(/EQP-(\d+)/);
    if (match) nextNum = parseInt(match[1]) + 1;
  }
  const equipmentCode = `EQP-${String(nextNum).padStart(3, "0")}`;

  const equip = await prisma.equipment.create({
    data: {
      equipmentCode,
      name,
      location,
      department,
      category,
      calibrationFrequencyDays: parseInt(calibrationFrequencyDays),
      manufacturer:    manufacturer    || null,
      model:           model           || null,
      serialNumber:    serialNumber    || null,
      oemStandard:     oemStandard     || null,
      responsibleUserId: responsibleUserId || null,
    },
  });

  // Create an initial alert for never-calibrated equipment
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
      alertId: `CALRT-${String(alertNum).padStart(3, "0")}`,
      equipmentId: equip.id,
      alertType: "CERTIFICATE_MISSING",
      severity: "MEDIUM",
      message: `${name} (${equipmentCode}) has been registered but has no calibration record. Initial calibration is required.`,
      assignedToId: responsibleUserId || null,
    },
  });

  return NextResponse.json(equip, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const body = await req.json();
  const { equipmentCode, ...updates } = body;
  if (!equipmentCode) return NextResponse.json({ error: "equipmentCode required" }, { status: 400 });

  const equip = await prisma.equipment.findUnique({ where: { equipmentCode } });
  if (!equip) return NextResponse.json({ error: "Equipment not found" }, { status: 404 });

  // Detect frequency change and log it
  if (updates.calibrationFrequencyDays && updates.calibrationFrequencyDays !== equip.calibrationFrequencyDays) {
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
        alertId: `CALRT-${String(alertNum).padStart(3, "0")}`,
        equipmentId: equip.id,
        alertType: "FREQUENCY_CHANGED",
        severity: "LOW",
        message: `Calibration frequency for ${equip.name} changed from ${equip.calibrationFrequencyDays} days to ${updates.calibrationFrequencyDays} days. Please verify this aligns with the OEM specification.`,
      },
    });
  }

  const updated = await prisma.equipment.update({ where: { equipmentCode }, data: updates });
  return NextResponse.json(updated);
}
