import React, { useEffect, useMemo, useState } from 'react';
import {
  Banknote,
  Building2,
  CalendarDays,
  Camera,
  CheckCircle2,
  Clock,
  FileBarChart2,
  Home,
  LogOut,
  MapPin,
  Plus,
  User,
  Wallet,
  X,
} from 'lucide-react';
import {
  employeeClockIn,
  employeeClockOut,
  subscribeEmployeeAttendances,
  subscribeEmployeeLeaves,
  subscribeEmployeePayrolls,
  subscribeEmployeeSelf,
  subscribeWorkSchedule,
  submitLeaveRequest,
  updateEmployeeOwnBiodata,
} from '../../services/hrmService';
import type {
  AttendanceRecord,
  Employee,
  LeaveRequest,
  LeaveType,
  PayrollRecord,
  WorkSchedule,
} from '../../types/hrm';
import {
  calculateDaysInclusive,
  currentMonthRangeISO,
  formatDateDisplay,
  formatRupiah,
  isClockInLate,
  nowTimeHHMMSS,
  todayISO,
} from '../../utils/dateFormat';
import { PWAInstallButton } from '../PWAInstallButton';
import { SelfieCameraModal } from '../SelfieCameraModal';

type MobileTab = 'beranda' | 'presensi' | 'cuti' | 'laporan' | 'profil';

interface EmployeeMobilePWAProps {
  initialEmployee: Employee;
  authUid: string;
  onLogout: () => Promise<void>;
  onSwitchToBackoffice: () => void;
}

export const EmployeeMobilePWA: React.FC<EmployeeMobilePWAProps> = ({
  initialEmployee,
  authUid,
  onLogout,
  onSwitchToBackoffice,
}) => {
  const [tab, setTab] = useState<MobileTab>('beranda');
  const [employee, setEmployee] = useState<Employee>(initialEmployee);
  const [schedule, setSchedule] = useState<WorkSchedule | null>(null);
  const [attendances, setAttendances] = useState<AttendanceRecord[]>([]);
  const [leaves, setLeaves] = useState<LeaveRequest[]>([]);
  const [payrolls, setPayrolls] = useState<PayrollRecord[]>([]);

  const [liveTime, setLiveTime] = useState(nowTimeHHMMSS());
  const [cameraMode, setCameraMode] = useState<'clock-in' | 'clock-out' | null>(null);
  const [clockSubmitting, setClockSubmitting] = useState(false);

  // Leave Modal
  const [leaveModalOpen, setLeaveModalOpen] = useState(false);
  const [leaveForm, setLeaveForm] = useState({
    leaveType: 'Cuti Tahunan' as LeaveType,
    startDate: todayISO(),
    endDate: todayISO(),
    reason: '',
  });
  const [leaveSubmitting, setLeaveSubmitting] = useState(false);

  // Profile sub-tab & edit form
  const [profileTab, setProfileTab] = useState<'biodata' | 'gaji'>('biodata');
  const [bioForm, setBioForm] = useState({
    phone: initialEmployee.phone,
    address: initialEmployee.address,
    bankName: initialEmployee.bankName,
    bankAccount: initialEmployee.bankAccount,
  });
  const [bioSaving, setBioSaving] = useState(false);
  const [bioSaved, setBioSaved] = useState(false);

  // Photo lightbox
  const [previewSrc, setPreviewSrc] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setInterval(() => setLiveTime(nowTimeHHMMSS()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const unsubEmp = subscribeEmployeeSelf(authUid, (emp) => {
      if (emp) {
        setEmployee(emp);
        setBioForm({
          phone: emp.phone,
          address: emp.address,
          bankName: emp.bankName,
          bankAccount: emp.bankAccount,
        });
      }
    });
    const unsubSched = subscribeWorkSchedule(setSchedule);
    const unsubAtt = subscribeEmployeeAttendances(authUid, setAttendances);
    const unsubLeaves = subscribeEmployeeLeaves(authUid, setLeaves);
    const unsubPay = subscribeEmployeePayrolls(authUid, setPayrolls);
    return () => {
      unsubEmp();
      unsubSched();
      unsubAtt();
      unsubLeaves();
      unsubPay();
    };
  }, [authUid]);

  const today = todayISO();
  const monthRange = currentMonthRangeISO();

  const todayAttendance = useMemo(
    () => attendances.find((a) => a.date === today) || null,
    [attendances, today]
  );

  const monthStats = useMemo(() => {
    const monthAtt = attendances.filter(
      (a) =>
        a.date >= monthRange.start &&
        a.date <= monthRange.end &&
        (a.status === 'hadir' || a.status === 'terlambat')
    );
    const lateCount = monthAtt.filter((a) => a.status === 'terlambat').length;
    const accruedPay = monthAtt.length * employee.dailyRate;
    const approvedLeaves = leaves.filter((l) => l.status === 'approved').length;
    const pendingLeaves = leaves.filter((l) => l.status === 'pending').length;
    return {
      presentDays: monthAtt.length,
      lateCount,
      accruedPay,
      approvedLeaves,
      pendingLeaves,
      monthAtt,
    };
  }, [attendances, leaves, employee.dailyRate, monthRange]);

  const handleSelfieConfirm = async (
    photoDataUrl: string,
    notes: string,
    locationText: string
  ) => {
    setClockSubmitting(true);
    try {
      const currentTime = nowTimeHHMMSS();
      if (cameraMode === 'clock-in') {
        const schedStart = schedule?.clockInTime || '08:00';
        const tolerance = schedule?.lateToleranceMinutes ?? 15;
        const late = isClockInLate(currentTime, schedStart, tolerance);
        await employeeClockIn({
          employee,
          authUid,
          date: today,
          clockInTime: currentTime,
          clockInPhoto: photoDataUrl,
          status: late ? 'terlambat' : 'hadir',
          workLocation: locationText,
          notes,
        });
      } else if (cameraMode === 'clock-out' && todayAttendance) {
        await employeeClockOut({
          attendanceId: todayAttendance.id,
          clockOutTime: currentTime,
          clockOutPhoto: photoDataUrl,
          notes: notes || todayAttendance.notes,
        });
      }
      setCameraMode(null);
    } finally {
      setClockSubmitting(false);
    }
  };

  const handleLeaveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!leaveForm.reason.trim()) return;
    setLeaveSubmitting(true);
    try {
      const totalDays = calculateDaysInclusive(leaveForm.startDate, leaveForm.endDate);
      await submitLeaveRequest({
        employee,
        authUid,
        leaveType: leaveForm.leaveType,
        startDate: leaveForm.startDate,
        endDate: leaveForm.endDate,
        totalDays,
        reason: leaveForm.reason,
      });
      setLeaveModalOpen(false);
      setLeaveForm({
        leaveType: 'Cuti Tahunan',
        startDate: todayISO(),
        endDate: todayISO(),
        reason: '',
      });
    } finally {
      setLeaveSubmitting(false);
    }
  };

  const handleSaveBiodata = async (e: React.FormEvent) => {
    e.preventDefault();
    setBioSaving(true);
    setBioSaved(false);
    try {
      await updateEmployeeOwnBiodata(employee.id, bioForm);
      setBioSaved(true);
      window.setTimeout(() => setBioSaved(false), 3000);
    } finally {
      setBioSaving(false);
    }
  };

  const navTabs: { key: MobileTab; label: string; icon: React.ReactNode }[] = [
    { key: 'beranda', label: 'Beranda', icon: <Home className="w-5 h-5" /> },
    { key: 'presensi', label: 'Presensi', icon: <Camera className="w-5 h-5" /> },
    { key: 'cuti', label: 'Cuti', icon: <CalendarDays className="w-5 h-5" /> },
    { key: 'laporan', label: 'Laporan', icon: <FileBarChart2 className="w-5 h-5" /> },
    { key: 'profil', label: 'Profil', icon: <User className="w-5 h-5" /> },
  ];

  const renderClockActionCTA = () => {
    if (!todayAttendance) {
      return (
        <button
          type="button"
          onClick={() => setCameraMode('clock-in')}
          className="w-full min-h-[52px] rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm flex items-center justify-center gap-2.5 shadow-lg shadow-emerald-500/25 active:scale-[0.98] transition-all cursor-pointer"
        >
          <Camera className="w-5 h-5" />
          <span>Selfie &amp; Clock-In Masuk</span>
        </button>
      );
    }
    if (!todayAttendance.clockOutTime) {
      return (
        <button
          type="button"
          onClick={() => setCameraMode('clock-out')}
          className="w-full min-h-[52px] rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-sm flex items-center justify-center gap-2.5 shadow-lg shadow-amber-400/20 active:scale-[0.98] transition-all cursor-pointer"
        >
          <Camera className="w-5 h-5" />
          <span>Selfie &amp; Clock-Out Pulang</span>
        </button>
      );
    }
    return (
      <div className="w-full min-h-[48px] rounded-2xl bg-white/10 border border-white/15 px-4 py-3 flex items-center justify-between text-xs text-emerald-300 font-semibold">
        <span className="flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          Presensi Hari Ini Selesai
        </span>
        <span className="font-mono tabular-nums text-white">
          {todayAttendance.clockInTime.slice(0, 5)} – {todayAttendance.clockOutTime.slice(0, 5)}
        </span>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 pb-24">
      {/* Compact Top App Bar (<= 56px) */}
      <header className="sticky top-0 z-30 h-14 bg-white/90 backdrop-blur-md border-b border-slate-200 px-4 sm:px-6">
        <div className="max-w-5xl mx-auto h-full flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-slate-900 text-emerald-400 flex items-center justify-center font-bold font-display shrink-0">
              K
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold text-slate-900 truncate font-display">KerjaFlow ESS</p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <span className="text-xs text-slate-500 tabular-nums hidden sm:inline">
              {formatDateDisplay(today)}
            </span>
            <PWAInstallButton />
            <button
              type="button"
              onClick={() => setTab('profil')}
              className="min-h-[40px] min-w-[40px] rounded-full bg-slate-900 text-white text-xs font-bold flex items-center justify-center cursor-pointer"
              aria-label="Profil karyawan"
            >
              {employee.fullName.slice(0, 2).toUpperCase()}
            </button>
          </div>
        </div>
      </header>

      {/* Main Responsive Container */}
      <main className="max-w-5xl mx-auto px-4 sm:px-6 pt-5 space-y-5">
        {tab === 'beranda' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Fintech Wallet-Style Hero Card */}
            <div className="lg:col-span-7 bg-slate-900 text-white rounded-3xl p-6 shadow-sm flex flex-col justify-between space-y-6">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs text-slate-400">
                    {formatDateDisplay(today)} · <span className="font-mono tabular-nums text-emerald-400">{liveTime}</span>
                  </p>
                  <h1 className="text-xl sm:text-2xl font-bold mt-1 tracking-tight">
                    Halo, {employee.fullName.split(' ')[0]}
                  </h1>
                  <p className="text-xs text-slate-300 mt-0.5">
                    {employee.positionTitle} · {employee.employeeCode}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-[11px] text-slate-400">Upah Harian</p>
                  <p className="text-sm font-bold font-mono tabular-nums text-white">
                    {formatRupiah(employee.dailyRate)}/hr
                  </p>
                </div>
              </div>

              <div className="bg-slate-800/80 border border-white/10 rounded-2xl p-4 flex items-center justify-between gap-4">
                <div>
                  <p className="text-xs text-slate-400 flex items-center gap-1.5">
                    <Wallet className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Akumulasi Gaji Bulan Ini</span>
                  </p>
                  <p className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-white mt-1">
                    {formatRupiah(monthStats.accruedPay)}
                  </p>
                  <p className="text-[11px] text-slate-400 mt-1 tabular-nums">
                    {monthStats.presentDays} hari masuk tercatat
                  </p>
                </div>
              </div>

              {renderClockActionCTA()}
            </div>

            {/* Right Column on Desktop / Below on Mobile */}
            <div className="lg:col-span-5 space-y-4">
              {/* 2-Column Stat Cards */}
              <div className="grid grid-cols-2 gap-3.5">
                <div className="bg-white border border-slate-200 rounded-2xl p-4">
                  <p className="text-xs text-slate-500">Hadir Bulan Ini</p>
                  <p className="text-2xl font-bold text-slate-900 mt-1.5 font-mono tabular-nums">
                    {monthStats.presentDays}
                  </p>
                  <p className="text-[11px] text-emerald-700 font-medium mt-1">
                    {monthStats.lateCount > 0 ? `${monthStats.lateCount} terlambat` : 'Tepat waktu'}
                  </p>
                </div>

                <div className="bg-white border border-slate-200 rounded-2xl p-4">
                  <p className="text-xs text-slate-500">Status Cuti</p>
                  <p className="text-2xl font-bold text-slate-900 mt-1.5 font-mono tabular-nums">
                    {monthStats.approvedLeaves}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-1">
                    {monthStats.pendingLeaves} menunggu approval
                  </p>
                </div>
              </div>

              {/* Active Work Schedule Card */}
              <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <h2 className="text-xs font-bold text-slate-900">Jadwal Kerja Aktif</h2>
                  <span className="text-[11px] text-slate-500">
                    {schedule?.shiftName || 'Jam Kerja Reguler'}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs pt-1 border-t border-slate-100">
                  <span className="flex items-center gap-1.5 text-slate-600">
                    <Clock className="w-3.5 h-3.5 text-emerald-600" />
                    Jam Shift
                  </span>
                  <span className="font-mono tabular-nums font-semibold text-slate-900">
                    {schedule?.clockInTime || '08:00'} – {schedule?.clockOutTime || '17:00'}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-1.5 text-slate-600">
                    <MapPin className="w-3.5 h-3.5 text-emerald-600" />
                    Lokasi
                  </span>
                  <span className="font-medium text-slate-800 truncate max-w-[180px]">
                    {schedule?.officeLocation || 'Kantor Pusat'}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-600">Hari Kerja</span>
                  <span className="font-medium text-slate-800">
                    {(schedule?.workDays || ['Sen', 'Sel', 'Rab', 'Kam', 'Jum']).join(', ')}
                  </span>
                </div>
              </div>

              {/* Recent Attendance Preview */}
              <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                  <h2 className="text-xs font-bold text-slate-900">Riwayat Presensi Terakhir</h2>
                  <button
                    type="button"
                    onClick={() => setTab('presensi')}
                    className="text-xs font-semibold text-emerald-700 cursor-pointer"
                  >
                    Semua
                  </button>
                </div>
                {attendances.length === 0 ? (
                  <p className="p-5 text-center text-xs text-slate-500">
                    Belum ada presensi tercatat.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {attendances.slice(0, 3).map((att) => (
                      <div key={att.id} className="px-4 py-3 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          {att.clockInPhoto && (
                            <img
                              src={att.clockInPhoto}
                              alt="Selfie"
                              className="w-9 h-9 rounded-xl object-cover border border-slate-200"
                            />
                          )}
                          <div>
                            <p className="text-xs font-semibold text-slate-900 tabular-nums">
                              {formatDateDisplay(att.date)}
                            </p>
                            <p className="text-[11px] text-slate-500 font-mono tabular-nums">
                              Masuk {att.clockInTime}
                              {att.clockOutTime ? ` · Pulang ${att.clockOutTime}` : ''}
                            </p>
                          </div>
                        </div>
                        <span
                          className={`text-xs font-semibold ${
                            att.status === 'hadir' ? 'text-emerald-700' : 'text-amber-700'
                          }`}
                        >
                          {att.status === 'hadir' ? 'Hadir' : 'Terlambat'}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {tab === 'presensi' && (
          <div className="space-y-5">
            <div className="bg-slate-900 text-white rounded-3xl p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-bold">Presensi Selfie Harian</h2>
                  <p className="text-xs text-slate-300 tabular-nums mt-0.5">
                    {formatDateDisplay(today)} · Jam Live {liveTime}
                  </p>
                </div>
                <div className="text-right text-xs text-slate-300 font-mono tabular-nums">
                  Shift {schedule?.clockInTime || '08:00'}–{schedule?.clockOutTime || '17:00'}
                </div>
              </div>

              {todayAttendance && (
                <div className="grid grid-cols-2 gap-3 bg-slate-800/80 rounded-2xl p-3.5 border border-white/10">
                  <div className="flex items-center gap-2.5">
                    {todayAttendance.clockInPhoto && (
                      <img
                        src={todayAttendance.clockInPhoto}
                        alt="Selfie masuk"
                        onClick={() => setPreviewSrc(todayAttendance.clockInPhoto)}
                        className="w-12 h-12 rounded-xl object-cover border border-white/20 cursor-pointer"
                      />
                    )}
                    <div>
                      <p className="text-[11px] text-slate-400">Clock-In</p>
                      <p className="text-sm font-bold font-mono tabular-nums">
                        {todayAttendance.clockInTime}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5">
                    {todayAttendance.clockOutPhoto ? (
                      <img
                        src={todayAttendance.clockOutPhoto}
                        alt="Selfie pulang"
                        onClick={() => setPreviewSrc(todayAttendance.clockOutPhoto)}
                        className="w-12 h-12 rounded-xl object-cover border border-white/20 cursor-pointer"
                      />
                    ) : (
                      <div className="w-12 h-12 rounded-xl bg-slate-700/60 flex items-center justify-center text-slate-400">
                        <Clock className="w-5 h-5" />
                      </div>
                    )}
                    <div>
                      <p className="text-[11px] text-slate-400">Clock-Out</p>
                      <p className="text-sm font-bold font-mono tabular-nums">
                        {todayAttendance.clockOutTime || '--:--:--'}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {renderClockActionCTA()}
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100">
                <h3 className="text-sm font-bold text-slate-900">Log Kehadiran &amp; Foto Selfie</h3>
              </div>
              {attendances.length === 0 ? (
                <div className="p-10 text-center text-xs text-slate-500">
                  Belum ada riwayat presensi. Lakukan Clock-In Selfie pertama Anda hari ini.
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {attendances.map((att) => (
                    <div key={att.id} className="p-4 flex items-center justify-between gap-4">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="flex -space-x-2 shrink-0">
                          {att.clockInPhoto && (
                            <img
                              src={att.clockInPhoto}
                              alt="Selfie masuk"
                              onClick={() => setPreviewSrc(att.clockInPhoto)}
                              className="w-11 h-11 rounded-xl object-cover border-2 border-white shadow-sm cursor-pointer"
                            />
                          )}
                          {att.clockOutPhoto && (
                            <img
                              src={att.clockOutPhoto}
                              alt="Selfie pulang"
                              onClick={() => setPreviewSrc(att.clockOutPhoto)}
                              className="w-11 h-11 rounded-xl object-cover border-2 border-white shadow-sm cursor-pointer"
                            />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-900 tabular-nums">
                            {formatDateDisplay(att.date)}
                          </p>
                          <p className="text-[11px] text-slate-600 font-mono tabular-nums mt-0.5">
                            In: {att.clockInTime} · Out: {att.clockOutTime || 'Belum'}
                          </p>
                          <p className="text-[11px] text-slate-400 truncate mt-0.5">
                            {att.workLocation}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`text-xs font-bold shrink-0 ${
                          att.status === 'hadir' ? 'text-emerald-700' : 'text-amber-700'
                        }`}
                      >
                        {att.status === 'hadir' ? 'Hadir' : att.status === 'terlambat' ? 'Terlambat' : att.status}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {tab === 'cuti' && (
          <div className="space-y-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Pengajuan Cuti &amp; Izin</h2>
                <p className="text-xs text-slate-500">
                  Persetujuan cuti diproses langsung oleh HRD Backoffice.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLeaveModalOpen(true)}
                className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Ajukan Cuti</span>
              </button>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
              {leaves.length === 0 ? (
                <div className="p-10 text-center text-xs text-slate-500">
                  Belum ada pengajuan cuti atau izin.
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {leaves.map((lv) => (
                    <div key={lv.id} className="p-4 sm:p-5 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold text-slate-900">{lv.leaveType}</span>
                        <span
                          className={`text-xs font-bold ${
                            lv.status === 'approved'
                              ? 'text-emerald-700'
                              : lv.status === 'rejected'
                                ? 'text-red-700'
                                : 'text-amber-600'
                          }`}
                        >
                          {lv.status === 'approved'
                            ? 'Disetujui'
                            : lv.status === 'rejected'
                              ? 'Ditolak'
                              : 'Menunggu Approval'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 tabular-nums">
                        {formatDateDisplay(lv.startDate)} s/d {formatDateDisplay(lv.endDate)} ·{' '}
                        <strong>{lv.totalDays} hari</strong>
                      </p>
                      <p className="text-xs text-slate-500">{lv.reason}</p>
                      {lv.reviewNote && (
                        <p className="text-[11px] text-slate-500 pt-1">
                          Catatan HRD ({lv.reviewedBy}): {lv.reviewNote}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {tab === 'laporan' && (
          <div className="space-y-5">
            <div className="bg-white border border-slate-200 rounded-2xl p-5">
              <h2 className="text-base font-bold text-slate-900">
                Laporan Kehadiran &amp; Pendapatan Harian
              </h2>
              <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                Periode: {formatDateDisplay(monthRange.start)} s/d {formatDateDisplay(monthRange.end)}
              </p>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4">
                <div className="bg-slate-50 rounded-xl p-3.5 border border-slate-200/70">
                  <p className="text-[11px] text-slate-500">Hari Masuk</p>
                  <p className="text-lg font-bold font-mono tabular-nums text-slate-900 mt-1">
                    {monthStats.presentDays} hr
                  </p>
                </div>
                <div className="bg-slate-50 rounded-xl p-3.5 border border-slate-200/70">
                  <p className="text-[11px] text-slate-500">Terlambat</p>
                  <p className="text-lg font-bold font-mono tabular-nums text-amber-600 mt-1">
                    {monthStats.lateCount} hr
                  </p>
                </div>
                <div className="bg-slate-50 rounded-xl p-3.5 border border-slate-200/70">
                  <p className="text-[11px] text-slate-500">Tarif Harian</p>
                  <p className="text-lg font-bold font-mono tabular-nums text-slate-900 mt-1">
                    {formatRupiah(employee.dailyRate)}
                  </p>
                </div>
                <div className="bg-emerald-50 rounded-xl p-3.5 border border-emerald-200/70">
                  <p className="text-[11px] text-emerald-700 font-medium">Estimasi Gaji</p>
                  <p className="text-lg font-bold font-mono tabular-nums text-emerald-800 mt-1">
                    {formatRupiah(monthStats.accruedPay)}
                  </p>
                </div>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100">
                <h3 className="text-sm font-bold text-slate-900">Rincian Harian Bulan Ini</h3>
              </div>
              {monthStats.monthAtt.length === 0 ? (
                <div className="p-10 text-center text-xs text-slate-500">
                  Belum ada catatan masuk pada bulan ini.
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {monthStats.monthAtt.map((att) => (
                    <div key={att.id} className="px-5 py-3.5 flex items-center justify-between text-xs">
                      <div>
                        <p className="font-semibold text-slate-900 tabular-nums">
                          {formatDateDisplay(att.date)}
                        </p>
                        <p className="text-[11px] text-slate-500 font-mono tabular-nums">
                          {att.clockInTime} – {att.clockOutTime || 'Belum Out'} ·{' '}
                          {att.status === 'hadir' ? 'Hadir' : 'Terlambat'}
                        </p>
                      </div>
                      <span className="font-mono tabular-nums font-bold text-emerald-700">
                        +{formatRupiah(employee.dailyRate)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {tab === 'profil' && (
          <div className="space-y-5">
            <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="w-14 h-14 rounded-2xl bg-slate-900 text-emerald-400 flex items-center justify-center text-lg font-bold font-display shrink-0">
                  {employee.fullName.slice(0, 2).toUpperCase()}
                </div>
                <div>
                  <h2 className="text-base font-bold text-slate-900">{employee.fullName}</h2>
                  <p className="text-xs text-slate-500">
                    {employee.positionTitle} · {employee.department}
                  </p>
                  <p className="text-[11px] text-slate-400 tabular-nums mt-0.5">
                    {employee.employeeCode} · Bergabung {formatDateDisplay(employee.joinDate)}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onSwitchToBackoffice}
                  className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <Building2 className="w-3.5 h-3.5" />
                  <span>Portal Backoffice</span>
                </button>
                <button
                  type="button"
                  onClick={() => void onLogout()}
                  className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-red-50 text-red-700 text-xs font-semibold hover:bg-red-100 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Keluar</span>
                </button>
              </div>
            </div>

            {/* Sub-Tab: Biodata vs Gaji */}
            <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-xl">
              <button
                type="button"
                onClick={() => setProfileTab('biodata')}
                className={`px-4 py-2 text-xs font-semibold rounded-lg cursor-pointer ${
                  profileTab === 'biodata'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600'
                }`}
              >
                Biodata Karyawan
              </button>
              <button
                type="button"
                onClick={() => setProfileTab('gaji')}
                className={`px-4 py-2 text-xs font-semibold rounded-lg cursor-pointer ${
                  profileTab === 'gaji'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600'
                }`}
              >
                Gaji &amp; Slip Payroll
              </button>
            </div>

            {profileTab === 'biodata' ? (
              <form
                onSubmit={handleSaveBiodata}
                className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4"
              >
                {bioSaved && (
                  <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-medium text-emerald-800">
                    Perubahan biodata kontak &amp; rekening berhasil disimpan.
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div>
                    <span className="text-slate-400 block">Email Login ESS</span>
                    <span className="font-semibold text-slate-900 mt-0.5 block">{employee.email}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">NIK KTP</span>
                    <span className="font-mono tabular-nums font-semibold text-slate-900 mt-0.5 block">
                      {employee.nik || '-'}
                    </span>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      No. Telepon / WhatsApp
                    </label>
                    <input
                      value={bioForm.phone}
                      onChange={(e) => setBioForm({ ...bioForm, phone: e.target.value })}
                      className="w-full px-3 py-2.5 text-sm rounded-xl border border-slate-200"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Nama Bank
                    </label>
                    <input
                      value={bioForm.bankName}
                      onChange={(e) => setBioForm({ ...bioForm, bankName: e.target.value })}
                      className="w-full px-3 py-2.5 text-sm rounded-xl border border-slate-200"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      No. Rekening Payroll
                    </label>
                    <input
                      value={bioForm.bankAccount}
                      onChange={(e) => setBioForm({ ...bioForm, bankAccount: e.target.value })}
                      className="w-full px-3 py-2.5 text-sm rounded-xl border border-slate-200 font-mono tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Alamat Domisili
                    </label>
                    <input
                      value={bioForm.address}
                      onChange={(e) => setBioForm({ ...bioForm, address: e.target.value })}
                      className="w-full px-3 py-2.5 text-sm rounded-xl border border-slate-200"
                    />
                  </div>
                </div>

                <div className="pt-2 flex justify-end">
                  <button
                    type="submit"
                    disabled={bioSaving}
                    className="min-h-[44px] px-5 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 cursor-pointer disabled:opacity-60"
                  >
                    {bioSaving ? 'Menyimpan...' : 'Simpan Biodata'}
                  </button>
                </div>
              </form>
            ) : (
              <div className="space-y-4">
                <div className="bg-slate-900 text-white rounded-2xl p-5 flex items-center justify-between">
                  <div>
                    <p className="text-xs text-slate-400">Tarif Gaji Harian Aktif</p>
                    <p className="text-2xl font-bold font-mono tabular-nums mt-1">
                      {formatRupiah(employee.dailyRate)} / hari
                    </p>
                    <p className="text-[11px] text-slate-400 mt-1">
                      Rekening: {employee.bankName || '-'} · {employee.bankAccount || '-'}
                    </p>
                  </div>
                  <Banknote className="w-8 h-8 text-emerald-400" />
                </div>

                <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
                  <div className="px-5 py-4 border-b border-slate-100">
                    <h3 className="text-sm font-bold text-slate-900">Slip Gaji Diterbitkan</h3>
                  </div>
                  {payrolls.length === 0 ? (
                    <div className="p-8 text-center text-xs text-slate-500">
                      Belum ada slip gaji yang diterbitkan oleh Backoffice Management.
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {payrolls.map((pay) => (
                        <div key={pay.id} className="p-4 sm:p-5 space-y-2 text-xs">
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-slate-900 tabular-nums">
                              {formatDateDisplay(pay.periodStart)} s/d {formatDateDisplay(pay.periodEnd)}
                            </span>
                            <span
                              className={`font-bold ${
                                pay.status === 'paid' ? 'text-emerald-700' : 'text-amber-600'
                              }`}
                            >
                              {pay.status === 'paid'
                                ? `Dibayar (${formatDateDisplay(pay.paidDate)})`
                                : 'Draft'}
                            </span>
                          </div>
                          <div className="flex items-center justify-between text-slate-600">
                            <span>
                              {pay.presentDays} hari masuk × {formatRupiah(pay.dailyRate)}
                            </span>
                            <span className="font-mono tabular-nums font-bold text-slate-900 text-sm">
                              {formatRupiah(pay.totalPay)}
                            </span>
                          </div>
                          {(pay.allowance > 0 || pay.deduction > 0) && (
                            <p className="text-[11px] text-slate-500 font-mono tabular-nums">
                              Tunjangan: +{formatRupiah(pay.allowance)} · Potongan: -{formatRupiah(pay.deduction)}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      {/* Fixed Bottom Navigation Bar (5 Tabs: Beranda, Presensi, Cuti, Laporan, Profil) */}
      <nav
        aria-label="Navigasi Mobile Karyawan"
        className="fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 pb-safe"
      >
        <div className="max-w-lg mx-auto grid grid-cols-5 h-16 items-center">
          {navTabs.map((item) => {
            const active = tab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setTab(item.key)}
                className={`min-h-[44px] flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
                  active ? 'text-emerald-600' : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                {item.icon}
                <span className="text-[10px] font-semibold tracking-tight leading-none">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Live Selfie Camera Modal */}
      {cameraMode && (
        <SelfieCameraModal
          mode={cameraMode}
          officeLocation={schedule?.officeLocation || 'Kantor Pusat'}
          submitting={clockSubmitting}
          onConfirm={handleSelfieConfirm}
          onClose={() => setCameraMode(null)}
        />
      )}

      {/* Bottom Sheet: Ajukan Cuti */}
      {leaveModalOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-sm sm:p-4">
          <div className="w-full max-w-md bg-white rounded-t-3xl sm:rounded-3xl p-6 space-y-4 shadow-2xl border border-slate-200">
            <div className="sm:hidden w-10 h-1.5 bg-slate-300 rounded-full mx-auto -mt-2 mb-2" />
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Form Pengajuan Cuti</h3>
              <button
                type="button"
                onClick={() => setLeaveModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleLeaveSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Jenis Cuti / Izin
                </label>
                <select
                  value={leaveForm.leaveType}
                  onChange={(e) =>
                    setLeaveForm({ ...leaveForm, leaveType: e.target.value as LeaveType })
                  }
                  className="w-full px-3 py-2.5 text-sm rounded-xl border border-slate-200 bg-white"
                >
                  <option value="Cuti Tahunan">Cuti Tahunan</option>
                  <option value="Sakit">Sakit</option>
                  <option value="Izin Khusus">Izin Khusus</option>
                  <option value="Cuti Melahirkan">Cuti Melahirkan</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Mulai ({formatDateDisplay(leaveForm.startDate)})
                  </label>
                  <input
                    type="date"
                    required
                    value={leaveForm.startDate}
                    onChange={(e) => setLeaveForm({ ...leaveForm, startDate: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Selesai ({formatDateDisplay(leaveForm.endDate)})
                  </label>
                  <input
                    type="date"
                    required
                    min={leaveForm.startDate}
                    value={leaveForm.endDate}
                    onChange={(e) => setLeaveForm({ ...leaveForm, endDate: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200"
                  />
                </div>
              </div>

              <p className="text-xs text-slate-500 tabular-nums">
                Durasi pengajuan:{' '}
                <strong className="text-slate-900">
                  {calculateDaysInclusive(leaveForm.startDate, leaveForm.endDate)} hari
                </strong>
              </p>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Alasan Cuti
                </label>
                <textarea
                  required
                  minLength={3}
                  rows={3}
                  value={leaveForm.reason}
                  onChange={(e) => setLeaveForm({ ...leaveForm, reason: e.target.value })}
                  placeholder="Tuliskan alasan pengajuan cuti Anda..."
                  className="w-full px-3 py-2.5 text-sm rounded-xl border border-slate-200"
                />
              </div>

              <button
                type="submit"
                disabled={leaveSubmitting}
                className="w-full min-h-[48px] rounded-2xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 cursor-pointer disabled:opacity-60"
              >
                {leaveSubmitting ? 'Mengirim...' : 'Kirim Pengajuan Cuti'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Selfie Photo Lightbox */}
      {previewSrc && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4"
          onClick={() => setPreviewSrc(null)}
        >
          <img
            src={previewSrc}
            alt="Foto selfie presensi"
            className="max-w-sm w-full aspect-square object-cover rounded-3xl shadow-2xl border border-white/20"
          />
        </div>
      )}
    </div>
  );
};
