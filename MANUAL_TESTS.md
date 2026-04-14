# Manual Testing Guide — Module A & Module B

> **Before you start**: Make sure the dev server is running (`npm run dev`) and the database is seeded (`npm run db:seed`).
> Open your browser to `http://localhost:3000`.

---

## Users reference

These are the seeded users. You will pick them from dropdowns during tests.

| Name | Role | Used for |
|---|---|---|
| **Sarah Lee** | Business Owner | Finance Dept |
| **Ahmed Al-Rashid** | Risk Manager | The main RM user |
| **Fatima Hassan** | Business Owner | IT Dept |
| **Omar Khalil** | Admin | Admin panel |
| **Khalid Al-Mansoori** | Chief Risk Manager | CRM panel |
| **Hasan Tariq Qazi** | Executive | Board view |

---

## Upload document

A test calibration certificate is included at the root of the project:

```
test-certificate.txt
```

Use this file whenever a test asks you to upload a calibration certificate. The upload system accepts any file type — `.txt`, `.pdf`, images — it stores them as base64 regardless.

If you want a second file for a FAIL scenario, duplicate it and rename it `test-certificate-fail.txt`.

---

# MODULE A — APPROVAL MONITORING

Navigate to: `http://localhost:3000/risk-manager/monitoring`

---

## Test A-1 · Page loads correctly

**Steps**
1. Go to `/risk-manager/monitoring`

**Expected**
- Page title "Approval Monitoring" is visible
- Four stat cards show: Open Alerts, Critical, Confirmed, Total Detected — all showing `0`
- Status filter pills are shown (All, Open, Under Review, Confirmed, Dismissed, Resolved)
- Alert table shows empty state: "No alerts detected"
- "How SoD Detection Works" info panel is visible at the bottom

---

## Test A-2 · CRITICAL violation — full chain same user

This is the main test. One user creates the vendor, posts the invoice, AND approves the payment.

**Steps**
1. Click **"Log Transaction"** button (top right)
2. You are now on **Step 1 – Log New Vendor**
   - Vendor name: `Gulf Tech Supplies LLC`
   - Category: `IT Equipment`
   - Created by: **Sarah Lee**
   - Click **Submit**
   - You should see: `✓ Vendor VND-001 created`
3. Click **"Next: Post Invoice"**
4. You are now on **Step 2 – Post Invoice**
   - Select vendor: `VND-001 – Gulf Tech Supplies LLC`
   - Amount: `85000`
   - Posted by: **Sarah Lee** ← same user as vendor creator
   - Click **Submit**
   - You should see: `✓ Invoice INV-0001 posted`
5. Click **"Next: Approve Payment"**
6. You are now on **Step 3 – Approve Payment**
   - Select invoice: `INV-0001 – AED 85,000`
   - Amount: `85000`
   - Approved by: **Sarah Lee** ← same user again
   - Click **Submit**
   - You should see: `✓ Payment approved — SoD check running…`
7. Wait ~2 seconds — the page auto-refreshes

**Expected**
- One new row appears in the alert table
- Alert ID: `MON-001`
- Title: `Full Payment Chain SoD Violation`
- Severity badge: `CRITICAL` (red)
- Status badge: `Open` (red)
- Metadata below the title shows: `Gulf Tech Supplies LLC · INV-0001 · PAY-0001`
- Stat cards update: Open Alerts = 1, Critical = 1, Total = 1

---

## Test A-3 · HIGH violation — poster approves own payment

**Steps**
1. Click **"Log Transaction"**
2. Step 1 – Vendor:
   - Name: `Arabian Office Solutions`
   - Category: `Office Supplies`
   - Created by: **Ahmed Al-Rashid**
   - Submit
3. Step 2 – Invoice:
   - Vendor: `VND-002 – Arabian Office Solutions`
   - Amount: `12500`
   - Posted by: **Fatima Hassan** ← different from creator
   - Submit
4. Step 3 – Payment:
   - Invoice: `INV-0002`
   - Amount: `12500`
   - Approved by: **Fatima Hassan** ← same as poster
   - Submit, wait ~2 seconds

**Expected**
- New alert `MON-002` appears
- Title: `Invoice Poster Approved Own Payment`
- Severity: `HIGH` (orange)
- Stat cards: Open = 2, Critical = 1, Total = 2

---

## Test A-4 · MEDIUM violation — creator posts own invoice

**Steps**
1. Click **"Log Transaction"**
2. Step 1 – Vendor:
   - Name: `Horizon Printing Co`
   - Category: `Marketing`
   - Created by: **Omar Khalil**
   - Submit
3. Step 2 – Invoice:
   - Vendor: `VND-003 – Horizon Printing Co`
   - Amount: `4200`
   - Posted by: **Omar Khalil** ← same as creator
   - Submit
4. Step 3 – Payment:
   - Invoice: `INV-0003`
   - Amount: `4200`
   - Approved by: **Ahmed Al-Rashid** ← different user (RM approves)
   - Submit, wait ~2 seconds

**Expected**
- New alert `MON-003`
- Title: `Vendor Creator Posted Invoice`
- Severity: `MEDIUM` (yellow)
- Total alerts: 3

---

## Test A-5 · Clean transaction — no alert generated

**Steps**
1. Click **"Log Transaction"**
2. Step 1 – Vendor:
   - Name: `Emirates Cleaning Services`
   - Category: `Facilities`
   - Created by: **Sarah Lee**
   - Submit
3. Step 2 – Invoice:
   - Vendor: `VND-004 – Emirates Cleaning Services`
   - Amount: `6800`
   - Posted by: **Ahmed Al-Rashid** ← different
   - Submit
4. Step 3 – Payment:
   - Invoice: `INV-0004`
   - Amount: `6800`
   - Approved by: **Fatima Hassan** ← third different user
   - Submit, wait ~2 seconds

**Expected**
- NO new alert row appears
- Total alert count stays at 3
- This confirms the system only fires when a genuine conflict exists

---

## Test A-6 · Alert detail page — chain visualizer

**Steps**
1. Click on the `MON-001` row (Full Chain Violation)

**Expected**
- You land on `/risk-manager/monitoring/MON-001`
- Alert header shows: `CRITICAL` badge + `SoD Violation` badge
- Description paragraph explains the conflict in plain English
- **Payment Chain Analysis** section shows 3 boxes: Vendor Created → Invoice Posted → Payment Approved
- All 3 user name labels are in **red** (conflict color)
- Each box shows a **"SAME USER"** badge
- The red info box at the bottom says "Conflict Detected"

Now do the same for `MON-002` (HIGH):
- Step 1 (vendor creator = Ahmed) is in normal color
- Steps 2 and 3 (Fatima) are in **orange**
- Only those two boxes show "SAME USER"

---

## Test A-7 · Review workflow

**Steps** (from the MON-001 detail page)
1. Type in the Review Notes box:
   > Sarah Lee has been flagged for processing the entire payment to Gulf Tech Supplies. Verified with Finance Director — this was a system migration period exception. Reviewing documentation.
2. Click **"Under Review"** button

**Expected**
- Success message appears: `✓ Status updated to UNDER_REVIEW`
- Status badge changes to `Under Review` (yellow)
- "Under Review" button disappears from the action list
- The remaining options are: Confirm Violation, Dismiss, Mark Resolved

3. Click **"Confirm Violation"**

**Expected**
- Status changes to `Confirmed`
- `reviewedAt` date appears in the top right
- Back on the list page, this alert shows `Confirmed` badge (orange)
- Confirmed stat card increments to 1

---

## Test A-8 · Dismiss a low-priority alert

**Steps**
1. Click on `MON-003` (MEDIUM — Horizon Printing)
2. Type in Review Notes: `Approved exception — Omar Khalil is the only authorized rep for this vendor during Q1.`
3. Click **"Dismiss"**

**Expected**
- Status changes to `Dismissed` (grey)
- On the list page, the row shows `Dismissed` badge
- Filter by "Dismissed" shows only this alert

---

## Test A-9 · Status filter tabs

**Steps**
1. Back on `/risk-manager/monitoring`
2. Click the **"Open"** filter pill

**Expected** — only `MON-002` (HIGH, still Open) remains visible

3. Click **"Confirmed"**

**Expected** — only `MON-001` visible

4. Click **"All"**

**Expected** — all 3 alerts visible again

---

# MODULE B — CALIBRATION COMPLIANCE

Navigate to: `http://localhost:3000/plant/calibration`

---

## Test B-1 · Page loads correctly

**Expected**
- Title "Calibration Compliance" visible
- 5 stat cards showing all zeros: Total Equipment, Overdue, Due This Week, Compliant, Open Alerts
- Compliance Rate bar shows 0%
- Equipment register shows empty state with "Add Equipment" prompt
- "Run Calibration Check" button visible

---

## Test B-2 · Register equipment — compliant (annual)

**Steps**
1. Click **"Add Equipment"**
2. Fill in the form:
   - Equipment name: `Pressure Gauge PG-01`
   - Location: `Plant Room B, Floor 2`
   - Department: `Operations`
   - Category: `Pressure`
   - Calibration frequency: `Annual (365 days)`
   - OEM Standard: `ISO 9001:2015`
   - Manufacturer: `WIKA`
   - Serial number: `SN-PG-2019-00441`
3. Click **"Register Equipment"**

**Expected**
- Success message: `Equipment registered successfully`
- `EQP-001` appears in the equipment table
- Status badge: `Never Calibrated` (orange) — because no calibration has been done yet
- Total Equipment stat: 1
- Never Calibrated: 1

---

## Test B-3 · Register equipment — overdue (30-day)

This simulates a piece of equipment that has been in service but is overdue.

**Steps**
1. Click **"Add Equipment"** again
2. Fill in:
   - Equipment name: `Flow Meter FM-02`
   - Location: `Pump Station A`
   - Department: `Operations`
   - Category: `Flow`
   - Frequency: `Monthly (30 days)`
   - OEM Standard: `ISO 4064`
   - Manufacturer: `Endress+Hauser`
   - Serial number: `EH-FM-2021-009`
3. Register

**Expected**
- `EQP-002` appears
- Status: `Never Calibrated` (orange)

---

## Test B-4 · Register equipment — due soon (quarterly)

**Steps**
1. Register a third:
   - Name: `Temperature Sensor TS-03`
   - Location: `Server Room`
   - Department: `Information Technology`
   - Category: `Temperature`
   - Frequency: `Quarterly (90 days)`
   - OEM Standard: `IEC 60751`
   - Manufacturer: `Honeywell`
   - Serial number: `HW-TS-2022-441`
2. Register

**Expected**
- 3 equipment items visible
- All showing `Never Calibrated`
- Department filter now shows: `Operations`, `Information Technology`

---

## Test B-5 · Run Calibration Check (initial scan)

**Steps**
1. Click **"Run Calibration Check"** button

**Expected**
- Brief loading state
- Success message: `Calibration check complete. 3 new alert(s) created.`
- Open Alerts stat increments to **3**
- All equipment still shows `Never Calibrated`
- Behind the scenes: 3 `CERTIFICATE_MISSING` alerts were created, one per equipment

---

## Test B-6 · View equipment detail

**Steps**
1. Click on `EQP-001` (Pressure Gauge PG-01) row

**Expected**
- You land on `/plant/calibration/EQP-001`
- Equipment header shows:
  - Equipment code, name, location, department, category
  - Status badge: `NEVER CALIBRATED` in orange
  - Next Due: `Not set`
  - Last Calibrated: `Never`
  - Frequency: `Every 365 days`
  - OEM Standard: `ISO 9001:2015`
- An active alert box is visible: `CERTIFICATE_MISSING — EQP-001 has been registered but has no calibration record…`
- Calibration History section shows: "No calibration records yet."

---

## Test B-7 · Record a PASS calibration (with certificate upload)

**Steps** (from EQP-001 detail page)
1. Click **"Record New Calibration"**
2. Fill in the form:
   - Calibration Date: `today's date` (pre-filled)
   - Performed By: `Al Ghaith Technical Services LLC`
   - Certificate Number: `CERT-2024-BH-001`
   - Result: `Pass`
   - Remarks: `All readings within tolerance. Gauge zeroed and sealed.`
3. Click the file upload area → select `test-certificate.txt` from the project root
4. Click **"Save Record"**

**Expected**
- Success message: `✓ Calibration record CAL-001 saved`
- The form closes
- Status badge in header changes from `NEVER CALIBRATED` to **`COMPLIANT`** (green)
- Next Due date shows: today + 365 days
- Last Calibrated: today's date
- Alert box disappears (the CERTIFICATE_MISSING alert was auto-resolved)
- Calibration History table shows one row:
  - Record ID: `CAL-001`
  - Calibration Date: today
  - Performed By: `Al Ghaith Technical Services LLC`
  - Result: `Pass` (green badge with checkmark)
  - Certificate: `CERT-2024-BH-001`
  - File attachment: `📎 test-certificate.txt`

---

## Test B-8 · Record a FAIL calibration

**Steps**
1. Navigate to `EQP-002` (Flow Meter FM-02)
2. Click **"Record New Calibration"**
3. Fill in:
   - Calibration Date: today
   - Performed By: `Emerson Automation Solutions`
   - Certificate Number: *(leave blank)*
   - Result: **`Fail`**
   - Remarks: `Flow reading deviation exceeds ±2%. Recalibration required.`
4. Upload `test-certificate.txt` again (use as stand-in for the failed report)
5. Save Record

**Expected**
- Success message: `✓ Calibration record CAL-002 saved`
- Status badge: still shows concern — a new `CERTIFICATE_MISSING` alert with **HIGH** severity appears at the top of the page:
  > "Calibration FAILED for Flow Meter FM-02 (EQP-002) on [today]. Immediate recalibration required."
- History shows 1 record with `Fail` badge (red X icon)
- Next Due date is set (today + 30 days) — the system still calculates the next due even on FAIL

---

## Test B-9 · Compliance dashboard after records

**Steps**
1. Go back to `/plant/calibration`

**Expected**
- Stats now show:
  - Total Equipment: **3**
  - Overdue: **0**
  - Due This Week: **0** (next dues are far in the future)
  - Compliant: **1** (EQP-001 with PASS)
  - Open Alerts: **2** (EQP-002 FAIL alert + EQP-003 certificate missing)
- Compliance Rate bar: **33%** (1 of 3 compliant)
- Department breakdown:
  - Operations: 2 total, 0 overdue, 1 compliant
  - Information Technology: 1 total, 0 overdue, 0 compliant
- Filter by **`Compliant`** → only EQP-001 shows
- Filter by **`Never Calibrated`** → only EQP-003 shows

---

## Test B-10 · Run check after calibrations

**Steps**
1. Click **"Run Calibration Check"** again

**Expected**
- Message: `Calibration check complete. 0 new alert(s) created.`
- Zero new alerts because:
  - EQP-001 is COMPLIANT (next due far out)
  - EQP-002 already has an open FAIL alert (no duplicate created)
  - EQP-003 already has an open CERTIFICATE_MISSING alert (no duplicate created)

---

## Test B-11 · Department filter

**Steps**
1. On `/plant/calibration`, select **"Information Technology"** in the department dropdown

**Expected**
- Only `EQP-003 Temperature Sensor TS-03` shown
- Stats panel reflects only the IT department (Total: 1, Compliant: 0)
- Department breakdown on the right shows only IT

2. Clear the filter (select "All Departments")

**Expected**
- All 3 equipment items return

---

## Test B-12 · Status filter

**Steps**
1. Select **"Compliant"** in the status dropdown

**Expected**
- Only EQP-001 shown

2. Select **"Never Calibrated"**

**Expected**
- EQP-003 shown only

---

## Test B-13 · Frequency change audit trail

**Steps**
1. Use Postman / curl (or browser fetch console) to PATCH an equipment frequency:

```bash
curl -X PATCH http://localhost:3000/api/calibration/equipment \
  -H "Content-Type: application/json" \
  -d '{"equipmentCode": "EQP-003", "calibrationFrequencyDays": 30}'
```

2. Navigate to `/plant/calibration/EQP-003`

**Expected**
- Equipment now shows `Every 30 days` frequency
- A new `FREQUENCY_CHANGED` alert (LOW severity) is visible:
  > "Calibration frequency for Temperature Sensor TS-03 changed from 90 days to 30 days. Please verify this aligns with the OEM specification."

---

# CROSS-MODULE TESTS

## Test C-1 · Notification bell — SoD alerts

**Steps**
1. Navigate to any Risk Manager page (e.g., `/risk-manager/dashboard`)
2. Look at the notification bell icon in the sidebar

**Expected**
- Badge count shows the number of open SoD alerts + open calibration alerts
- Click the bell → dropdown shows entries like:
  - `SoD Alert: "Full Payment Chain SoD Violation" — CRITICAL`
  - `SoD Alert: "Invoice Poster Approved Own Payment" — HIGH`
  - `Calibration: Flow Meter FM-02 (EQP-002) — CERTIFICATE MISSING`
  - `Calibration: Temperature Sensor TS-03 (EQP-003) — CERTIFICATE MISSING`
- Clicking a notification navigates to the correct detail page

---

## Test C-2 · Sidebar navigation

**Steps**
1. Open `/risk-manager/dashboard`
2. Look at the Sidebar

**Expected**
- A **COMPLIANCE** section is visible below OVERVIEW with two items:
  - 🔺 `Approval Monitoring` → links to `/risk-manager/monitoring`
  - 🔧 `Calibration` → links to `/plant/calibration`
- Both links highlight correctly when active

3. Open `/chief-risk-manager/dashboard`

**Expected**
- Same COMPLIANCE section is present in the CRM sidebar

---

## Test C-3 · Escalate a SoD violation to the Risk Register

**Steps**
1. Open `/risk-manager/monitoring/MON-002`
2. Scroll to the Review & Decision panel
3. Click **"Escalate to Risk Register"**

**Expected**
- Navigates to `/business-owner/report-risk` (the AI copilot)
- The RM can now describe the SoD violation as a risk and let the AI classify it (e.g., as FINANCIAL or COMPLIANCE risk)

---

# WHAT EACH TEST VERIFIES

| Test | What it confirms |
|---|---|
| A-1 | Page renders without errors |
| A-2 | Full SoD engine fires on CRITICAL chain |
| A-3 | Partial conflict (poster=approver) generates HIGH |
| A-4 | Partial conflict (creator=poster) generates MEDIUM |
| A-5 | Clean chain produces no alert (no false positives) |
| A-6 | Chain visualizer correctly highlights conflicting users |
| A-7 | Review workflow: Under Review → Confirmed |
| A-8 | Dismiss workflow with notes |
| A-9 | Status filter pills work correctly |
| B-1 | Calibration page renders with empty state |
| B-2 | Equipment registration with sequential EQP-00X IDs |
| B-3/B-4 | Multiple equipment across departments |
| B-5 | run-check creates CERTIFICATE_MISSING alerts |
| B-6 | Equipment detail shows alerts + empty history |
| B-7 | PASS record: next due calculated, alert auto-resolved, file stored |
| B-8 | FAIL record: new HIGH alert created, history recorded |
| B-9 | Dashboard reflects real-time compliance rate and by-dept breakdown |
| B-10 | run-check does not create duplicate alerts |
| B-11/B-12 | Filters work correctly |
| B-13 | Frequency change creates audit trail alert |
| C-1 | Notification bell integrates both modules |
| C-2 | Sidebar COMPLIANCE section on RM and CRM |
| C-3 | Escalation path to Risk Register works |

---

# KNOWN THINGS TO VERIFY IN THE BROWSER CONSOLE

Open DevTools → Console tab while running tests. **You should NOT see**:
- `404` errors on API calls
- `500` internal server errors
- Prisma `P2003` (foreign key) errors

**You may see** (these are normal):
- Next.js fast refresh messages
- Font loading notices

---

# QUICK RESET

If you want to re-run all tests from scratch:

```bash
# Clears all transaction/calibration data (add to seed or run manually)
npm run db:reset
npm run db:seed
```

Then start from Test A-1.
