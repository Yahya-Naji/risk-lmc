import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function GET() {
  const vendors = await prisma.vendor.findMany({
    include: {
      createdBy: { select: { id: true, name: true, department: true } },
      _count: { select: { invoices: true } },
    },
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json(vendors);
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const { name, category, createdById } = body;

  if (!name || !createdById) {
    return NextResponse.json({ error: "name and createdById are required" }, { status: 400 });
  }

  const lastVendor = await prisma.vendor.findFirst({
    where: { vendorCode: { startsWith: "VND-" } },
    orderBy: { vendorCode: "desc" },
  });
  let nextNum = 1;
  if (lastVendor) {
    const match = lastVendor.vendorCode.match(/VND-(\d+)/);
    if (match) nextNum = parseInt(match[1]) + 1;
  }
  const vendorCode = `VND-${String(nextNum).padStart(3, "0")}`;

  const vendor = await prisma.vendor.create({
    data: { vendorCode, name, category: category || null, createdById },
    include: { createdBy: { select: { id: true, name: true } } },
  });

  return NextResponse.json(vendor, { status: 201 });
}
