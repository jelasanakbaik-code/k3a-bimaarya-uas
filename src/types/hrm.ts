import type { Timestamp } from 'firebase/firestore';

export const BLUEPRINT_LIMITS = {
  ID_MAX: 128,
  EMAIL_MAX: 200,
  NAME_MAX: 120,
  CODE_MAX: 32,
  TITLE_MAX: 100,
  DESC_MAX: 300,
  PHONE_MAX: 30,
  ADDRESS_MAX: 300,
  NIK_MAX: 40,
  BANK_NAME_MAX: 80,
  BANK_ACC_MAX: 60,
  LOCATION_MAX: 150,
  REASON_MAX: 500,
  NOTES_MAX: 300,
  PHOTO_MAX: 180000,
} as const;

export type WorkDayCode = 'Sen' | 'Sel' | 'Rab' | 'Kam' | 'Jum' | 'Sab' | 'Min';

export interface AdminProfile {
  id: string;
  uid: string;
  email: string;
  fullName: string;
  role: 'super_admin' | 'hr_admin';
  createdAt?: Timestamp;
}

export interface Position {
  id: string;
  title: string;
  department: string;
  defaultDailyRate: number;
  description: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface WorkSchedule {
  id: string;
  shiftName: string;
  workDays: WorkDayCode[];
  clockInTime: string;
  clockOutTime: string;
  lateToleranceMinutes: number;
  officeLocation: string;
  updatedAt?: Timestamp;
}

export interface Employee {
  id: string;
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
  joinDate: string; // YYYY-MM-DD
  status: 'active' | 'inactive';
  essEnabled: boolean;
  authUid: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export type AttendanceStatus = 'hadir' | 'terlambat' | 'izin' | 'alpha';

export interface AttendanceRecord {
  id: string;
  employeeId: string;
  authUid: string;
  employeeName: string;
  employeeCode: string;
  positionTitle: string;
  date: string; // YYYY-MM-DD
  clockInTime: string; // HH:mm:ss
  clockInPhoto: string;
  clockOutTime: string; // HH:mm:ss or ''
  clockOutPhoto: string;
  status: AttendanceStatus;
  workLocation: string;
  notes: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export type LeaveType = 'Cuti Tahunan' | 'Sakit' | 'Izin Khusus' | 'Cuti Melahirkan';
export type LeaveStatus = 'pending' | 'approved' | 'rejected';

export interface LeaveRequest {
  id: string;
  employeeId: string;
  authUid: string;
  employeeName: string;
  employeeCode: string;
  positionTitle: string;
  leaveType: LeaveType;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  totalDays: number;
  reason: string;
  status: LeaveStatus;
  reviewedBy: string;
  reviewNote: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface PayrollRecord {
  id: string;
  employeeId: string;
  authUid: string;
  employeeName: string;
  employeeCode: string;
  positionTitle: string;
  periodStart: string; // YYYY-MM-DD
  periodEnd: string; // YYYY-MM-DD
  presentDays: number;
  lateDays: number;
  dailyRate: number;
  allowance: number;
  deduction: number;
  totalPay: number;
  status: 'draft' | 'paid';
  paidDate: string; // YYYY-MM-DD or ''
  notes: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export type PortalMode = 'backoffice' | 'mobile';
