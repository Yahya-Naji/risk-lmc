import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

// POST /api/calibration/run-check
// Scans all active equipment and creates/refreshes calibration alerts
export async function POST() {
  const now      = new Date();
  const in7Days  = new Date(now); in7Days.setDate(now.getDate() + 7);

  const allEquip = await prisma.equipment.findMany({
    where: { isActive: true, calibrationRequired: true },
  });

  let created = 0;

  for (const equip of allEquip) {
    // Compute status
    let alertType: "OVERDUE" | "UPCOMING_DUE" | "CERTIFICATE_MISSING" | null = null;
    let severity:  "LOW" | "MEDIUM" | "HIGH" | "CRITICAL" = "MEDIUM";
    let message = "";
    let daysOverdue: number | null = null;

    if (!equip.lastCalibrationDate) {
      alertType = "CERTIFICATE_MISSING";
      severity  = "HIGH";
      message   = `${equip.name} (${equip.equipmentCode}) has never been calibrated. Initial calibration required.`;
    } else if (equip.nextCalibrationDueDate && new Date(equip.nextCalibrationDueDate) < now) {
      const diff = Math.ceil((now.getTime() - new Date(equip.nextCalibrationDueDate).getTime()) / (1000 * 60 * 60 * 24));
      daysOverdue = diff;
      alertType   = "OVERDUE";
      severity    = diff > 30 ? "CRITICAL" : diff > 14 ? "HIGH" : "MEDIUM";
      message     = `${equip.name} (${equip.equipmentCode}) calibration is ${diff} day${diff === 1 ? "" : "s"} overdue. ` +
                    `Due date was ${new Date(equip.nextCalibrationDueDate).toDateString()}.`;
    } else if (equip.nextCalibrationDueDate && new Date(equip.nextCalibrationDueDate) <= in7Days) {
      const diff = Math.ceil((new Date(equip.nextCalibrationDueDate).getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
      alertType = "UPCOMING_DUE";
      severity  = "LOW";
      message   = `${equip.name} (${equip.equipmentCode}) calibration is due in ${diff} day${diff === 1 ? "" : "s"} ` +
                  `(${new Date(equip.nextCalibrationDueDate).toDateString()}).`;
    }

    if (!alertType) continue;

    // Check if an unresolved alert of this type already exists
    const existing = await prisma.calibrationAlert.findFirst({
      where: { equipmentId: equip.id, alertType, status: { in: ["OPEN", "UNDER_REVIEW"] } },
    });
    if (existing) continue;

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
        equipmentId: equip.id,
        alertType,
        severity,
        message,
        daysOverdue,
        assignedToId: equip.responsibleUserId || null,
      },
    });
    created++;
  }

  return NextResponse.json({ message: `Calibration check complete. ${created} new alert(s) created.`, created });
}
