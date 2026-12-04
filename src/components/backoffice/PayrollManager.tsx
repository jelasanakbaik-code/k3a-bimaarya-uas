import React, { useMemo, useState } from 'react';
import { Banknote, CheckCircle2, Trash2 } from 'lucide-react';
import { deletePayrollRecord, savePayrollRecord } from '../../services/hrmService';
import type { AttendanceRecord, Employee, PayrollRecord } from '../../types/hrm';
import {
  currentMonthRangeISO,
  formatDateDisplay,
  formatRupiah,
  todayISO,
} from '../../utils/dateFormat';

interface Props {
  employees: Employee[];
  attendances: AttendanceRecord[];
  payrollRecords: PayrollRecord[];
}

export const PayrollManager: React.FC<Props> = ({
  employees,
  attendances,
  payrollRecords,
}) => {
  const initialRange = currentMonthRangeISO();
  const [periodStart, setPeriodStart] = useState(initialRange.start);
  const [periodEnd, setPeriodEnd] = useState(initialRange.end);
  const [adjustments, setAdjustments] = useState<
    Record<string, { allowance: number; deduction: number }>
  >({});
  const [savingEmpId, setSavingEmpId] = useState<string | null>(null);
  const [bulkSaving, setBulkSaving] = useState(false);

  // Daily Payroll Engine: counts recorded attendance days ('hadir' or 'terlambat') * dailyRate
  const computedRows = useMemo(() => {
    return employees.map((emp) => {
      const empAtt = attendances.filter(
        (a) =>
          a.employeeId === emp.id &&
          a.date >= periodStart &&
          a.date <= periodEnd &&
          (a.status === 'hadir' || a.status === 'terlambat')
      );
      const presentDays = empAtt.length;
      const lateDays = empAtt.filter((a) => a.status === 'terlambat').length;
      const adj = adjustments[emp.id] || { allowance: 0, deduction: 0 };
      const grossDailyPay = presentDays * emp.dailyRate;
      const totalPay = Math.max(0, grossDailyPay + adj.allowance - adj.deduction);

      const existingSlip = payrollRecords.find(
        (p) =>
          p.employeeId === emp.id &&
          p.periodStart === periodStart &&
          p.periodEnd === periodEnd
      );

      return {
        employee: emp,
        presentDays,
        lateDays,
        grossDailyPay,
        allowance: adj.allowance,
        deduction: adj.deduction,
        totalPay,
        existingSlip,
      };
    });
  }, [employees, attendances, periodStart, periodEnd, adjustments, payrollRecords]);

  const totalDisbursement = useMemo(
    () => computedRows.reduce((sum, r) => sum + r.totalPay, 0),
    [computedRows]
  );

  const handleSaveSlip = async (
    row: (typeof computedRows)[number],
    status: 'draft' | 'paid'
  ) => {
    setSavingEmpId(row.employee.id);
    try {
      await savePayrollRecord({
        id: row.existingSlip?.id,
        employee: row.employee,
        periodStart,
        periodEnd,
        presentDays: row.presentDays,
        lateDays: row.lateDays,
        dailyRate: row.employee.dailyRate,
        allowance: row.allowance,
        deduction: row.deduction,
        status,
        paidDate: status === 'paid' ? todayISO() : '',
        notes: `Payroll harian ${row.presentDays} hari masuk (${formatDateDisplay(periodStart)} - ${formatDateDisplay(periodEnd)})`,
      });
    } finally {
      setSavingEmpId(null);
    }
  };

  const handleGenerateAllSlips = async () => {
    setBulkSaving(true);
    try {
      for (const row of computedRows) {
        await savePayrollRecord({
          id: row.existingSlip?.id,
          employee: row.employee,
          periodStart,
          periodEnd,
          presentDays: row.presentDays,
          lateDays: row.lateDays,
          dailyRate: row.employee.dailyRate,
          allowance: row.allowance,
          deduction: row.deduction,
          status: row.existingSlip?.status || 'draft',
          paidDate: row.existingSlip?.paidDate || '',
          notes: `Payroll harian ${row.presentDays} hari masuk`,
        });
      }
    } finally {
      setBulkSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Period & Summary Controls */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-4">
          <div>
            <label className="block text-[11px] font-semibold text-slate-500 mb-1">
              Dari Tanggal ({formatDateDisplay(periodStart)})
            </label>
            <input
              type="date"
              value={periodStart}
              onChange={(e) => setPeriodStart(e.target.value)}
              className="px-3 py-2 text-xs rounded-xl border border-slate-200 font-mono tabular-nums"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-500 mb-1">
              Sampai Tanggal ({formatDateDisplay(periodEnd)})
            </label>
            <input
              type="date"
              value={periodEnd}
              onChange={(e) => setPeriodEnd(e.target.value)}
              className="px-3 py-2 text-xs rounded-xl border border-slate-200 font-mono tabular-nums"
            />
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-4">
          <div className="text-left sm:text-right">
            <p className="text-xs text-slate-500">Total Estimasi Payroll Periode Ini</p>
            <p className="text-xl font-bold text-slate-900 font-mono tabular-nums">
              {formatRupiah(totalDisbursement)}
            </p>
          </div>
          <button
            type="button"
            disabled={bulkSaving || computedRows.length === 0}
            onClick={handleGenerateAllSlips}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 whitespace-nowrap cursor-pointer disabled:opacity-50"
          >
            <Banknote className="w-4 h-4" />
            <span>{bulkSaving ? 'Menyimpan...' : 'Terbitkan Semua Slip'}</span>
          </button>
        </div>
      </div>

      {/* Live Daily Payroll Calculation Table */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Perhitungan Payroll Harian ({formatDateDisplay(periodStart)} s/d {formatDateDisplay(periodEnd)})
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Rumus otomatis: (Jumlah Hari Tercatat Masuk × Tarif Harian) + Tunjangan - Potongan
            </p>
          </div>
        </div>

        {computedRows.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-sm font-semibold text-slate-900">Belum ada data karyawan</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold text-slate-500">
                  <th className="py-3 px-4">Karyawan</th>
                  <th className="py-3 px-4 text-right">Tarif/Hari</th>
                  <th className="py-3 px-4 text-right">Hari Masuk</th>
                  <th className="py-3 px-4 text-right">Tunjangan (Rp)</th>
                  <th className="py-3 px-4 text-right">Potongan (Rp)</th>
                  <th className="py-3 px-4 text-right">Total Gaji</th>
                  <th className="py-3 px-4">Status Slip</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {computedRows.map((row) => {
                  const emp = row.employee;
                  return (
                    <tr key={emp.id} className="hover:bg-slate-50/60">
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900">{emp.fullName}</div>
                        <div className="text-slate-500 mt-0.5">
                          {emp.employeeCode} · {emp.positionTitle}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                        {formatRupiah(emp.dailyRate)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900">
                        {row.presentDays} hr
                        {row.lateDays > 0 && (
                          <span className="block text-[10px] font-normal text-amber-600">
                            ({row.lateDays} telat)
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <input
                          type="number"
                          min={0}
                          value={row.allowance}
                          onChange={(e) =>
                            setAdjustments({
                              ...adjustments,
                              [emp.id]: {
                                allowance: Math.max(0, Number(e.target.value) || 0),
                                deduction: row.deduction,
                              },
                            })
                          }
                          className="w-24 px-2 py-1 text-right text-xs rounded-lg border border-slate-200 font-mono tabular-nums"
                        />
                      </td>
                      <td className="py-3 px-4 text-right">
                        <input
                          type="number"
                          min={0}
                          value={row.deduction}
                          onChange={(e) =>
                            setAdjustments({
                              ...adjustments,
                              [emp.id]: {
                                allowance: row.allowance,
                                deduction: Math.max(0, Number(e.target.value) || 0),
                              },
                            })
                          }
                          className="w-24 px-2 py-1 text-right text-xs rounded-lg border border-slate-200 font-mono tabular-nums"
                        />
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-slate-900">
                        {formatRupiah(row.totalPay)}
                      </td>
                      <td className="py-3 px-4">
                        {row.existingSlip ? (
                          <span
                            className={`font-semibold ${
                              row.existingSlip.status === 'paid'
                                ? 'text-emerald-700'
                                : 'text-amber-700'
                            }`}
                          >
                            {row.existingSlip.status === 'paid'
                              ? `Dibayar (${formatDateDisplay(row.existingSlip.paidDate)})`
                              : 'Draft Terbit'}
                          </span>
                        ) : (
                          <span className="text-slate-400">Belum Terbit</span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            disabled={savingEmpId === emp.id}
                            onClick={() => void handleSaveSlip(row, 'draft')}
                            className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 font-medium whitespace-nowrap cursor-pointer disabled:opacity-50"
                          >
                            Simpan Slip
                          </button>
                          <button
                            type="button"
                            disabled={savingEmpId === emp.id}
                            onClick={() => void handleSaveSlip(row, 'paid')}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 font-medium whitespace-nowrap cursor-pointer disabled:opacity-50"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Bayar</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Published Payroll Ledger History */}
      {payrollRecords.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h3 className="text-sm font-bold text-slate-900">Arsip Slip Gaji Tersimpan</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold text-slate-500">
                  <th className="py-3 px-4">Karyawan</th>
                  <th className="py-3 px-4">Periode</th>
                  <th className="py-3 px-4 text-right">Hadir</th>
                  <th className="py-3 px-4 text-right">Total Dibayarkan</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Hapus</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {payrollRecords.map((rec) => (
                  <tr key={rec.id} className="hover:bg-slate-50/60">
                    <td className="py-3 px-4 font-semibold text-slate-900">
                      {rec.employeeName}{' '}
                      <span className="font-normal text-slate-500">({rec.positionTitle})</span>
                    </td>
                    <td className="py-3 px-4 tabular-nums text-slate-600">
                      {formatDateDisplay(rec.periodStart)} s/d {formatDateDisplay(rec.periodEnd)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">
                      {rec.presentDays} hr
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-slate-900">
                      {formatRupiah(rec.totalPay)}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`font-semibold ${
                          rec.status === 'paid' ? 'text-emerald-700' : 'text-amber-700'
                        }`}
                      >
                        {rec.status === 'paid'
                          ? `Lunas · ${formatDateDisplay(rec.paidDate)}`
                          : 'Draft'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => void deletePayrollRecord(rec.id)}
                        className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 cursor-pointer"
                        title="Hapus slip"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
