import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

function calcStatus(equip: { isNonTemporal: boolean; nextCalibrationDueDate: Date | null; calibrationRequired: boolean }) {
  if (equip.isNonTemporal) return "NON_TEMPORAL";
  if (!equip.calibrationRequired) return "NOT_REQUIRED";
  if (!equip.nextCalibrationDueDate) return "NEVER_CALIBRATED";
  const now = new Date();
  const due = new Date(equip.nextCalibrationDueDate);
  const diffDays = Math.ceil((due.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays < 0)  return "OVERDUE";
  if (diffDays <= 7) return "DUE_SOON";
  return "COMPLIANT";
}

// GET /api/business-owner/calibration?userId=xxx
// Returns equipment assigned to this user as responsibleUser,
// plus any calibration alerts assigned to them.
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const userId = searchParams.get("userId");

  if (!userId) {
    return NextResponse.json({ error: "userId required" }, { status: 400 });
  }

  const equipment = await prisma.equipment.findMany({
    where: { responsibleUserId: userId, isActive: true },
    include: {
      vendor: { select: { id: true, vendorCode: true, name: true } },
      calibrationAlerts: {
        where: { status: { in: ["OPEN", "UNDER_REVIEW"] } },
        orderBy: { severity: "desc" },
      },
      _count: { select: { calibrationRecords: true } },
    },
    orderBy: { nextCalibrationDueDate: "asc" },
  });

  const enriched = equipment.map((e) => ({
    ...e,
    calibrationStatus: calcStatus(e),
  }));

  const total          = enriched.length;
  const overdue        = enriched.filter((e) => e.calibrationStatus === "OVERDUE").length;
  const dueSoon        = enriched.filter((e) => e.calibrationStatus === "DUE_SOON").length;
  const compliant      = enriched.filter((e) => e.calibrationStatus === "COMPLIANT").length;
  const neverCalibrated = enriched.filter((e) => e.calibrationStatus === "NEVER_CALIBRATED").length;
  const nonTemporal    = enriched.filter((e) => e.calibrationStatus === "NON_TEMPORAL").length;
  const openAlerts     = enriched.reduce((sum, e) => sum + e.calibrationAlerts.length, 0);

  // Also return calibration alerts directly assigned to this user
  const assignedAlerts = await prisma.calibrationAlert.findMany({
    where: { assignedToId: userId, status: { in: ["OPEN", "UNDER_REVIEW"] } },
    include: {
      equipment: { select: { equipmentCode: true, name: true, department: true, location: true } },
    },
    orderBy: [{ severity: "desc" }, { createdAt: "desc" }],
    take: 10,
  });

  return NextResponse.json({
    equipment: enriched,
    assignedAlerts,
    stats: { total, overdue, dueSoon, compliant, neverCalibrated, nonTemporal, openAlerts },
  });
}
