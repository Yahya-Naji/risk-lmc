import { prisma } from "@/lib/db";

type AlertSeverity = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";

async function getNextVendorAlertId(): Promise<string> {
  const lastAlert = await prisma.monitoringAlert.findFirst({
    where: { alertId: { startsWith: "VMN-" } },
    orderBy: { alertId: "desc" },
  });
  let nextNum = 1;
  if (lastAlert) {
    const match = lastAlert.alertId.match(/VMN-(\d+)/);
    if (match) nextNum = parseInt(match[1]) + 1;
  }
  return `VMN-${String(nextNum).padStart(3, "0")}`;
}

async function upsertVendorAlert({
  type,
  severity,
  vendorId,
  title,
  description,
  linkedVendorId,
  linkedUserId,
  metadata = {},
}: {
  type: string;
  severity: AlertSeverity;
  vendorId: string;
  title: string;
  description: string;
  linkedVendorId?: string;
  linkedUserId?: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  metadata?: any;
}) {
  // Don't create duplicate open alerts of the same type for same vendor
  const existing = await prisma.monitoringAlert.findFirst({
    where: { vendorId, type, status: { not: "RESOLVED" } },
  });
  if (existing) return;

  const alertId = await getNextVendorAlertId();

  await prisma.monitoringAlert.create({
    data: {
      alertId,
      type,
      title,
      description,
      severity,
      status: "OPEN",
      entityType: "VENDOR",
      entityRef: vendorId,
      vendorId,
      linkedVendorId: linkedVendorId ?? null,
      linkedUserId: linkedUserId ?? null,
      metadata,
    },
  });
}

export async function runVendorChecks(vendorId: string) {
  const vendor = await prisma.vendor.findUnique({ where: { id: vendorId } });
  if (!vendor) return;

  const [otherVendors, allUsers, changeLogs] = await Promise.all([
    prisma.vendor.findMany({ where: { id: { not: vendorId }, status: { not: "INACTIVE" } } }),
    prisma.user.findMany(),
    prisma.vendorChangeLog.findMany({
      where: {
        vendorId,
        changedAt: { gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) },
      },
    }),
  ]);

  // 1. Duplicate bank account → CRITICAL
  if (vendor.bankAccountNumber || vendor.iban) {
    const dup = otherVendors.find(
      (v) =>
        (vendor.bankAccountNumber && v.bankAccountNumber === vendor.bankAccountNumber) ||
        (vendor.iban && v.iban === vendor.iban)
    );
    if (dup) {
      await upsertVendorAlert({
        type: "DUPLICATE_VENDOR_BANK",
        severity: "CRITICAL",
        vendorId: vendor.id,
        title: `Duplicate Bank Account — ${vendor.name}`,
        description: `Vendor "${vendor.name}" (${vendor.vendorCode}) shares a bank account with vendor "${dup.name}" (${dup.vendorCode}). This is a critical fraud indicator that may represent a duplicate or ghost vendor setup.`,
        linkedVendorId: dup.id,
        metadata: {
          duplicateVendorCode: dup.vendorCode,
          duplicateVendorName: dup.name,
          bankAccountNumber: vendor.bankAccountNumber,
          iban: vendor.iban,
        },
      });
    }
  }

  // 2. Duplicate email → HIGH
  if (vendor.email) {
    const dup = otherVendors.find(
      (v) => v.email && v.email.toLowerCase() === vendor.email!.toLowerCase()
    );
    if (dup) {
      await upsertVendorAlert({
        type: "DUPLICATE_VENDOR_EMAIL",
        severity: "HIGH",
        vendorId: vendor.id,
        title: `Duplicate Email Address — ${vendor.name}`,
        description: `Vendor "${vendor.name}" (${vendor.vendorCode}) shares email "${vendor.email}" with vendor "${dup.name}" (${dup.vendorCode}).`,
        linkedVendorId: dup.id,
        metadata: {
          duplicateVendorCode: dup.vendorCode,
          duplicateVendorName: dup.name,
          email: vendor.email,
        },
      });
    }
  }

  // 3. Duplicate phone → HIGH
  if (vendor.phone) {
    const normalise = (p: string) => p.replace(/[\s\-().+]/g, "");
    const dup = otherVendors.find(
      (v) => v.phone && normalise(v.phone) === normalise(vendor.phone!)
    );
    if (dup) {
      await upsertVendorAlert({
        type: "DUPLICATE_VENDOR_PHONE",
        severity: "HIGH",
        vendorId: vendor.id,
        title: `Duplicate Phone Number — ${vendor.name}`,
        description: `Vendor "${vendor.name}" (${vendor.vendorCode}) shares phone number "${vendor.phone}" with vendor "${dup.name}" (${dup.vendorCode}).`,
        linkedVendorId: dup.id,
        metadata: {
          duplicateVendorCode: dup.vendorCode,
          duplicateVendorName: dup.name,
          phone: vendor.phone,
        },
      });
    }
  }

  // 4. Duplicate address → MEDIUM
  if (vendor.addressLine && vendor.city) {
    const addrKey = `${vendor.addressLine.toLowerCase()}|${vendor.city.toLowerCase()}|${(vendor.country ?? "").toLowerCase()}`;
    const dup = otherVendors.find((v) => {
      if (!v.addressLine || !v.city) return false;
      return (
        `${v.addressLine.toLowerCase()}|${v.city.toLowerCase()}|${(v.country ?? "").toLowerCase()}` ===
        addrKey
      );
    });
    if (dup) {
      await upsertVendorAlert({
        type: "DUPLICATE_VENDOR_ADDRESS",
        severity: "MEDIUM",
        vendorId: vendor.id,
        title: `Duplicate Address — ${vendor.name}`,
        description: `Vendor "${vendor.name}" (${vendor.vendorCode}) shares an address (${vendor.addressLine}, ${vendor.city}) with vendor "${dup.name}" (${dup.vendorCode}).`,
        linkedVendorId: dup.id,
        metadata: { duplicateVendorCode: dup.vendorCode, duplicateVendorName: dup.name },
      });
    }
  }

  // 5. Employee–vendor conflict by email → HIGH
  if (vendor.email) {
    const conflictUser = allUsers.find(
      (u) => u.email.toLowerCase() === vendor.email!.toLowerCase()
    );
    if (conflictUser) {
      await upsertVendorAlert({
        type: "EMPLOYEE_CONFLICT_EMAIL",
        severity: "HIGH",
        vendorId: vendor.id,
        title: `Employee–Vendor Conflict — ${vendor.name}`,
        description: `Vendor "${vendor.name}" (${vendor.vendorCode}) shares email "${vendor.email}" with employee "${conflictUser.name}" (${conflictUser.role.replace(/_/g, " ")}). This may indicate a conflict of interest or fraudulent vendor registration.`,
        linkedUserId: conflictUser.id,
        metadata: {
          conflictUserName: conflictUser.name,
          conflictUserRole: conflictUser.role,
          conflictUserId: conflictUser.id,
          email: vendor.email,
        },
      });
    }
  }

  // 6. Frequent changes — 3+ in 30 days → HIGH
  if (changeLogs.length >= 3) {
    const uniqueFields = [...new Set(changeLogs.map((l) => l.fieldName))];
    await upsertVendorAlert({
      type: "FREQUENT_VENDOR_CHANGES",
      severity: "HIGH",
      vendorId: vendor.id,
      title: `Frequent Vendor Data Changes — ${vendor.name}`,
      description: `Vendor "${vendor.name}" (${vendor.vendorCode}) has had ${changeLogs.length} data changes in the last 30 days across fields: ${uniqueFields.join(", ")}. Frequent edits may indicate data manipulation.`,
      metadata: { changeCount: changeLogs.length, changedFields: uniqueFields },
    });
  }
}

export async function runPaymentVendorChecks(vendorId: string, paymentId: string) {
  const vendor = await prisma.vendor.findUnique({ where: { id: vendorId } });
  if (!vendor) return;

  const now = new Date();
  const threeDaysAgo = new Date(now.getTime() - 3 * 24 * 60 * 60 * 1000);
  const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

  const [bankChanges, addressChanges] = await Promise.all([
    prisma.vendorChangeLog.findMany({
      where: {
        vendorId,
        fieldName: { in: ["bankAccountNumber", "iban", "swiftCode"] },
        changedAt: { gte: sevenDaysAgo },
      },
      orderBy: { changedAt: "desc" },
    }),
    prisma.vendorChangeLog.findMany({
      where: {
        vendorId,
        fieldName: { in: ["addressLine", "city", "country"] },
        changedAt: { gte: sevenDaysAgo },
      },
    }),
  ]);

  if (bankChanges.length > 0) {
    const isCritical = bankChanges.some((c) => c.changedAt >= threeDaysAgo);
    await upsertVendorAlert({
      type: "BANK_CHANGE_BEFORE_PAYMENT",
      severity: isCritical ? "CRITICAL" : "HIGH",
      vendorId: vendor.id,
      title: `Bank Account Changed Before Payment — ${vendor.name}`,
      description: `Vendor "${vendor.name}" (${vendor.vendorCode}) had a bank account change within ${isCritical ? "3" : "7"} days of an approved payment. This is a ${isCritical ? "critical" : "high-priority"} fraud indicator.`,
      metadata: {
        paymentId,
        changeCount: bankChanges.length,
        mostRecentChange: bankChanges[0]?.changedAt,
      },
    });
  }

  if (addressChanges.length > 0) {
    await upsertVendorAlert({
      type: "ADDRESS_CHANGE_BEFORE_PAYMENT",
      severity: "MEDIUM",
      vendorId: vendor.id,
      title: `Address Changed Before Payment — ${vendor.name}`,
      description: `Vendor "${vendor.name}" (${vendor.vendorCode}) had an address change within 7 days of an approved payment.`,
      metadata: { paymentId, changeCount: addressChanges.length },
    });
  }
}
