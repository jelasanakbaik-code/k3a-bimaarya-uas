import React, { useEffect, useMemo, useState } from 'react';
import {
  Banknote,
  CalendarClock,
  CheckSquare,
  LayoutDashboard,
  LogOut,
  Menu,
  Smartphone,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import {
  ensureDefaultWorkSchedule,
  reviewLeaveRequest,
  seedDefaultPositionsAndSample,
  subscribeAllAttendances,
  subscribeAllLeaves,
  subscribeAllPayrolls,
  subscribeEmployees,
  subscribePositions,
  subscribeWorkSchedule,
} from '../../services/hrmService';
import type {
  AdminProfile,
  AttendanceRecord,
  Employee,
  LeaveRequest,
  PayrollRecord,
  Position,
  WorkSchedule,
} from '../../types/hrm';
import {
  currentMonthRangeISO,
  formatDateDisplay,
  formatRupiah,
  todayISO,
} from '../../utils/dateFormat';
import { PWAInstallButton } from '../PWAInstallButton';
import { AttendanceLeaveManager } from './AttendanceLeaveManager';
import { EmployeePositionManager } from './EmployeePositionManager';
import { PayrollManager } from './PayrollManager';
import { WorkScheduleManager } from './WorkScheduleManager';

type SectionKey = 'overview' | 'employees' | 'schedule' | 'attendance' | 'payroll';

interface BackofficeLayoutProps {
  admin: AdminProfile;
  onLogout: () => Promise<void>;
  onSwitchToMobilePortal: () => void;
}

export const BackofficeLayout: React.FC<BackofficeLayoutProps> = ({
  admin,
  onLogout,
  onSwitchToMobilePortal,
}) => {
  const [section, setSection] = useState<SectionKey>('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [positions, setPositions] = useState<Position[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [schedule, setSchedule] = useState<WorkSchedule | null>(null);
  const [attendances, setAttendances] = useState<AttendanceRecord[]>([]);
  const [leaves, setLeaves] = useState<LeaveRequest[]>([]);
  const [payrollRecords, setPayrollRecords] = useState<PayrollRecord[]>([]);
  const [seeding, setSeeding] = useState(false);

  useEffect(() => {
    void ensureDefaultWorkSchedule();
    const unsub1 = subscribePositions(setPositions);
    const unsub2 = subscribeEmployees(setEmployees);
    const unsub3 = subscribeWorkSchedule(setSchedule);
    const unsub4 = subscribeAllAttendances(setAttendances);
    const unsub5 = subscribeAllLeaves(setLeaves);
    const unsub6 = subscribeAllPayrolls(setPayrollRecords);
    return () => {
      unsub1();
      unsub2();
      unsub3();
      unsub4();
      unsub5();
      unsub6();
    };
  }, []);

  const today = todayISO();
  const monthRange = currentMonthRangeISO();

  const metrics = useMemo(() => {
    const activeEmployees = employees.filter((e) => e.status === 'active');
    const todayPresent = attendances.filter(
      (a) => a.date === today && (a.status === 'hadir' || a.status === 'terlambat')
    ).length;
    const pendingLeaves = leaves.filter((l) => l.status === 'pending');

    const estimatedMonthPayroll = activeEmployees.reduce((sum, emp) => {
      const days = attendances.filter(
        (a) =>
          a.employeeId === emp.id &&
          a.date >= monthRange.start &&
          a.date <= monthRange.end &&
          (a.status === 'hadir' || a.status === 'terlambat')
      ).length;
      return sum + days * emp.dailyRate;
    }, 0);

    return {
      activeCount: activeEmployees.length,
      todayPresent,
      pendingLeaves,
      estimatedMonthPayroll,
    };
  }, [employees, attendances, leaves, today, monthRange]);

  const navItems: { key: SectionKey; label: string; icon: React.ReactNode }[] = [
    { key: 'overview', label: 'Ringkasan', icon: <LayoutDashboard className="w-4 h-4" /> },
    { key: 'employees', label: 'Karyawan & Jabatan', icon: <Users className="w-4 h-4" /> },
    { key: 'schedule', label: 'Hari & Jam Kerja', icon: <CalendarClock className="w-4 h-4" /> },
    { key: 'attendance', label: 'Kehadiran & Cuti', icon: <CheckSquare className="w-4 h-4" /> },
    { key: 'payroll', label: 'Payroll Harian', icon: <Banknote className="w-4 h-4" /> },
  ];

  const sectionTitleMap: Record<SectionKey, string> = {
    overview: 'Ringkasan Operasional',
    employees: 'Data Karyawan & Jabatan',
    schedule: 'Hari & Jam Kerja',
    attendance: 'Kehadiran & Cuti Approval',
    payroll: 'Payroll Harian',
  };

  const handleSeedPositions = async () => {
    setSeeding(true);
    try {
      await seedDefaultPositionsAndSample();
    } finally {
      setSeeding(false);
    }
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-slate-900 text-slate-200 w-64">
      <div className="h-16 px-5 flex items-center justify-between border-b border-slate-800">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-emerald-500 flex items-center justify-center text-slate-950 font-bold font-display">
            K
          </div>
          <span className="text-base font-bold text-white tracking-tight font-display">
            KerjaFlow
          </span>
        </div>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
        {navItems.map((item) => {
          const active = section === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => {
                setSection(item.key);
                setSidebarOpen(false);
              }}
              className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                active
                  ? 'bg-emerald-500/15 text-emerald-400'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <span className="flex items-center gap-3">
                {item.icon}
                <span>{item.label}</span>
              </span>
              {item.key === 'attendance' && metrics.pendingLeaves.length > 0 && (
                <span className="font-mono tabular-nums text-[11px] text-amber-400">
                  {metrics.pendingLeaves.length}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="p-3 border-t border-slate-800 space-y-2">
        <button
          type="button"
          onClick={onSwitchToMobilePortal}
          className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white transition-colors cursor-pointer"
        >
          <Smartphone className="w-4 h-4 text-emerald-400" />
          <span>Switch ke Login Mobile</span>
        </button>

        <div className="flex items-center gap-3 px-2 py-2">
          <img
            src="/src/assets/images/avatar_hr_admin_1796354970811.jpg"
            alt={admin.fullName}
            referrerPolicy="no-referrer"
            className="w-9 h-9 rounded-full object-cover border border-slate-700 shrink-0"
          />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-white truncate">{admin.fullName}</p>
            <p className="text-[11px] text-slate-400 truncate">{admin.email}</p>
          </div>
          <button
            type="button"
            onClick={() => void onLogout()}
            title="Keluar"
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block shrink-0">{sidebarContent}</aside>

      {/* Mobile/Tablet Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={() => setSidebarOpen(false)}
          />
          <div className="relative z-10">{sidebarContent}</div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-8 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
              aria-label="Buka menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="text-xs sm:text-sm text-slate-500 truncate">
              <span>Backoffice</span>
              <span className="mx-2 text-slate-300">/</span>
              <span className="font-semibold text-slate-900">{sectionTitleMap[section]}</span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="hidden sm:inline text-xs font-medium text-slate-500 tabular-nums">
              {formatDateDisplay(today)}
            </span>
            <PWAInstallButton />
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-7xl w-full mx-auto space-y-6">
          {section === 'overview' && (
            <>
              {positions.length === 0 && (
                <div className="bg-slate-900 text-white rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h3 className="text-sm font-bold">Mulai Cepat Master Jabatan</h3>
                    <p className="text-xs text-slate-300 mt-1">
                      Belum ada daftar jabatan. Muat 4 jabatan standar beserta tarif harian agar Anda dapat langsung menambahkan karyawan dan akun ESS.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={seeding}
                    onClick={handleSeedPositions}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500 text-slate-950 text-xs font-bold hover:bg-emerald-400 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>{seeding ? 'Menyiapkan...' : 'Buat Jabatan Standar'}</span>
                  </button>
                </div>
              )}

              {/* 4-Column Metric Strip */}
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                <div className="bg-white border border-slate-200 rounded-2xl p-5">
                  <p className="text-xs font-medium text-slate-500">Karyawan Aktif</p>
                  <p className="text-2xl font-bold text-slate-900 mt-2 font-mono tabular-nums">
                    {metrics.activeCount}
                  </p>
                  <p className="text-xs text-slate-400 mt-1">
                    {employees.filter((e) => e.essEnabled).length} akun ESS aktif
                  </p>
                </div>

                <div className="bg-white border border-slate-200 rounded-2xl p-5">
                  <p className="text-xs font-medium text-slate-500">Hadir Hari Ini</p>
                  <p className="text-2xl font-bold text-emerald-700 mt-2 font-mono tabular-nums">
                    {metrics.todayPresent}
                  </p>
                  <p className="text-xs text-slate-400 mt-1 tabular-nums">
                    Per {formatDateDisplay(today)}
                  </p>
                </div>

                <div className="bg-white border border-slate-200 rounded-2xl p-5">
                  <p className="text-xs font-medium text-slate-500">Cuti Menunggu Approval</p>
                  <p className="text-2xl font-bold text-amber-600 mt-2 font-mono tabular-nums">
                    {metrics.pendingLeaves.length}
                  </p>
                  <p className="text-xs text-slate-400 mt-1">Perlu keputusan HRD</p>
                </div>

                <div className="bg-white border border-slate-200 rounded-2xl p-5">
                  <p className="text-xs font-medium text-slate-500">Akumulasi Payroll Bulan Ini</p>
                  <p className="text-2xl font-bold text-slate-900 mt-2 font-mono tabular-nums">
                    {formatRupiah(metrics.estimatedMonthPayroll)}
                  </p>
                  <p className="text-xs text-slate-400 mt-1 tabular-nums">
                    {formatDateDisplay(monthRange.start)} – {formatDateDisplay(monthRange.end)}
                  </p>
                </div>
              </div>

              {/* Recent Attendance + Pending Leave Grid */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
                  <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                    <h3 className="text-sm font-bold text-slate-900">Presensi Selfie Terbaru</h3>
                    <button
                      type="button"
                      onClick={() => setSection('attendance')}
                      className="text-xs font-semibold text-emerald-700 hover:underline cursor-pointer"
                    >
                      Lihat Semua
                    </button>
                  </div>
                  {attendances.length === 0 ? (
                    <div className="p-8 text-center text-xs text-slate-500">
                      Belum ada data clock-in karyawan hari ini.
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {attendances.slice(0, 5).map((att) => (
                        <div key={att.id} className="px-5 py-3.5 flex items-center justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            {att.clockInPhoto && (
                              <img
                                src={att.clockInPhoto}
                                alt={att.employeeName}
                                className="w-10 h-10 rounded-xl object-cover border border-slate-200 shrink-0"
                              />
                            )}
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-slate-900 truncate">
                                {att.employeeName}
                              </p>
                              <p className="text-[11px] text-slate-500 truncate tabular-nums">
                                {formatDateDisplay(att.date)} · Masuk {att.clockInTime}
                                {att.clockOutTime ? ` · Pulang ${att.clockOutTime}` : ''}
                              </p>
                            </div>
                          </div>
                          <span
                            className={`text-xs font-semibold shrink-0 ${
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

                <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
                  <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                    <h3 className="text-sm font-bold text-slate-900">Antrean Approval Cuti</h3>
                    <button
                      type="button"
                      onClick={() => setSection('attendance')}
                      className="text-xs font-semibold text-emerald-700 hover:underline cursor-pointer"
                    >
                      Kelola Cuti
                    </button>
                  </div>
                  {metrics.pendingLeaves.length === 0 ? (
                    <div className="p-8 text-center text-xs text-slate-500">
                      Tidak ada pengajuan cuti yang menunggu persetujuan.
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {metrics.pendingLeaves.slice(0, 5).map((lv) => (
                        <div key={lv.id} className="px-5 py-3.5 flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-slate-900 truncate">
                              {lv.employeeName} · {lv.leaveType}
                            </p>
                            <p className="text-[11px] text-slate-500 tabular-nums mt-0.5">
                              {formatDateDisplay(lv.startDate)} – {formatDateDisplay(lv.endDate)} ({lv.totalDays} hari)
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() =>
                                void reviewLeaveRequest(lv.id, 'approved', admin.fullName, 'Disetujui')
                              }
                              className="px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white text-[11px] font-semibold hover:bg-emerald-700 cursor-pointer"
                            >
                              Setujui
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                void reviewLeaveRequest(lv.id, 'rejected', admin.fullName, 'Ditolak')
                              }
                              className="px-2.5 py-1.5 rounded-lg border border-red-200 text-red-700 text-[11px] font-semibold hover:bg-red-50 cursor-pointer"
                            >
                              Tolak
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </>
          )}

          {section === 'employees' && (
            <EmployeePositionManager employees={employees} positions={positions} />
          )}

          {section === 'schedule' && <WorkScheduleManager schedule={schedule} />}

          {section === 'attendance' && (
            <AttendanceLeaveManager
              attendances={attendances}
              leaves={leaves}
              adminName={admin.fullName}
            />
          )}

          {section === 'payroll' && (
            <PayrollManager
              employees={employees}
              attendances={attendances}
              payrollRecords={payrollRecords}
            />
          )}
        </main>
      </div>
    </div>
  );
};
