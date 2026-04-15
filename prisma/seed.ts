import "dotenv/config";
import { PrismaClient } from "../lib/generated/prisma/client.js";
import { PrismaNeon } from "@prisma/adapter-neon";

const adapter = new PrismaNeon({ connectionString: process.env.DATABASE_URL! } as any);
const prisma = new PrismaClient({ adapter });

// ── Date helpers ─────────────────────────────────────────────────────────────
const daysAgo   = (n: number) => new Date(Date.now() - n * 86_400_000);
const daysAhead = (n: number) => new Date(Date.now() + n * 86_400_000);

async function main() {
  console.log("🗑️  Clearing all data...");

  // Respect FK order
  await prisma.comment.deleteMany();
  await prisma.evidence.deleteMany();
  await prisma.calibrationRecord.deleteMany();
  await prisma.calibrationAlert.deleteMany();
  await prisma.equipmentChangeLog.deleteMany();
  await prisma.paymentRecord.deleteMany();
  await prisma.invoiceRecord.deleteMany();
  await prisma.vendorChangeLog.deleteMany();
  await prisma.monitoringAlert.deleteMany();
  await prisma.equipment.deleteMany();
  await prisma.vendor.deleteMany();
  await prisma.task.deleteMany();
  await prisma.control.deleteMany();
  await prisma.chatSession.deleteMany();
  await prisma.risk.deleteMany();
  await prisma.user.deleteMany();

  // ── Users ────────────────────────────────────────────────────────────────
  console.log("👤 Creating users...");

  const sarah = await prisma.user.create({ data: {
    name: "Sarah Al-Hammadi", email: "sarah.lee@bloomholding.com",
    role: "BUSINESS_OWNER", department: "Assembly & Production",
    company: "Al Wathba Motors — Bloom Holding", group: "Lucky Motor Corporation", avatar: "SA",
  }});

  const fatima = await prisma.user.create({ data: {
    name: "Fatima Hassan", email: "fatima.hassan@bloomholding.com",
    role: "BUSINESS_OWNER", department: "Quality Control & Inspection",
    company: "Al Wathba Motors — Bloom Holding", group: "Lucky Motor Corporation", avatar: "FH",
  }});

  const youssef = await prisma.user.create({ data: {
    name: "Youssef Al-Zaabi", email: "youssef.alzaabi@bloomholding.com",
    role: "BUSINESS_OWNER", department: "Maintenance & Engineering",
    company: "Al Wathba Motors — Bloom Holding", group: "Lucky Motor Corporation", avatar: "YZ",
  }});

  const ahmed = await prisma.user.create({ data: {
    name: "Ahmed Al-Rashid", email: "ahmed.rashid@bloomholding.com",
    role: "RISK_MANAGER", department: "Risk Management",
    company: "Al Wathba Motors — Bloom Holding", group: "Lucky Motor Corporation", avatar: "AR",
  }});

  const khalid = await prisma.user.create({ data: {
    name: "Khalid Al-Mansoori", email: "khalid.mansoori@bloomholding.com",
    role: "CHIEF_RISK_MANAGER", department: "Enterprise Risk Management",
    company: "Al Wathba Motors — Bloom Holding", group: "Lucky Motor Corporation", avatar: "KM",
  }});

  const hasan = await prisma.user.create({ data: {
    name: "Hasan Tariq Qazi", email: "hasan.qazi@bloomholding.com",
    role: "EXECUTIVE", department: "Executive Board",
    company: "Al Wathba Motors — Bloom Holding", group: "Lucky Motor Corporation", avatar: "HQ",
  }});

  const omar = await prisma.user.create({ data: {
    name: "Omar Khalil", email: "omar.khalil@bloomholding.com",
    role: "ADMIN", department: "Corporate Governance",
    company: "Al Wathba Motors — Bloom Holding", group: "Lucky Motor Corporation", avatar: "OK",
  }});

  // ── Vendors ──────────────────────────────────────────────────────────────
  console.log("🏢 Creating vendors...");

  const vECS = await prisma.vendor.create({ data: {
    vendorCode: "VND-001", name: "Emirates Calibration Services LLC",
    legalName: "Emirates Calibration Services LLC", category: "Calibration Laboratory",
    bankAccountNumber: "AE070331234567890123456", iban: "AE070331234567890123456",
    swiftCode: "NBADAEAAXXX", taxNumber: "TRN-100234567800003",
    addressLine: "Industrial Area 15, Shed 7B", city: "Abu Dhabi", country: "UAE",
    email: "ops@ecs-uae.com", phone: "+971-2-550-1234",
    createdById: sarah.id,
  }});

  const vGulf = await prisma.vendor.create({ data: {
    vendorCode: "VND-002", name: "Gulf Metrology & Testing FZE",
    legalName: "Gulf Metrology & Testing FZE", category: "Metrology Services",
    bankAccountNumber: "AE380260001015434632201", iban: "AE380260001015434632201",
    swiftCode: "EBILAEAD", taxNumber: "TRN-100345678900004",
    addressLine: "JAFZA, Building Q7, Office 204", city: "Dubai", country: "UAE",
    email: "calibrations@gulfmetrology.ae", phone: "+971-4-881-5566",
    createdById: fatima.id,
  }});

  const vAlGhaith = await prisma.vendor.create({ data: {
    vendorCode: "VND-003", name: "Al Ghaith Technical Services",
    legalName: "Al Ghaith Technical Services LLC", category: "Advanced Metrology & CMM",
    bankAccountNumber: "AE760260001236584129002", iban: "AE760260001236584129002",
    swiftCode: "EBILAEAD", taxNumber: "TRN-100456789000005",
    addressLine: "Mussafah Industrial, Street 12", city: "Abu Dhabi", country: "UAE",
    // Intentionally same phone as Gulf Metrology → triggers DUPLICATE_VENDOR_PHONE alert
    email: "info@alghaith-tech.ae", phone: "+971-4-881-5566",
    createdById: fatima.id,
  }});

  // VND-004 created by Youssef — will be used for SoD violation demo
  const vAutoTech = await prisma.vendor.create({ data: {
    vendorCode: "VND-004", name: "AutoTech Calibration Arabia",
    legalName: "AutoTech Calibration Arabia FZC", category: "Automotive Calibration",
    bankAccountNumber: "AE190330000011223344556", iban: "AE190330000011223344556",
    swiftCode: "ARABAEAA", taxNumber: "TRN-100567890100006",
    addressLine: "Sharjah Airport Free Zone, Unit 18", city: "Sharjah", country: "UAE",
    email: "service@autotechcal.ae", phone: "+971-6-557-8899",
    createdById: youssef.id,  // ← Youssef creates this vendor (SoD setup)
  }});

  // ── Equipment ────────────────────────────────────────────────────────────
  console.log("🔧 Creating equipment...");

  // EQP-001 — OVERDUE (90-day cycle, last calibrated 121 days ago)
  const eqp1 = await prisma.equipment.create({ data: {
    equipmentCode: "EQP-001", name: "Torque Wrench Calibration Bench",
    location: "Assembly Hall A — Station 3", department: "Assembly & Production",
    category: "Torque Measurement", manufacturer: "Norbar Torque Tools", model: "TruTorque Pro 6000",
    serialNumber: "NTT-2023-00412", oemStandard: "ISO 6789-1:2017",
    calibrationRequired: true, isNonTemporal: false, calibrationFrequencyDays: 90,
    recalibrationPrice: 3500, vendorId: vECS.id, responsibleUserId: sarah.id,
    lastCalibrationDate: daysAgo(121), nextCalibrationDueDate: daysAgo(31),
    createdAt: daysAgo(400),
  }});

  // EQP-002 — COMPLIANT (180-day cycle)
  const eqp2 = await prisma.equipment.create({ data: {
    equipmentCode: "EQP-002", name: "Coordinate Measuring Machine CMM-450",
    location: "Quality Lab 1 — Bay 2", department: "Quality Control & Inspection",
    category: "Dimensional Measurement", manufacturer: "Hexagon Manufacturing",
    model: "Global S 9.20.8", serialNumber: "HEX-20240087",
    oemStandard: "ISO 10360-2:2009",
    calibrationRequired: true, isNonTemporal: false, calibrationFrequencyDays: 180,
    recalibrationPrice: 12000, vendorId: vAlGhaith.id, responsibleUserId: fatima.id,
    lastCalibrationDate: daysAgo(74), nextCalibrationDueDate: daysAhead(106),
    createdAt: daysAgo(500),
  }});

  // EQP-003 — DUE_SOON (365-day cycle, due in 4 days)
  const eqp3 = await prisma.equipment.create({ data: {
    equipmentCode: "EQP-003", name: "Paint Thickness Gauge — Body Shop",
    location: "Body Shop — Painting Line 2", department: "Assembly & Production",
    category: "Coating Thickness", manufacturer: "Elcometer", model: "456B FNFS",
    serialNumber: "ELC-2023-7814", oemStandard: "ISO 2808:2019",
    calibrationRequired: true, isNonTemporal: false, calibrationFrequencyDays: 365,
    recalibrationPrice: 1200, vendorId: vECS.id, responsibleUserId: sarah.id,
    lastCalibrationDate: daysAgo(361), nextCalibrationDueDate: daysAhead(4),
    createdAt: daysAgo(730),
  }});

  // EQP-004 — COMPLIANT (180-day cycle) — linked to AutoTech (Youssef's vendor)
  const eqp4 = await prisma.equipment.create({ data: {
    equipmentCode: "EQP-004", name: "Engine Dynamometer Test Stand",
    location: "Engine Test Cell — Bay 1", department: "Maintenance & Engineering",
    category: "Power & Torque Testing", manufacturer: "AVL List GmbH",
    model: "APA 100", serialNumber: "AVL-20230055", oemStandard: "ISO 1585:1992",
    calibrationRequired: true, isNonTemporal: false, calibrationFrequencyDays: 180,
    recalibrationPrice: 25000, vendorId: vAutoTech.id, responsibleUserId: youssef.id,
    lastCalibrationDate: daysAgo(85), nextCalibrationDueDate: daysAhead(95),
    createdAt: daysAgo(600),
  }});

  // EQP-005 — NEVER_CALIBRATED (just registered)
  const eqp5 = await prisma.equipment.create({ data: {
    equipmentCode: "EQP-005", name: "Wheel Alignment & Balancing Machine",
    location: "Final Assembly Line — Station 18", department: "Assembly & Production",
    category: "Wheel & Chassis Alignment", manufacturer: "Hunter Engineering",
    model: "WA380 Pro", serialNumber: "HEG-20250033",
    calibrationRequired: true, isNonTemporal: false, calibrationFrequencyDays: 90,
    recalibrationPrice: 8500, vendorId: vAutoTech.id, responsibleUserId: sarah.id,
    createdAt: daysAgo(5),
  }});

  // EQP-006 — NON_TEMPORAL (cycle-based: 500 cycles)
  const eqp6 = await prisma.equipment.create({ data: {
    equipmentCode: "EQP-006", name: "High-Pressure Hydraulic Test Rig",
    location: "Maintenance Workshop — Bay 4", department: "Maintenance & Engineering",
    category: "Hydraulic Pressure", manufacturer: "Parker Hannifin", model: "SCP-400",
    serialNumber: "PHF-2022-0198", oemStandard: "ISO 4413:2010",
    calibrationRequired: true, isNonTemporal: true,
    cyclesBeforeCalibration: 500,
    conditionTrigger: "After every 500 pressure cycles or following any pressure spike event exceeding 450 bar",
    recalibrationPrice: 6000, vendorId: vGulf.id, responsibleUserId: youssef.id,
    createdAt: daysAgo(800),
  }});

  // EQP-007 — COMPLIANT (365-day cycle)
  const eqp7 = await prisma.equipment.create({ data: {
    equipmentCode: "EQP-007", name: "Ultrasonic Weld Inspection Probe",
    location: "Body Shop — Weld Quality Bay", department: "Quality Control & Inspection",
    category: "Non-Destructive Testing", manufacturer: "Olympus NDT",
    model: "EPOCH 650", serialNumber: "OLY-20230892", oemStandard: "ISO 17640:2018",
    calibrationRequired: true, isNonTemporal: false, calibrationFrequencyDays: 365,
    recalibrationPrice: 4500, vendorId: vGulf.id, responsibleUserId: fatima.id,
    lastCalibrationDate: daysAgo(90), nextCalibrationDueDate: daysAhead(275),
    createdAt: daysAgo(450),
  }});

  // EQP-008 — OVERDUE (90-day cycle, 46 days overdue)
  const eqp8 = await prisma.equipment.create({ data: {
    equipmentCode: "EQP-008", name: "Paint Oven Temperature Calibrator",
    location: "Paint Shop — Oven Line 1", department: "Quality Control & Inspection",
    category: "Temperature Measurement", manufacturer: "Fluke Corporation",
    model: "1586A Super-DAQ", serialNumber: "FLK-20240187", oemStandard: "IEC 60751:2022",
    calibrationRequired: true, isNonTemporal: false, calibrationFrequencyDays: 90,
    recalibrationPrice: 2800, vendorId: vECS.id, responsibleUserId: fatima.id,
    lastCalibrationDate: daysAgo(136), nextCalibrationDueDate: daysAgo(46),
    createdAt: daysAgo(500),
  }});

  // EQP-009 — NON_TEMPORAL (condition-based)
  const eqp9 = await prisma.equipment.create({ data: {
    equipmentCode: "EQP-009", name: "Laser Tracker Dimensional System",
    location: "Quality Lab 2 — Metrology Room", department: "Quality Control & Inspection",
    category: "Large-Scale Metrology", manufacturer: "Leica Geosystems",
    model: "AT960-MR", serialNumber: "LEI-20230066", oemStandard: "VDI/VDE 2617-10",
    calibrationRequired: true, isNonTemporal: true,
    conditionTrigger: "Recalibrate after any physical relocation, following a collision event, or when measurement deviations exceed 0.05 mm on reference artefacts",
    recalibrationPrice: 18000, vendorId: vAlGhaith.id, responsibleUserId: fatima.id,
    createdAt: daysAgo(700),
  }});

  // EQP-010 — COMPLIANT (180-day cycle)
  const eqp10 = await prisma.equipment.create({ data: {
    equipmentCode: "EQP-010", name: "Brake Test Dynamometer",
    location: "Final QC — Roller Brake Tester Bay", department: "Assembly & Production",
    category: "Brake Performance Testing", manufacturer: "MAHA Maschinenbau",
    model: "MBT 2200", serialNumber: "MAH-20230041", oemStandard: "ISO 21069-1:2016",
    calibrationRequired: true, isNonTemporal: false, calibrationFrequencyDays: 180,
    recalibrationPrice: 9500, vendorId: vAutoTech.id, responsibleUserId: sarah.id,
    lastCalibrationDate: daysAgo(45), nextCalibrationDueDate: daysAhead(135),
    createdAt: daysAgo(550),
  }});

  // ── Equipment change logs ────────────────────────────────────────────────
  console.log("📝 Creating change logs...");

  // EQP-001: price was changed from 3000 to 3500 by Sarah, then vendor initially set
  await prisma.equipmentChangeLog.createMany({ data: [
    {
      equipmentId: eqp1.id, changedById: sarah.id, changedAt: daysAgo(380),
      fieldName: "vendorId", oldValue: null, newValue: vECS.id,
    },
    {
      equipmentId: eqp1.id, changedById: sarah.id, changedAt: daysAgo(200),
      fieldName: "recalibrationPrice", oldValue: "3000", newValue: "3500",
    },
  ]});

  // EQP-004: price changed by Youssef, then frequency changed → alert
  await prisma.equipmentChangeLog.createMany({ data: [
    {
      equipmentId: eqp4.id, changedById: youssef.id, changedAt: daysAgo(300),
      fieldName: "vendorId", oldValue: null, newValue: vAutoTech.id,
    },
    {
      equipmentId: eqp4.id, changedById: youssef.id, changedAt: daysAgo(100),
      fieldName: "recalibrationPrice", oldValue: "22000", newValue: "25000",
    },
    {
      equipmentId: eqp4.id, changedById: youssef.id, changedAt: daysAgo(100),
      fieldName: "calibrationFrequencyDays", oldValue: "365", newValue: "180",
    },
  ]});

  // EQP-008: vendor changed from ECS to Gulf then back (suspicious)
  await prisma.equipmentChangeLog.createMany({ data: [
    {
      equipmentId: eqp8.id, changedById: fatima.id, changedAt: daysAgo(200),
      fieldName: "vendorId", oldValue: vECS.id, newValue: vGulf.id,
    },
    {
      equipmentId: eqp8.id, changedById: fatima.id, changedAt: daysAgo(150),
      fieldName: "vendorId", oldValue: vGulf.id, newValue: vECS.id,
    },
    {
      equipmentId: eqp8.id, changedById: fatima.id, changedAt: daysAgo(148),
      fieldName: "recalibrationPrice", oldValue: "2500", newValue: "2800",
    },
  ]});

  // ── Calibration Records ──────────────────────────────────────────────────
  console.log("📋 Creating calibration records...");

  // EQP-001: two past records, now overdue again
  const rec1a = await prisma.calibrationRecord.create({ data: {
    recordId: "CAL-001", equipmentId: eqp1.id,
    calibrationDate: daysAgo(301), dueDate: daysAgo(211),
    performedBy: "Emirates Calibration Services LLC", certificateNumber: "ECS-2025-0412",
    result: "PASS", remarks: "All torque points within tolerance. Certificate issued per ISO 6789-1.",
    evidenceFileName: "ECS-Cert-EQP001-2025-A.pdf", createdById: sarah.id,
    createdAt: daysAgo(300),
  }});

  const rec1b = await prisma.calibrationRecord.create({ data: {
    recordId: "CAL-002", equipmentId: eqp1.id,
    calibrationDate: daysAgo(121), dueDate: daysAgo(31),
    performedBy: "Emirates Calibration Services LLC", certificateNumber: "ECS-2025-0891",
    result: "PASS", remarks: "Minor adjustment to 200 Nm range. Passed all verification points.",
    evidenceFileName: "ECS-Cert-EQP001-2025-B.pdf", createdById: sarah.id,
    createdAt: daysAgo(120),
  }});

  // EQP-002: one good record
  const rec2 = await prisma.calibrationRecord.create({ data: {
    recordId: "CAL-003", equipmentId: eqp2.id,
    calibrationDate: daysAgo(74), dueDate: daysAhead(106),
    performedBy: "Al Ghaith Technical Services", certificateNumber: "AGT-2026-CMM-007",
    result: "PASS", remarks: "All axes calibrated. Volumetric accuracy within 2.5 µm specification.",
    evidenceFileName: "AGT-Cert-EQP002-2026.pdf", createdById: fatima.id,
    createdAt: daysAgo(74),
  }});

  // EQP-003: one record (annual, almost due again)
  const rec3 = await prisma.calibrationRecord.create({ data: {
    recordId: "CAL-004", equipmentId: eqp3.id,
    calibrationDate: daysAgo(361), dueDate: daysAhead(4),
    performedBy: "Emirates Calibration Services LLC", certificateNumber: "ECS-2025-PT-022",
    result: "PASS", remarks: "Paint thickness gauge calibrated against traceable reference standards.",
    evidenceFileName: "ECS-Cert-EQP003-2025.pdf", createdById: sarah.id,
    createdAt: daysAgo(361),
  }});

  // EQP-004: two records by Youssef — prices changed before second invoice
  const rec4a = await prisma.calibrationRecord.create({ data: {
    recordId: "CAL-005", equipmentId: eqp4.id,
    calibrationDate: daysAgo(270), dueDate: daysAgo(90),
    performedBy: "AutoTech Calibration Arabia", certificateNumber: "ATC-2025-DYN-003",
    result: "PASS", remarks: "Full dynamometer calibration completed. Power linearity within 0.3%.",
    evidenceFileName: "ATC-Cert-EQP004-2025.pdf", createdById: youssef.id,
    createdAt: daysAgo(270),
  }});

  const rec4b = await prisma.calibrationRecord.create({ data: {
    recordId: "CAL-006", equipmentId: eqp4.id,
    calibrationDate: daysAgo(85), dueDate: daysAhead(95),
    performedBy: "AutoTech Calibration Arabia", certificateNumber: "ATC-2026-DYN-011",
    result: "PASS", remarks: "Post-frequency change recalibration. All parameters nominal.",
    evidenceFileName: "ATC-Cert-EQP004-2026.pdf", createdById: youssef.id,
    createdAt: daysAgo(85),
  }});

  // EQP-007: one record
  const rec7 = await prisma.calibrationRecord.create({ data: {
    recordId: "CAL-007", equipmentId: eqp7.id,
    calibrationDate: daysAgo(90), dueDate: daysAhead(275),
    performedBy: "Gulf Metrology & Testing FZE", certificateNumber: "GMT-2026-NDT-018",
    result: "PASS", remarks: "Ultrasonic sensitivity and resolution calibrated per ISO 17640.",
    evidenceFileName: "GMT-Cert-EQP007-2026.pdf", createdById: fatima.id,
    createdAt: daysAgo(90),
  }});

  // EQP-008: FAIL then PASS — but now overdue again
  const rec8a = await prisma.calibrationRecord.create({ data: {
    recordId: "CAL-008", equipmentId: eqp8.id,
    calibrationDate: daysAgo(180), dueDate: daysAgo(90),
    performedBy: "Emirates Calibration Services LLC", certificateNumber: null,
    result: "FAIL", remarks: "Thermocouple channel 3 out of tolerance by +2.3°C. Recalibration required after sensor replacement.",
    createdById: fatima.id, createdAt: daysAgo(180),
  }});

  const rec8b = await prisma.calibrationRecord.create({ data: {
    recordId: "CAL-009", equipmentId: eqp8.id,
    calibrationDate: daysAgo(136), dueDate: daysAgo(46),
    performedBy: "Emirates Calibration Services LLC", certificateNumber: "ECS-2025-TEMP-041",
    result: "PASS", remarks: "Channel 3 sensor replaced and recalibrated. All 8 channels within ±0.5°C.",
    evidenceFileName: "ECS-Cert-EQP008-2025-B.pdf", createdById: fatima.id,
    createdAt: daysAgo(136),
  }});

  // EQP-010: one record
  const rec10 = await prisma.calibrationRecord.create({ data: {
    recordId: "CAL-010", equipmentId: eqp10.id,
    calibrationDate: daysAgo(45), dueDate: daysAhead(135),
    performedBy: "AutoTech Calibration Arabia", certificateNumber: "ATC-2026-BRK-005",
    result: "PASS", remarks: "All brake channels calibrated. Force transducer linearity within 0.5% FS.",
    evidenceFileName: "ATC-Cert-EQP010-2026.pdf", createdById: sarah.id,
    createdAt: daysAgo(45),
  }});

  // ── Calibration Alerts ───────────────────────────────────────────────────
  console.log("🔔 Creating calibration alerts...");

  await prisma.calibrationAlert.createMany({ data: [
    // EQP-001: OVERDUE 31 days
    {
      alertId: "CALRT-001", equipmentId: eqp1.id,
      alertType: "OVERDUE", severity: "HIGH", status: "OPEN",
      message: "Torque Wrench Calibration Bench (EQP-001) calibration is 31 days overdue. Due date was " + daysAgo(31).toDateString() + ". Immediate recalibration required to maintain ISO 6789-1 compliance.",
      daysOverdue: 31, assignedToId: sarah.id, createdAt: daysAgo(31),
    },
    // EQP-003: DUE SOON (4 days)
    {
      alertId: "CALRT-002", equipmentId: eqp3.id,
      alertType: "UPCOMING_DUE", severity: "LOW", status: "OPEN",
      message: "Paint Thickness Gauge (EQP-003) calibration is due in 4 days (" + daysAhead(4).toDateString() + "). Schedule with Emirates Calibration Services.",
      assignedToId: sarah.id, createdAt: daysAgo(3),
    },
    // EQP-005: NEVER_CALIBRATED (new registration)
    {
      alertId: "CALRT-003", equipmentId: eqp5.id,
      alertType: "CERTIFICATE_MISSING", severity: "MEDIUM", status: "OPEN",
      message: "Wheel Alignment & Balancing Machine (EQP-005) has been registered but has no calibration record. Initial calibration is required before operational use.",
      assignedToId: sarah.id, createdAt: daysAgo(5),
    },
    // EQP-008: OVERDUE 46 days — CRITICAL
    {
      alertId: "CALRT-004", equipmentId: eqp8.id,
      alertType: "OVERDUE", severity: "HIGH", status: "UNDER_REVIEW",
      message: "Paint Oven Temperature Calibrator (EQP-008) calibration is 46 days overdue. Paint quality compliance cannot be guaranteed. Escalated to Risk Manager.",
      daysOverdue: 46, assignedToId: fatima.id, createdAt: daysAgo(46),
    },
    // EQP-004: frequency change alert
    {
      alertId: "CALRT-005", equipmentId: eqp4.id,
      alertType: "FREQUENCY_CHANGED", severity: "LOW", status: "RESOLVED",
      message: "Calibration frequency for Engine Dynamometer Test Stand changed from 365 days to 180 days by Youssef Al-Zaabi.",
      assignedToId: youssef.id, resolvedAt: daysAgo(95), createdAt: daysAgo(100),
    },
    // EQP-008: FAIL alert
    {
      alertId: "CALRT-006", equipmentId: eqp8.id,
      alertType: "CERTIFICATE_MISSING", severity: "HIGH", status: "RESOLVED",
      message: "Calibration FAILED for Paint Oven Temperature Calibrator (EQP-008) on " + daysAgo(180).toDateString() + ". Channel 3 out of tolerance. Immediate recalibration required after sensor replacement.",
      assignedToId: fatima.id, resolvedAt: daysAgo(136), createdAt: daysAgo(180),
    },
  ]});

  // ── Invoices ─────────────────────────────────────────────────────────────
  console.log("💸 Creating invoices...");

  // INV-0001: Initial registration invoice for EQP-001 (Sarah's note)
  const inv1 = await prisma.invoiceRecord.create({ data: {
    invoiceNumber: "INV-0001", amount: 3500, currency: "AED", status: "PAID",
    note: "Initial calibration service for Torque Wrench Calibration Bench (EQP-001) at Assembly Hall A. Vendor engaged per ISO 6789-1:2017 compliance requirement. Price agreed at AED 3,500 as per vendor quotation dated registration day.",
    isAutoGenerated: false, vendorId: vECS.id, postedById: sarah.id,
    calibrationEquipmentId: eqp1.id, postedAt: daysAgo(400),
  }});

  // INV-0002: Second invoice for EQP-001 (scheduled calibration — system auto)
  const inv2 = await prisma.invoiceRecord.create({ data: {
    invoiceNumber: "INV-0002", amount: 3500, currency: "AED", status: "PAID",
    note: "Auto-generated invoice for overdue calibration of Torque Wrench Calibration Bench (EQP-001). Due date was " + daysAgo(211).toDateString() + ".",
    isAutoGenerated: true, vendorId: vECS.id, postedById: null,
    calibrationEquipmentId: eqp1.id, postedAt: daysAgo(210),
  }});

  // INV-0003: EQP-001 now overdue again — system invoice
  const inv3 = await prisma.invoiceRecord.create({ data: {
    invoiceNumber: "INV-0003", amount: 3500, currency: "AED", status: "POSTED",
    note: "Auto-generated invoice for overdue calibration of Torque Wrench Calibration Bench (EQP-001). Due date was " + daysAgo(31).toDateString() + ".",
    isAutoGenerated: true, vendorId: vECS.id, postedById: null,
    calibrationEquipmentId: eqp1.id, postedAt: daysAgo(28),
  }});

  // INV-0004: EQP-002 initial invoice (Fatima)
  const inv4 = await prisma.invoiceRecord.create({ data: {
    invoiceNumber: "INV-0004", amount: 12000, currency: "AED", status: "PAID",
    note: "Initial calibration invoice for CMM-450 (EQP-002). Al Ghaith Technical Services engaged for full volumetric accuracy calibration per ISO 10360-2:2009. Amount reflects complexity of large-scale CMM calibration.",
    isAutoGenerated: false, vendorId: vAlGhaith.id, postedById: fatima.id,
    calibrationEquipmentId: eqp2.id, postedAt: daysAgo(500),
  }});

  // INV-0005: EQP-002 second calibration
  const inv5 = await prisma.invoiceRecord.create({ data: {
    invoiceNumber: "INV-0005", amount: 12000, currency: "AED", status: "POSTED",
    note: "Auto-generated invoice for upcoming calibration of Coordinate Measuring Machine CMM-450 (EQP-002). Due date: " + daysAhead(106).toDateString() + ".",
    isAutoGenerated: true, vendorId: vAlGhaith.id, postedById: null,
    calibrationEquipmentId: eqp2.id, postedAt: daysAgo(74),
  }});

  // INV-0006: EQP-003 initial
  const inv6 = await prisma.invoiceRecord.create({ data: {
    invoiceNumber: "INV-0006", amount: 1200, currency: "AED", status: "PAID",
    note: "Initial calibration invoice for Paint Thickness Gauge (EQP-003) at Body Shop Painting Line 2. Annual calibration requirement per ISO 2808:2019. ECS to issue traceable certificate.",
    isAutoGenerated: false, vendorId: vECS.id, postedById: sarah.id,
    calibrationEquipmentId: eqp3.id, postedAt: daysAgo(730),
  }});

  // INV-0007: EQP-003 due soon — auto
  const inv7 = await prisma.invoiceRecord.create({ data: {
    invoiceNumber: "INV-0007", amount: 1200, currency: "AED", status: "POSTED",
    note: "Auto-generated invoice for upcoming calibration of Paint Thickness Gauge — Body Shop (EQP-003). Due date: " + daysAhead(4).toDateString() + ".",
    isAutoGenerated: true, vendorId: vECS.id, postedById: null,
    calibrationEquipmentId: eqp3.id, postedAt: daysAgo(3),
  }});

  // INV-0008: EQP-004 first calibration invoice (Youssef — posted by Youssef)
  const inv8 = await prisma.invoiceRecord.create({ data: {
    invoiceNumber: "INV-0008", amount: 22000, currency: "AED", status: "PAID",
    note: "Initial calibration invoice for Engine Dynamometer Test Stand (EQP-004). AutoTech Calibration Arabia engaged for full power linearity and torque calibration. Price AED 22,000 per quotation QT-ATC-2024-0055.",
    isAutoGenerated: false, vendorId: vAutoTech.id, postedById: youssef.id,  // ← Youssef posts invoice for his own vendor (SoD)
    calibrationEquipmentId: eqp4.id, postedAt: daysAgo(600),
  }});

  // INV-0009: EQP-004 second invoice after frequency change (amount now 25000)
  const inv9 = await prisma.invoiceRecord.create({ data: {
    invoiceNumber: "INV-0009", amount: 25000, currency: "AED", status: "POSTED",
    note: "Auto-generated invoice for upcoming calibration of Engine Dynamometer Test Stand (EQP-004). Due date: " + daysAhead(95).toDateString() + ".",
    isAutoGenerated: true, vendorId: vAutoTech.id, postedById: null,
    calibrationEquipmentId: eqp4.id, postedAt: daysAgo(85),
  }});

  // INV-0010: EQP-005 initial (new registration)
  const inv10 = await prisma.invoiceRecord.create({ data: {
    invoiceNumber: "INV-0010", amount: 8500, currency: "AED", status: "POSTED",
    note: "Initial calibration invoice for Wheel Alignment & Balancing Machine (EQP-005), newly registered. AutoTech Calibration Arabia to perform initial alignment verification and calibration before first operational use. Required per Final Assembly SOP-FA-018.",
    isAutoGenerated: false, vendorId: vAutoTech.id, postedById: sarah.id,
    calibrationEquipmentId: eqp5.id, postedAt: daysAgo(5),
  }});

  // INV-0011: EQP-006 non-temporal initial
  const inv11 = await prisma.invoiceRecord.create({ data: {
    invoiceNumber: "INV-0011", amount: 6000, currency: "AED", status: "PAID",
    note: "Initial calibration invoice for High-Pressure Hydraulic Test Rig (EQP-006). Non-temporal equipment — Gulf Metrology to certify baseline pressure accuracy. Calibration triggered by initial commissioning.",
    isAutoGenerated: false, vendorId: vGulf.id, postedById: youssef.id,
    calibrationEquipmentId: eqp6.id, postedAt: daysAgo(800),
  }});

  // INV-0012: EQP-007 initial
  const inv12 = await prisma.invoiceRecord.create({ data: {
    invoiceNumber: "INV-0012", amount: 4500, currency: "AED", status: "PAID",
    note: "Initial calibration invoice for Ultrasonic Weld Inspection Probe (EQP-007). Gulf Metrology to calibrate sensitivity per ISO 17640:2018. Essential for body-in-white weld quality assurance.",
    isAutoGenerated: false, vendorId: vGulf.id, postedById: fatima.id,
    calibrationEquipmentId: eqp7.id, postedAt: daysAgo(450),
  }});

  // INV-0013: EQP-007 annual renewal (auto)
  const inv13 = await prisma.invoiceRecord.create({ data: {
    invoiceNumber: "INV-0013", amount: 4500, currency: "AED", status: "POSTED",
    note: "Auto-generated invoice for upcoming calibration of Ultrasonic Weld Inspection Probe (EQP-007). Due date: " + daysAhead(275).toDateString() + ".",
    isAutoGenerated: true, vendorId: vGulf.id, postedById: null,
    calibrationEquipmentId: eqp7.id, postedAt: daysAgo(90),
  }});

  // INV-0014: EQP-008 initial
  const inv14 = await prisma.invoiceRecord.create({ data: {
    invoiceNumber: "INV-0014", amount: 2500, currency: "AED", status: "PAID",
    note: "Initial calibration invoice for Paint Oven Temperature Calibrator (EQP-008). ECS to calibrate all 8 thermocouple channels per IEC 60751:2022. Required for paint shop ISO certification.",
    isAutoGenerated: false, vendorId: vECS.id, postedById: fatima.id,
    calibrationEquipmentId: eqp8.id, postedAt: daysAgo(500),
  }});

  // INV-0015: EQP-008 FAIL recalibration — posted by Fatima (manual)
  const inv15 = await prisma.invoiceRecord.create({ data: {
    invoiceNumber: "INV-0015", amount: 2800, currency: "AED", status: "PAID",
    note: "Emergency recalibration invoice for Paint Oven Temperature Calibrator (EQP-008) following FAIL result on CAL-008. Channel 3 sensor replacement and full recalibration required. Price increased by AED 300 to cover sensor replacement cost.",
    isAutoGenerated: false, vendorId: vECS.id, postedById: fatima.id,
    calibrationEquipmentId: eqp8.id, postedAt: daysAgo(136),
  }});

  // INV-0016: EQP-008 now overdue (auto)
  const inv16 = await prisma.invoiceRecord.create({ data: {
    invoiceNumber: "INV-0016", amount: 2800, currency: "AED", status: "POSTED",
    note: "Auto-generated invoice for overdue calibration of Paint Oven Temperature Calibrator (EQP-008). Due date was " + daysAgo(46).toDateString() + ".",
    isAutoGenerated: true, vendorId: vECS.id, postedById: null,
    calibrationEquipmentId: eqp8.id, postedAt: daysAgo(44),
  }});

  // INV-0017: EQP-009 initial (non-temporal)
  const inv17 = await prisma.invoiceRecord.create({ data: {
    invoiceNumber: "INV-0017", amount: 18000, currency: "AED", status: "PAID",
    note: "Initial calibration invoice for Laser Tracker Dimensional System (EQP-009). Al Ghaith Technical Services to perform baseline volumetric accuracy certification per VDI/VDE 2617-10. High-value instrument — calibration requires on-site specialist from Leica Geosystems.",
    isAutoGenerated: false, vendorId: vAlGhaith.id, postedById: fatima.id,
    calibrationEquipmentId: eqp9.id, postedAt: daysAgo(700),
  }});

  // INV-0018: EQP-010 initial (Sarah posted for AutoTech vendor)
  const inv18 = await prisma.invoiceRecord.create({ data: {
    invoiceNumber: "INV-0018", amount: 9500, currency: "AED", status: "PAID",
    note: "Initial calibration invoice for Brake Test Dynamometer (EQP-010). AutoTech Calibration Arabia to calibrate force transducers and speed sensors per ISO 21069-1:2016. Final assembly line cannot operate without valid calibration certificate.",
    isAutoGenerated: false, vendorId: vAutoTech.id, postedById: sarah.id,
    calibrationEquipmentId: eqp10.id, postedAt: daysAgo(550),
  }});

  // INV-0019: EQP-010 renewal (auto)
  const inv19 = await prisma.invoiceRecord.create({ data: {
    invoiceNumber: "INV-0019", amount: 9500, currency: "AED", status: "POSTED",
    note: "Auto-generated invoice for upcoming calibration of Brake Test Dynamometer (EQP-010). Due date: " + daysAhead(135).toDateString() + ".",
    isAutoGenerated: true, vendorId: vAutoTech.id, postedById: null,
    calibrationEquipmentId: eqp10.id, postedAt: daysAgo(45),
  }});

  // ── Payments ─────────────────────────────────────────────────────────────
  console.log("💳 Creating payments...");

  // PAY-0001: EQP-001 first invoice — paid by Ahmed (Risk Manager, clean SoD)
  const pay1 = await prisma.paymentRecord.create({ data: {
    paymentNumber: "PAY-0001", amount: 3500, currency: "AED", status: "APPROVED",
    invoiceId: inv1.id, approvedById: ahmed.id, approvedAt: daysAgo(398),
  }});

  // PAY-0002: EQP-001 second invoice — paid by Khalid (CRM, clean SoD)
  const pay2 = await prisma.paymentRecord.create({ data: {
    paymentNumber: "PAY-0002", amount: 3500, currency: "AED", status: "APPROVED",
    invoiceId: inv2.id, approvedById: khalid.id, approvedAt: daysAgo(208),
  }});

  // PAY-0003: EQP-002 initial invoice — paid by Ahmed
  const pay3 = await prisma.paymentRecord.create({ data: {
    paymentNumber: "PAY-0003", amount: 12000, currency: "AED", status: "APPROVED",
    invoiceId: inv4.id, approvedById: ahmed.id, approvedAt: daysAgo(497),
  }});

  // PAY-0004: EQP-003 initial invoice — paid by Khalid
  const pay4 = await prisma.paymentRecord.create({ data: {
    paymentNumber: "PAY-0004", amount: 1200, currency: "AED", status: "APPROVED",
    invoiceId: inv6.id, approvedById: khalid.id, approvedAt: daysAgo(728),
  }});

  // PAY-0005: EQP-004 FIRST invoice — approved by YOUSSEF himself!
  //           Youssef created VND-004, posted INV-0008, and approves own payment → FULL_CHAIN_VIOLATION
  const pay5 = await prisma.paymentRecord.create({ data: {
    paymentNumber: "PAY-0005", amount: 22000, currency: "AED", status: "APPROVED",
    invoiceId: inv8.id, approvedById: youssef.id, approvedAt: daysAgo(598),
  }});

  // PAY-0006: EQP-006 initial — paid by Ahmed
  const pay6 = await prisma.paymentRecord.create({ data: {
    paymentNumber: "PAY-0006", amount: 6000, currency: "AED", status: "APPROVED",
    invoiceId: inv11.id, approvedById: ahmed.id, approvedAt: daysAgo(798),
  }});

  // PAY-0007: EQP-007 initial — paid by Khalid
  const pay7 = await prisma.paymentRecord.create({ data: {
    paymentNumber: "PAY-0007", amount: 4500, currency: "AED", status: "APPROVED",
    invoiceId: inv12.id, approvedById: khalid.id, approvedAt: daysAgo(448),
  }});

  // PAY-0008: EQP-008 initial — paid by Ahmed
  const pay8 = await prisma.paymentRecord.create({ data: {
    paymentNumber: "PAY-0008", amount: 2500, currency: "AED", status: "APPROVED",
    invoiceId: inv14.id, approvedById: ahmed.id, approvedAt: daysAgo(498),
  }});

  // PAY-0009: EQP-008 FAIL recalibration — Fatima posted, Fatima approves (POSTER_APPROVED_PAYMENT)
  const pay9 = await prisma.paymentRecord.create({ data: {
    paymentNumber: "PAY-0009", amount: 2800, currency: "AED", status: "APPROVED",
    invoiceId: inv15.id, approvedById: fatima.id, approvedAt: daysAgo(134),
  }});

  // PAY-0010: EQP-009 initial — paid by Ahmed
  const pay10 = await prisma.paymentRecord.create({ data: {
    paymentNumber: "PAY-0010", amount: 18000, currency: "AED", status: "APPROVED",
    invoiceId: inv17.id, approvedById: ahmed.id, approvedAt: daysAgo(698),
  }});

  // PAY-0011: EQP-010 initial — paid by Khalid
  const pay11 = await prisma.paymentRecord.create({ data: {
    paymentNumber: "PAY-0011", amount: 9500, currency: "AED", status: "APPROVED",
    invoiceId: inv18.id, approvedById: khalid.id, approvedAt: daysAgo(548),
  }});

  // Update invoice statuses to PAID
  await prisma.invoiceRecord.updateMany({
    where: { id: { in: [inv1.id, inv2.id, inv4.id, inv6.id, inv8.id, inv11.id, inv12.id, inv14.id, inv15.id, inv17.id, inv18.id] } },
    data: { status: "PAID" },
  });

  // ── Monitoring Alerts (SoD + Vendor) ────────────────────────────────────
  console.log("🚨 Creating monitoring alerts...");

  // FULL CHAIN VIOLATION: Youssef created VND-004, posted INV-0008, approved PAY-0005
  await prisma.monitoringAlert.create({ data: {
    alertId: "MON-001",
    type: "FULL_CHAIN_VIOLATION",
    title: "Full Payment Chain Controlled by Single User",
    description: "Youssef Al-Zaabi created vendor AutoTech Calibration Arabia (VND-004), posted invoice INV-0008 (AED 22,000), AND approved payment PAY-0005 — the same person controlled the entire payment chain for a single transaction.",
    severity: "CRITICAL", status: "OPEN", entityType: "PAYMENT", entityRef: pay5.id,
    metadata: {
      paymentNumber: "PAY-0005", amount: 22000, invoiceNumber: "INV-0008",
      vendorCode: "VND-004", vendorName: "AutoTech Calibration Arabia",
      creatorName: "Youssef Al-Zaabi", posterName: "Youssef Al-Zaabi", approverName: "Youssef Al-Zaabi",
    },
    vendorId: vAutoTech.id, createdAt: daysAgo(598),
  }});

  // POSTER_APPROVED_PAYMENT: Fatima posted INV-0015 and approved PAY-0009
  await prisma.monitoringAlert.create({ data: {
    alertId: "MON-002",
    type: "POSTER_APPROVED_PAYMENT",
    title: "Invoice Poster Approved Own Payment",
    description: "Fatima Hassan posted invoice INV-0015 (AED 2,800) to Emirates Calibration Services and then approved payment PAY-0009 for the same invoice. This violates segregation of duties controls.",
    severity: "HIGH", status: "UNDER_REVIEW", entityType: "PAYMENT", entityRef: pay9.id,
    metadata: {
      paymentNumber: "PAY-0009", amount: 2800, invoiceNumber: "INV-0015",
      vendorCode: "VND-001", vendorName: "Emirates Calibration Services LLC",
      posterName: "Fatima Hassan", approverName: "Fatima Hassan",
    },
    vendorId: vECS.id, createdAt: daysAgo(134),
  }});

  // DUPLICATE_VENDOR_PHONE: Gulf Metrology and Al Ghaith share same phone
  await prisma.monitoringAlert.create({ data: {
    alertId: "VMN-001",
    type: "DUPLICATE_VENDOR_PHONE",
    title: "Duplicate Phone Number Across Two Vendors",
    description: "Vendor 'Gulf Metrology & Testing FZE' (VND-002) and vendor 'Al Ghaith Technical Services' (VND-003) share the same phone number (+971-4-881-5566). This may indicate related parties or a shell company arrangement.",
    severity: "HIGH", status: "OPEN", entityType: "VENDOR", entityRef: vAlGhaith.id,
    metadata: { phone: "+971-4-881-5566", vendor1: "VND-002", vendor2: "VND-003" },
    vendorId: vAlGhaith.id, linkedVendorId: vGulf.id, createdAt: daysAgo(10),
  }});

  // FREQUENT_VENDOR_CHANGES: EQP-008 vendor changed twice in short period
  await prisma.monitoringAlert.create({ data: {
    alertId: "VMN-002",
    type: "FREQUENT_VENDOR_CHANGES",
    title: "Suspicious Vendor Changes on Equipment Record",
    description: "Equipment EQP-008 (Paint Oven Temperature Calibrator) had its vendor field changed twice within 50 days (VND-001 → VND-002 → VND-001) by Fatima Hassan. Frequent vendor switching combined with a price increase may indicate procurement manipulation.",
    severity: "HIGH", status: "OPEN", entityType: "VENDOR", entityRef: vECS.id,
    metadata: { equipment: "EQP-008", changesIn30Days: 3, fieldsChanged: "vendorId, recalibrationPrice" },
    vendorId: vECS.id, createdAt: daysAgo(148),
  }});

  // ── Risks ────────────────────────────────────────────────────────────────
  console.log("⚠️  Creating risks...");

  const risk1 = await prisma.risk.create({ data: {
    riskId: "AWM-OPS-001",
    title: "Production Line Stoppage Due to Uncalibrated Equipment",
    description: "Risk that critical production equipment (torque wrenches, alignment machines) remains uncalibrated beyond tolerance, leading to defective vehicle assemblies, production halt, and potential ISO/TS 16949 audit failure.",
    category: "OPERATIONAL", subcategoryL2: "Manufacturing Operations", subcategoryL3: "Quality Assurance",
    department: "Assembly & Production", process: "Production Equipment Maintenance",
    likelihood: 4, impact: 5, inherentScore: 20, riskLevel: "CRITICAL",
    fraudRisk: false,
    strategicObjective: "Achieve 50,000 unit annual production target with zero quality escapes",
    status: "VALIDATED", reportedById: sarah.id, assignedToId: ahmed.id,
  }});

  const risk2 = await prisma.risk.create({ data: {
    riskId: "AWM-QC-002",
    title: "Quality Defect Escape to End Customer",
    description: "Risk that calibration failure of CMM or weld inspection equipment allows dimensional or structural defects to escape quality control, reaching the final customer and triggering recalls, warranty claims, and reputational damage.",
    category: "OPERATIONAL", subcategoryL2: "Quality Control", subcategoryL3: "Defect Detection",
    department: "Quality Control & Inspection", process: "Final Vehicle Inspection",
    likelihood: 3, impact: 5, inherentScore: 15, riskLevel: "HIGH",
    fraudRisk: false, status: "IN_REVIEW",
    reportedById: fatima.id, assignedToId: ahmed.id,
  }});

  const risk3 = await prisma.risk.create({ data: {
    riskId: "AWM-FIN-003",
    title: "Calibration Vendor Payment Fraud",
    description: "Risk of fictitious or inflated calibration service invoices being created and approved by the same personnel, exploiting weak segregation of duties. Supported by detected SoD violation in PAY-0005 (AED 22,000 to AutoTech Calibration Arabia).",
    category: "FINANCIAL", subcategoryL2: "Procurement Fraud", subcategoryL3: "Billing Schemes",
    department: "Maintenance & Engineering", process: "Calibration Procurement",
    likelihood: 4, impact: 4, inherentScore: 16, riskLevel: "HIGH",
    fraudRisk: true, fraudCategory1: "Asset Misappropriation", fraudCategory2: "Billing Schemes",
    fraudDescription: "Vendor created, invoice posted, and payment approved by same user (Youssef Al-Zaabi) for AutoTech Calibration Arabia (VND-004). Total exposure AED 22,000.",
    status: "SUBMITTED", reportedById: ahmed.id, assignedToId: khalid.id,
  }});

  const risk4 = await prisma.risk.create({ data: {
    riskId: "AWM-COMP-004",
    title: "ESMA Automotive Standards Non-Compliance",
    description: "Risk of non-compliance with Emirates Authority for Standardization and Metrology (ESMA) requirements for calibration traceability on safety-critical equipment (brakes, steering, emissions). Potential factory closure order.",
    category: "COMPLIANCE", subcategoryL2: "Regulatory Compliance", subcategoryL3: "ESMA / UAE Standards",
    department: "Quality Control & Inspection", process: "Regulatory Reporting",
    likelihood: 3, impact: 5, inherentScore: 15, riskLevel: "HIGH",
    fraudRisk: false, status: "VALIDATED",
    reportedById: fatima.id, assignedToId: ahmed.id,
  }});

  const risk5 = await prisma.risk.create({ data: {
    riskId: "AWM-HSE-005",
    title: "Worker Safety Incident from Faulty Test Equipment",
    description: "Risk that uncalibrated hydraulic test rigs or brake dynamometers produce inaccurate readings, leading to unsafe vehicles entering service, worker injuries during testing, or failure to detect brake defects before road testing.",
    category: "OPERATIONAL", subcategoryL2: "Health Safety Environment", subcategoryL3: "Equipment Safety",
    department: "Maintenance & Engineering", process: "Equipment Safety Management",
    likelihood: 2, impact: 5, inherentScore: 10, riskLevel: "MEDIUM",
    fraudRisk: false, status: "VALIDATED",
    reportedById: youssef.id, assignedToId: ahmed.id,
  }});

  const risk6 = await prisma.risk.create({ data: {
    riskId: "AWM-IT-006",
    title: "OT / IT Convergence Cybersecurity Risk",
    description: "Risk that networked calibration equipment and quality management systems (QMS) are exposed to cyber threats due to inadequate OT/IT security controls, leading to data manipulation, calibration record tampering, or production disruption.",
    category: "IT_CYBER", subcategoryL2: "OT Security", subcategoryL3: "Industrial Control Systems",
    department: "Quality Control & Inspection", process: "IT/OT Security Governance",
    likelihood: 3, impact: 4, inherentScore: 12, riskLevel: "HIGH",
    fraudRisk: false, status: "IN_REVIEW",
    reportedById: fatima.id, assignedToId: ahmed.id,
  }});

  const risk7 = await prisma.risk.create({ data: {
    riskId: "AWM-SUP-007",
    title: "Single-Source Supplier Dependency for Critical Calibration",
    description: "Risk that over-reliance on one or two calibration vendors (ECS, AutoTech) for multiple safety-critical instruments creates supply disruption vulnerability. If a vendor loses ESMA accreditation or faces financial distress, production may halt.",
    category: "STRATEGIC", subcategoryL2: "Supply Chain", subcategoryL3: "Vendor Concentration",
    department: "Assembly & Production", process: "Vendor Management",
    likelihood: 3, impact: 4, inherentScore: 12, riskLevel: "MEDIUM",
    fraudRisk: false, status: "SUBMITTED",
    reportedById: sarah.id, assignedToId: ahmed.id,
  }});

  // ── Controls ─────────────────────────────────────────────────────────────
  console.log("🛡️  Creating controls...");

  const ctl1 = await prisma.control.create({ data: {
    controlId: "CTL-001", description: "Calibration Due-Date Monitoring System",
    type: "DETECTIVE", designRating: 4, effectivenessRating: 3, totalRating: 12,
    adequacy: "Adequate", riskId: risk1.id,
  }});

  const ctl2 = await prisma.control.create({ data: {
    controlId: "CTL-002", description: "ISO/TS 16949 Internal Calibration Audit (Quarterly)",
    type: "DETECTIVE", designRating: 4, effectivenessRating: 4, totalRating: 16,
    adequacy: "Adequate", riskId: risk1.id,
  }});

  const ctl3 = await prisma.control.create({ data: {
    controlId: "CTL-003", description: "Final Vehicle Inspection Gate — Certificate Check",
    type: "PREVENTIVE", designRating: 5, effectivenessRating: 4, totalRating: 20,
    adequacy: "Adequate", riskId: risk2.id,
  }});

  const ctl4 = await prisma.control.create({ data: {
    controlId: "CTL-004", description: "Segregation of Duties — Vendor/Invoice/Payment Roles",
    type: "PREVENTIVE", designRating: 3, effectivenessRating: 1, totalRating: 3,
    adequacy: "Inadequate", riskId: risk3.id,  // Inadequate — SoD breach detected
  }});

  const ctl5 = await prisma.control.create({ data: {
    controlId: "CTL-005", description: "Automated SoD Monitoring & Alert System",
    type: "DETECTIVE", designRating: 5, effectivenessRating: 4, totalRating: 20,
    adequacy: "Adequate", riskId: risk3.id,
  }});

  const ctl6 = await prisma.control.create({ data: {
    controlId: "CTL-006", description: "ESMA Accreditation Verification for Calibration Vendors",
    type: "PREVENTIVE", designRating: 4, effectivenessRating: 3, totalRating: 12,
    adequacy: "Adequate", riskId: risk4.id,
  }});

  const ctl7 = await prisma.control.create({ data: {
    controlId: "CTL-007", description: "Pre-Operational Safety Check for High-Pressure Equipment",
    type: "PREVENTIVE", designRating: 4, effectivenessRating: 4, totalRating: 16,
    adequacy: "Adequate", riskId: risk5.id,
  }});

  const ctl8 = await prisma.control.create({ data: {
    controlId: "CTL-008", description: "OT Network Segmentation & Firewall Policy",
    type: "PREVENTIVE", designRating: 3, effectivenessRating: 2, totalRating: 6,
    adequacy: "Needs Improvement", riskId: risk6.id,
  }});

  const ctl9 = await prisma.control.create({ data: {
    controlId: "CTL-009", description: "Dual-Vendor Policy for Safety-Critical Calibration",
    type: "PREVENTIVE", designRating: 2, effectivenessRating: 1, totalRating: 2,
    adequacy: "Inadequate", riskId: risk7.id,
  }});

  // ── Tasks ────────────────────────────────────────────────────────────────
  console.log("📋 Creating tasks...");

  const task1 = await prisma.task.create({ data: {
    taskId: "TSK-001",
    title: "Schedule Immediate Recalibration — EQP-001 Torque Bench",
    description: "Torque Wrench Calibration Bench (EQP-001) is 31 days overdue. Contact Emirates Calibration Services and schedule emergency calibration. All Assembly Hall A torque operations must be suspended until certificate is renewed.",
    status: "OVERDUE", dueDate: daysAgo(20), isOverdue: true,
    riskId: risk1.id, controlId: ctl1.id, assignedToId: sarah.id, evidenceCount: 0,
  }});

  const task2 = await prisma.task.create({ data: {
    taskId: "TSK-002",
    title: "Investigate SoD Violation — Youssef Al-Zaabi / AutoTech (PAY-0005)",
    description: "Full chain SoD violation detected: Youssef Al-Zaabi created VND-004 (AutoTech Calibration Arabia), posted INV-0008 (AED 22,000), and approved payment PAY-0005. Conduct forensic review of all AutoTech invoices and assess refund/recovery options.",
    status: "IN_PROGRESS", dueDate: daysAhead(7), isOverdue: false,
    riskId: risk3.id, controlId: ctl4.id, assignedToId: ahmed.id, evidenceCount: 1,
  }});

  const task3 = await prisma.task.create({ data: {
    taskId: "TSK-003",
    title: "Book Annual Calibration — EQP-003 Paint Gauge (Due in 4 Days)",
    description: "Paint Thickness Gauge annual calibration window closes in 4 days. Confirm appointment with Emirates Calibration Services for on-site visit. Coordinate with Body Shop Painting Line 2 supervisor for downtime window.",
    status: "IN_PROGRESS", dueDate: daysAhead(2), isOverdue: false,
    riskId: risk1.id, controlId: ctl1.id, assignedToId: sarah.id, evidenceCount: 0,
  }});

  const task4 = await prisma.task.create({ data: {
    taskId: "TSK-004",
    title: "Escalate EQP-008 Overdue — Paint Oven Temperature Calibrator",
    description: "EQP-008 is 46 days overdue with a prior FAIL record. Fatima Hassan has been assigned but no action taken. Paint shop ISO certification is at risk. Escalate to department head and schedule immediate ECS visit.",
    status: "CHANGES_REQUESTED", dueDate: daysAgo(10), isOverdue: true,
    riskId: risk4.id, controlId: ctl6.id, assignedToId: fatima.id, evidenceCount: 0,
  }});

  const task5 = await prisma.task.create({ data: {
    taskId: "TSK-005",
    title: "Review Dual-Vendor Policy — Calibration Procurement",
    description: "Current policy allows single-vendor dependency on ECS (3 instruments) and AutoTech (3 instruments). Draft updated policy requiring minimum 2 ESMA-accredited vendors for each equipment category. Submit for Risk Committee approval.",
    status: "PENDING", dueDate: daysAhead(21), isOverdue: false,
    riskId: risk7.id, controlId: ctl9.id, assignedToId: ahmed.id, evidenceCount: 0,
  }});

  const task6 = await prisma.task.create({ data: {
    taskId: "TSK-006",
    title: "Verify ESMA Accreditation for All Four Calibration Vendors",
    description: "Confirm current ESMA/ILAC accreditation status for ECS, Gulf Metrology, Al Ghaith, and AutoTech. Document certificate numbers, expiry dates, and scope of accreditation. Flag any gaps against our equipment portfolio.",
    status: "SUBMITTED", dueDate: daysAgo(5), isOverdue: false,
    riskId: risk4.id, controlId: ctl6.id, assignedToId: fatima.id, evidenceCount: 3,
  }});

  const task7 = await prisma.task.create({ data: {
    taskId: "TSK-007",
    title: "OT Network Security Assessment — Calibration Systems",
    description: "Commission external penetration test of OT network segment connecting QMS, CMM, and laser tracker systems. Implement recommended firewall rules and network segmentation before Q3.",
    status: "PENDING", dueDate: daysAhead(45), isOverdue: false,
    riskId: risk6.id, controlId: ctl8.id, assignedToId: fatima.id, evidenceCount: 0,
  }});

  const task8 = await prisma.task.create({ data: {
    taskId: "TSK-008",
    title: "Initial Calibration — EQP-005 Wheel Alignment Machine",
    description: "New Wheel Alignment & Balancing Machine (EQP-005) registered 5 days ago with no calibration record. CERT_MISSING alert raised. AutoTech Calibration Arabia to perform initial alignment verification before Final Assembly Line activates Station 18.",
    status: "PENDING", dueDate: daysAhead(3), isOverdue: false,
    riskId: risk1.id, controlId: ctl1.id, assignedToId: sarah.id, evidenceCount: 0,
  }});

  // ── Evidence ─────────────────────────────────────────────────────────────
  console.log("📎 Creating evidence...");

  await prisma.evidence.createMany({ data: [
    {
      fileName: "SoD_Investigation_Report_PAY0005.pdf",
      fileSize: "2.1 MB", fileType: "pdf", taskId: task2.id,
    },
    {
      fileName: "ECS_Accreditation_Certificate_2026.pdf",
      fileSize: "890 KB", fileType: "pdf", taskId: task6.id,
    },
    {
      fileName: "AlGhaith_ILAC_Certificate_Scope.pdf",
      fileSize: "1.1 MB", fileType: "pdf", taskId: task6.id,
    },
    {
      fileName: "AutoTech_ESMA_Accreditation_Status.pdf",
      fileSize: "760 KB", fileType: "pdf", taskId: task6.id,
    },
  ]});

  // ── Comments ─────────────────────────────────────────────────────────────
  console.log("💬 Creating comments...");

  await prisma.comment.createMany({ data: [
    {
      content: "SoD violation on PAY-0005 flagged by automated monitoring. Youssef Al-Zaabi controlled vendor registration, invoice creation, and payment approval for AED 22,000 to AutoTech. Forensic review initiated.",
      taskId: task2.id, userId: ahmed.id,
    },
    {
      content: "I can confirm I created VND-004 and posted the initial invoice. I was not aware I needed a separate approver. Requesting clarification on the SoD policy for calibration procurement.",
      taskId: task2.id, userId: youssef.id,
    },
    {
      content: "SoD policy has been reviewed. Going forward, Youssef is restricted from approving payments to any vendor he created or invoiced. Ahmed Al-Rashid will be the designated approver for AutoTech payments.",
      taskId: task2.id, userId: khalid.id,
    },
    {
      content: "ESMA accreditation verified for ECS and Al Ghaith. AutoTech certificate expires in 3 months — renewal request sent. Gulf Metrology scope does not cover CMM calibration — recommend reassigning EQP-007 if needed.",
      taskId: task6.id, userId: fatima.id,
    },
    {
      content: "ECS appointment confirmed for EQP-008 overdue calibration. Scheduled 18th April 2026. Paint shop supervisor notified for 6-hour downtime window.",
      taskId: task4.id, userId: fatima.id,
    },
  ]});

  // ── Chat session ─────────────────────────────────────────────────────────
  console.log("🤖 Creating AI chat session...");

  await prisma.chatSession.create({ data: {
    userId: sarah.id, step: 3,
    messages: JSON.stringify([
      {
        role: "assistant",
        content: "👋 Hello Sarah! Tell me about a project, initiative, or situation you'd like to assess for risks. I'll analyze it and identify all potential risks for you.",
        timestamp: new Date(Date.now() - 7 * 86_400_000).toISOString(),
      },
      {
        role: "user",
        content: "We are planning to expand the Assembly line to accommodate a new EV model — the Al Wathba EV-1. This involves adding 12 new robotic welding stations, integrating a new battery assembly area, and qualifying 3 new calibration vendors for EV-specific equipment like high-voltage insulation testers.",
        timestamp: new Date(Date.now() - 7 * 86_400_000 + 180_000).toISOString(),
      },
      {
        role: "assistant",
        content: "I've analyzed the Al Wathba EV-1 line expansion and identified 6 key risks. Please review and select the ones to formally report.",
        timestamp: new Date(Date.now() - 7 * 86_400_000 + 200_000).toISOString(),
      },
    ]),
    draftRisks: JSON.stringify([
      { id: "dr-1", title: "High-Voltage Equipment Calibration Gap", category: "OPERATIONAL",
        description: "No ESMA-accredited vendors currently qualified for EV high-voltage insulation tester calibration. Risk of operating uncertified HV equipment on the new battery assembly line.", selected: true, aiSuggested: true },
      { id: "dr-2", title: "EV Battery Thermal Runaway — Calibration Failure", category: "OPERATIONAL",
        description: "Inaccurate temperature calibration on battery formation equipment could mask thermal anomalies, creating fire risk during charge cycling.", selected: true, aiSuggested: true },
      { id: "dr-3", title: "New Vendor Onboarding — Procurement Fraud Risk", category: "FINANCIAL",
        description: "Rapid qualification of 3 new vendors under deadline pressure may bypass standard SoD checks and ESMA verification, creating fraud exposure.", selected: false, aiSuggested: true },
      { id: "dr-4", title: "Robotic Weld Station Integration Delay", category: "OPERATIONAL",
        description: "12 new welding stations require programming, calibration, and safety validation. Delay in any single station creates bottleneck for full line commissioning.", selected: false, aiSuggested: true },
      { id: "dr-5", title: "UAE EV Regulatory Compliance — ESMA & RTA", category: "COMPLIANCE",
        description: "New EV-specific regulations under ESMA and Road Transport Authority (RTA) may require additional type approval testing and calibration traceability documentation not currently in scope.", selected: false, aiSuggested: true },
      { id: "dr-6", title: "Battery Module Supply Chain Single-Source Risk", category: "STRATEGIC",
        description: "EV-1 battery modules sourced from one supplier. Any disruption would halt EV line and expose AED 180M investment.", selected: false, aiSuggested: true },
    ]),
  }});

  // ── Summary ──────────────────────────────────────────────────────────────
  console.log("\n✅ Seed completed — Al Wathba Motors (Bloom Holding) automotive dataset");
  console.log("   Users:              7  (Sarah, Fatima, Youssef, Ahmed, Khalid, Hasan, Omar)");
  console.log("   Vendors:            4  (ECS, Gulf Metrology, Al Ghaith, AutoTech)");
  console.log("   Equipment:         10  (torque, CMM, paint gauge, engine dyno, wheel aligner, hydraulic rig, weld probe, oven calibrator, laser tracker, brake dyno)");
  console.log("   Calibration records:10");
  console.log("   Calibration alerts:  6  (2 OVERDUE, 1 DUE_SOON, 1 CERT_MISSING, 1 FREQ_CHANGED, 1 FAIL)");
  console.log("   Invoices:           19");
  console.log("   Payments:           11");
  console.log("   Monitoring alerts:   4  (1 FULL_CHAIN_VIOLATION, 1 POSTER_APPROVED, 2 VENDOR FRAUD)");
  console.log("   Risks:               7");
  console.log("   Controls:            9");
  console.log("   Tasks:               8  (2 overdue)");
  console.log("   Evidence files:      4");
  console.log("   Comments:            5");
  console.log("\n   ⚠️  SoD violation: Youssef Al-Zaabi → VND-004 → INV-0008 → PAY-0005 (AED 22,000)");
  console.log("   ⚠️  SoD violation: Fatima Hassan → INV-0015 → PAY-0009 (AED 2,800)");
  console.log("   ⚠️  Vendor fraud:  VND-002 & VND-003 share phone number");
}

main()
  .catch((e) => { console.error("❌ Seed failed:", e); process.exit(1); })
  .finally(async () => { await prisma.$disconnect(); });
