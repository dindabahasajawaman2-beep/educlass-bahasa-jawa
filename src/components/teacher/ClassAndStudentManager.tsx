import React, { useState, useMemo } from 'react';
import {
  collection,
  doc,
  setDoc,
  updateDoc,
  deleteDoc,
  serverTimestamp,
  addDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../../lib/firebase';
import {
  ClassRoom,
  Enrollment,
  RosterEntry,
  GradeRecord,
  SubmissionItem,
  AttendanceRecord,
  QuizAttempt,
  SemesterType,
} from '../../types/lms';
import {
  exportToExcel,
  exportToPdfTable,
  parseStudentSpreadsheet,
} from '../../utils/export';
import {
  Plus,
  Copy,
  Check,
  Archive,
  Trash2,
  Edit3,
  Upload,
  Download,
  Search,
  UserCheck,
  Users,
  Eye,
  X,
} from 'lucide-react';

interface ClassAndStudentManagerProps {
  classes: ClassRoom[];
  enrollments: Enrollment[];
  rosterEntries: RosterEntry[];
  grades: GradeRecord[];
  submissions: SubmissionItem[];
  attendanceRecords: AttendanceRecord[];
  quizAttempts: QuizAttempt[];
  selectedClassId: string;
  onSelectClass: (id: string) => void;
  onNotify: (msg: string, type?: 'success' | 'error') => void;
}

function generateInviteCode(rombel: string): string {
  const clean = rombel.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4) || 'JAWA';
  const rand = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `${clean}-${rand}`;
}

export const ClassAndStudentManager: React.FC<ClassAndStudentManagerProps> = ({
  classes,
  enrollments,
  rosterEntries,
  grades,
  submissions,
  attendanceRecords,
  quizAttempts,
  selectedClassId,
  onSelectClass,
  onNotify,
}) => {
  const [subTab, setSubTab] = useState<'classes' | 'students'>('classes');
  const [showArchived, setShowArchived] = useState(false);

  // Class Form State
  const [editingClass, setEditingClass] = useState<ClassRoom | null>(null);
  const [showClassForm, setShowClassForm] = useState(false);
  const [className, setClassName] = useState('');
  const [gradeLevel, setGradeLevel] = useState('X');
  const [rombel, setRombel] = useState('X-A');
  const [academicYear, setAcademicYear] = useState('2025/2026');
  const [semester, setSemester] = useState<SemesterType>('Ganjil');
  const [schedule, setSchedule] = useState('Senin, 07.30 - 09.00');
  const [description, setDescription] = useState('');
  const [curriculumType, setCurriculumType] = useState('Kurikulum Merdeka + Kurikulum Berbasis Cinta');
  const [savingClass, setSavingClass] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmDeleteClass, setConfirmDeleteClass] = useState<ClassRoom | null>(null);

  // Student Roster State
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [sortAsc, setSortAsc] = useState(true);
  const [showStudentForm, setShowStudentForm] = useState(false);
  const [editingRoster, setEditingRoster] = useState<RosterEntry | null>(null);
  const [stuName, setStuName] = useState('');
  const [stuNis, setStuNis] = useState('');
  const [stuAbsen, setStuAbsen] = useState(1);
  const [stuEmail, setStuEmail] = useState('');
  const [stuPhone, setStuPhone] = useState('');
  const [stuStatus, setStuStatus] = useState<'active' | 'inactive'>('active');
  const [savingStudent, setSavingStudent] = useState(false);

  // Student Profile Drawer
  const [profileTarget, setProfileTarget] = useState<{
    name: string;
    uid?: string;
    email?: string;
    nis?: string;
    absen?: number;
    phone?: string;
    classId: string;
  } | null>(null);

  const activeClass = useMemo(
    () => classes.find((c) => c.id === selectedClassId) || classes[0] || null,
    [classes, selectedClassId]
  );

  const visibleClasses = useMemo(
    () => classes.filter((c) => (showArchived ? c.archived : !c.archived)),
    [classes, showArchived]
  );

  const openNewClassForm = () => {
    setEditingClass(null);
    setClassName('Bahasa Jawa Kelas X-A');
    setGradeLevel('X');
    setRombel('X-A');
    setAcademicYear('2025/2026');
    setSemester('Ganjil');
    setSchedule('Senin, 07.30 - 09.00');
    setDescription('Pembelajaran Bahasa, Sastra, Aksara Jawa, dan Unggah-ungguh Basa.');
    setCurriculumType('Kurikulum Merdeka + Kurikulum Berbasis Cinta');
    setShowClassForm(true);
  };

  const openEditClassForm = (cls: ClassRoom) => {
    setEditingClass(cls);
    setClassName(cls.name);
    setGradeLevel(cls.gradeLevel);
    setRombel(cls.rombel);
    setAcademicYear(cls.academicYear);
    setSemester(cls.semester);
    setSchedule(cls.schedule || '');
    setDescription(cls.description || '');
    setCurriculumType(cls.curriculumType || '');
    setShowClassForm(true);
  };

  const handleSaveClass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!className.trim() || !rombel.trim()) {
      onNotify('Nama kelas dan rombongan belajar wajib diisi.', 'error');
      return;
    }
    setSavingClass(true);
    try {
      if (editingClass) {
        await updateDoc(doc(db, 'classes', editingClass.id), {
          name: className.trim(),
          gradeLevel: gradeLevel.trim(),
          rombel: rombel.trim(),
          academicYear: academicYear.trim(),
          semester,
          schedule: schedule.trim(),
          description: description.trim(),
          curriculumType: curriculumType.trim(),
          updatedAt: serverTimestamp(),
        });
        await setDoc(
          doc(db, 'inviteCodes', editingClass.inviteCode),
          {
            code: editingClass.inviteCode,
            classId: editingClass.id,
            className: className.trim(),
            gradeLevel: gradeLevel.trim(),
            rombel: rombel.trim(),
            academicYear: academicYear.trim(),
            semester,
            active: !editingClass.archived,
            createdAt: serverTimestamp(),
          },
          { merge: true }
        );
        onNotify('Data kelas berhasil diperbarui.', 'success');
      } else {
        const newRef = doc(collection(db, 'classes'));
        const inviteCode = generateInviteCode(rombel);
        await setDoc(newRef, {
          name: className.trim(),
          gradeLevel: gradeLevel.trim(),
          rombel: rombel.trim(),
          academicYear: academicYear.trim(),
          semester,
          schedule: schedule.trim(),
          description: description.trim(),
          curriculumType: curriculumType.trim(),
          inviteCode,
          archived: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        await setDoc(doc(db, 'inviteCodes', inviteCode), {
          code: inviteCode,
          classId: newRef.id,
          className: className.trim(),
          gradeLevel: gradeLevel.trim(),
          rombel: rombel.trim(),
          academicYear: academicYear.trim(),
          semester,
          active: true,
          createdAt: serverTimestamp(),
        });
        onSelectClass(newRef.id);
        onNotify(`Kelas "${className.trim()}" berhasil dibuat dengan kode ${inviteCode}.`, 'success');
      }
      setShowClassForm(false);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'classes');
    } finally {
      setSavingClass(false);
    }
  };

  const handleToggleArchive = async (cls: ClassRoom) => {
    try {
      const nextArchived = !cls.archived;
      await updateDoc(doc(db, 'classes', cls.id), {
        archived: nextArchived,
        updatedAt: serverTimestamp(),
      });
      await updateDoc(doc(db, 'inviteCodes', cls.inviteCode), {
        active: !nextArchived,
      });
      onNotify(nextArchived ? 'Kelas diarsipkan.' : 'Kelas diaktifkan kembali.', 'success');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `classes/${cls.id}`);
    }
  };

  const handleDeleteClass = async () => {
    if (!confirmDeleteClass) return;
    try {
      await deleteDoc(doc(db, 'classes', confirmDeleteClass.id));
      await deleteDoc(doc(db, 'inviteCodes', confirmDeleteClass.inviteCode)).catch(() => {});
      onNotify(`Kelas "${confirmDeleteClass.name}" telah dihapus.`, 'success');
      setConfirmDeleteClass(null);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `classes/${confirmDeleteClass.id}`);
    }
  };

  const copyInviteLink = async (cls: ClassRoom, mode: 'code' | 'link') => {
    const val =
      mode === 'code'
        ? cls.inviteCode
        : `${window.location.origin}/?join=${encodeURIComponent(cls.inviteCode)}`;
    await navigator.clipboard.writeText(val);
    setCopiedId(`${cls.id}_${mode}`);
    setTimeout(() => setCopiedId(null), 1800);
    onNotify(mode === 'code' ? 'Kode kelas disalin.' : 'Tautan undangan disalin.', 'success');
  };

  // Merge rosterEntries + self-enrolled students without duplicate display
  const combinedStudents = useMemo(() => {
    if (!activeClass) return [];
    const clsRoster = rosterEntries.filter((r) => r.classId === activeClass.id);
    const clsEnrollments = enrollments.filter((e) => e.classId === activeClass.id);

    const rows: Array<{
      key: string;
      source: 'roster' | 'enrollment';
      rosterId?: string;
      enrollmentId?: string;
      uid?: string;
      nis: string;
      fullName: string;
      absenNumber: number;
      email: string;
      phone: string;
      status: 'active' | 'inactive';
      linked: boolean;
    }> = [];

    const matchedEnrollmentIds = new Set<string>();

    for (const r of clsRoster) {
      const matchEnr = clsEnrollments.find(
        (e) =>
          (r.linkedUid && e.studentUid === r.linkedUid) ||
          (r.email && e.studentEmail && e.studentEmail.toLowerCase() === r.email.toLowerCase())
      );
      if (matchEnr) matchedEnrollmentIds.add(matchEnr.id);

      rows.push({
        key: `r_${r.id}`,
        source: 'roster',
        rosterId: r.id,
        enrollmentId: matchEnr?.id,
        uid: r.linkedUid || matchEnr?.studentUid,
        nis: r.nis || matchEnr?.nis || '-',
        fullName: r.fullName,
        absenNumber: r.absenNumber,
        email: r.email || matchEnr?.studentEmail || '-',
        phone: r.phone || matchEnr?.phone || '-',
        status: r.status,
        linked: Boolean(r.linkedUid || matchEnr),
      });
    }

    for (const e of clsEnrollments) {
      if (matchedEnrollmentIds.has(e.id)) continue;
      rows.push({
        key: `e_${e.id}`,
        source: 'enrollment',
        enrollmentId: e.id,
        uid: e.studentUid,
        nis: e.nis || '-',
        fullName: e.studentName,
        absenNumber: e.absenNumber ?? 999,
        email: e.studentEmail || '-',
        phone: e.phone || '-',
        status: e.status,
        linked: true,
      });
    }

    return rows
      .filter((row) => {
        if (statusFilter !== 'all' && row.status !== statusFilter) return false;
        if (!searchQuery.trim()) return true;
        const q = searchQuery.toLowerCase();
        return (
          row.fullName.toLowerCase().includes(q) ||
          row.nis.toLowerCase().includes(q) ||
          row.email.toLowerCase().includes(q)
        );
      })
      .sort((a, b) =>
        sortAsc ? a.absenNumber - b.absenNumber : b.absenNumber - a.absenNumber
      );
  }, [activeClass, rosterEntries, enrollments, statusFilter, searchQuery, sortAsc]);

  const openAddStudent = () => {
    setEditingRoster(null);
    setStuName('');
    setStuNis('');
    setStuAbsen(combinedStudents.length + 1);
    setStuEmail('');
    setStuPhone('');
    setStuStatus('active');
    setShowStudentForm(true);
  };

  const openEditStudent = (row: (typeof combinedStudents)[0]) => {
    if (row.rosterId) {
      const found = rosterEntries.find((r) => r.id === row.rosterId) || null;
      setEditingRoster(found);
    } else {
      setEditingRoster(null);
    }
    setStuName(row.fullName);
    setStuNis(row.nis === '-' ? '' : row.nis);
    setStuAbsen(row.absenNumber === 999 ? 1 : row.absenNumber);
    setStuEmail(row.email === '-' ? '' : row.email);
    setStuPhone(row.phone === '-' ? '' : row.phone);
    setStuStatus(row.status);
    setShowStudentForm(true);
  };

  const handleSaveStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeClass || !stuName.trim()) {
      onNotify('Pilih kelas dan isi nama lengkap murid.', 'error');
      return;
    }
    setSavingStudent(true);
    try {
      // Check duplicate email or NIS in the same class roster
      const duplicate = rosterEntries.find(
        (r) =>
          r.classId === activeClass.id &&
          r.id !== editingRoster?.id &&
          ((stuEmail.trim() && r.email?.toLowerCase() === stuEmail.trim().toLowerCase()) ||
            (stuNis.trim() && r.nis === stuNis.trim()))
      );
      if (duplicate) {
        onNotify(`Murid dengan email atau NIS tersebut sudah terdaftar di kelas ${activeClass.rombel}.`, 'error');
        setSavingStudent(false);
        return;
      }

      if (editingRoster) {
        await updateDoc(doc(db, 'rosterEntries', editingRoster.id), {
          fullName: stuName.trim(),
          nis: stuNis.trim(),
          absenNumber: Number(stuAbsen) || 1,
          email: stuEmail.trim().toLowerCase(),
          phone: stuPhone.trim(),
          status: stuStatus,
          updatedAt: serverTimestamp(),
        });
        onNotify('Data murid diperbarui.', 'success');
      } else {
        await addDoc(collection(db, 'rosterEntries'), {
          classId: activeClass.id,
          fullName: stuName.trim(),
          nis: stuNis.trim(),
          absenNumber: Number(stuAbsen) || 1,
          email: stuEmail.trim().toLowerCase(),
          phone: stuPhone.trim(),
          status: stuStatus,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        onNotify('Murid berhasil ditambahkan ke daftar kelas.', 'success');
      }
      setShowStudentForm(false);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'rosterEntries');
    } finally {
      setSavingStudent(false);
    }
  };

  const handleImportSpreadsheet = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeClass) return;
    try {
      const parsed = await parseStudentSpreadsheet(file);
      if (parsed.length === 0) {
        onNotify('Tidak ada baris data murid yang terbaca. Gunakan kolom: Nama Lengkap, NIS/NISN, No Absen, Email, Kontak.', 'error');
        return;
      }
      let added = 0;
      for (const row of parsed) {
        const exists = rosterEntries.some(
          (r) =>
            r.classId === activeClass.id &&
            ((row.email && r.email?.toLowerCase() === row.email.toLowerCase()) ||
              (row.nis && r.nis === row.nis) ||
              r.fullName.toLowerCase() === row.fullName.toLowerCase())
        );
        if (exists) continue;
        await addDoc(collection(db, 'rosterEntries'), {
          classId: activeClass.id,
          nis: row.nis,
          fullName: row.fullName,
          absenNumber: row.absenNumber,
          email: row.email.toLowerCase(),
          phone: row.phone,
          status: 'active',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        added++;
      }
      onNotify(`Impor selesai: ${added} murid baru ditambahkan ke kelas ${activeClass.rombel}.`, 'success');
    } catch (err) {
      onNotify('Gagal membaca berkas Excel/CSV.', 'error');
    } finally {
      e.target.value = '';
    }
  };

  const handleToggleStudentStatus = async (row: (typeof combinedStudents)[0]) => {
    const nextStatus = row.status === 'active' ? 'inactive' : 'active';
    try {
      if (row.rosterId) {
        await updateDoc(doc(db, 'rosterEntries', row.rosterId), {
          status: nextStatus,
          updatedAt: serverTimestamp(),
        });
      }
      if (row.enrollmentId) {
        await updateDoc(doc(db, 'enrollments', row.enrollmentId), {
          status: nextStatus,
          updatedAt: serverTimestamp(),
        });
      }
      onNotify(`Status murid diubah menjadi ${nextStatus === 'active' ? 'Aktif' : 'Nonaktif'}.`, 'success');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, 'rosterEntries/enrollments');
    }
  };

  const handleExportStudents = (format: 'excel' | 'pdf') => {
    if (!activeClass) return;
    const rows = combinedStudents.map((s) => ({
      'No Absen': s.absenNumber === 999 ? '-' : s.absenNumber,
      'NIS/NISN': s.nis,
      'Nama Lengkap': s.fullName,
      Email: s.email,
      Kontak: s.phone,
      Status: s.status === 'active' ? 'Aktif' : 'Nonaktif',
      'Akun Tertaut': s.linked ? 'Sudah Bergabung' : 'Belum Login',
    }));
    if (format === 'excel') {
      exportToExcel(`Daftar_Murid_${activeClass.rombel}.xlsx`, activeClass.rombel, rows);
    } else {
      exportToPdfTable(
        `Daftar_Murid_${activeClass.rombel}.pdf`,
        `Daftar Murid Kelas ${activeClass.name} (${activeClass.rombel})`,
        `Tahun Ajaran ${activeClass.academicYear} · Semester ${activeClass.semester}`,
        ['Absen', 'NIS/NISN', 'Nama Lengkap', 'Email', 'Kontak', 'Status'],
        rows.map((r) => [
          r['No Absen'],
          r['NIS/NISN'],
          r['Nama Lengkap'],
          r.Email,
          r.Kontak,
          r.Status,
        ])
      );
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            Manajemen Kelas & Data Murid
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Kelola rombongan belajar, kode/tautan undangan, impor data Excel/CSV, dan profil perkembangan murid.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-lg">
          <button
            type="button"
            onClick={() => setSubTab('classes')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
              subTab === 'classes'
                ? 'bg-white dark:bg-slate-700 text-[#0F2544] dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            Daftar Kelas ({classes.filter((c) => !c.archived).length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('students')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
              subTab === 'students'
                ? 'bg-white dark:bg-slate-700 text-[#0F2544] dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            Data Murid
          </button>
        </div>
      </div>

      {subTab === 'classes' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowArchived(false)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                  !showArchived
                    ? 'bg-[#0F2544] text-white border-[#0F2544] dark:bg-sky-600 dark:border-sky-600'
                    : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                }`}
              >
                Kelas Aktif
              </button>
              <button
                type="button"
                onClick={() => setShowArchived(true)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                  showArchived
                    ? 'bg-[#0F2544] text-white border-[#0F2544] dark:bg-sky-600 dark:border-sky-600'
                    : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                }`}
              >
                Arsip ({classes.filter((c) => c.archived).length})
              </button>
            </div>

            <button
              type="button"
              onClick={openNewClassForm}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-[#0F2544] hover:bg-[#173663] dark:bg-sky-600 dark:hover:bg-sky-500 text-white rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              Buat Kelas Baru
            </button>
          </div>

          {visibleClasses.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center space-y-3">
              <Users className="w-8 h-8 text-slate-400 mx-auto" />
              <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                {showArchived ? 'Belum ada kelas yang diarsipkan.' : 'Belum ada kelas Bahasa Jawa aktif.'}
              </p>
              {!showArchived && (
                <button
                  type="button"
                  onClick={openNewClassForm}
                  className="px-4 py-2 text-xs font-semibold bg-[#0F2544] text-white rounded-lg"
                >
                  Buat Kelas Pertama
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {visibleClasses.map((cls) => {
                const countEnrolled = enrollments.filter((e) => e.classId === cls.id).length;
                const countRoster = rosterEntries.filter((r) => r.classId === cls.id).length;
                const totalStudents = Math.max(countEnrolled, countRoster);
                const isSelected = activeClass?.id === cls.id;

                return (
                  <div
                    key={cls.id}
                    className={`bg-white dark:bg-slate-900 border rounded-xl p-5 flex flex-col justify-between space-y-4 transition-colors ${
                      isSelected
                        ? 'border-[#0F2544] dark:border-sky-500'
                        : 'border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                            <span>Kelas {cls.gradeLevel}</span>
                            <span>·</span>
                            <span>{cls.rombel}</span>
                            <span>·</span>
                            <span>{cls.semester}</span>
                          </div>
                          <h3 className="text-base font-bold text-slate-900 dark:text-white mt-0.5">
                            {cls.name}
                          </h3>
                        </div>
                        <span className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
                          {totalStudents} murid
                        </span>
                      </div>

                      <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2">
                        {cls.description || 'Pembelajaran Bahasa Jawa'}
                      </p>

                      <div className="text-xs text-slate-500 dark:text-slate-400 space-y-0.5 pt-1">
                        <div>TA {cls.academicYear} · {cls.schedule || 'Jadwal fleksibel'}</div>
                        <div className="font-mono text-slate-700 dark:text-slate-300">
                          Kode: {cls.inviteCode}
                        </div>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => copyInviteLink(cls, 'code')}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
                        >
                          {copiedId === `${cls.id}_code` ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                          Kode
                        </button>
                        <button
                          type="button"
                          onClick={() => copyInviteLink(cls, 'link')}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
                        >
                          {copiedId === `${cls.id}_link` ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                          Tautan
                        </button>
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            onSelectClass(cls.id);
                            setSubTab('students');
                          }}
                          className="px-2.5 py-1 text-xs font-semibold text-[#0F2544] dark:text-sky-400 hover:underline"
                        >
                          Kelola Murid
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditClassForm(cls)}
                          className="p-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-white"
                          title="Ubah kelas"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleArchive(cls)}
                          className="p-1.5 text-slate-500 hover:text-amber-600"
                          title={cls.archived ? 'Aktifkan kembali' : 'Arsipkan'}
                        >
                          <Archive className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteClass(cls)}
                          className="p-1.5 text-slate-500 hover:text-rose-600"
                          title="Hapus kelas"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {subTab === 'students' && (
        <div className="space-y-4">
          {!activeClass ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center text-sm text-slate-600 dark:text-slate-400">
              Buat kelas terlebih dahulu untuk mengelola data murid.
            </div>
          ) : (
            <>
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-3">
                  <select
                    value={activeClass.id}
                    onChange={(e) => onSelectClass(e.target.value)}
                    className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  >
                    {classes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.rombel})
                      </option>
                    ))}
                  </select>

                  <div className="relative">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Cari nama, NIS, atau email..."
                      className="pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 w-56"
                    />
                  </div>

                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value as any)}
                    className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                  >
                    <option value="all">Semua Status</option>
                    <option value="active">Aktif</option>
                    <option value="inactive">Nonaktif</option>
                  </select>

                  <button
                    type="button"
                    onClick={() => setSortAsc(!sortAsc)}
                    className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    Urut Absen: {sortAsc ? '1 → N' : 'N → 1'}
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer whitespace-nowrap shrink-0">
                    <Upload className="w-3.5 h-3.5" />
                    Impor Excel/CSV
                    <input
                      type="file"
                      accept=".xlsx,.xls,.csv"
                      onChange={handleImportSpreadsheet}
                      className="hidden"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => handleExportStudents('excel')}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Excel
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExportStudents('pdf')}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                  >
                    <Download className="w-3.5 h-3.5" />
                    PDF
                  </button>
                  <button
                    type="button"
                    onClick={openAddStudent}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#0F2544] hover:bg-[#173663] dark:bg-sky-600 dark:hover:bg-sky-500 text-white rounded-lg whitespace-nowrap shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Tambah Murid
                  </button>
                </div>
              </div>

              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400">
                      <th className="py-3 px-4">Absen</th>
                      <th className="py-3 px-4">NIS/NISN</th>
                      <th className="py-3 px-4">Nama Lengkap</th>
                      <th className="py-3 px-4">Email / Akun</th>
                      <th className="py-3 px-4">Kontak</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                    {combinedStudents.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-8 text-center text-slate-500 dark:text-slate-400">
                          Belum ada data murid pada kelas ini. Tambahkan manual, impor Excel/CSV, atau bagikan kode kelas <strong className="font-mono">{activeClass.inviteCode}</strong>.
                        </td>
                      </tr>
                    ) : (
                      combinedStudents.map((s) => (
                        <tr key={s.key} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                          <td className="py-2.5 px-4 font-mono tabular-nums text-slate-700 dark:text-slate-300">
                            {s.absenNumber === 999 ? '-' : s.absenNumber}
                          </td>
                          <td className="py-2.5 px-4 font-mono tabular-nums text-slate-600 dark:text-slate-400">
                            {s.nis}
                          </td>
                          <td className="py-2.5 px-4 font-medium text-slate-900 dark:text-slate-100">
                            {s.fullName}
                          </td>
                          <td className="py-2.5 px-4 text-xs text-slate-600 dark:text-slate-400">
                            <div>{s.email}</div>
                            <div className="text-[11px] text-slate-500">
                              {s.linked ? 'Akun Google Tertaut' : 'Menunggu Gabung'}
                            </div>
                          </td>
                          <td className="py-2.5 px-4 text-xs text-slate-600 dark:text-slate-400">
                            {s.phone}
                          </td>
                          <td className="py-2.5 px-4 text-xs">
                            <button
                              type="button"
                              onClick={() => handleToggleStudentStatus(s)}
                              className={`font-medium ${
                                s.status === 'active'
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : 'text-slate-500 dark:text-slate-400'
                              }`}
                            >
                              {s.status === 'active' ? 'Aktif' : 'Nonaktif'}
                            </button>
                          </td>
                          <td className="py-2.5 px-4 text-right space-x-2 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() =>
                                setProfileTarget({
                                  name: s.fullName,
                                  uid: s.uid,
                                  email: s.email,
                                  nis: s.nis,
                                  absen: s.absenNumber,
                                  phone: s.phone,
                                  classId: activeClass.id,
                                })
                              }
                              className="inline-flex items-center gap-1 text-xs font-medium text-[#0F2544] dark:text-sky-400 hover:underline"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              Profil
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditStudent(s)}
                              className="inline-flex items-center gap-1 text-xs text-slate-600 dark:text-slate-300 hover:text-slate-900"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              Ubah
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}

      {/* Modal Form Kelas */}
      {showClassForm && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveClass}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-lg w-full p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                {editingClass ? 'Ubah Data Kelas' : 'Buat Kelas Bahasa Jawa Baru'}
              </h3>
              <button type="button" onClick={() => setShowClassForm(false)}>
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Nama Kelas
                </label>
                <input
                  type="text"
                  required
                  value={className}
                  onChange={(e) => setClassName(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Tingkat / Jenjang
                </label>
                <input
                  type="text"
                  required
                  value={gradeLevel}
                  onChange={(e) => setGradeLevel(e.target.value)}
                  placeholder="X / XI / XII"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Rombongan Belajar
                </label>
                <input
                  type="text"
                  required
                  value={rombel}
                  onChange={(e) => setRombel(e.target.value)}
                  placeholder="X-A / XI-IPA-1"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Tahun Ajaran
                </label>
                <input
                  type="text"
                  required
                  value={academicYear}
                  onChange={(e) => setAcademicYear(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Semester
                </label>
                <select
                  value={semester}
                  onChange={(e) => setSemester(e.target.value as SemesterType)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                >
                  <option value="Ganjil">Ganjil</option>
                  <option value="Genap">Genap</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Jadwal Mengajar
                </label>
                <input
                  type="text"
                  value={schedule}
                  onChange={(e) => setSchedule(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Kurikulum Acuan
                </label>
                <input
                  type="text"
                  value={curriculumType}
                  onChange={(e) => setCurriculumType(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Deskripsi Kelas
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowClassForm(false)}
                className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={savingClass}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#0F2544] text-white hover:bg-[#173663] disabled:opacity-50"
              >
                {savingClass ? 'Menyimpan...' : 'Simpan Kelas'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Confirm Delete Class */}
      {confirmDeleteClass && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-md w-full p-6 space-y-4">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">
              Konfirmasi Hapus Kelas
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Apakah Anda yakin ingin menghapus kelas <strong>{confirmDeleteClass.name}</strong>? Tindakan ini tidak dapat dibatalkan.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteClass(null)}
                className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleDeleteClass}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-rose-600 text-white hover:bg-rose-700"
              >
                Hapus Permanen
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Tambah/Edit Murid */}
      {showStudentForm && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveStudent}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-md w-full p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                {editingRoster ? 'Ubah Data Murid' : 'Tambah Murid ke Kelas'}
              </h3>
              <button type="button" onClick={() => setShowStudentForm(false)}>
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium mb-1">Nama Lengkap</label>
                <input
                  type="text"
                  required
                  value={stuName}
                  onChange={(e) => setStuName(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">Nomor Absen</label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={stuAbsen}
                    onChange={(e) => setStuAbsen(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">NIS / NISN</label>
                  <input
                    type="text"
                    value={stuNis}
                    onChange={(e) => setStuNis(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Email Akun Google Murid</label>
                <input
                  type="email"
                  value={stuEmail}
                  onChange={(e) => setStuEmail(e.target.value)}
                  placeholder="murid@gmail.com"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">Kontak (Opsional)</label>
                  <input
                    type="text"
                    value={stuPhone}
                    onChange={(e) => setStuPhone(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Status</label>
                  <select
                    value={stuStatus}
                    onChange={(e) => setStuStatus(e.target.value as any)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                  >
                    <option value="active">Aktif</option>
                    <option value="inactive">Nonaktif</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowStudentForm(false)}
                className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={savingStudent}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#0F2544] text-white disabled:opacity-50"
              >
                {savingStudent ? 'Menyimpan...' : 'Simpan Murid'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Student Learning Profile Drawer */}
      {profileTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex justify-end">
          <div className="bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 max-w-xl w-full h-full overflow-y-auto p-6 space-y-6">
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
              <div>
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <UserCheck className="w-4 h-4 text-[#0F2544] dark:text-sky-400" />
                  <span>Profil Perkembangan Bahasa Jawa</span>
                </div>
                <h3 className="text-xl font-bold text-slate-900 dark:text-white mt-1">
                  {profileTarget.name}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  NIS: {profileTarget.nis || '-'} · Absen: {profileTarget.absen || '-'} · {profileTarget.email || '-'}
                </p>
              </div>
              <button type="button" onClick={() => setProfileTarget(null)}>
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>

            {!profileTarget.uid ? (
              <p className="text-sm text-slate-500">
                Murid ini belum menautkan akun Google ke kelas. Riwayat presensi, tugas, dan nilai akan otomatis tersambung setelah murid bergabung menggunakan kode undangan kelas.
              </p>
            ) : (
              (() => {
                const sGrades = grades.filter(
                  (g) => g.studentUid === profileTarget.uid && g.classId === profileTarget.classId
                );
                const sSubs = submissions.filter(
                  (s) => s.studentUid === profileTarget.uid && s.classId === profileTarget.classId
                );
                const sAtt = attendanceRecords.filter(
                  (a) => a.studentUid === profileTarget.uid && a.classId === profileTarget.classId
                );
                const sQuiz = quizAttempts.filter(
                  (q) => q.studentUid === profileTarget.uid && q.classId === profileTarget.classId
                );

                const avgGrade = sGrades.length
                  ? (sGrades.reduce((sum, g) => sum + g.score, 0) / sGrades.length).toFixed(1)
                  : '-';
                const hadirCount = sAtt.filter((a) => a.status === 'Hadir').length;

                return (
                  <div className="space-y-5">
                    <div className="grid grid-cols-3 gap-3">
                      <div className="border border-slate-200 dark:border-slate-800 rounded-xl p-3">
                        <div className="text-xs text-slate-500">Rata-rata Nilai</div>
                        <div className="text-xl font-bold font-mono tabular-nums mt-1">{avgGrade}</div>
                      </div>
                      <div className="border border-slate-200 dark:border-slate-800 rounded-xl p-3">
                        <div className="text-xs text-slate-500">Kehadiran</div>
                        <div className="text-xl font-bold font-mono tabular-nums mt-1">
                          {hadirCount}/{sAtt.length}
                        </div>
                      </div>
                      <div className="border border-slate-200 dark:border-slate-800 rounded-xl p-3">
                        <div className="text-xs text-slate-500">Tugas / Kuis</div>
                        <div className="text-xl font-bold font-mono tabular-nums mt-1">
                          {sSubs.length} / {sQuiz.length}
                        </div>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <h4 className="text-sm font-semibold">Riwayat Nilai & Umpan Balik</h4>
                      {sGrades.length === 0 ? (
                        <p className="text-xs text-slate-500">Belum ada catatan nilai.</p>
                      ) : (
                        <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl">
                          {sGrades.map((g) => (
                            <div key={g.id} className="p-3 text-xs flex items-center justify-between gap-3">
                              <div>
                                <div className="font-semibold text-slate-800 dark:text-slate-100">{g.title}</div>
                                <div className="text-slate-500">{g.category} · {g.topic}</div>
                                {g.followUpNote && <div className="text-slate-600 dark:text-slate-400 mt-1">Catatan: {g.followUpNote}</div>}
                              </div>
                              <span className="text-base font-bold font-mono tabular-nums text-[#0F2544] dark:text-sky-400">
                                {g.score}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="space-y-2">
                      <h4 className="text-sm font-semibold">Riwayat Presensi</h4>
                      {sAtt.length === 0 ? (
                        <p className="text-xs text-slate-500">Belum ada riwayat presensi.</p>
                      ) : (
                        <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl">
                          {sAtt.map((a) => (
                            <div key={a.id} className="p-3 text-xs flex items-center justify-between">
                              <span>{a.date} ({a.method.toUpperCase()})</span>
                              <span className="font-semibold">{a.status}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })()
            )}
          </div>
        </div>
      )}
    </div>
  );
};
