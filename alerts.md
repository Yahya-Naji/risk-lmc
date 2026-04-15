Calibration Alerts (CALRT-###)
Trigger	Alert Type	Severity	When
New temporal equipment registered	CERTIFICATE_MISSING	MEDIUM	Immediately on POST — equipment exists but has no calibration record yet
Calibration record submitted with FAIL result	CERTIFICATE_MISSING	HIGH	Immediately on record save
Calibration frequency changed via PATCH	FREQUENCY_CHANGED	LOW	Immediately on field update
Run-check: equipment never calibrated	CERTIFICATE_MISSING	HIGH	On each run-check call
Run-check: past due date	OVERDUE	MEDIUM / HIGH / CRITICAL	MEDIUM if <14d overdue, HIGH if 14–30d, CRITICAL if >30d
Run-check: due within 7 days	UPCOMING_DUE	LOW	When deadline is ≤7 days away
Any OVERDUE, UPCOMING_DUE, or CERTIFICATE_MISSING alert is auto-resolved the moment a passing calibration record is submitted for that equipment.

SoD Alerts (MON-###) — fire on every payment approval
Condition	Type	Severity
Same person created vendor + posted invoice + approved payment	FULL_CHAIN_VIOLATION	CRITICAL
Vendor creator approved the payment (someone else posted)	CREATOR_APPROVED_PAYMENT	CRITICAL
Same person posted invoice and approved payment	POSTER_APPROVED_PAYMENT	HIGH
Same person created vendor and posted the invoice	CREATOR_POSTED_INVOICE	MEDIUM
Vendor Alerts (VMN-###) — fire on vendor create, vendor update, or payment approval
Condition	Severity	Triggered at
Same bank account / IBAN as another vendor	CRITICAL	Vendor create / update
Same email as another vendor	HIGH	Vendor create / update
Same phone as another vendor	HIGH	Vendor create / update
Same address as another vendor	MEDIUM	Vendor create / update
Vendor email matches an employee's email	HIGH	Vendor create / update
3+ data changes on a vendor in the last 30 days	HIGH	Vendor create / update
Bank account / IBAN / Swift changed within 3 days of a payment	CRITICAL	Payment approval
Bank account / IBAN / Swift changed 3–7 days before a payment	HIGH	Payment approval
Address changed within 7 days of a payment	MEDIUM	Payment approval
Transactions — no standalone alerts
Invoice posting itself does not create any alert. Alerts only fire at payment approval time (SoD check + vendor fraud checks both run then).