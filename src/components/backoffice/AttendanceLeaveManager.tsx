import React, { useMemo, useState } from 'react';
import { CalendarDays, Camera, Check, Search, X } from 'lucide-react';
import {
  adminUpdateAttendanceStatus,
  reviewLeaveRequest,
} from '../../services/hrmService';
import type { AttendanceRecord, AttendanceStatus, LeaveRequest } from '../../types/hrm';
import { formatDateDisplay } from '../../utils/dateFormat';

interface Props {
  attendances: AttendanceRecord[];
  leaves: LeaveRequest[];
  adminName: string;
}

export const AttendanceLeaveManager: React.FC<Props> = ({
  attendances,
  leaves,
  adminName,
}) => {
  const [subTab, setSubTab] = useState<'attendance' | 'leaves'>('attendance');
  const [dateFilter, setDateFilter] = useState('');
  const [search, setSearch] = useState('');
  const [leaveFilter, setLeaveFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');
  const [photoPreview, setPhotoPreview] = useState<{
    src: string;
    title: string;
    subtitle: string;
  } | null>(null);
  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [reviewNoteMap, setReviewNoteMap] = useState<Record<string, string>>({});

  const filteredAttendances = useMemo(() => {
    const q = search.trim().toLowerCase();
    return attendances.filter((a) => {
      const matchDate = !dateFilter || a.date === dateFilter;
      const matchQuery =
        !q ||
        a.employeeName.toLowerCase().includes(q) ||
        a.employeeCode.toLowerCase().includes(q);
      return matchDate && matchQuery;
    });
  }, [attendances, dateFilter, search]);

  const filteredLeaves = useMemo(() => {
    return leaves.filter((l) => leaveFilter === 'all' || l.status === leaveFilter);
  }, [leaves, leaveFilter]);

  const pendingCount = useMemo(
    () => leaves.filter((l) => l.status === 'pending').length,
    [leaves]
  );

  const handleLeaveDecision = async (leaveId: string, decision: 'approved' | 'rejected') => {
    setReviewingId(leaveId);
    try {
      await reviewLeaveRequest(
        leaveId,
        decision,
        adminName,
        reviewNoteMap[leaveId] || (decision === 'approved' ? 'Disetujui manajemen' : 'Ditolak manajemen')
      );
    } finally {
      setReviewingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-xl">
        <button
          type="button"
          onClick={() => setSubTab('attendance')}
          className={`px-4 py-2 text-xs font-semibold rounded-lg whitespace-nowrap transition-colors cursor-pointer ${
            subTab === 'attendance'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Data Kehadiran ({attendances.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab('leaves')}
          className={`px-4 py-2 text-xs font-semibold rounded-lg whitespace-nowrap transition-colors cursor-pointer ${
            subTab === 'leaves'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Cuti Approval ({pendingCount} Menunggu)
        </button>
      </div>

      {subTab === 'attendance' ? (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari karyawan atau NIP..."
                className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-200"
              />
            </div>

            <div className="flex items-center gap-2">
              <CalendarDays className="w-4 h-4 text-slate-400" />
              <input
                type="date"
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                className="px-3 py-1.5 text-xs rounded-lg border border-slate-200"
              />
              {dateFilter && (
                <button
                  type="button"
                  onClick={() => setDateFilter('')}
                  className="text-xs text-slate-500 hover:text-slate-900 underline"
                >
                  Semua Tanggal
                </button>
              )}
            </div>
          </div>

          {filteredAttendances.length === 0 ? (
            <div className="p-12 text-center">
              <Camera className="w-8 h-8 text-slate-300 mx-auto mb-2" />
              <p className="text-sm font-semibold text-slate-900">Belum ada catatan kehadiran</p>
              <p className="text-xs text-slate-500 mt-1">
                Presensi selfie karyawan dari Mobile PWA akan muncul secara real-time di sini.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold text-slate-500">
                    <th className="py-3 px-4">Tanggal</th>
                    <th className="py-3 px-4">Karyawan</th>
                    <th className="py-3 px-4">Clock-In &amp; Selfie</th>
                    <th className="py-3 px-4">Clock-Out &amp; Selfie</th>
                    <th className="py-3 px-4">Lokasi &amp; Catatan</th>
                    <th className="py-3 px-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {filteredAttendances.map((att) => (
                    <tr key={att.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-mono tabular-nums font-medium text-slate-900 whitespace-nowrap">
                        {formatDateDisplay(att.date)}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900">{att.employeeName}</div>
                        <div className="text-slate-500 mt-0.5">
                          {att.employeeCode} · {att.positionTitle}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2.5">
                          {att.clockInPhoto && (
                            <button
                              type="button"
                              onClick={() =>
                                setPhotoPreview({
                                  src: att.clockInPhoto,
                                  title: `Selfie Masuk — ${att.employeeName}`,
                                  subtitle: `${formatDateDisplay(att.date)} · ${att.clockInTime}`,
                                })
                              }
                              className="w-9 h-9 rounded-lg overflow-hidden border border-slate-200 shrink-0 hover:ring-2 hover:ring-emerald-500 cursor-pointer"
                            >
                              <img
                                src={att.clockInPhoto}
                                alt={`Selfie masuk ${att.employeeName}`}
                                className="w-full h-full object-cover"
                              />
                            </button>
                          )}
                          <span className="font-mono tabular-nums font-semibold text-slate-900">
                            {att.clockInTime}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        {att.clockOutTime ? (
                          <div className="flex items-center gap-2.5">
                            {att.clockOutPhoto && (
                              <button
                                type="button"
                                onClick={() =>
                                  setPhotoPreview({
                                    src: att.clockOutPhoto,
                                    title: `Selfie Pulang — ${att.employeeName}`,
                                    subtitle: `${formatDateDisplay(att.date)} · ${att.clockOutTime}`,
                                  })
                                }
                                className="w-9 h-9 rounded-lg overflow-hidden border border-slate-200 shrink-0 hover:ring-2 hover:ring-slate-900 cursor-pointer"
                              >
                                <img
                                  src={att.clockOutPhoto}
                                  alt={`Selfie pulang ${att.employeeName}`}
                                  className="w-full h-full object-cover"
                                />
                              </button>
                            )}
                            <span className="font-mono tabular-nums font-semibold text-slate-900">
                              {att.clockOutTime}
                            </span>
                          </div>
                        ) : (
                          <span className="text-slate-400">Belum Clock-Out</span>
                        )}
                      </td>
                      <td className="py-3 px-4 max-w-[200px]">
                        <div className="truncate text-slate-700">{att.workLocation}</div>
                        {att.notes && <div className="truncate text-slate-400 mt-0.5">{att.notes}</div>}
                      </td>
                      <td className="py-3 px-4">
                        <select
                          value={att.status}
                          onChange={(e) =>
                            void adminUpdateAttendanceStatus(att.id, {
                              status: e.target.value as AttendanceStatus,
                              notes: att.notes,
                            })
                          }
                          className={`px-2.5 py-1 rounded-lg border text-xs font-semibold bg-white cursor-pointer ${
                            att.status === 'hadir'
                              ? 'border-emerald-200 text-emerald-700'
                              : att.status === 'terlambat'
                                ? 'border-amber-200 text-amber-700'
                                : 'border-slate-200 text-slate-700'
                          }`}
                        >
                          <option value="hadir">Hadir</option>
                          <option value="terlambat">Terlambat</option>
                          <option value="izin">Izin</option>
                          <option value="alpha">Alpha</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex items-center justify-between gap-3">
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {(['all', 'pending', 'approved', 'rejected'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setLeaveFilter(st)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap cursor-pointer ${
                    leaveFilter === st
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {st === 'all'
                    ? 'Semua'
                    : st === 'pending'
                      ? 'Menunggu'
                      : st === 'approved'
                        ? 'Disetujui'
                        : 'Ditolak'}
                </button>
              ))}
            </div>
          </div>

          {filteredLeaves.length === 0 ? (
            <div className="p-12 text-center">
              <p className="text-sm font-semibold text-slate-900">Tidak ada pengajuan cuti</p>
              <p className="text-xs text-slate-500 mt-1">
                Pengajuan cuti dari aplikasi Mobile Karyawan akan muncul di daftar ini.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {filteredLeaves.map((leave) => (
                <div
                  key={leave.id}
                  className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-slate-50/50"
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-bold text-slate-900 text-sm">{leave.employeeName}</span>
                      <span className="text-slate-400">·</span>
                      <span className="text-slate-600">{leave.positionTitle}</span>
                      <span className="text-slate-400">·</span>
                      <span className="font-semibold text-slate-800">{leave.leaveType}</span>
                    </div>
                    <p className="text-xs text-slate-600 tabular-nums">
                      Periode: <strong>{formatDateDisplay(leave.startDate)}</strong> s/d{' '}
                      <strong>{formatDateDisplay(leave.endDate)}</strong> ({leave.totalDays} hari)
                    </p>
                    <p className="text-xs text-slate-500">Alasan: {leave.reason}</p>
                    {leave.reviewNote && (
                      <p className="text-xs text-slate-500">
                        Catatan Reviewer ({leave.reviewedBy}): {leave.reviewNote}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
                    {leave.status === 'pending' ? (
                      <>
                        <input
                          type="text"
                          value={reviewNoteMap[leave.id] || ''}
                          onChange={(e) =>
                            setReviewNoteMap({ ...reviewNoteMap, [leave.id]: e.target.value })
                          }
                          placeholder="Catatan approval (opsional)"
                          className="px-3 py-2 text-xs rounded-xl border border-slate-200 w-full sm:w-48"
                        />
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={reviewingId === leave.id}
                            onClick={() => void handleLeaveDecision(leave.id, 'approved')}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 cursor-pointer disabled:opacity-50"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>Setujui</span>
                          </button>
                          <button
                            type="button"
                            disabled={reviewingId === leave.id}
                            onClick={() => void handleLeaveDecision(leave.id, 'rejected')}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-red-200 text-red-700 text-xs font-semibold hover:bg-red-50 cursor-pointer disabled:opacity-50"
                          >
                            <X className="w-3.5 h-3.5" />
                            <span>Tolak</span>
                          </button>
                        </div>
                      </>
                    ) : (
                      <span
                        className={`text-xs font-semibold ${
                          leave.status === 'approved' ? 'text-emerald-700' : 'text-red-700'
                        }`}
                      >
                        {leave.status === 'approved' ? 'Disetujui' : 'Ditolak'}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Lightbox Preview Foto Selfie */}
      {photoPreview && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-4"
          onClick={() => setPhotoPreview(null)}
        >
          <div
            className="w-full max-w-sm bg-white rounded-2xl overflow-hidden border border-slate-200 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100">
              <div>
                <h4 className="text-sm font-bold text-slate-900">{photoPreview.title}</h4>
                <p className="text-xs text-slate-500 tabular-nums">{photoPreview.subtitle}</p>
              </div>
              <button
                type="button"
                onClick={() => setPhotoPreview(null)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <img
              src={photoPreview.src}
              alt={photoPreview.title}
              className="w-full aspect-square object-cover"
            />
          </div>
        </div>
      )}
    </div>
  );
};
