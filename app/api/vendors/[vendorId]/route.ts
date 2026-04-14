import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { runVendorChecks } from "@/lib/vendor-detection";

const TRACKED_FIELDS = [
  "name", "legalName", "category", "bankAccountNumber", "iban", "swiftCode",
  "taxNumber", "addressLine", "city", "country", "email", "phone", "status",
] as const;

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ vendorId: string }> }
) {
  const { vendorId } = await params;
  const vendor = await prisma.vendor.findUnique({
    where: { id: vendorId },
    include: {
      createdBy: { select: { id: true, name: true, department: true } },
      changeLogs: {
        include: { changedBy: { select: { id: true, name: true } } },
        orderBy: { changedAt: "desc" },
      },
      invoices: {
        include: { payments: true },
        orderBy: { postedAt: "desc" },
      },
    },
  });
  if (!vendor) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(vendor);
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ vendorId: string }> }
) {
  const { vendorId } = await params;
  const body = await req.json();
  const { changedById, ...updates } = body;

  if (!changedById) {
    return NextResponse.json({ error: "changedById is required" }, { status: 400 });
  }

  const existing = await prisma.vendor.findUnique({ where: { id: vendorId } });
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });

  // Build change logs for tracked fields
  const changeLogs: { vendorId: string; changedById: string; fieldName: string; oldValue: string | null; newValue: string | null }[] = [];

  for (const field of TRACKED_FIELDS) {
    if (field in updates && updates[field] !== existing[field]) {
      changeLogs.push({
        vendorId,
        changedById,
        fieldName: field,
        oldValue: existing[field] ? String(existing[field]) : null,
        newValue: updates[field] ? String(updates[field]) : null,
      });
    }
  }

  // Extract only valid vendor fields
  const allowedUpdates: Record<string, unknown> = {};
  for (const field of TRACKED_FIELDS) {
    if (field in updates) allowedUpdates[field] = updates[field] || null;
  }

  const [updated] = await prisma.$transaction([
    prisma.vendor.update({ where: { id: vendorId }, data: allowedUpdates }),
    ...changeLogs.map((log) => prisma.vendorChangeLog.create({ data: log })),
  ]);

  // Run fraud checks asynchronously
  runVendorChecks(vendorId).catch(console.error);

  return NextResponse.json(updated);
}
