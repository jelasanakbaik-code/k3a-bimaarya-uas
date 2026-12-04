import React, { useEffect, useState } from 'react';
import { Check, Clock, MapPin } from 'lucide-react';
import { saveWorkSchedule } from '../../services/hrmService';
import type { WorkDayCode, WorkSchedule } from '../../types/hrm';

const ALL_DAYS: { code: WorkDayCode; label: string }[] = [
  { code: 'Sen', label: 'Senin' },
  { code: 'Sel', label: 'Selasa' },
  { code: 'Rab', label: 'Rabu' },
  { code: 'Kam', label: 'Kamis' },
  { code: 'Jum', label: 'Jumat' },
  { code: 'Sab', label: 'Sabtu' },
  { code: 'Min', label: 'Minggu' },
];

export const WorkScheduleManager: React.FC<{ schedule: WorkSchedule | null }> = ({ schedule }) => {
  const [shiftName, setShiftName] = useState('Jam Kerja Reguler');
  const [workDays, setWorkDays] = useState<WorkDayCode[]>(['Sen', 'Sel', 'Rab', 'Kam', 'Jum']);
  const [clockInTime, setClockInTime] = useState('08:00');
  const [clockOutTime, setClockOutTime] = useState('17:00');
  const [lateToleranceMinutes, setLateToleranceMinutes] = useState(15);
  const [officeLocation, setOfficeLocation] = useState('Kantor Pusat Jakarta');
  const [saving, setSaving] = useState(false);
  const [savedBanner, setSavedBanner] = useState(false);

  useEffect(() => {
    if (schedule) {
      setShiftName(schedule.shiftName);
      setWorkDays(schedule.workDays);
      setClockInTime(schedule.clockInTime);
      setClockOutTime(schedule.clockOutTime);
      setLateToleranceMinutes(schedule.lateToleranceMinutes);
      setOfficeLocation(schedule.officeLocation);
    }
  }, [schedule]);

  const toggleDay = (day: WorkDayCode) => {
    setWorkDays((prev) =>
      prev.includes(day) ? (prev.length > 1 ? prev.filter((d) => d !== day) : prev) : [...prev, day]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedBanner(false);
    try {
      await saveWorkSchedule({
        shiftName,
        workDays,
        clockInTime,
        clockOutTime,
        lateToleranceMinutes,
        officeLocation,
      });
      setSavedBanner(true);
      window.setTimeout(() => setSavedBanner(false), 3000);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl bg-white border border-slate-200 rounded-2xl p-6 sm:p-8">
      <div className="mb-6">
        <h3 className="text-lg font-bold text-slate-900">Pengaturan Hari &amp; Jam Kerja</h3>
        <p className="text-xs text-slate-500 mt-1">
          Aturan jam masuk, jam pulang, dan hari kerja aktif disinkronkan secara langsung ke Mobile App Karyawan untuk penentuan status keterlambatan.
        </p>
      </div>

      {savedBanner && (
        <div className="mb-5 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-medium text-emerald-800 flex items-center gap-2">
          <Check className="w-4 h-4 text-emerald-600" />
          <span>Jadwal kerja berhasil disimpan dan disinkronkan ke seluruh perangkat karyawan.</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-2">
            Hari Kerja Aktif
          </label>
          <div className="flex flex-wrap gap-2">
            {ALL_DAYS.map((d) => {
              const active = workDays.includes(d.code);
              return (
                <button
                  key={d.code}
                  type="button"
                  onClick={() => toggleDay(d.code)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                    active
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {d.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Nama Shift / Jadwal
            </label>
            <input
              required
              value={shiftName}
              onChange={(e) => setShiftName(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Lokasi Kerja Utama
            </label>
            <div className="relative">
              <MapPin className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                required
                value={officeLocation}
                onChange={(e) => setOfficeLocation(e.target.value)}
                className="w-full pl-9 pr-3.5 py-2.5 text-sm rounded-xl border border-slate-200"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Jam Masuk (Clock-In)
            </label>
            <div className="relative">
              <Clock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="time"
                required
                value={clockInTime}
                onChange={(e) => setClockInTime(e.target.value)}
                className="w-full pl-9 pr-3.5 py-2.5 text-sm rounded-xl border border-slate-200 font-mono tabular-nums"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Jam Pulang (Clock-Out)
            </label>
            <div className="relative">
              <Clock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="time"
                required
                value={clockOutTime}
                onChange={(e) => setClockOutTime(e.target.value)}
                className="w-full pl-9 pr-3.5 py-2.5 text-sm rounded-xl border border-slate-200 font-mono tabular-nums"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Toleransi Keterlambatan (Menit)
            </label>
            <input
              type="number"
              min={0}
              max={180}
              required
              value={lateToleranceMinutes}
              onChange={(e) => setLateToleranceMinutes(Number(e.target.value))}
              className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 font-mono tabular-nums"
            />
          </div>
        </div>

        <div className="pt-4 border-t border-slate-100 flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="px-6 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-60"
          >
            {saving ? 'Menyimpan...' : 'Simpan Pengaturan Jam Kerja'}
          </button>
        </div>
      </form>
    </div>
  );
};
