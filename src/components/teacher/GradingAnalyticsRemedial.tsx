import React, { useState, useMemo } from 'react';
import {
  collection,
  addDoc,
  updateDoc,
  doc,
  serverTimestamp,
} from 'firebase/firestore';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
} from 'recharts';
import { db, handleFirestoreError, OperationType } from '../../lib/firebase';
import {
  ClassRoom,
  Enrollment,
  GradeRecord,
  RemedialRecord,
  SubmissionItem,
  AssignmentItem,
  DEFAULT_JAVANESE_TOPICS,
  SemesterType,
} from '../../types/lms';
import { exportToExcel, exportToPdfTable } from '../../utils/export';
import { Plus, Download, TrendingUp, Award, AlertTriangle } from 'lucide-react';

interface GradingAnalyticsRemedialProps {
  classes: ClassRoom[];
  selectedClassId: string;
  onSelectClass: (id: string) => void;
  enrollments: Enrollment[];
  grades: GradeRecord[];
  remedials: RemedialRecord[];
  assignments: AssignmentItem[];
  submissions: SubmissionItem[];
  onNotify: (msg: string, type?: 'success' | 'error') => void;
}

const CHART_COLORS = ['#0F2544', '#0284C7', '#D97706', '#16A34A', '#DC2626'];

export const GradingAnalyticsRemedial: React.FC<GradingAnalyticsRemedialProps> = ({
  classes,
  selectedClassId,
  onSelectClass,
  enrollments,
  grades,
  remedials,
  assignments,
  submissions,
  onNotify,
}) => {
  const [tab, setTab] = useState<'grading' | 'analytics' | 'remedial'>('grading');

  // Grade Form
  const [gStudentUid, setGStudentUid] = useState('');
  const [gSemester, setGSemester] = useState<SemesterType>('Ganjil');
  const [gTopic, setGTopic] = useState(DEFAULT_JAVANESE_TOPICS[0]);
  const [gCategory, setGCategory] = useState<GradeRecord['category']>('Keterampilan');
  const [gTitle, setGTitle] = useState('');
  const [gKktp, setGKktp] = useState(75);
  const [gWeight, setGWeight] = useState(25);
  const [gMenyimak, setGMenyimak] = useState(80);
  const [gBerbicara, setGBerbicara] = useState(80);
  const [gMembaca, setGMembaca] = useState(80);
  const [gMenulis, setGMenulis] = useState(80);
  const [gAksara, setGAksara] = useState(80);
  const [gUnggah, setGUnggah] = useState(80);
  const [gOverrideScore, setGOverrideScore] = useState<string>('');
  const [gDesc, setGDesc] = useState('');
  const [gNote, setGNote] = useState('');
  const [gPublished, setGPublished] = useState(true);

  // Remedial Form
  const [rStudentUid, setRStudentUid] = useState('');
  const [rType, setRType] = useState<'Remedial' | 'Pengayaan'>('Remedial');
  const [rTopic, setRTopic] = useState(DEFAULT_JAVANESE_TOPICS[0]);
  const [rActivity, setRActivity] = useState('');
  const [rInitScore, setRInitScore] = useState(65);
  const [rPostScore, setRPostScore] = useState(80);
  const [rAchieved, setRAchieved] = useState(true);
  const [rNotes, setRNotes] = useState('');

  const activeClass = useMemo(
    () => classes.find((c) => c.id === selectedClassId) || classes[0] || null,
    [classes, selectedClassId]
  );

  const classEnrollments = useMemo(
    () => enrollments.filter((e) => !activeClass || e.classId === activeClass.id),
    [enrollments, activeClass]
  );

  const classGrades = useMemo(
    () => grades.filter((g) => !activeClass || g.classId === activeClass.id),
    [grades, activeClass]
  );

  const classRemedials = useMemo(
    () => remedials.filter((r) => !activeClass || r.classId === activeClass.id),
    [remedials, activeClass]
  );

  const computedRubricAvg = Math.round(
    (gMenyimak + gBerbicara + gMembaca + gMenulis + gAksara + gUnggah) / 6
  );
  const finalGradeScore = gOverrideScore.trim() !== '' ? Number(gOverrideScore) : computedRubricAvg;

  const handleSaveGrade = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeClass || !gStudentUid || !gTitle.trim()) {
      onNotify('Pilih murid dan isi nama penilaian.', 'error');
      return;
    }
    const stu = classEnrollments.find((en) => en.studentUid === gStudentUid);
    if (!stu) return;

    try {
      await addDoc(collection(db, 'gradeRecords'), {
        classId: activeClass.id,
        studentUid: stu.studentUid,
        studentName: stu.studentName,
        semester: gSemester,
        topic: gTopic,
        category: gCategory,
        title: gTitle.trim(),
        score: finalGradeScore,
        weight: Number(gWeight) || 25,
        kktp: Number(gKktp) || 75,
        rubricSkills: {
          menyimak: gMenyimak,
          berbicara: gBerbicara,
          membaca: gMembaca,
          menulis: gMenulis,
          aksaraJawa: gAksara,
          unggahUngguh: gUnggah,
        },
        achievementDesc: gDesc.trim() || (finalGradeScore >= gKktp ? 'Melampaui/Mencapai KKTP' : 'Perlu bimbingan lanjutan'),
        followUpNote: gNote.trim(),
        published: gPublished,
        updatedAt: serverTimestamp(),
      });
      onNotify(`Nilai ${stu.studentName} (${finalGradeScore}) tersimpan.`, 'success');
      setGTitle('');
      setGOverrideScore('');
      setGNote('');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'gradeRecords');
    }
  };

  // Analytics Calculations
  const analytics = useMemo(() => {
    const scores = classGrades.map((g) => g.score);
    if (scores.length === 0) {
      return {
        avg: 0,
        median: 0,
        min: 0,
        max: 0,
        passRate: 0,
        dist: [] as Array<{ range: string; jumlah: number }>,
        byTopic: [] as Array<{ topic: string; rataRata: number }>,
        passSplit: [] as Array<{ name: string; value: number }>,
        trend: [] as Array<{ label: string; rataRata: number }>,
        needingHelp: [] as GradeRecord[],
        missingSubs: [] as Array<{ studentName: string; assignmentTitle: string }>,
      };
    }

    const sorted = [...scores].sort((a, b) => a - b);
    const avg = Math.round((scores.reduce((s, v) => s + v, 0) / scores.length) * 10) / 10;
    const mid = Math.floor(sorted.length / 2);
    const median = sorted.length % 2 !== 0 ? sorted[mid] : Math.round(((sorted[mid - 1] + sorted[mid]) / 2) * 10) / 10;
    const min = sorted[0];
    const max = sorted[sorted.length - 1];
    const passed = classGrades.filter((g) => g.score >= g.kktp).length;
    const passRate = Math.round((passed / classGrades.length) * 100);

    const dist = [
      { range: '< 60', jumlah: scores.filter((s) => s < 60).length },
      { range: '60–74', jumlah: scores.filter((s) => s >= 60 && s < 75).length },
      { range: '75–84', jumlah: scores.filter((s) => s >= 75 && s < 85).length },
      { range: '85–100', jumlah: scores.filter((s) => s >= 85).length },
    ];

    const topicMap = new Map<string, number[]>();
    classGrades.forEach((g) => {
      const arr = topicMap.get(g.topic) || [];
      arr.push(g.score);
      topicMap.set(g.topic, arr);
    });
    const byTopic = Array.from(topicMap.entries()).map(([topic, arr]) => ({
      topic: topic.slice(0, 18),
      rataRata: Math.round(arr.reduce((a, b) => a + b, 0) / arr.length),
    }));

    const passSplit = [
      { name: 'Tuntas KKTP', value: passed },
      { name: 'Belum Tuntas', value: classGrades.length - passed },
    ];

    const trend = classGrades.slice(-8).map((g, idx) => ({
      label: `#${idx + 1} ${g.title.slice(0, 10)}`,
      rataRata: g.score,
    }));

    const needingHelp = classGrades.filter((g) => g.score < g.kktp);

    const missingSubs: Array<{ studentName: string; assignmentTitle: string }> = [];
    const clsAss = assignments.filter((a) => !activeClass || a.classId === activeClass.id);
    for (const a of clsAss) {
      for (const en of classEnrollments) {
        const hasSub = submissions.some((s) => s.assignmentId === a.id && s.studentUid === en.studentUid);
        if (!hasSub) missingSubs.push({ studentName: en.studentName, assignmentTitle: a.title });
      }
    }

    return { avg, median, min, max, passRate, dist, byTopic, passSplit, trend, needingHelp, missingSubs };
  }, [classGrades, assignments, classEnrollments, submissions, activeClass]);

  const handleSaveRemedial = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeClass || !rStudentUid || !rActivity.trim()) return;
    const stu = classEnrollments.find((en) => en.studentUid === rStudentUid);
    if (!stu) return;
    try {
      await addDoc(collection(db, 'remedialRecords'), {
        classId: activeClass.id,
        studentUid: stu.studentUid,
        studentName: stu.studentName,
        topic: rTopic,
        programType: rType,
        initialScore: Number(rInitScore) || 0,
        activityTitle: rActivity.trim(),
        followUpScore: Number(rPostScore) || 0,
        achieved: rAchieved,
        notes: rNotes.trim(),
        updatedAt: serverTimestamp(),
      });
      onNotify(`Program ${rType} untuk ${stu.studentName} tersimpan.`, 'success');
      setRActivity('');
      setRNotes('');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'remedialRecords');
    }
  };

  const exportGrades = (fmt: 'excel' | 'pdf') => {
    if (!activeClass) return;
    if (fmt === 'excel') {
      exportToExcel(
        `Daftar_Nilai_${activeClass.rombel}.xlsx`,
        'Nilai',
        classGrades.map((g) => ({
          Murid: g.studentName,
          Semester: g.semester,
          Topik: g.topic,
          Kategori: g.category,
          Penilaian: g.title,
          Skor: g.score,
          KKTP: g.kktp,
          Status: g.score >= g.kktp ? 'Tuntas' : 'Belum Tuntas',
          Publikasi: g.published ? 'Ya' : 'Draf',
        }))
      );
    } else {
      exportToPdfTable(
        `Daftar_Nilai_${activeClass.rombel}.pdf`,
        `Daftar Nilai Bahasa Jawa — ${activeClass.name}`,
        `Rata-rata Kelas: ${analytics.avg} · Ketuntasan: ${analytics.passRate}%`,
        ['Murid', 'Topik', 'Kategori', 'Penilaian', 'Skor', 'Status'],
        classGrades.map((g) => [
          g.studentName,
          g.topic,
          g.category,
          g.title,
          g.score,
          g.score >= g.kktp ? 'Tuntas' : 'Remedial',
        ])
      );
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            Penilaian, Analisis Hasil Belajar & Remedial
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Rubrik keterampilan berbahasa Jawa, grafik analitik ketuntasan, serta tindak lanjut remedial dan pengayaan.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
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

          <div className="flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-lg">
            {[
              { id: 'grading', label: 'Buku Nilai & Rubrik' },
              { id: 'analytics', label: 'Analisis Grafik' },
              { id: 'remedial', label: 'Remedial & Pengayaan' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id as any)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  tab === t.id
                    ? 'bg-white dark:bg-slate-700 text-[#0F2544] dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {tab === 'grading' && (
        <div className="space-y-6">
          <form onSubmit={handleSaveGrade} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
            <h3 className="text-sm font-bold">Input Nilai & Rubrik Keterampilan Bahasa Jawa</h3>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <select required value={gStudentUid} onChange={(e) => setGStudentUid(e.target.value)} className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950">
                <option value="">Pilih Murid...</option>
                {classEnrollments.map((en) => <option key={en.studentUid} value={en.studentUid}>{en.studentName}</option>)}
              </select>
              <select value={gCategory} onChange={(e) => setGCategory(e.target.value as any)} className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950">
                {['Pengetahuan', 'Keterampilan', 'Praktik', 'Proyek', 'Tugas', 'Kuis', 'Ujian', 'Observasi'].map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
              <select value={gTopic} onChange={(e) => setGTopic(e.target.value)} className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950">
                {DEFAULT_JAVANESE_TOPICS.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
              <input required value={gTitle} onChange={(e) => setGTitle(e.target.value)} placeholder="Nama Penilaian (misal: Praktik Sesorah)" className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              {[
                { label: 'Menyimak', val: gMenyimak, set: setGMenyimak },
                { label: 'Berbicara', val: gBerbicara, set: setGBerbicara },
                { label: 'Membaca', val: gMembaca, set: setGMembaca },
                { label: 'Menulis', val: gMenulis, set: setGMenulis },
                { label: 'Aksara Jawa', val: gAksara, set: setGAksara },
                { label: 'Unggah-ungguh', val: gUnggah, set: setGUnggah },
              ].map((rub) => (
                <div key={rub.label}>
                  <label className="block text-[11px] text-slate-500 mb-1">{rub.label}</label>
                  <input type="number" min={0} max={100} value={rub.val} onChange={(e) => rub.set(Number(e.target.value))} className="w-full px-2.5 py-1.5 text-sm font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
              <div>
                <label className="block text-[11px] mb-1">Nilai Otomatis Rubrik: <strong className="font-mono">{computedRubricAvg}</strong> (Ubah manual jika perlu)</label>
                <input type="number" min={0} max={100} value={gOverrideScore} onChange={(e) => setGOverrideScore(e.target.value)} placeholder={String(computedRubricAvg)} className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
              </div>
              <div>
                <label className="block text-[11px] mb-1">KKTP</label>
                <input type="number" value={gKktp} onChange={(e) => setGKktp(Number(e.target.value))} className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[11px] mb-1">Deskripsi Capaian / Catatan Tindak Lanjut</label>
                <input value={gNote} onChange={(e) => setGNote(e.target.value)} placeholder="Catatan untuk murid..." className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <label className="flex items-center gap-2 text-xs">
                <input type="checkbox" checked={gPublished} onChange={(e) => setGPublished(e.target.checked)} />
                Publikasikan langsung ke akun murid
              </label>
              <button type="submit" className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#0F2544] text-white">
                <Plus className="w-3.5 h-3.5" /> Simpan Nilai ({finalGradeScore})
              </button>
            </div>
          </form>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-base font-bold">Daftar Nilai Kelas ({classGrades.length})</h3>
              <div className="flex gap-2">
                <button type="button" onClick={() => exportGrades('excel')} className="inline-flex items-center gap-1 px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700"><Download className="w-3.5 h-3.5" /> Excel</button>
                <button type="button" onClick={() => exportGrades('pdf')} className="inline-flex items-center gap-1 px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700"><Download className="w-3.5 h-3.5" /> PDF</button>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500">
                    <th className="py-2.5 px-3">Murid</th>
                    <th className="py-2.5 px-3">Penilaian</th>
                    <th className="py-2.5 px-3">Topik</th>
                    <th className="py-2.5 px-3">Kategori</th>
                    <th className="py-2.5 px-3 text-right">Skor</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3 text-right">Publikasi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {classGrades.length === 0 ? (
                    <tr><td colSpan={7} className="py-6 text-center text-xs text-slate-500">Belum ada data nilai.</td></tr>
                  ) : (
                    classGrades.map((g) => (
                      <tr key={g.id}>
                        <td className="py-2.5 px-3 font-medium">{g.studentName}</td>
                        <td className="py-2.5 px-3">{g.title}</td>
                        <td className="py-2.5 px-3 text-xs text-slate-500">{g.topic}</td>
                        <td className="py-2.5 px-3 text-xs">{g.category}</td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold">{g.score}</td>
                        <td className="py-2.5 px-3 text-xs">
                          <span className={g.score >= g.kktp ? 'text-emerald-600 font-semibold' : 'text-amber-600 font-semibold'}>
                            {g.score >= g.kktp ? 'Tuntas' : 'Belum Tuntas'}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <button
                            type="button"
                            onClick={async () => {
                              await updateDoc(doc(db, 'gradeRecords', g.id), { published: !g.published, updatedAt: serverTimestamp() });
                              onNotify(g.published ? 'Nilai disembunyikan (Draf).' : 'Nilai dipublikasikan ke murid.', 'success');
                            }}
                            className="text-xs text-[#0F2544] dark:text-sky-400 hover:underline"
                          >
                            {g.published ? 'Terpublikasi' : 'Publikasikan'}
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'analytics' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
            {[
              { label: 'Rata-rata', val: analytics.avg },
              { label: 'Median', val: analytics.median },
              { label: 'Nilai Tertinggi', val: analytics.max },
              { label: 'Nilai Terendah', val: analytics.min },
              { label: 'Ketuntasan KKTP', val: `${analytics.passRate}%` },
            ].map((kpi) => (
              <div key={kpi.label} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
                <div className="text-xs text-slate-500">{kpi.label}</div>
                <div className="text-2xl font-bold font-mono tabular-nums mt-1 text-[#0F2544] dark:text-white">{kpi.val}</div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
              <h4 className="text-sm font-bold">Distribusi Nilai</h4>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={analytics.dist}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="range" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="jumlah" fill="#0F2544" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
              <h4 className="text-sm font-bold">Rata-rata per Topik Bahasa Jawa</h4>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={analytics.byTopic}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="topic" tick={{ fontSize: 10 }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Line type="monotone" dataKey="rataRata" stroke="#0284C7" strokeWidth={2.5} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
              <h4 className="text-sm font-bold">Proporsi Ketuntasan</h4>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={analytics.passSplit} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={70} label>
                      {analytics.passSplit.map((_entry, index) => (
                        <Cell key={index} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
              <div className="flex items-center gap-2 text-sm font-bold text-amber-700 dark:text-amber-400">
                <AlertTriangle className="w-4 h-4" />
                <span>Rekomendasi Remedial / Pendampingan ({analytics.needingHelp.length})</span>
              </div>
              {analytics.needingHelp.length === 0 ? (
                <p className="text-xs text-slate-500">Seluruh penilaian tercatat telah memenuhi KKTP.</p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                  {analytics.needingHelp.map((g) => (
                    <div key={g.id} className="py-2 flex items-center justify-between">
                      <span><strong>{g.studentName}</strong> · {g.topic} ({g.title})</span>
                      <span className="font-mono font-bold text-rose-600">{g.score} / {g.kktp}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
              <div className="flex items-center gap-2 text-sm font-bold">
                <TrendingUp className="w-4 h-4 text-[#0F2544] dark:text-sky-400" />
                <span>Murid Belum Mengumpulkan Tugas ({analytics.missingSubs.length})</span>
              </div>
              {analytics.missingSubs.length === 0 ? (
                <p className="text-xs text-slate-500">Semua murid terdaftar telah mengumpulkan tugas yang ada.</p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs max-h-48 overflow-y-auto">
                  {analytics.missingSubs.map((m, i) => (
                    <div key={i} className="py-2 flex items-center justify-between">
                      <span className="font-medium">{m.studentName}</span>
                      <span className="text-slate-500">{m.assignmentTitle}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {tab === 'remedial' && (
        <div className="space-y-6">
          <form onSubmit={handleSaveRemedial} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
            <div className="flex items-center gap-2 text-sm font-bold">
              <Award className="w-4 h-4 text-[#0F2544] dark:text-sky-400" />
              <span>Catat Program Remedial / Pengayaan</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <select required value={rStudentUid} onChange={(e) => setRStudentUid(e.target.value)} className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950">
                <option value="">Pilih Murid...</option>
                {classEnrollments.map((en) => <option key={en.studentUid} value={en.studentUid}>{en.studentName}</option>)}
              </select>
              <select value={rType} onChange={(e) => setRType(e.target.value as any)} className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950">
                <option value="Remedial">Remedial</option>
                <option value="Pengayaan">Pengayaan</option>
              </select>
              <select value={rTopic} onChange={(e) => setRTopic(e.target.value)} className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950">
                {DEFAULT_JAVANESE_TOPICS.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
              <input required value={rActivity} onChange={(e) => setRActivity(e.target.value)} placeholder="Kegiatan Tindak Lanjut..." className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-center">
              <div>
                <label className="block text-[11px] mb-1">Nilai Awal</label>
                <input type="number" value={rInitScore} onChange={(e) => setRInitScore(Number(e.target.value))} className="w-full px-3 py-1.5 text-sm font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
              </div>
              <div>
                <label className="block text-[11px] mb-1">Nilai Setelah Tindak Lanjut</label>
                <input type="number" value={rPostScore} onChange={(e) => setRPostScore(Number(e.target.value))} className="w-full px-3 py-1.5 text-sm font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
              </div>
              <input value={rNotes} onChange={(e) => setRNotes(e.target.value)} placeholder="Catatan perkembangan..." className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
              <label className="flex items-center gap-2 text-xs">
                <input type="checkbox" checked={rAchieved} onChange={(e) => setRAchieved(e.target.checked)} />
                Sudah Tuntas KKTP
              </label>
            </div>
            <div className="flex justify-end">
              <button type="submit" className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#0F2544] text-white">
                Simpan Tindak Lanjut
              </button>
            </div>
          </form>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
            <h3 className="text-base font-bold mb-3">Laporan Perkembangan Sebelum & Sesudah</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500">
                    <th className="py-2 px-3">Murid</th>
                    <th className="py-2 px-3">Program</th>
                    <th className="py-2 px-3">Topik & Kegiatan</th>
                    <th className="py-2 px-3 text-right">Awal</th>
                    <th className="py-2 px-3 text-right">Akhir</th>
                    <th className="py-2 px-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {classRemedials.length === 0 ? (
                    <tr><td colSpan={6} className="py-6 text-center text-xs text-slate-500">Belum ada catatan remedial atau pengayaan.</td></tr>
                  ) : (
                    classRemedials.map((r) => (
                      <tr key={r.id}>
                        <td className="py-2.5 px-3 font-medium">{r.studentName}</td>
                        <td className="py-2.5 px-3 text-xs">{r.programType}</td>
                        <td className="py-2.5 px-3 text-xs">{r.topic} · {r.activityTitle}</td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums">{r.initialScore}</td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold">{r.followUpScore ?? '-'}</td>
                        <td className="py-2.5 px-3 text-xs font-semibold">
                          {r.achieved ? <span className="text-emerald-600">Tercapai</span> : <span className="text-amber-600">Dalam Proses</span>}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
