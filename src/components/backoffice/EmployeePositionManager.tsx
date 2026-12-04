import React, { useMemo, useState } from 'react';
import {
  Briefcase,
  ExternalLink,
  KeyRound,
  Mail,
  Pencil,
  Plus,
  Search,
  Send,
  ShieldAlert,
  Trash2,
  UserCheck,
  UserX,
  X,
} from 'lucide-react';
import { getProjectId, triggerEmployeePasswordReset } from '../../firebase';
import {
  createOrUpdateEmployee,
  deleteEmployee,
  deletePosition,
  provisionEmployeeEssCredentials,
  savePosition,
  toggleEmployeeEssAccess,
} from '../../services/hrmService';
import type { Employee, Position } from '../../types/hrm';
import { formatDateDisplay, formatRupiah, todayISO } from '../../utils/dateFormat';

interface Props {
  employees: Employee[];
  positions: Position[];
}

export const EmployeePositionManager: React.FC<Props> = ({ employees, positions }) => {
  const [subTab, setSubTab] = useState<'employees' | 'positions'>('employees');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');

  // Employee Form Modal
  const [empModalOpen, setEmpModalOpen] = useState(false);
  const [editingEmp, setEditingEmp] = useState<Employee | null>(null);
  const [empForm, setEmpForm] = useState({
    employeeCode: '',
    fullName: '',
    email: '',
    phone: '',
    address: '',
    nik: '',
    positionId: '',
    dailyRate: 185000,
    bankName: 'BCA',
    bankAccount: '',
    joinDate: todayISO(),
    status: 'active' as 'active' | 'inactive',
    essEnabled: true,
  });
  const [empSaving, setEmpSaving] = useState(false);
  const [empError, setEmpError] = useState('');

  // Position Form Modal
  const [posModalOpen, setPosModalOpen] = useState(false);
  const [editingPos, setEditingPos] = useState<Position | null>(null);
  const [posForm, setPosForm] = useState({
    title: '',
    department: '',
    defaultDailyRate: 200000,
    description: '',
  });
  const [posSaving, setPosSaving] = useState(false);

  // ESS Login Credentials Modal
  const [essModalEmp, setEssModalEmp] = useState<Employee | null>(null);
  const [essEmail, setEssEmail] = useState('');
  const [essPassword, setEssPassword] = useState('');
  const [essSaving, setEssSaving] = useState(false);
  const [essFeedback, setEssFeedback] = useState<{ type: 'ok' | 'err'; msg: string; showConsoleLink?: boolean } | null>(null);

  const filteredEmployees = useMemo(() => {
    const q = search.trim().toLowerCase();
    return employees.filter((e) => {
      const matchStatus = statusFilter === 'all' || e.status === statusFilter;
      const matchQuery =
        !q ||
        e.fullName.toLowerCase().includes(q) ||
        e.employeeCode.toLowerCase().includes(q) ||
        e.positionTitle.toLowerCase().includes(q) ||
        e.email.toLowerCase().includes(q);
      return matchStatus && matchQuery;
    });
  }, [employees, search, statusFilter]);

  const openAddEmployee = () => {
    const firstPos = positions[0];
    const nextNum = String(employees.length + 1).padStart(3, '0');
    setEditingEmp(null);
    setEmpForm({
      employeeCode: `EMP-${nextNum}`,
      fullName: '',
      email: '',
      phone: '',
      address: '',
      nik: '',
      positionId: firstPos?.id || '',
      dailyRate: firstPos?.defaultDailyRate || 185000,
      bankName: 'BCA',
      bankAccount: '',
      joinDate: todayISO(),
      status: 'active',
      essEnabled: true,
    });
    setEmpError('');
    setEmpModalOpen(true);
  };

  const openEditEmployee = (emp: Employee) => {
    setEditingEmp(emp);
    setEmpForm({
      employeeCode: emp.employeeCode,
      fullName: emp.fullName,
      email: emp.email,
      phone: emp.phone,
      address: emp.address,
      nik: emp.nik,
      positionId: emp.positionId,
      dailyRate: emp.dailyRate,
      bankName: emp.bankName,
      bankAccount: emp.bankAccount,
      joinDate: emp.joinDate,
      status: emp.status,
      essEnabled: emp.essEnabled,
    });
    setEmpError('');
    setEmpModalOpen(true);
  };

  const handleSaveEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    setEmpError('');
    const selectedPos = positions.find((p) => p.id === empForm.positionId);
    if (!selectedPos) {
      setEmpError('Pilih jabatan terlebih dahulu. Jika belum ada, buat jabatan pada tab Data Jabatan.');
      return;
    }
    setEmpSaving(true);
    try {
      await createOrUpdateEmployee({
        id: editingEmp?.id,
        employeeCode: empForm.employeeCode,
        fullName: empForm.fullName,
        email: empForm.email,
        phone: empForm.phone,
        address: empForm.address,
        nik: empForm.nik,
        positionId: selectedPos.id,
        positionTitle: selectedPos.title,
        department: selectedPos.department,
        dailyRate: empForm.dailyRate,
        bankName: empForm.bankName,
        bankAccount: empForm.bankAccount,
        joinDate: empForm.joinDate,
        status: empForm.status,
        essEnabled: empForm.essEnabled,
        authUid: editingEmp?.authUid || '',
      });
      setEmpModalOpen(false);
    } catch (err) {
      setEmpError((err as Error)?.message || 'Gagal menyimpan data karyawan.');
    } finally {
      setEmpSaving(false);
    }
  };

  const openAddPosition = () => {
    setEditingPos(null);
    setPosForm({ title: '', department: '', defaultDailyRate: 200000, description: '' });
    setPosModalOpen(true);
  };

  const openEditPosition = (pos: Position) => {
    setEditingPos(pos);
    setPosForm({
      title: pos.title,
      department: pos.department,
      defaultDailyRate: pos.defaultDailyRate,
      description: pos.description,
    });
    setPosModalOpen(true);
  };

  const handleSavePosition = async (e: React.FormEvent) => {
    e.preventDefault();
    setPosSaving(true);
    try {
      await savePosition({
        id: editingPos?.id,
        ...posForm,
      });
      setPosModalOpen(false);
    } finally {
      setPosSaving(false);
    }
  };

  const openEssModal = (emp: Employee) => {
    setEssModalEmp(emp);
    setEssEmail(emp.email);
    setEssPassword('');
    setEssFeedback(null);
  };

  const handleProvisionEss = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!essModalEmp) return;
    if (essPassword.length < 6) {
      setEssFeedback({ type: 'err', msg: 'Password minimal 6 karakter.' });
      return;
    }
    setEssSaving(true);
    setEssFeedback(null);
    try {
      await provisionEmployeeEssCredentials(essModalEmp, essEmail, essPassword);
      setEssFeedback({
        type: 'ok',
        msg: `Akun ESS berhasil dibuat untuk ${essEmail}. Karyawan kini dapat login di Mobile App Karyawan.`,
      });
      setEssPassword('');
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/operation-not-allowed') {
        setEssFeedback({
          type: 'err',
          msg: 'Provider Email/Password belum aktif di Firebase Authentication Console. Aktifkan terlebih dahulu agar password ESS dapat dibuat.',
          showConsoleLink: true,
        });
      } else if (code === 'auth/email-already-in-use') {
        setEssFeedback({
          type: 'err',
          msg: 'Email ini sudah terdaftar di Firebase Auth. Gunakan tombol Kirim Reset Password di bawah atau gunakan email lain.',
        });
      } else {
        setEssFeedback({
          type: 'err',
          msg: (err as Error)?.message || 'Gagal mengatur login ESS karyawan.',
        });
      }
    } finally {
      setEssSaving(false);
    }
  };

  const handleSendResetEmail = async () => {
    if (!essModalEmp) return;
    setEssSaving(true);
    setEssFeedback(null);
    try {
      await triggerEmployeePasswordReset(essEmail);
      setEssFeedback({
        type: 'ok',
        msg: `Email reset password telah dikirim ke ${essEmail}.`,
      });
    } catch (err) {
      setEssFeedback({
        type: 'err',
        msg: (err as Error)?.message || 'Gagal mengirim email reset password.',
      });
    } finally {
      setEssSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-xl w-fit">
          <button
            type="button"
            onClick={() => setSubTab('employees')}
            className={`px-4 py-2 text-xs font-semibold rounded-lg whitespace-nowrap transition-colors cursor-pointer ${
              subTab === 'employees'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Data Karyawan ({employees.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('positions')}
            className={`px-4 py-2 text-xs font-semibold rounded-lg whitespace-nowrap transition-colors cursor-pointer ${
              subTab === 'positions'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Data Jabatan ({positions.length})
          </button>
        </div>

        {subTab === 'employees' ? (
          <button
            type="button"
            onClick={openAddEmployee}
            disabled={positions.length === 0}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Karyawan</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={openAddPosition}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Jabatan</span>
          </button>
        )}
      </div>

      {subTab === 'employees' ? (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama, NIP, email, atau jabatan..."
                className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600"
              />
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
              {(['all', 'active', 'inactive'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap transition-colors cursor-pointer ${
                    statusFilter === st
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {st === 'all' ? 'Semua' : st === 'active' ? 'Aktif' : 'Nonaktif'}
                </button>
              ))}
            </div>
          </div>

          {filteredEmployees.length === 0 ? (
            <div className="p-12 text-center">
              <p className="text-sm font-semibold text-slate-900">Belum ada data karyawan</p>
              <p className="text-xs text-slate-500 mt-1">
                {positions.length === 0
                  ? 'Buat minimal satu jabatan terlebih dahulu di tab Data Jabatan.'
                  : 'Klik "Tambah Karyawan" untuk mendaftarkan karyawan baru dan akun login ESS.'}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold text-slate-500">
                    <th className="py-3 px-4">Karyawan</th>
                    <th className="py-3 px-4">Jabatan &amp; Divisi</th>
                    <th className="py-3 px-4 text-right">Upah Harian</th>
                    <th className="py-3 px-4">Tgl Bergabung</th>
                    <th className="py-3 px-4">Login ESS</th>
                    <th className="py-3 px-4 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {filteredEmployees.map((emp) => (
                    <tr key={emp.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900">{emp.fullName}</div>
                        <div className="text-slate-500 mt-0.5 tabular-nums">
                          {emp.employeeCode} · {emp.email}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-800">{emp.positionTitle}</div>
                        <div className="text-slate-500 mt-0.5">{emp.department}</div>
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900">
                        {formatRupiah(emp.dailyRate)}/hari
                      </td>
                      <td className="py-3 px-4 tabular-nums text-slate-600">
                        {formatDateDisplay(emp.joinDate)}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          <span
                            className={`font-medium ${
                              emp.essEnabled && emp.status === 'active'
                                ? 'text-emerald-700'
                                : 'text-slate-400'
                            }`}
                          >
                            {emp.essEnabled ? (emp.authUid ? 'Aktif (Terhubung)' : 'Siap Login') : 'Nonaktif'}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEssModal(emp)}
                            title="Atur Email & Password Login ESS"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 font-medium whitespace-nowrap cursor-pointer"
                          >
                            <KeyRound className="w-3.5 h-3.5 text-emerald-600" />
                            <span>Login ESS</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleEmployeeEssAccess(emp, !emp.essEnabled)}
                            title={emp.essEnabled ? 'Nonaktifkan ESS' : 'Aktifkan ESS'}
                            className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 cursor-pointer"
                          >
                            {emp.essEnabled ? (
                              <UserCheck className="w-3.5 h-3.5 text-emerald-600" />
                            ) : (
                              <UserX className="w-3.5 h-3.5 text-amber-600" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditEmployee(emp)}
                            title="Edit Karyawan"
                            className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (window.confirm(`Hapus data karyawan ${emp.fullName}?`)) {
                                void deleteEmployee(emp);
                              }
                            }}
                            title="Hapus Karyawan"
                            className="p-1.5 rounded-lg border border-slate-200 text-red-600 hover:bg-red-50 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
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
          {positions.length === 0 ? (
            <div className="p-12 text-center">
              <Briefcase className="w-8 h-8 text-slate-300 mx-auto mb-2" />
              <p className="text-sm font-semibold text-slate-900">Belum ada data jabatan</p>
              <p className="text-xs text-slate-500 mt-1">
                Tambahkan jabatan beserta tarif upah harian default.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold text-slate-500">
                    <th className="py-3 px-4">Nama Jabatan</th>
                    <th className="py-3 px-4">Departemen</th>
                    <th className="py-3 px-4 text-right">Tarif Harian Default</th>
                    <th className="py-3 px-4">Deskripsi</th>
                    <th className="py-3 px-4 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {positions.map((pos) => (
                    <tr key={pos.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-4 font-semibold text-slate-900">{pos.title}</td>
                      <td className="py-3 px-4 text-slate-600">{pos.department}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900">
                        {formatRupiah(pos.defaultDailyRate)}/hari
                      </td>
                      <td className="py-3 px-4 text-slate-500 max-w-xs truncate">{pos.description || '-'}</td>
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditPosition(pos)}
                            className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 cursor-pointer"
                            title="Edit Jabatan"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (window.confirm(`Hapus jabatan ${pos.title}?`)) {
                                void deletePosition(pos.id);
                              }
                            }}
                            className="p-1.5 rounded-lg border border-slate-200 text-red-600 hover:bg-red-50 cursor-pointer"
                            title="Hapus Jabatan"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Modal Tambah / Edit Karyawan */}
      {empModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-2xl bg-white rounded-2xl border border-slate-200 shadow-xl overflow-hidden max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
              <h3 className="text-base font-bold text-slate-900">
                {editingEmp ? 'Edit Data Karyawan' : 'Tambah Karyawan Baru'}
              </h3>
              <button
                type="button"
                onClick={() => setEmpModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveEmployee} className="p-6 space-y-4 overflow-y-auto">
              {empError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
                  {empError}
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">NIP / Kode Karyawan</label>
                  <input
                    required
                    value={empForm.employeeCode}
                    onChange={(e) => setEmpForm({ ...empForm, employeeCode: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Lengkap</label>
                  <input
                    required
                    value={empForm.fullName}
                    onChange={(e) => setEmpForm({ ...empForm, fullName: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Email (Untuk Login ESS)</label>
                  <input
                    type="email"
                    required
                    value={empForm.email}
                    onChange={(e) => setEmpForm({ ...empForm, email: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">No. Telepon / WhatsApp</label>
                  <input
                    value={empForm.phone}
                    onChange={(e) => setEmpForm({ ...empForm, phone: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Jabatan</label>
                  <select
                    required
                    value={empForm.positionId}
                    onChange={(e) => {
                      const pos = positions.find((p) => p.id === e.target.value);
                      setEmpForm({
                        ...empForm,
                        positionId: e.target.value,
                        dailyRate: pos ? pos.defaultDailyRate : empForm.dailyRate,
                      });
                    }}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 bg-white"
                  >
                    <option value="">-- Pilih Jabatan --</option>
                    {positions.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.title} ({p.department})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Tarif Gaji Harian (Rp / hari)</label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={empForm.dailyRate}
                    onChange={(e) => setEmpForm({ ...empForm, dailyRate: Number(e.target.value) })}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">NIK KTP</label>
                  <input
                    value={empForm.nik}
                    onChange={(e) => setEmpForm({ ...empForm, nik: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Tanggal Bergabung</label>
                  <input
                    type="date"
                    required
                    value={empForm.joinDate}
                    onChange={(e) => setEmpForm({ ...empForm, joinDate: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200"
                  />
                  <span className="text-[11px] text-slate-400">
                    Tampilan: {formatDateDisplay(empForm.joinDate)}
                  </span>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Bank</label>
                  <input
                    value={empForm.bankName}
                    onChange={(e) => setEmpForm({ ...empForm, bankName: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">No. Rekening</label>
                  <input
                    value={empForm.bankAccount}
                    onChange={(e) => setEmpForm({ ...empForm, bankAccount: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Status Kepegawaian</label>
                  <select
                    value={empForm.status}
                    onChange={(e) =>
                      setEmpForm({ ...empForm, status: e.target.value as 'active' | 'inactive' })
                    }
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 bg-white"
                  >
                    <option value="active">Aktif</option>
                    <option value="inactive">Nonaktif</option>
                  </select>
                </div>
                <div className="flex items-center pt-5">
                  <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={empForm.essEnabled}
                      onChange={(e) => setEmpForm({ ...empForm, essEnabled: e.target.checked })}
                      className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                    />
                    <span>Izinkan Akses Mobile ESS</span>
                  </label>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Alamat Domisili</label>
                <textarea
                  rows={2}
                  value={empForm.address}
                  onChange={(e) => setEmpForm({ ...empForm, address: e.target.value })}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEmpModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={empSaving}
                  className="px-5 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 disabled:opacity-60"
                >
                  {empSaving ? 'Menyimpan...' : 'Simpan Karyawan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Tambah / Edit Jabatan */}
      {posModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
              <h3 className="text-base font-bold text-slate-900">
                {editingPos ? 'Edit Jabatan' : 'Tambah Jabatan Baru'}
              </h3>
              <button
                type="button"
                onClick={() => setPosModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSavePosition} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Jabatan</label>
                <input
                  required
                  value={posForm.title}
                  onChange={(e) => setPosForm({ ...posForm, title: e.target.value })}
                  placeholder="mis. Staff Operasional"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Departemen / Divisi</label>
                <input
                  required
                  value={posForm.department}
                  onChange={(e) => setPosForm({ ...posForm, department: e.target.value })}
                  placeholder="mis. Operasional"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Tarif Harian Default (Rp/hari)</label>
                <input
                  type="number"
                  min={0}
                  required
                  value={posForm.defaultDailyRate}
                  onChange={(e) => setPosForm({ ...posForm, defaultDailyRate: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Deskripsi Tugas</label>
                <textarea
                  rows={2}
                  value={posForm.description}
                  onChange={(e) => setPosForm({ ...posForm, description: e.target.value })}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200"
                />
              </div>
              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setPosModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={posSaving}
                  className="px-5 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 disabled:opacity-60"
                >
                  {posSaving ? 'Menyimpan...' : 'Simpan Jabatan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Pengaturan Login ESS Karyawan (Email & Password) */}
      {essModalEmp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
              <div>
                <h3 className="text-base font-bold text-slate-900">Pengaturan Login ESS Karyawan</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {essModalEmp.fullName} · {essModalEmp.employeeCode}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEssModalEmp(null)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              {essFeedback && (
                <div
                  className={`p-3.5 rounded-xl border text-xs leading-relaxed space-y-2 ${
                    essFeedback.type === 'ok'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                      : 'bg-red-50 border-red-200 text-red-800'
                  }`}
                >
                  <div className="flex items-start gap-2">
                    {essFeedback.type === 'err' && <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />}
                    <p>{essFeedback.msg}</p>
                  </div>
                  {essFeedback.showConsoleLink && (
                    <a
                      href={`https://console.firebase.google.com/project/${getProjectId()}/authentication/providers`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-semibold underline"
                    >
                      <span>Aktifkan Email/Password di Firebase Console</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              )}

              <form onSubmit={handleProvisionEss} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Email Login Mobile ESS
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="email"
                      required
                      value={essEmail}
                      onChange={(e) => setEssEmail(e.target.value)}
                      className="w-full pl-9 pr-3 py-2.5 text-sm rounded-xl border border-slate-200"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {essModalEmp.authUid ? 'Buat Password Baru (Jika Akun Belum Ada)' : 'Password Awal Karyawan'}
                  </label>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={essPassword}
                      onChange={(e) => setEssPassword(e.target.value)}
                      placeholder="Minimal 6 karakter"
                      className="w-full pl-9 pr-3 py-2.5 text-sm rounded-xl border border-slate-200"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={essSaving}
                  className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 transition-colors disabled:opacity-60 cursor-pointer"
                >
                  {essSaving ? 'Memproses...' : 'Buat / Simpan Akun Login ESS'}
                </button>
              </form>

              {essModalEmp.authUid && (
                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
                  <span className="text-xs text-slate-500">Karyawan lupa password?</span>
                  <button
                    type="button"
                    disabled={essSaving}
                    onClick={handleSendResetEmail}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Kirim Reset Password</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
