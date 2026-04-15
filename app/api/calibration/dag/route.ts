import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const code = searchParams.get("code");

  // List mode — return all equipment codes for the selector
  if (!code) {
    const list = await prisma.equipment.findMany({
      where: { isActive: true },
      select: { equipmentCode: true, name: true, department: true },
      orderBy: { equipmentCode: "asc" },
    });
    return NextResponse.json(list);
  }

  // Full DAG data for one equipment
  const equip = await prisma.equipment.findUnique({
    where: { equipmentCode: code },
    include: {
      responsibleUser: { select: { id: true, name: true, role: true, department: true } },
      vendor: { select: { id: true, vendorCode: true, name: true, email: true, phone: true, createdById: true, createdBy: { select: { name: true } } } },
      calibrationRecords: {
        orderBy: { calibrationDate: "asc" },
        include: { createdBy: { select: { id: true, name: true, role: true } } },
      },
      calibrationAlerts: {
        orderBy: { createdAt: "asc" },
        include: { assignedTo: { select: { name: true } } },
      },
      changeLogs: {
        orderBy: { changedAt: "asc" },
        include: { changedBy: { select: { id: true, name: true, role: true } } },
      },
      calibrationInvoices: {
        orderBy: { postedAt: "asc" },
        include: {
          postedBy: { select: { id: true, name: true, role: true } },
          payments: {
            include: {
              approvedBy: { select: { id: true, name: true, role: true } },
            },
            orderBy: { approvedAt: "asc" },
          },
        },
      },
    },
  });

  if (!equip) return NextResponse.json({ error: "Equipment not found" }, { status: 404 });

  return NextResponse.json(equip);
}
