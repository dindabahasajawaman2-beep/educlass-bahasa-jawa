import React, { useState, useEffect, useMemo } from 'react';
import {
  collection,
  doc,
  addDoc,
  setDoc,
  updateDoc,
  serverTimestamp,
} from 'firebase/firestore';
import QRCode from 'qrcode';
import { db, handleFirestoreError, OperationType } from '../../lib/firebase';
import {
  ClassRoom,
  AttendanceSession,
  AttendanceRecord,
  AttendanceStatus,
  Enrollment,
} from '../../types/lms';
import { exportToExcel, exportToPdfTable } from '../../utils/export';
import { QrCode, KeyRound, Download, Lock, Unlock, UserCheck } from 'lucide-react';

interface AttendanceModuleProps {
  classes: ClassRoom[];
  selectedClassId: string;
  onSelectClass: (id: string) => void;
  sessions: AttendanceSession[];
  records: AttendanceRecord[];
  enrollments: Enrollment[];
  onNotify: (msg: string, type?: 'success' | 'error') => void;
}

function makeToken(len = 6): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < len; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

export const AttendanceModule: React.FC<AttendanceModuleProps> = ({
  classes,
  selectedClassId,
  onSelectClass,
  sessions,
  records,
  enrollments,
  onNotify,
}) => {
  const [meetingNumber, setMeetingNumber] = useState(1);
  const [topic, setTopic] = useState('Aksara Jawa & Unggah-ungguh');
  const [validMinutes, setValidMinutes] = useState(30);
  const [dateStr, setDateStr] = useState(new Date().toISOString().slice(0, 10));
  const [qrMap, setQrMap] = useState<Record<string, string>>({});

  // Manual Attendance Modal/Bar
  const [manualSessionId, setManualSessionId] = useState('');
  const [manualStudentUid, setManualStudentUid] = useState('');
  const [manualStatus, setManualStatus] = useState<AttendanceStatus>('Hadir');
  const [manualNote, setManualNote] = useState('');

  const activeClass = useMemo(
    () => classes.find((c) => c.id === selectedClassId) || classes[0] || null,
    [classes, selectedClassId]
  );

  const classSessions = useMemo(
    () =>
      sessions
        .filter((s) => !activeClass || s.classId === activeClass.id)
        .sort((a, b) => b.meetingNumber - a.meetingNumber),
    [sessions, activeClass]
  );

  const classEnrollments = useMemo(
    () => enrollments.filter((e) => !activeClass || e.classId === activeClass.id),
    [enrollments, activeClass]
  );

  const classRecords = useMemo(
    () => records.filter((r) => !activeClass || r.classId === activeClass.id),
    [records, activeClass]
  );

  useEffect(() => {
    let active = true;
    (async () => {
      const next: Record<string, string> = {};
      for (const s of classSessions) {
        if (s.status === 'open') {
          const payload = JSON.stringify({
            sessionId: s.id,
            classId: s.classId,
            secret: s.qrSecret,
          });
          next[s.id] = await QRCode.toDataURL(payload, { width: 200, margin: 1 });
        }
      }
      if (active) setQrMap(next);
    })();
    return () => {
      active = false;
    };
  }, [classSessions]);

  const handleOpenSession = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeClass) return;
    const token = makeToken(6);
    const qrSecret = makeToken(14);
    const expiresAtMs = Date.now() + Math.max(5, Number(validMinutes) || 30) * 60 * 1000;

    try {
      await addDoc(collection(db, 'classes', activeClass.id, 'attendanceSessions'), {
        classId: activeClass.id,
        meetingNumber: Number(meetingNumber) || 1,
        topic: topic.trim(),
        date: dateStr,
        token,
        qrSecret,
        expiresAtMs,
        status: 'open',
        createdAt: serverTimestamp(),
      });
      onNotify(`Sesi presensi dibuka! Token: ${token} (berlaku ${validMinutes} menit).`, 'success');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `classes/${activeClass.id}/attendanceSessions`);
    }
  };

  const handleToggleSessionStatus = async (s: AttendanceSession) => {
    try {
      await updateDoc(doc(db, 'classes', s.classId, 'attendanceSessions', s.id), {
        status: s.status === 'open' ? 'closed' : 'open',
        expiresAtMs: s.status === 'open' ? s.expiresAtMs : Date.now() + 30 * 60 * 1000,
      });
      onNotify(s.status === 'open' ? 'Sesi presensi ditutup.' : 'Sesi presensi dibuka kembali (+30 menit).', 'success');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `classes/${s.classId}/attendanceSessions/${s.id}`);
    }
  };

  const handleManualMark = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeClass || !manualSessionId || !manualStudentUid) {
      onNotify('Pilih sesi dan murid untuk presensi manual.', 'error');
      return;
    }
    const stu = classEnrollments.find((en) => en.studentUid === manualStudentUid);
    const ses = classSessions.find((s) => s.id === manualSessionId);
    if (!stu || !ses) return;

    const recordId = `${stu.studentUid}_${ses.id}`;
    try {
      await setDoc(doc(db, 'attendanceRecords', recordId), {
        sessionId: ses.id,
        classId: activeClass.id,
        studentUid: stu.studentUid,
        studentName: stu.studentName,
        date: ses.date,
        status: manualStatus,
        method: 'manual',
        note: manualNote.trim(),
        recordedAt: serverTimestamp(),
      });
      onNotify(`Presensi manual ${stu.studentName} (${manualStatus}) tersimpan.`, 'success');
      setManualNote('');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `attendanceRecords/${recordId}`);
    }
  };

  const recapByStudent = useMemo(() => {
    return classEnrollments.map((en) => {
      const stuRecs = classRecords.filter((r) => r.studentUid === en.studentUid);
      const hadir = stuRecs.filter((r) => r.status === 'Hadir').length;
      const terlambat = stuRecs.filter((r) => r.status === 'Terlambat').length;
      const izin = stuRecs.filter((r) => r.status === 'Izin').length;
      const sakit = stuRecs.filter((r) => r.status === 'Sakit').length;
      const alpa = Math.max(0, classSessions.length - (hadir + terlambat + izin + sakit));
      const pct = classSessions.length > 0 ? Math.round(((hadir + terlambat) / classSessions.length) * 100) : 0;
      return {
        uid: en.studentUid,
        name: en.studentName,
        hadir,
        terlambat,
        izin,
        sakit,
        alpa,
        pct,
      };
    });
  }, [classEnrollments, classRecords, classSessions]);

  const exportAttendance = (fmt: 'excel' | 'pdf') => {
    if (!activeClass) return;
    if (fmt === 'excel') {
      exportToExcel(
        `Rekap_Presensi_${activeClass.rombel}.xlsx`,
        'Presensi',
        recapByStudent.map((r) => ({
          'Nama Murid': r.name,
          Hadir: r.hadir,
          Terlambat: r.terlambat,
          Izin: r.izin,
          Sakit: r.sakit,
          Alpa: r.alpa,
          'Persentase (%)': `${r.pct}%`,
        }))
      );
    } else {
      exportToPdfTable(
        `Rekap_Presensi_${activeClass.rombel}.pdf`,
        `Rekap Presensi Bahasa Jawa — ${activeClass.name}`,
        `Total Pertemuan: ${classSessions.length} · Semester ${activeClass.semester}`,
        ['Nama Murid', 'Hadir', 'Terlambat', 'Izin', 'Sakit', 'Alpa', 'Kehadiran'],
        recapByStudent.map((r) => [r.name, r.hadir, r.terlambat, r.izin, r.sakit, r.alpa, `${r.pct}%`])
      );
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            Presensi Digital Token & QR Code
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Buka sesi presensi berbatas waktu server dengan Token unik & QR dinamis, koreksi manual, serta rekap persentase kehadiran.
          </p>
        </div>

        {classes.length > 0 && (
          <select
            value={activeClass?.id || ''}
            onChange={(e) => onSelectClass(e.target.value)}
            className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
          >
            {classes.map((c) => (
              <option key={c.id} value={c.id}>{c.name} ({c.rombel})</option>
            ))}
          </select>
        )}
      </div>

      {/* Open Session & Manual Mark */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <form onSubmit={handleOpenSession} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-bold">
            <QrCode className="w-4 h-4 text-[#0F2544] dark:text-sky-400" />
            <span>Buka Sesi Presensi Baru</span>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] mb-1">Pertemuan Ke</label>
              <input type="number" min={1} value={meetingNumber} onChange={(e) => setMeetingNumber(Number(e.target.value))} className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
            </div>
            <div>
              <label className="block text-[11px] mb-1">Tanggal</label>
              <input type="date" value={dateStr} onChange={(e) => setDateStr(e.target.value)} className="w-full px-2.5 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
            </div>
            <div>
              <label className="block text-[11px] mb-1">Masa Aktif (Menit)</label>
              <input type="number" min={5} max={180} value={validMinutes} onChange={(e) => setValidMinutes(Number(e.target.value))} className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
            </div>
          </div>
          <input required value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="Topik Pertemuan..." className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
          <button type="submit" disabled={!activeClass} className="w-full py-2 text-xs font-semibold rounded-lg bg-[#0F2544] text-white hover:bg-[#173663] disabled:opacity-50">
            Hasilkan Token & QR Code Presensi
          </button>
        </form>

        <form onSubmit={handleManualMark} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-bold">
            <UserCheck className="w-4 h-4 text-[#0F2544] dark:text-sky-400" />
            <span>Presensi Manual / Koreksi Guru</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <select value={manualSessionId} onChange={(e) => setManualSessionId(e.target.value)} className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950">
              <option value="">Pilih Sesi Pertemuan...</option>
              {classSessions.map((s) => (
                <option key={s.id} value={s.id}>Pertemuan {s.meetingNumber} ({s.date})</option>
              ))}
            </select>
            <select value={manualStudentUid} onChange={(e) => setManualStudentUid(e.target.value)} className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950">
              <option value="">Pilih Murid...</option>
              {classEnrollments.map((en) => (
                <option key={en.studentUid} value={en.studentUid}>{en.studentName}</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <select value={manualStatus} onChange={(e) => setManualStatus(e.target.value as AttendanceStatus)} className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950">
              <option value="Hadir">Hadir</option>
              <option value="Terlambat">Terlambat</option>
              <option value="Izin">Izin</option>
              <option value="Sakit">Sakit</option>
              <option value="Alpa">Alpa</option>
            </select>
            <input value={manualNote} onChange={(e) => setManualNote(e.target.value)} placeholder="Keterangan (opsional)..." className="sm:col-span-2 px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
          </div>
          <button type="submit" className="w-full py-2 text-xs font-semibold rounded-lg border border-[#0F2544] text-[#0F2544] dark:border-sky-500 dark:text-sky-400 hover:bg-slate-50 dark:hover:bg-slate-800">
            Simpan Presensi Manual
          </button>
        </form>
      </div>

      {/* Active Sessions */}
      {classSessions.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {classSessions.map((s) => {
            const count = classRecords.filter((r) => r.sessionId === s.id).length;
            const expired = Date.now() > s.expiresAtMs;
            return (
              <div key={s.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
                <div className="flex items-start justify-between">
                  <div>
                    <div className="text-xs text-slate-500">Pertemuan {s.meetingNumber} · {s.date}</div>
                    <h4 className="text-sm font-bold">{s.topic}</h4>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleToggleSessionStatus(s)}
                    className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold rounded-md ${
                      s.status === 'open' && !expired
                        ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                        : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                    }`}
                  >
                    {s.status === 'open' ? <Unlock className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                    {s.status === 'open' ? (expired ? 'Kedaluwarsa' : 'Terbuka') : 'Ditutup'}
                  </button>
                </div>

                {s.status === 'open' && qrMap[s.id] && (
                  <div className="flex items-center gap-4 p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800">
                    <img src={qrMap[s.id]} alt={`QR Presensi ${s.token}`} className="w-24 h-24 rounded bg-white p-1" />
                    <div className="space-y-1">
                      <div className="text-[11px] text-slate-500 flex items-center gap-1"><KeyRound className="w-3 h-3" /> Token Presensi</div>
                      <div className="text-xl font-mono font-bold tracking-wider text-[#0F2544] dark:text-sky-400">{s.token}</div>
                      <div className="text-[11px] text-slate-500">
                        Berakhir: {new Date(s.expiresAtMs).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}
                      </div>
                    </div>
                  </div>
                )}

                <div className="text-xs text-slate-600 dark:text-slate-400 font-mono tabular-nums">
                  Tercatat hadir/izin: {count} murid
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Attendance Recap Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-base font-bold">Rekap Kehadiran Kelas</h3>
          <div className="flex gap-2">
            <button type="button" onClick={() => exportAttendance('excel')} className="inline-flex items-center gap-1 px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700">
              <Download className="w-3.5 h-3.5" /> Excel
            </button>
            <button type="button" onClick={() => exportAttendance('pdf')} className="inline-flex items-center gap-1 px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700">
              <Download className="w-3.5 h-3.5" /> PDF
            </button>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500">
                <th className="py-2.5 px-3">Nama Murid</th>
                <th className="py-2.5 px-3 text-right">Hadir</th>
                <th className="py-2.5 px-3 text-right">Terlambat</th>
                <th className="py-2.5 px-3 text-right">Izin</th>
                <th className="py-2.5 px-3 text-right">Sakit</th>
                <th className="py-2.5 px-3 text-right">Alpa</th>
                <th className="py-2.5 px-3 text-right">Persentase</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {recapByStudent.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-6 text-center text-xs text-slate-500">Belum ada murid bergabung di kelas ini.</td>
                </tr>
              ) : (
                recapByStudent.map((r) => (
                  <tr key={r.uid}>
                    <td className="py-2.5 px-3 font-medium">{r.name}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">{r.hadir}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">{r.terlambat}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">{r.izin}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">{r.sakit}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">{r.alpa}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold">{r.pct}%</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
