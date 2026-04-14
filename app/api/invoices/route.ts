import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function GET() {
  const invoices = await prisma.invoiceRecord.findMany({
    include: {
      vendor: { select: { id: true, vendorCode: true, name: true, createdById: true } },
      postedBy: { select: { id: true, name: true, department: true } },
      _count: { select: { payments: true } },
    },
    orderBy: { postedAt: "desc" },
  });
  return NextResponse.json(invoices);
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const { vendorId, amount, currency, postedById } = body;

  if (!vendorId || !amount || !postedById) {
    return NextResponse.json({ error: "vendorId, amount, and postedById are required" }, { status: 400 });
  }

  const lastInvoice = await prisma.invoiceRecord.findFirst({
    where: { invoiceNumber: { startsWith: "INV-" } },
    orderBy: { invoiceNumber: "desc" },
  });
  let nextNum = 1;
  if (lastInvoice) {
    const match = lastInvoice.invoiceNumber.match(/INV-(\d+)/);
    if (match) nextNum = parseInt(match[1]) + 1;
  }
  const invoiceNumber = `INV-${String(nextNum).padStart(4, "0")}`;

  const invoice = await prisma.invoiceRecord.create({
    data: {
      invoiceNumber,
      amount: parseFloat(amount),
      currency: currency || "AED",
      vendorId,
      postedById,
    },
    include: {
      vendor: { select: { id: true, vendorCode: true, name: true, createdById: true } },
      postedBy: { select: { id: true, name: true } },
    },
  });

  return NextResponse.json(invoice, { status: 201 });
}
