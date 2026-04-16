import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const department = searchParams.get("department");

  const where: Record<string, unknown> = { isActive: true };
  if (department) where.department = department;

  const allEquip = await prisma.equipment.findMany({
    where,
    include: {
      responsibleUser:   { select: { id: true, name: true } },
      calibrationAlerts: {
        where: { status: { in: ["OPEN", "UNDER_REVIEW"] } },
        select: { alertType: true, severity: true },
      },
    },
    orderBy: { nextCalibrationDueDate: "asc" },
  });

  const now     = new Date();
  const in7Days = new Date(); in7Days.setDate(now.getDate() + 7);

  const enriched = allEquip.map((e) => {
    let calibrationStatus: string;
    if (e.isNonTemporal)              calibrationStatus = "NON_TEMPORAL";
    else if (!e.calibrationRequired)  calibrationStatus = "NOT_REQUIRED";
    else if (!e.nextCalibrationDueDate) calibrationStatus = "NEVER_CALIBRATED";
    else {
      const due = new Date(e.nextCalibrationDueDate);
      if (due < now)       calibrationStatus = "OVERDUE";
      else if (due <= in7Days) calibrationStatus = "DUE_SOON";
      else                 calibrationStatus = "COMPLIANT";
    }
    return { ...e, calibrationStatus };
  });

  const total          = enriched.length;
  const overdue        = enriched.filter((e) => e.calibrationStatus === "OVERDUE").length;
  const dueSoon        = enriched.filter((e) => e.calibrationStatus === "DUE_SOON").length;
  const compliant      = enriched.filter((e) => e.calibrationStatus === "COMPLIANT").length;
  const neverCalibrated = enriched.filter((e) => e.calibrationStatus === "NEVER_CALIBRATED").length;
  const nonTemporal    = enriched.filter((e) => e.calibrationStatus === "NON_TEMPORAL").length;
  // Compliance rate excludes non-temporal and not-required
  const temporalTotal  = enriched.filter((e) => !["NON_TEMPORAL", "NOT_REQUIRED"].includes(e.calibrationStatus)).length;
  const complianceRate = temporalTotal > 0 ? Math.round((compliant / temporalTotal) * 100) : 0;

  const openAlerts = enriched.reduce((sum, e) => sum + e.calibrationAlerts.length, 0);

  // By department breakdown
  const byDepartment: Record<string, { total: number; overdue: number; compliant: number }> = {};
  enriched.forEach((e) => {
    if (!byDepartment[e.department]) byDepartment[e.department] = { total: 0, overdue: 0, compliant: 0 };
    byDepartment[e.department].total++;
    if (e.calibrationStatus === "OVERDUE")   byDepartment[e.department].overdue++;
    if (e.calibrationStatus === "COMPLIANT") byDepartment[e.department].compliant++;
  });

  // By category breakdown
  const byCategory: Record<string, number> = {};
  enriched.forEach((e) => { byCategory[e.category] = (byCategory[e.category] || 0) + 1; });

  // Overdue items (sorted worst first)
  const overdueItems = enriched
    .filter((e) => e.calibrationStatus === "OVERDUE" || e.calibrationStatus === "DUE_SOON" || e.calibrationStatus === "NEVER_CALIBRATED")
    .slice(0, 10)
    .map((e) => ({
      id: e.id,
      equipmentCode: e.equipmentCode,
      name: e.name,
      department: e.department,
      category: e.category,
      location: e.location,
      calibrationStatus: e.calibrationStatus,
      nextCalibrationDueDate: e.nextCalibrationDueDate,
      lastCalibrationDate:    e.lastCalibrationDate,
      responsibleUser: e.responsibleUser,
    }));

  // Recent calibration records
  const recentRecords = await prisma.calibrationRecord.findMany({
    take: 8,
    orderBy: { calibrationDate: "desc" },
    include: {
      equipment: { select: { equipmentCode: true, name: true, department: true } },
      createdBy: { select: { name: true } },
    },
  });

  const departments = [...new Set(allEquip.map((e) => e.department))].sort();

  return NextResponse.json({
    stats: { total, overdue, dueSoon, compliant, neverCalibrated, nonTemporal, complianceRate, openAlerts },
    byDepartment,
    byCategory,
    overdueItems,
    recentRecords,
    departments,
  });
}
