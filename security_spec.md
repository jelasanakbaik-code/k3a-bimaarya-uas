# Security Specification — KerjaFlow HRM & ESS Mobile PWA

## 1. Data Invariants
1. **Admin Authority**: Only verified bootstrapped admin (`jelasanakbaik@gmail.com`) or users explicitly registered in `/admins/{uid}` by an existing admin can manage positions, employees, schedules, leave approvals, and payroll.
2. **No Self-Assigned Roles**: Non-admin users cannot create or modify `/admins/{uid}`, nor alter their own `dailyRate`, `positionTitle`, `status`, or `essEnabled` on `/employees/{employeeId}`.
3. **Employee Ownership & PII Isolation**: Employees can only read and list their own `/employees/{employeeId}`, `/attendances/{attendanceId}`, `/leaves/{leaveId}`, and `/payrollRecords/{payrollId}` documents (`resource.data.authUid == request.auth.uid`).
4. **Attendance Integrity**: Employees can only clock in for themselves when `essEnabled == true`, cannot forge another employee's `employeeId` or `authUid`, and can only clock out once when `clockOutTime == ''`.
5. **Leave Workflow Integrity**: Employees can only submit leave requests with `status == 'pending'`, empty `reviewedBy`, and empty `reviewNote`. Only admins can transition `status` to `'approved'` or `'rejected'`.
6. **Payroll Integrity**: Only admins can create, update, or delete `/payrollRecords/{payrollId}`. Employees have read-only access to their own finalized/draft slips.
7. **Temporal & Schema Integrity**: Every create/update validates strict key allowlists (`hasAll` + `hasOnly`), `isValidId()` path validation, string size bounds, and server timestamps (`request.time`).

## 2. Dirty Dozen Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Unauthenticated read of `/employees`**: `{ auth: null }` -> `getDocs('/employees')` -> DENIED.
2. **Self-Admin Escalation**: Employee creates `/admins/{myUid}` with `{ uid: myUid, role: 'super_admin' }` -> DENIED.
3. **Email Spoofing Admin**: Unverified token (`email_verified: false`) with `email: 'jelasanakbaik@gmail.com'` reads `/employees` -> DENIED.
4. **Salary Tampering by Employee**: Employee updates `/employees/{myId}` with `{ dailyRate: 9999999 }` -> DENIED (`affectedKeys` allowlist).
5. **Shadow Field Injection**: Employee creates `/leaves/{id}` with extra field `isAutoApproved: true` -> DENIED (`hasOnly` check).
6. **Leave Self-Approval**: Employee creates `/leaves/{id}` with `status: 'approved'` -> DENIED.
7. **Cross-Employee Attendance Forgery**: Employee A creates `/attendances/{id}` with `employeeId: employeeB_id` or `authUid: employeeB_uid` -> DENIED.
8. **Double Clock-Out Overwrite**: Employee updates `/attendances/{id}` when `existing().clockOutTime != ''` -> DENIED.
9. **Payroll Fabrication by Employee**: Employee creates `/payrollRecords/{id}` with `totalPay: 50000000` -> DENIED.
10. **Path ID Poisoning**: Creating `/positions/bad$id!!` with invalid ID characters -> DENIED (`isValidId`).
11. **Oversized Payload / DoW**: Creating `/attendances/{id}` with 500KB `clockInPhoto` (> 180000 chars) -> DENIED.
12. **Client Timestamp Spoofing**: Creating `/leaves/{id}` with `createdAt` != `request.time` -> DENIED.
