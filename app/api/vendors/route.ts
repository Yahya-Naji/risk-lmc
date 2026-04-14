import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { runVendorChecks } from "@/lib/vendor-detection";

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
  const {
    name,
    legalName,
    category,
    bankAccountNumber,
    iban,
    swiftCode,
    taxNumber,
    addressLine,
    city,
    country,
    email,
    phone,
    createdById,
  } = body;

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
    data: {
      vendorCode,
      name,
      legalName: legalName || null,
      category: category || null,
      bankAccountNumber: bankAccountNumber || null,
      iban: iban || null,
      swiftCode: swiftCode || null,
      taxNumber: taxNumber || null,
      addressLine: addressLine || null,
      city: city || null,
      country: country || null,
      email: email || null,
      phone: phone || null,
      createdById,
    },
    include: { createdBy: { select: { id: true, name: true } } },
  });

  // Run fraud checks asynchronously
  runVendorChecks(vendor.id).catch(console.error);

  return NextResponse.json(vendor, { status: 201 });
}
