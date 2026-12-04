import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  db,
  handleFirestoreError,
  OperationType,
  provisionEmployeeAuthAccount,
} from '../firebase';
import {
  BLUEPRINT_LIMITS,
  type AdminProfile,
  type AttendanceRecord,
  type AttendanceStatus,
  type Employee,
  type LeaveRequest,
  type LeaveStatus,
  type LeaveType,
  type PayrollRecord,
  type Position,
  type WorkDayCode,
  type WorkSchedule,
} from '../types/hrm';
import { todayISO } from '../utils/dateFormat';

function clampStr(val: string | undefined | null, max: number): string {
  return (val ?? '').trim().slice(0, max);
}

function generateDocId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rand}`;
}

export async function ensureAdminRecord(
  uid: string,
  email: string,
  fullName: string
): Promise<AdminProfile | null> {
  const path = `admins/${uid}`;
  try {
    const ref = doc(db, 'admins', uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return { id: snap.id, ...(snap.data() as Omit<AdminProfile, 'id'>) };
    }
    if (email.toLowerCase() === 'jelasanakbaik@gmail.com') {
      const payload = {
        uid,
        email: clampStr(email.toLowerCase(), BLUEPRINT_LIMITS.EMAIL_MAX),
        fullName: clampStr(fullName || 'HR Super Admin', BLUEPRINT_LIMITS.NAME_MAX),
        role: 'super_admin' as const,
        createdAt: serverTimestamp(),
      };
      await setDoc(ref, payload);
      return { id: uid, uid, email: payload.email, fullName: payload.fullName, role: 'super_admin' };
    }
    return null;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function ensureDefaultWorkSchedule(): Promise<void> {
  const path = 'workSchedules/default';
  try {
    const ref = doc(db, 'workSchedules', 'default');
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        shiftName: 'Jam Kerja Reguler',
        workDays: ['Sen', 'Sel', 'Rab', 'Kam', 'Jum'],
        clockInTime: '08:00',
        clockOutTime: '17:00',
        lateToleranceMinutes: 15,
        officeLocation: 'Kantor Pusat Jakarta',
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function seedDefaultPositionsAndSample(): Promise<void> {
  const presets = [
    {
      id: 'pos_staff_ops',
      title: 'Staff Operasional',
      department: 'Operasional',
      defaultDailyRate: 185000,
      description: 'Pengelolaan operasional harian dan administrasi lapangan.',
    },
    {
      id: 'pos_finance',
      title: 'Finance & Payroll',
      department: 'Keuangan',
      defaultDailyRate: 250000,
      description: 'Rekonsiliasi kas, invoice, dan penggajian harian.',
    },
    {
      id: 'pos_software_eng',
      title: 'Software Engineer',
      department: 'Teknologi',
      defaultDailyRate: 350000,
      description: 'Pengembangan aplikasi internal dan infrastruktur sistem.',
    },
    {
      id: 'pos_hr_spec',
      title: 'HR Generalist',
      department: 'Sumber Daya Manusia',
      defaultDailyRate: 230000,
      description: 'Rekrutmen, administrasi karyawan, dan kepatuhan ketenagakerjaan.',
    },
  ];

  for (const p of presets) {
    try {
      const ref = doc(db, 'positions', p.id);
      const existing = await getDoc(ref);
      if (!existing.exists()) {
        await setDoc(ref, {
          title: p.title,
          department: p.department,
          defaultDailyRate: p.defaultDailyRate,
          description: p.description,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `positions/${p.id}`);
    }
  }
}

// --- Real-time Subscriptions ---

export function subscribePositions(
  onData: (items: Position[]) => void
): Unsubscribe {
  const q = query(collection(db, 'positions'), orderBy('title', 'asc'));
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Position, 'id'>) })));
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'positions')
  );
}

export function subscribeWorkSchedule(
  onData: (schedule: WorkSchedule | null) => void
): Unsubscribe {
  const ref = doc(db, 'workSchedules', 'default');
  return onSnapshot(
    ref,
    (snap) => {
      if (snap.exists()) {
        onData({ id: snap.id, ...(snap.data() as Omit<WorkSchedule, 'id'>) });
      } else {
        onData(null);
      }
    },
    (err) => handleFirestoreError(err, OperationType.GET, 'workSchedules/default')
  );
}

export function subscribeEmployees(
  onData: (items: Employee[]) => void
): Unsubscribe {
  const q = query(collection(db, 'employees'), orderBy('employeeCode', 'asc'));
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Employee, 'id'>) })));
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'employees')
  );
}

export function subscribeEmployeeSelf(
  authUid: string,
  onData: (emp: Employee | null) => void
): Unsubscribe {
  const q = query(collection(db, 'employees'), where('authUid', '==', authUid));
  return onSnapshot(
    q,
    (snap) => {
      if (snap.empty) {
        onData(null);
      } else {
        const d = snap.docs[0];
        onData({ id: d.id, ...(d.data() as Omit<Employee, 'id'>) });
      }
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'employees')
  );
}

export function subscribeAllAttendances(
  onData: (items: AttendanceRecord[]) => void
): Unsubscribe {
  const q = query(collection(db, 'attendances'), orderBy('date', 'desc'));
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AttendanceRecord, 'id'>) })));
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'attendances')
  );
}

export function subscribeEmployeeAttendances(
  authUid: string,
  onData: (items: AttendanceRecord[]) => void
): Unsubscribe {
  const q = query(collection(db, 'attendances'), where('authUid', '==', authUid));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AttendanceRecord, 'id'>) }));
      list.sort((a, b) => (b.date + b.clockInTime).localeCompare(a.date + a.clockInTime));
      onData(list);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'attendances')
  );
}

export function subscribeAllLeaves(
  onData: (items: LeaveRequest[]) => void
): Unsubscribe {
  const q = query(collection(db, 'leaves'), orderBy('startDate', 'desc'));
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<LeaveRequest, 'id'>) })));
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'leaves')
  );
}

export function subscribeEmployeeLeaves(
  authUid: string,
  onData: (items: LeaveRequest[]) => void
): Unsubscribe {
  const q = query(collection(db, 'leaves'), where('authUid', '==', authUid));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<LeaveRequest, 'id'>) }));
      list.sort((a, b) => b.startDate.localeCompare(a.startDate));
      onData(list);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'leaves')
  );
}

export function subscribeAllPayrolls(
  onData: (items: PayrollRecord[]) => void
): Unsubscribe {
  const q = query(collection(db, 'payrollRecords'), orderBy('periodEnd', 'desc'));
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PayrollRecord, 'id'>) })));
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'payrollRecords')
  );
}

export function subscribeEmployeePayrolls(
  authUid: string,
  onData: (items: PayrollRecord[]) => void
): Unsubscribe {
  const q = query(collection(db, 'payrollRecords'), where('authUid', '==', authUid));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PayrollRecord, 'id'>) }));
      list.sort((a, b) => b.periodEnd.localeCompare(a.periodEnd));
      onData(list);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'payrollRecords')
  );
}

// --- Admin CRUD Mutations ---

export async function savePosition(
  data: {
    id?: string;
    title: string;
    department: string;
    defaultDailyRate: number;
    description: string;
  }
): Promise<void> {
  const id = data.id || generateDocId('pos');
  const path = `positions/${id}`;
  try {
    const payload = {
      title: clampStr(data.title, BLUEPRINT_LIMITS.TITLE_MAX),
      department: clampStr(data.department, BLUEPRINT_LIMITS.TITLE_MAX),
      defaultDailyRate: Math.max(0, Math.round(Number(data.defaultDailyRate) || 0)),
      description: clampStr(data.description, BLUEPRINT_LIMITS.DESC_MAX),
      updatedAt: serverTimestamp(),
    };
    if (data.id) {
      await updateDoc(doc(db, 'positions', id), payload);
    } else {
      await setDoc(doc(db, 'positions', id), {
        ...payload,
        createdAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deletePosition(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'positions', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `positions/${id}`);
  }
}

export async function saveWorkSchedule(data: {
  shiftName: string;
  workDays: WorkDayCode[];
  clockInTime: string;
  clockOutTime: string;
  lateToleranceMinutes: number;
  officeLocation: string;
}): Promise<void> {
  const path = 'workSchedules/default';
  try {
    const safeDays = data.workDays.length > 0 ? data.workDays.slice(0, 7) : (['Sen'] as WorkDayCode[]);
    await setDoc(doc(db, 'workSchedules', 'default'), {
      shiftName: clampStr(data.shiftName, BLUEPRINT_LIMITS.TITLE_MAX),
      workDays: safeDays,
      clockInTime: clampStr(data.clockInTime, 5),
      clockOutTime: clampStr(data.clockOutTime, 5),
      lateToleranceMinutes: Math.max(0, Math.min(180, Math.round(Number(data.lateToleranceMinutes) || 0))),
      officeLocation: clampStr(data.officeLocation, BLUEPRINT_LIMITS.LOCATION_MAX),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function createOrUpdateEmployee(
  input: {
    id?: string;
    employeeCode: string;
    fullName: string;
    email: string;
    phone: string;
    address: string;
    nik: string;
    positionId: string;
    positionTitle: string;
    department: string;
    dailyRate: number;
    bankName: string;
    bankAccount: string;
    joinDate: string;
    status: 'active' | 'inactive';
    essEnabled: boolean;
    authUid?: string;
  }
): Promise<string> {
  const id = input.id || generateDocId('emp');
  const path = `employees/${id}`;
  try {
    const basePayload = {
      employeeCode: clampStr(input.employeeCode, BLUEPRINT_LIMITS.CODE_MAX),
      fullName: clampStr(input.fullName, BLUEPRINT_LIMITS.NAME_MAX),
      email: clampStr(input.email.toLowerCase(), BLUEPRINT_LIMITS.EMAIL_MAX),
      phone: clampStr(input.phone, BLUEPRINT_LIMITS.PHONE_MAX),
      address: clampStr(input.address, BLUEPRINT_LIMITS.ADDRESS_MAX),
      nik: clampStr(input.nik, BLUEPRINT_LIMITS.NIK_MAX),
      positionId: clampStr(input.positionId, BLUEPRINT_LIMITS.ID_MAX),
      positionTitle: clampStr(input.positionTitle, BLUEPRINT_LIMITS.TITLE_MAX),
      department: clampStr(input.department, BLUEPRINT_LIMITS.TITLE_MAX),
      dailyRate: Math.max(0, Math.round(Number(input.dailyRate) || 0)),
      bankName: clampStr(input.bankName, BLUEPRINT_LIMITS.BANK_NAME_MAX),
      bankAccount: clampStr(input.bankAccount, BLUEPRINT_LIMITS.BANK_ACC_MAX),
      joinDate: input.joinDate || todayISO(),
      status: input.status,
      essEnabled: Boolean(input.essEnabled),
      authUid: clampStr(input.authUid ?? '', BLUEPRINT_LIMITS.ID_MAX),
      updatedAt: serverTimestamp(),
    };

    if (input.id) {
      await updateDoc(doc(db, 'employees', id), basePayload);
      if (basePayload.authUid) {
        await setDoc(doc(db, 'employeeLinks', basePayload.authUid), {
          uid: basePayload.authUid,
          employeeId: id,
          email: basePayload.email,
          essEnabled: basePayload.essEnabled && basePayload.status === 'active',
          updatedAt: serverTimestamp(),
        });
      }
    } else {
      await setDoc(doc(db, 'employees', id), {
        ...basePayload,
        createdAt: serverTimestamp(),
      });
    }
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function provisionEmployeeEssCredentials(
  employee: Employee,
  email: string,
  password: string
): Promise<string> {
  const cleanEmail = clampStr(email.toLowerCase(), BLUEPRINT_LIMITS.EMAIL_MAX);
  const newUid = await provisionEmployeeAuthAccount(cleanEmail, password);
  try {
    await updateDoc(doc(db, 'employees', employee.id), {
      email: cleanEmail,
      authUid: newUid,
      essEnabled: true,
      updatedAt: serverTimestamp(),
    });
    await setDoc(doc(db, 'employeeLinks', newUid), {
      uid: newUid,
      employeeId: employee.id,
      email: cleanEmail,
      essEnabled: employee.status === 'active',
      updatedAt: serverTimestamp(),
    });
    return newUid;
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `employees/${employee.id}`);
  }
}

export async function toggleEmployeeEssAccess(
  employee: Employee,
  enabled: boolean
): Promise<void> {
  try {
    await updateDoc(doc(db, 'employees', employee.id), {
      essEnabled: enabled,
      updatedAt: serverTimestamp(),
    });
    if (employee.authUid) {
      await setDoc(doc(db, 'employeeLinks', employee.authUid), {
        uid: employee.authUid,
        employeeId: employee.id,
        email: employee.email,
        essEnabled: enabled && employee.status === 'active',
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `employees/${employee.id}`);
  }
}

export async function deleteEmployee(employee: Employee): Promise<void> {
  try {
    await deleteDoc(doc(db, 'employees', employee.id));
    if (employee.authUid) {
      await deleteDoc(doc(db, 'employeeLinks', employee.authUid)).catch(() => undefined);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `employees/${employee.id}`);
  }
}

// --- Employee Sign-In Linker (Google SSO fallback / Email matcher) ---

export async function resolveAndLinkEmployeeSession(
  uid: string,
  email: string | null,
  emailVerified: boolean
): Promise<Employee | null> {
  try {
    // 1. Try matching by authUid first (works for Email/Password & previously linked Google)
    const byUidSnap = await getDocs(
      query(collection(db, 'employees'), where('authUid', '==', uid))
    );
    if (!byUidSnap.empty) {
      const d = byUidSnap.docs[0];
      const emp = { id: d.id, ...(d.data() as Omit<Employee, 'id'>) };
      if (!emp.essEnabled || emp.status !== 'active') {
        throw new Error('ESS_DISABLED');
      }
      // Ensure employeeLinks doc exists
      const linkRef = doc(db, 'employeeLinks', uid);
      const linkSnap = await getDoc(linkRef);
      if (!linkSnap.exists()) {
        await setDoc(linkRef, {
          uid,
          employeeId: emp.id,
          email: emp.email,
          essEnabled: true,
          updatedAt: serverTimestamp(),
        });
      }
      return emp;
    }

    // 2. If signed in via verified Google email, link matching employee doc
    if (email && emailVerified) {
      const normalized = email.toLowerCase();
      const byEmailSnap = await getDocs(
        query(collection(db, 'employees'), where('email', '==', normalized))
      );
      if (!byEmailSnap.empty) {
        const d = byEmailSnap.docs[0];
        const emp = { id: d.id, ...(d.data() as Omit<Employee, 'id'>) };
        if (!emp.essEnabled || emp.status !== 'active') {
          throw new Error('ESS_DISABLED');
        }
        if (!emp.authUid) {
          await updateDoc(doc(db, 'employees', emp.id), {
            authUid: uid,
            updatedAt: serverTimestamp(),
          });
        }
        await setDoc(doc(db, 'employeeLinks', uid), {
          uid,
          employeeId: emp.id,
          email: emp.email,
          essEnabled: true,
          updatedAt: serverTimestamp(),
        });
        return { ...emp, authUid: uid };
      }
    }
    return null;
  } catch (err) {
    if (err instanceof Error && err.message === 'ESS_DISABLED') {
      throw err;
    }
    handleFirestoreError(err, OperationType.GET, 'employees');
  }
}

// --- Employee & Admin Attendance Operations ---

export async function employeeClockIn(params: {
  employee: Employee;
  authUid: string;
  date: string;
  clockInTime: string;
  clockInPhoto: string;
  status: AttendanceStatus;
  workLocation: string;
  notes: string;
}): Promise<string> {
  const id = `att_${params.employee.id}_${params.date}`;
  const path = `attendances/${id}`;
  try {
    await setDoc(doc(db, 'attendances', id), {
      employeeId: params.employee.id,
      authUid: params.authUid,
      employeeName: clampStr(params.employee.fullName, BLUEPRINT_LIMITS.NAME_MAX),
      employeeCode: clampStr(params.employee.employeeCode, BLUEPRINT_LIMITS.CODE_MAX),
      positionTitle: clampStr(params.employee.positionTitle, BLUEPRINT_LIMITS.TITLE_MAX),
      date: params.date,
      clockInTime: clampStr(params.clockInTime, 8),
      clockInPhoto: params.clockInPhoto.slice(0, BLUEPRINT_LIMITS.PHOTO_MAX),
      clockOutTime: '',
      clockOutPhoto: '',
      status: params.status,
      workLocation: clampStr(params.workLocation, BLUEPRINT_LIMITS.LOCATION_MAX),
      notes: clampStr(params.notes, BLUEPRINT_LIMITS.NOTES_MAX),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function employeeClockOut(params: {
  attendanceId: string;
  clockOutTime: string;
  clockOutPhoto: string;
  notes: string;
}): Promise<void> {
  const path = `attendances/${params.attendanceId}`;
  try {
    await updateDoc(doc(db, 'attendances', params.attendanceId), {
      clockOutTime: clampStr(params.clockOutTime, 8),
      clockOutPhoto: params.clockOutPhoto.slice(0, BLUEPRINT_LIMITS.PHOTO_MAX),
      notes: clampStr(params.notes, BLUEPRINT_LIMITS.NOTES_MAX),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function adminUpdateAttendanceStatus(
  attendanceId: string,
  updates: { status: AttendanceStatus; notes: string }
): Promise<void> {
  const path = `attendances/${attendanceId}`;
  try {
    await updateDoc(doc(db, 'attendances', attendanceId), {
      status: updates.status,
      notes: clampStr(updates.notes, BLUEPRINT_LIMITS.NOTES_MAX),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function updateEmployeeOwnBiodata(
  employeeId: string,
  updates: {
    phone: string;
    address: string;
    bankName: string;
    bankAccount: string;
  }
): Promise<void> {
  const path = `employees/${employeeId}`;
  try {
    await updateDoc(doc(db, 'employees', employeeId), {
      phone: clampStr(updates.phone, BLUEPRINT_LIMITS.PHONE_MAX),
      address: clampStr(updates.address, BLUEPRINT_LIMITS.ADDRESS_MAX),
      bankName: clampStr(updates.bankName, BLUEPRINT_LIMITS.BANK_NAME_MAX),
      bankAccount: clampStr(updates.bankAccount, BLUEPRINT_LIMITS.BANK_ACC_MAX),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

// --- Leave Operations ---

export async function submitLeaveRequest(params: {
  employee: Employee;
  authUid: string;
  leaveType: LeaveType;
  startDate: string;
  endDate: string;
  totalDays: number;
  reason: string;
}): Promise<string> {
  const id = generateDocId('leave');
  const path = `leaves/${id}`;
  try {
    await setDoc(doc(db, 'leaves', id), {
      employeeId: params.employee.id,
      authUid: params.authUid,
      employeeName: clampStr(params.employee.fullName, BLUEPRINT_LIMITS.NAME_MAX),
      employeeCode: clampStr(params.employee.employeeCode, BLUEPRINT_LIMITS.CODE_MAX),
      positionTitle: clampStr(params.employee.positionTitle, BLUEPRINT_LIMITS.TITLE_MAX),
      leaveType: params.leaveType,
      startDate: params.startDate,
      endDate: params.endDate,
      totalDays: Math.max(1, Math.min(90, Math.round(params.totalDays))),
      reason: clampStr(params.reason, BLUEPRINT_LIMITS.REASON_MAX),
      status: 'pending',
      reviewedBy: '',
      reviewNote: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function reviewLeaveRequest(
  leaveId: string,
  decision: Exclude<LeaveStatus, 'pending'>,
  reviewedBy: string,
  reviewNote: string
): Promise<void> {
  const path = `leaves/${leaveId}`;
  try {
    await updateDoc(doc(db, 'leaves', leaveId), {
      status: decision,
      reviewedBy: clampStr(reviewedBy, BLUEPRINT_LIMITS.NAME_MAX),
      reviewNote: clampStr(reviewNote, BLUEPRINT_LIMITS.NOTES_MAX),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

// --- Daily Payroll Operations ---

export async function savePayrollRecord(input: {
  id?: string;
  employee: Employee;
  periodStart: string;
  periodEnd: string;
  presentDays: number;
  lateDays: number;
  dailyRate: number;
  allowance: number;
  deduction: number;
  status: 'draft' | 'paid';
  paidDate: string;
  notes: string;
}): Promise<string> {
  const id = input.id || `pay_${input.employee.id}_${input.periodStart}_${input.periodEnd}`;
  const path = `payrollRecords/${id}`;
  const totalPay = Math.max(
    0,
    Math.round(input.presentDays * input.dailyRate + input.allowance - input.deduction)
  );
  try {
    const payload = {
      employeeId: input.employee.id,
      authUid: clampStr(input.employee.authUid, BLUEPRINT_LIMITS.ID_MAX),
      employeeName: clampStr(input.employee.fullName, BLUEPRINT_LIMITS.NAME_MAX),
      employeeCode: clampStr(input.employee.employeeCode, BLUEPRINT_LIMITS.CODE_MAX),
      positionTitle: clampStr(input.employee.positionTitle, BLUEPRINT_LIMITS.TITLE_MAX),
      periodStart: input.periodStart,
      periodEnd: input.periodEnd,
      presentDays: Math.max(0, Math.min(31, Math.round(input.presentDays))),
      lateDays: Math.max(0, Math.min(31, Math.round(input.lateDays))),
      dailyRate: Math.max(0, Math.round(input.dailyRate)),
      allowance: Math.max(0, Math.round(input.allowance)),
      deduction: Math.max(0, Math.round(input.deduction)),
      totalPay,
      status: input.status,
      paidDate: input.status === 'paid' ? input.paidDate || todayISO() : '',
      notes: clampStr(input.notes, BLUEPRINT_LIMITS.NOTES_MAX),
      updatedAt: serverTimestamp(),
    };

    const existing = await getDoc(doc(db, 'payrollRecords', id));
    if (existing.exists()) {
      await updateDoc(doc(db, 'payrollRecords', id), {
        presentDays: payload.presentDays,
        lateDays: payload.lateDays,
        dailyRate: payload.dailyRate,
        allowance: payload.allowance,
        deduction: payload.deduction,
        totalPay: payload.totalPay,
        status: payload.status,
        paidDate: payload.paidDate,
        notes: payload.notes,
        authUid: payload.authUid,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'payrollRecords', id), {
        ...payload,
        createdAt: serverTimestamp(),
      });
    }
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deletePayrollRecord(payrollId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'payrollRecords', payrollId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `payrollRecords/${payrollId}`);
  }
}
