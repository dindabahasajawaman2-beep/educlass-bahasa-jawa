import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  collection,
  doc,
  getDoc,
  setDoc,
  addDoc,
  updateDoc,
  query,
  where,
  onSnapshot,
  serverTimestamp,
} from 'firebase/firestore';
import { signOut } from 'firebase/auth';
import jsQR from 'jsqr';
import { auth, db, handleFirestoreError, OperationType } from '../../lib/firebase';
import {
  UserProfile,
  ClassRoom,
  Enrollment,
  MaterialItem,
  MaterialRead,
  InteractiveMediaItem,
  AssignmentItem,
  SubmissionItem,
  QuizItem,
  QuizAttempt,
  AttendanceSession,
  AttendanceRecord,
  GradeRecord,
  RemedialRecord,
  AnnouncementItem,
  DiscussionMessage,
  PrivateMessage,
  CalendarEvent,
} from '../../types/lms';
import { InteractiveMediaModule } from '../teacher/InteractiveMediaModule';
import { AksaraStudio } from '../AksaraStudio';
import {
  Home,
  School,
  BookOpen,
  Gamepad2,
  ClipboardList,
  FileQuestion,
  QrCode,
  Award,
  Calendar,
  Megaphone,
  User,
  Moon,
  Sun,
  LogOut,
  CheckCircle2,
  Camera,
  Send,
  Menu,
  X,
} from 'lucide-react';

interface StudentPortalProps {
  profile: UserProfile;
  darkMode: boolean;
  onToggleDark: () => void;
  initialInviteCode?: string | null;
  onUpdateProfile: (p: UserProfile) => void;
}

type StudentMenu =
  | 'beranda'
  | 'kelas'
  | 'materi'
  | 'interaktif'
  | 'tugas'
  | 'kuis'
  | 'presensi'
  | 'nilai'
  | 'kalender'
  | 'pengumuman'
  | 'profil';

export const StudentPortal: React.FC<StudentPortalProps> = ({
  profile,
  darkMode,
  onToggleDark,
  initialInviteCode,
  onUpdateProfile,
}) => {
  const [menu, setMenu] = useState<StudentMenu>(initialInviteCode ? 'kelas' : 'beranda');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' } | null>(null);

  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [enrolledClasses, setEnrolledClasses] = useState<ClassRoom[]>([]);
  const [selectedClassId, setSelectedClassId] = useState('');

  // Join Class
  const [inviteCodeInput, setInviteCodeInput] = useState(initialInviteCode || '');
  const [joining, setJoining] = useState(false);

  // Class Scoped Data
  const [materials, setMaterials] = useState<MaterialItem[]>([]);
  const [materialReads, setMaterialReads] = useState<MaterialRead[]>([]);
  const [interactiveMedia, setInteractiveMedia] = useState<InteractiveMediaItem[]>([]);
  const [assignments, setAssignments] = useState<AssignmentItem[]>([]);
  const [submissions, setSubmissions] = useState<SubmissionItem[]>([]);
  const [quizzes, setQuizzes] = useState<QuizItem[]>([]);
  const [quizAttempts, setQuizAttempts] = useState<QuizAttempt[]>([]);
  const [attendanceSessions, setAttendanceSessions] = useState<AttendanceSession[]>([]);
  const [attendanceRecords, setAttendanceRecords] = useState<AttendanceRecord[]>([]);
  const [grades, setGrades] = useState<GradeRecord[]>([]);
  const [remedials, setRemedials] = useState<RemedialRecord[]>([]);
  const [announcements, setAnnouncements] = useState<AnnouncementItem[]>([]);
  const [discussions, setDiscussions] = useState<DiscussionMessage[]>([]);
  const [privateMessages, setPrivateMessages] = useState<PrivateMessage[]>([]);
  const [calendarEvents, setCalendarEvents] = useState<CalendarEvent[]>([]);

  // Material reflection
  const [reflectionDrafts, setReflectionDrafts] = useState<Record<string, string>>({});

  // Assignment Submission Modal
  const [activeAssignment, setActiveAssignment] = useState<AssignmentItem | null>(null);
  const [subText, setSubText] = useState('');
  const [subLink, setSubLink] = useState('');
  const [subFileName, setSubFileName] = useState('');
  const [subFileData, setSubFileData] = useState('');
  const [subGroup, setSubGroup] = useState('');
  const [submittingAss, setSubmittingAss] = useState(false);

  // Quiz Runner
  const [activeQuiz, setActiveQuiz] = useState<QuizItem | null>(null);
  const [quizAnswers, setQuizAnswers] = useState<Record<string, string>>({});
  const [quizRemainingSec, setQuizRemainingSec] = useState(0);

  // Attendance Token & Camera QR
  const [tokenInput, setTokenInput] = useState('');
  const [scanningQr, setScanningQr] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // Comms
  const [forumMsg, setForumMsg] = useState('');
  const [pmMsg, setPmMsg] = useState('');

  // Profile Edit
  const [editName, setEditName] = useState(profile.displayName);
  const [editNis, setEditNis] = useState(profile.nis || '');
  const [editPhone, setEditPhone] = useState(profile.phone || '');

  const notify = (msg: string, type: 'success' | 'error' = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 4000);
  };

  // Listen to student's own enrollments and personal records
  useEffect(() => {
    const unsubs: Array<() => void> = [];

    unsubs.push(
      onSnapshot(
        query(collection(db, 'enrollments'), where('studentUid', '==', profile.uid)),
        async (snap) => {
          const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as any) })) as Enrollment[];
          setEnrollments(list);
          const loadedClasses: ClassRoom[] = [];
          for (const en of list) {
            try {
              const cSnap = await getDoc(doc(db, 'classes', en.classId));
              if (cSnap.exists()) {
                loadedClasses.push({ id: cSnap.id, ...(cSnap.data() as any) });
              }
            } catch {
              // ignore deleted class
            }
          }
          setEnrolledClasses(loadedClasses);
          if (loadedClasses.length > 0 && !selectedClassId) {
            setSelectedClassId(loadedClasses[0].id);
          }
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'enrollments')
      )
    );

    const listenMine = (colName: string, setter: (rows: any[]) => void, extraFilterPublished = false) => {
      const q = extraFilterPublished
        ? query(collection(db, colName), where('studentUid', '==', profile.uid), where('published', '==', true))
        : query(collection(db, colName), where('studentUid', '==', profile.uid));
      unsubs.push(
        onSnapshot(
          q,
          (snap) => setter(snap.docs.map((d) => ({ id: d.id, ...(d.data() as any) }))),
          (err) => handleFirestoreError(err, OperationType.LIST, colName)
        )
      );
    };

    listenMine('materialReads', setMaterialReads);
    listenMine('submissions', setSubmissions);
    listenMine('quizAttempts', setQuizAttempts);
    listenMine('attendanceRecords', setAttendanceRecords);
    listenMine('gradeRecords', setGrades, true);
    listenMine('remedialRecords', setRemedials);
    listenMine('privateMessages', setPrivateMessages);

    return () => unsubs.forEach((u) => u());
  }, [profile.uid]);

  // Listen to selected class subcollections
  useEffect(() => {
    if (!selectedClassId) return;
    const unsubs: Array<() => void> = [];

    const listenPublished = (sub: string, setter: (rows: any[]) => void) => {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'classes', selectedClassId, sub), where('published', '==', true)),
          (snap) => setter(snap.docs.map((d) => ({ id: d.id, ...(d.data() as any) }))),
          (err) => handleFirestoreError(err, OperationType.LIST, `classes/${selectedClassId}/${sub}`)
        )
      );
    };

    const listenAllClassSub = (sub: string, setter: (rows: any[]) => void) => {
      unsubs.push(
        onSnapshot(
          collection(db, 'classes', selectedClassId, sub),
          (snap) => setter(snap.docs.map((d) => ({ id: d.id, ...(d.data() as any) }))),
          (err) => handleFirestoreError(err, OperationType.LIST, `classes/${selectedClassId}/${sub}`)
        )
      );
    };

    listenPublished('materials', setMaterials);
    listenPublished('interactiveMedia', setInteractiveMedia);
    listenPublished('assignments', setAssignments);
    listenPublished('quizzes', setQuizzes);
    listenAllClassSub('attendanceSessions', setAttendanceSessions);
    listenAllClassSub('announcements', setAnnouncements);
    listenAllClassSub('discussions', setDiscussions);
    listenAllClassSub('calendarEvents', setCalendarEvents);

    return () => unsubs.forEach((u) => u());
  }, [selectedClassId]);

  // Quiz Timer
  useEffect(() => {
    if (!activeQuiz || quizRemainingSec <= 0) return;
    const t = setInterval(() => {
      setQuizRemainingSec((s) => (s <= 1 ? 0 : s - 1));
    }, 1000);
    return () => clearInterval(t);
  }, [activeQuiz, quizRemainingSec]);

  // Stop camera on unmount or tab switch
  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((tr) => tr.stop());
      }
    };
  }, []);

  const activeClass = useMemo(
    () => enrolledClasses.find((c) => c.id === selectedClassId) || enrolledClasses[0] || null,
    [enrolledClasses, selectedClassId]
  );

  const handleJoinClass = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = inviteCodeInput.trim().toUpperCase();
    if (!code) return;
    setJoining(true);
    try {
      const codeSnap = await getDoc(doc(db, 'inviteCodes', code));
      if (!codeSnap.exists() || !codeSnap.data().active) {
        onNotifyFallback('Kode undangan tidak ditemukan atau sudah tidak aktif.', 'error');
        setJoining(false);
        return;
      }
      const { classId, className } = codeSnap.data();
      const enrollmentId = `${profile.uid}_${classId}`;
      const existingEnr = await getDoc(doc(db, 'enrollments', enrollmentId));
      if (existingEnr.exists()) {
        setSelectedClassId(classId);
        onNotifyFallback(`Anda sudah terdaftar di kelas ${className}.`, 'success');
        setJoining(false);
        return;
      }

      await setDoc(doc(db, 'enrollments', enrollmentId), {
        studentUid: profile.uid,
        classId,
        studentName: profile.displayName,
        studentEmail: profile.email,
        nis: profile.nis || '',
        phone: profile.phone || '',
        status: 'active',
        inviteCode: code,
        joinedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setSelectedClassId(classId);
      setInviteCodeInput('');
      onNotifyFallback(`Berhasil bergabung ke kelas ${className}!`, 'success');
      setMenu('beranda');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'enrollments');
    } finally {
      setJoining(false);
    }
  };

  function onNotifyFallback(msg: string, type: 'success' | 'error') {
    notify(msg, type);
  }

  const handleMarkMaterialRead = async (mat: MaterialItem) => {
    const readId = `${profile.uid}_${mat.id}`;
    try {
      await setDoc(doc(db, 'materialReads', readId), {
        studentUid: profile.uid,
        classId: mat.classId,
        materialId: mat.id,
        reflectionNote: (reflectionDrafts[mat.id] || '').trim(),
        readAt: serverTimestamp(),
      });
      notify('Materi ditandai sudah dibaca & refleksi tersimpan.', 'success');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `materialReads/${readId}`);
    }
  };

  const handleAssignmentFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 420 * 1024) {
      notify('Ukuran berkas maksimal 420 KB. Untuk video/file besar, gunakan tautan Google Drive/YouTube.', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setSubFileName(file.name);
      setSubFileData(String(reader.result || ''));
    };
    reader.readAsDataURL(file);
  };

  const handleSubmitAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeAssignment || !activeClass) return;
    setSubmittingAss(true);
    const subId = `${profile.uid}_${activeAssignment.id}`;
    const today = new Date().toISOString().slice(0, 10);
    const isLate = today > activeAssignment.dueDate;
    if (isLate && !activeAssignment.allowLate) {
      notify('Batas waktu pengumpulan tugas telah berakhir.', 'error');
      setSubmittingAss(false);
      return;
    }

    try {
      const existingSub = submissions.find((s) => s.assignmentId === activeAssignment.id);
      if (existingSub) {
        await updateDoc(doc(db, 'submissions', subId), {
          textAnswer: subText.trim(),
          linkUrl: subLink.trim(),
          fileName: subFileName,
          fileDataUrl: subFileData,
          groupMembers: subGroup.trim(),
          status: isLate ? 'terlambat' : 'terkumpul',
          submittedAt: serverTimestamp(),
        });
      } else {
        await setDoc(doc(db, 'submissions', subId), {
          assignmentId: activeAssignment.id,
          classId: activeClass.id,
          studentUid: profile.uid,
          studentName: profile.displayName,
          textAnswer: subText.trim(),
          linkUrl: subLink.trim(),
          fileName: subFileName,
          fileDataUrl: subFileData,
          groupMembers: subGroup.trim(),
          status: isLate ? 'terlambat' : 'terkumpul',
          submittedAt: serverTimestamp(),
        });
      }
      notify('Tugas berhasil dikumpulkan!', 'success');
      setActiveAssignment(null);
      setSubText('');
      setSubLink('');
      setSubFileName('');
      setSubFileData('');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `submissions/${subId}`);
    } finally {
      setSubmittingAss(false);
    }
  };

  const handleStartQuiz = (qz: QuizItem) => {
    const myAttempts = quizAttempts.filter((a) => a.quizId === qz.id);
    if (myAttempts.length >= qz.maxAttempts) {
      notify(`Batas percobaan (${qz.maxAttempts}x) untuk kuis ini telah tercapai.`, 'error');
      return;
    }
    setActiveQuiz(qz);
    setQuizAnswers({});
    setQuizRemainingSec(qz.durationMinutes * 60);
  };

  const handleSubmitQuiz = async () => {
    if (!activeQuiz || !activeClass) return;
    let objScore = 0;
    let maxScore = 0;
    let hasEssay = false;

    for (const q of activeQuiz.questions) {
      maxScore += q.points || 10;
      const ans = (quizAnswers[q.id] || '').trim();
      if (q.questionType === 'esai') {
        hasEssay = true;
      } else if (ans.toLowerCase() === (q.correctAnswer || '').trim().toLowerCase()) {
        objScore += q.points || 10;
      }
    }

    const pct = maxScore > 0 ? (objScore / maxScore) * 100 : 0;
    try {
      await addDoc(collection(db, 'quizAttempts'), {
        quizId: activeQuiz.id,
        classId: activeClass.id,
        studentUid: profile.uid,
        studentName: profile.displayName,
        answers: quizAnswers,
        objectiveScore: objScore,
        essayScore: 0,
        totalScore: objScore,
        maxScore,
        passedKktp: pct >= activeQuiz.kktp,
        status: hasEssay ? 'submitted' : 'graded',
        submittedAt: serverTimestamp(),
      });
      notify(`Kuis selesai! Skor objektif Anda: ${objScore}/${maxScore}.`, 'success');
      setActiveQuiz(null);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'quizAttempts');
    }
  };

  const submitAttendanceBySession = async (session: AttendanceSession, method: 'token' | 'qr', tokenUsed: string) => {
    const recordId = `${profile.uid}_${session.id}`;
    const already = attendanceRecords.find((r) => r.id === recordId);
    if (already) {
      notify('Anda sudah melakukan presensi pada sesi pertemuan ini.', 'error');
      return;
    }
    if (session.status !== 'open' || Date.now() > session.expiresAtMs) {
      notify('Sesi presensi sudah ditutup atau token kedaluwarsa.', 'error');
      return;
    }

    try {
      await setDoc(doc(db, 'attendanceRecords', recordId), {
        sessionId: session.id,
        classId: session.classId,
        studentUid: profile.uid,
        studentName: profile.displayName,
        date: session.date,
        status: 'Hadir',
        method,
        tokenUsed,
        recordedAt: serverTimestamp(),
      });
      notify(`Presensi berhasil dicatat (${method.toUpperCase()})!`, 'success');
      setTokenInput('');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `attendanceRecords/${recordId}`);
    }
  };

  const handleTokenCheckIn = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = tokenInput.trim().toUpperCase();
    const match = attendanceSessions.find((s) => s.token.toUpperCase() === clean);
    if (!match) {
      notify('Token presensi tidak cocok dengan sesi aktif kelas ini.', 'error');
      return;
    }
    await submitAttendanceBySession(match, 'token', match.token);
  };

  const startQrCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      streamRef.current = stream;
      setScanningQr(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play();
          requestAnimationFrame(scanQrFrame);
        }
      }, 150);
    } catch {
      notify('Kamera tidak dapat diakses. Gunakan input Token presensi secara manual.', 'error');
    }
  };

  const stopQrCamera = () => {
    setScanningQr(false);
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((tr) => tr.stop());
      streamRef.current = null;
    }
  };

  const scanQrFrame = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || !streamRef.current) return;
    if (video.readyState === video.HAVE_ENOUGH_DATA) {
      canvas.height = video.videoHeight;
      canvas.width = video.videoWidth;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(imageData.data, imageData.width, imageData.height);
        if (code?.data) {
          try {
            const parsed = JSON.parse(code.data);
            const match = attendanceSessions.find((s) => s.id === parsed.sessionId && s.qrSecret === parsed.secret);
            if (match) {
              stopQrCamera();
              submitAttendanceBySession(match, 'qr', parsed.secret);
              return;
            }
          } catch {
            // ignore non-educlass QR
          }
        }
      }
    }
    if (streamRef.current) requestAnimationFrame(scanQrFrame);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await updateDoc(doc(db, 'users', profile.uid), {
        displayName: editName.trim(),
        nis: editNis.trim(),
        phone: editPhone.trim(),
        updatedAt: serverTimestamp(),
      });
      onUpdateProfile({ ...profile, displayName: editName.trim(), nis: editNis.trim(), phone: editPhone.trim() });
      notify('Profil murid diperbarui.', 'success');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${profile.uid}`);
    }
  };

  const menuItems: Array<{ id: StudentMenu; label: string; icon: any }> = [
    { id: 'beranda', label: 'Beranda', icon: Home },
    { id: 'kelas', label: 'Kelas Saya', icon: School },
    { id: 'materi', label: 'Materi', icon: BookOpen },
    { id: 'interaktif', label: 'Media Interaktif', icon: Gamepad2 },
    { id: 'tugas', label: 'Tugas', icon: ClipboardList },
    { id: 'kuis', label: 'Kuis / Ujian', icon: FileQuestion },
    { id: 'presensi', label: 'Presensi', icon: QrCode },
    { id: 'nilai', label: 'Nilai', icon: Award },
    { id: 'kalender', label: 'Kalender', icon: Calendar },
    { id: 'pengumuman', label: 'Pengumuman', icon: Megaphone },
    { id: 'profil', label: 'Profil', icon: User },
  ];

  const myClassGrades = grades.filter((g) => !activeClass || g.classId === activeClass.id);
  const avgScore = myClassGrades.length
    ? Math.round((myClassGrades.reduce((a, b) => a + b.score, 0) / myClassGrades.length) * 10) / 10
    : '-';

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex">
      {/* Sidebar */}
      <aside className="hidden lg:flex flex-col w-60 shrink-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <div className="px-5 py-5 border-b border-slate-200 dark:border-slate-800">
          <div className="text-sm font-extrabold text-[#0F2544] dark:text-white font-display">
            EDUCLASS BAHASA JAWA
          </div>
          <div className="text-xs text-amber-700 dark:text-amber-400 mt-0.5">Portal Murid</div>
        </div>
        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {menuItems.map((m) => {
            const Icon = m.icon;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setMenu(m.id)}
                className={`w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold rounded-lg transition-colors text-left ${
                  menu === m.id
                    ? 'bg-[#0F2544] text-white dark:bg-sky-600'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{m.label}</span>
              </button>
            );
          })}
        </nav>
        <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-2">
          <div className="text-xs font-semibold truncate">{profile.displayName}</div>
          <button
            type="button"
            onClick={() => signOut(auth)}
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700"
          >
            <LogOut className="w-3.5 h-3.5" /> Keluar
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-64 bg-white dark:bg-slate-900 h-full border-r border-slate-200 dark:border-slate-800 flex flex-col">
            <div className="p-4 flex items-center justify-between border-b border-slate-200 dark:border-slate-800">
              <span className="text-sm font-bold">EDUCLASS MURID</span>
              <button type="button" onClick={() => setMobileMenuOpen(false)}><X className="w-5 h-5" /></button>
            </div>
            <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
              {menuItems.map((m) => {
                const Icon = m.icon;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      setMenu(m.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold rounded-lg ${
                      menu === m.id ? 'bg-[#0F2544] text-white' : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{m.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-slate-200 dark:border-slate-800">
              <button type="button" onClick={() => signOut(auth)} className="w-full py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700">Keluar</button>
            </div>
          </div>
          <div className="flex-1 bg-slate-950/50" onClick={() => setMobileMenuOpen(false)} />
        </div>
      )}

      {/* Main */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-6 py-3.5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button type="button" onClick={() => setMobileMenuOpen(true)} className="lg:hidden p-1.5 rounded-lg border border-slate-200 dark:border-slate-700">
              <Menu className="w-4 h-4" />
            </button>
            {enrolledClasses.length > 0 ? (
              <select
                value={activeClass?.id || ''}
                onChange={(e) => setSelectedClassId(e.target.value)}
                className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              >
                {enrolledClasses.map((c) => (
                  <option key={c.id} value={c.id}>{c.name} ({c.rombel})</option>
                ))}
              </select>
            ) : (
              <span className="text-xs font-semibold text-amber-700 dark:text-amber-400">Belum tergabung di kelas</span>
            )}
          </div>

          <button type="button" onClick={onToggleDark} className="p-2 rounded-lg border border-slate-200 dark:border-slate-700">
            {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </header>

        {toast && (
          <div className={`mx-6 mt-4 px-4 py-2.5 rounded-xl text-xs font-semibold border ${
            toast.type === 'error'
              ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 text-rose-800 dark:text-rose-200'
              : 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 text-emerald-800 dark:text-emerald-200'
          }`}>
            {toast.msg}
          </div>
        )}

        <main className="flex-1 p-6 max-w-6xl w-full mx-auto space-y-6">
          {menu === 'beranda' && (
            <div className="space-y-6">
              <div>
                <h1 className="text-2xl font-bold text-[#0F2544] dark:text-white">
                  Sugeng Rawuh, {profile.displayName}
                </h1>
                <p className="text-sm text-slate-600 dark:text-slate-400">
                  Sinau Basa, Nguri-uri Budaya — Pantau materi, tugas, presensi, dan hasil belajar Bahasa Jawa Anda.
                </p>
              </div>

              {enrolledClasses.length === 0 ? (
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center space-y-4">
                  <h2 className="text-lg font-bold">Gabung Kelas Bahasa Jawa</h2>
                  <p className="text-sm text-slate-600 dark:text-slate-300 max-w-md mx-auto">
                    Masukkan kode undangan kelas dari guru Anda untuk mengakses materi, tugas, kuis, dan presensi.
                  </p>
                  <button
                    type="button"
                    onClick={() => setMenu('kelas')}
                    className="px-5 py-2.5 text-xs font-semibold rounded-lg bg-[#0F2544] text-white"
                  >
                    Masukkan Kode Kelas
                  </button>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
                      <div className="text-xs text-slate-500">Materi Tersedia</div>
                      <div className="text-2xl font-bold font-mono tabular-nums mt-1">{materials.length}</div>
                    </div>
                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
                      <div className="text-xs text-slate-500">Tugas Aktif</div>
                      <div className="text-2xl font-bold font-mono tabular-nums mt-1">{assignments.length}</div>
                    </div>
                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
                      <div className="text-xs text-slate-500">Kehadiran Tercatat</div>
                      <div className="text-2xl font-bold font-mono tabular-nums mt-1">{attendanceRecords.length}</div>
                    </div>
                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
                      <div className="text-xs text-slate-500">Rata-rata Nilai</div>
                      <div className="text-2xl font-bold font-mono tabular-nums mt-1">{avgScore}</div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
                      <h2 className="text-sm font-bold">Tugas Mendatang</h2>
                      {assignments.length === 0 ? (
                        <p className="text-xs text-slate-500">Belum ada tugas pada kelas ini.</p>
                      ) : (
                        <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                          {assignments.map((a) => {
                            const sub = submissions.find((s) => s.assignmentId === a.id);
                            return (
                              <div key={a.id} className="py-2.5 flex items-center justify-between">
                                <div>
                                  <div className="font-bold">{a.title}</div>
                                  <div className="text-slate-500">Tenggat: {a.dueDate}</div>
                                </div>
                                <span className="font-semibold">{sub ? sub.status : 'Belum mengumpulkan'}</span>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
                      <h2 className="text-sm font-bold">Materi Terbaru</h2>
                      {materials.length === 0 ? (
                        <p className="text-xs text-slate-500">Belum ada materi yang dipublikasikan.</p>
                      ) : (
                        <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                          {materials.slice(0, 4).map((m) => (
                            <div key={m.id} className="py-2.5 flex items-center justify-between">
                              <div>
                                <div className="font-bold">{m.title}</div>
                                <div className="text-slate-500">{m.topic} · Pertemuan {m.meetingNumber}</div>
                              </div>
                              <button type="button" onClick={() => setMenu('materi')} className="text-[#0F2544] dark:text-sky-400 font-semibold hover:underline">Buka</button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {menu === 'kelas' && (
            <div className="space-y-6">
              <form onSubmit={handleJoinClass} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4 max-w-lg">
                <h2 className="text-lg font-bold">Gabung Kelas Menggunakan Kode Undangan</h2>
                <div className="flex gap-2">
                  <input
                    required
                    value={inviteCodeInput}
                    onChange={(e) => setInviteCodeInput(e.target.value.toUpperCase())}
                    placeholder="Contoh: XA-7K2M"
                    className="flex-1 px-3.5 py-2 text-sm font-mono uppercase rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                  <button type="submit" disabled={joining} className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#0F2544] text-white">
                    {joining ? 'Memproses...' : 'Gabung Kelas'}
                  </button>
                </div>
              </form>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {enrolledClasses.map((c) => (
                  <div key={c.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-2">
                    <div className="text-xs text-slate-500">Kelas {c.gradeLevel} · {c.rombel} · Semester {c.semester}</div>
                    <h3 className="text-base font-bold">{c.name}</h3>
                    <p className="text-xs text-slate-600 dark:text-slate-400">{c.schedule}</p>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedClassId(c.id);
                        setMenu('materi');
                      }}
                      className="mt-2 px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#0F2544] text-white"
                    >
                      Buka Kelas Ini
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {menu === 'materi' && (
            <div className="space-y-4">
              <h2 className="text-xl font-bold">Materi Pembelajaran Bahasa Jawa</h2>
              {materials.length === 0 ? (
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center text-sm text-slate-500">
                  Belum ada materi tersedia di kelas ini.
                </div>
              ) : (
                materials.map((m) => {
                  const isRead = materialReads.some((r) => r.materialId === m.id);
                  return (
                    <div key={m.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="text-xs text-slate-500">{m.bab} · Pertemuan {m.meetingNumber} · {m.topic}</div>
                          <h3 className="text-lg font-bold">{m.title}</h3>
                        </div>
                        <span className={`text-xs font-semibold ${isRead ? 'text-emerald-600' : 'text-amber-600'}`}>
                          {isRead ? 'Sudah Dibaca' : 'Belum Dibaca'}
                        </span>
                      </div>

                      {m.starterQuestion && (
                        <div className="p-3 rounded-lg bg-sky-50 dark:bg-sky-950/30 text-xs text-sky-900 dark:text-sky-200">
                          <strong>Pertanyaan Pemantik:</strong> {m.starterQuestion}
                        </div>
                      )}

                      <p className="text-sm text-slate-700 dark:text-slate-300 whitespace-pre-wrap leading-relaxed">{m.contentBody}</p>

                      {m.aksaraJawaText && (
                        <div className="p-4 rounded-xl bg-amber-50/70 dark:bg-amber-950/25 border border-amber-200/70 dark:border-amber-900/50 font-javanese text-2xl">
                          {m.aksaraJawaText}
                        </div>
                      )}

                      <div className="flex flex-wrap gap-4 text-xs">
                        {m.externalUrl && (
                          <a href={m.externalUrl} target="_blank" rel="noreferrer" className="text-sky-600 hover:underline font-medium">
                            Buka Media / Video ({m.mediaType})
                          </a>
                        )}
                        {m.attachmentName && m.attachmentDataUrl && (
                          <a href={m.attachmentDataUrl} download={m.attachmentName} className="text-[#0F2544] dark:text-sky-400 hover:underline font-medium">
                            Unduh Lampiran: {m.attachmentName}
                          </a>
                        )}
                      </div>

                      <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap gap-2 items-center">
                        <input
                          value={reflectionDrafts[m.id] || ''}
                          onChange={(e) => setReflectionDrafts((p) => ({ ...p, [m.id]: e.target.value }))}
                          placeholder={m.reflectionPrompt || 'Tulis refleksi singkat Anda...'}
                          className="flex-1 min-w-[200px] px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                        />
                        <button
                          type="button"
                          onClick={() => handleMarkMaterialRead(m)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-[#0F2544] text-white"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" /> Tandai Sudah Dibaca
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {menu === 'interaktif' && (
            <InteractiveMediaModule
              role="student"
              classes={enrolledClasses}
              selectedClassId={selectedClassId}
              customActivities={interactiveMedia}
              onNotify={notify}
            />
          )}

          {menu === 'tugas' && (
            <div className="space-y-4">
              <h2 className="text-xl font-bold">Tugas Kelas Bahasa Jawa</h2>
              {assignments.length === 0 ? (
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center text-sm text-slate-500">
                  Belum ada tugas pada kelas ini.
                </div>
              ) : (
                assignments.map((ass) => {
                  const sub = submissions.find((s) => s.assignmentId === ass.id);
                  return (
                    <div key={ass.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <div className="text-xs text-slate-500">{ass.topic} · Tenggat: {ass.dueDate} · Mode: {ass.submissionMode.toUpperCase()}</div>
                          <h3 className="text-base font-bold mt-0.5">{ass.title}</h3>
                        </div>
                        <span className="text-xs font-semibold text-[#0F2544] dark:text-sky-400">
                          Status: {sub ? sub.status : 'Belum Mengumpulkan'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-300 whitespace-pre-wrap">{ass.instructions}</p>

                      {sub?.score !== undefined && (
                        <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 text-xs">
                          <strong>Nilai: {sub.score}/{ass.maxScore}</strong>
                          {sub.teacherFeedback && <div className="mt-1">Umpan Balik Guru: {sub.teacherFeedback}</div>}
                        </div>
                      )}

                      {(!sub || sub.status === 'perlu_revisi' || sub.status === 'terkumpul') && (
                        <button
                          type="button"
                          onClick={() => {
                            setActiveAssignment(ass);
                            setSubText(sub?.textAnswer || '');
                            setSubLink(sub?.linkUrl || '');
                            setSubFileName(sub?.fileName || '');
                            setSubFileData(sub?.fileDataUrl || '');
                            setSubGroup(sub?.groupMembers || '');
                          }}
                          className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#0F2544] text-white"
                        >
                          {sub ? 'Perbarui / Kirim Revisi' : 'Kumpulkan Tugas'}
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}

          {menu === 'kuis' && (
            <div className="space-y-4">
              <h2 className="text-xl font-bold">Kuis & Ujian Bahasa Jawa</h2>
              {activeQuiz ? (
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-5">
                  <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
                    <div>
                      <h3 className="text-lg font-bold">{activeQuiz.title}</h3>
                      <div className="text-xs text-slate-500">KKTP: {activeQuiz.kktp}</div>
                    </div>
                    <div className="text-sm font-mono font-bold text-amber-700 dark:text-amber-400">
                      Sisa Waktu: {Math.floor(quizRemainingSec / 60)}:{String(quizRemainingSec % 60).padStart(2, '0')}
                    </div>
                  </div>
                  <div className="space-y-5">
                    {activeQuiz.questions.map((q, idx) => (
                      <div key={q.id} className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2.5">
                        <div className="text-xs text-slate-500">Soal {idx + 1} · {q.cognitiveLevel} ({q.points} poin)</div>
                        {q.stimulus && <p className="text-xs italic text-slate-600 dark:text-slate-400">{q.stimulus}</p>}
                        {q.aksaraText && <div className="font-javanese text-2xl text-amber-800 dark:text-amber-300">{q.aksaraText}</div>}
                        <p className="text-sm font-semibold">{q.prompt}</p>
                        {q.options && q.options.length > 0 ? (
                          <div className="space-y-1.5">
                            {q.options.map((opt) => (
                              <label key={opt} className="flex items-center gap-2 text-sm cursor-pointer">
                                <input
                                  type="radio"
                                  name={`q_${q.id}`}
                                  checked={quizAnswers[q.id] === opt}
                                  onChange={() => setQuizAnswers((p) => ({ ...p, [q.id]: opt }))}
                                />
                                <span>{opt}</span>
                              </label>
                            ))}
                          </div>
                        ) : (
                          <textarea
                            rows={2}
                            value={quizAnswers[q.id] || ''}
                            onChange={(e) => setQuizAnswers((p) => ({ ...p, [q.id]: e.target.value }))}
                            placeholder="Ketik jawaban Anda..."
                            className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                          />
                        )}
                      </div>
                    ))}
                  </div>
                  <div className="flex justify-end gap-2">
                    <button type="button" onClick={() => setActiveQuiz(null)} className="px-4 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700">Batal</button>
                    <button type="button" onClick={handleSubmitQuiz} className="px-5 py-2 text-xs font-semibold rounded-lg bg-[#0F2544] text-white">Kirim Jawaban Kuis</button>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  {quizzes.length === 0 ? (
                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center text-sm text-slate-500">Belum ada kuis atau ujian yang diterbitkan.</div>
                  ) : (
                    quizzes.map((qz) => {
                      const attempts = quizAttempts.filter((a) => a.quizId === qz.id);
                      const last = attempts[attempts.length - 1];
                      return (
                        <div key={qz.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
                          <div>
                            <div className="text-xs text-slate-500">{qz.quizType.toUpperCase()} · {qz.questions.length} soal · {qz.durationMinutes} menit</div>
                            <h3 className="text-base font-bold">{qz.title}</h3>
                            {last && (
                              <div className="text-xs text-emerald-700 dark:text-emerald-400 mt-1">
                                Skor Terakhir: {last.totalScore}/{last.maxScore} ({last.passedKktp ? 'Tuntas KKTP' : 'Belum Tuntas'})
                              </div>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => handleStartQuiz(qz)}
                            className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#0F2544] text-white"
                          >
                            {attempts.length >= qz.maxAttempts ? 'Batas Percobaan Tercapai' : 'Kerjakan Sekarang'}
                          </button>
                        </div>
                      );
                    })
                  )}
                </div>
              )}
            </div>
          )}

          {menu === 'presensi' && (
            <div className="space-y-6">
              <h2 className="text-xl font-bold">Presensi Digital (Token & Scan QR)</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <form onSubmit={handleTokenCheckIn} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
                  <h3 className="text-sm font-bold">Masukkan Token Presensi dari Guru</h3>
                  <div className="flex gap-2">
                    <input
                      required
                      value={tokenInput}
                      onChange={(e) => setTokenInput(e.target.value.toUpperCase())}
                      placeholder="Contoh: X7K9PA"
                      className="flex-1 px-3 py-2 text-sm font-mono uppercase rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                    />
                    <button type="submit" className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#0F2544] text-white">Kirim Presensi</button>
                  </div>
                </form>

                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold">Pindai QR Code Presensi</h3>
                    {!scanningQr ? (
                      <button type="button" onClick={startQrCamera} className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#0F2544] text-white">
                        <Camera className="w-3.5 h-3.5" /> Buka Kamera
                      </button>
                    ) : (
                      <button type="button" onClick={stopQrCamera} className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700">Tutup Kamera</button>
                    )}
                  </div>
                  {scanningQr && (
                    <div className="space-y-2">
                      <video ref={videoRef} className="w-full max-h-56 rounded-lg bg-black object-cover" muted playsInline />
                      <canvas ref={canvasRef} className="hidden" />
                      <p className="text-xs text-slate-500">Arahkan kamera ke QR Code yang ditampilkan guru.</p>
                    </div>
                  )}
                </div>
              </div>

              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
                <h3 className="text-base font-bold mb-3">Riwayat Kehadiran Saya</h3>
                {attendanceRecords.length === 0 ? (
                  <p className="text-xs text-slate-500">Belum ada catatan presensi.</p>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                    {attendanceRecords.map((r) => (
                      <div key={r.id} className="py-2.5 flex items-center justify-between">
                        <span>{r.date} ({r.method.toUpperCase()})</span>
                        <span className="font-semibold text-emerald-700 dark:text-emerald-400">{r.status}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {menu === 'nilai' && (
            <div className="space-y-5">
              <h2 className="text-xl font-bold">Nilai & Umpan Balik Bahasa Jawa</h2>
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
                {myClassGrades.length === 0 ? (
                  <p className="text-xs text-slate-500">Belum ada nilai yang dipublikasikan oleh guru.</p>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {myClassGrades.map((g) => (
                      <div key={g.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <div className="text-xs text-slate-500">{g.category} · {g.topic} · Semester {g.semester}</div>
                          <div className="text-sm font-bold">{g.title}</div>
                          {g.followUpNote && <div className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">Umpan balik: {g.followUpNote}</div>}
                        </div>
                        <div className="text-right">
                          <div className="text-xl font-bold font-mono tabular-nums text-[#0F2544] dark:text-sky-400">{g.score}</div>
                          <div className="text-[11px]">{g.score >= g.kktp ? 'Tuntas KKTP' : 'Perlu Remedial'}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {remedials.length > 0 && (
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-2">
                  <h3 className="text-sm font-bold">Program Remedial / Pengayaan</h3>
                  {remedials.map((r) => (
                    <div key={r.id} className="text-xs flex justify-between py-2 border-b border-slate-100 dark:border-slate-800 last:border-0">
                      <span>{r.programType} · {r.topic} — {r.activityTitle}</span>
                      <span className="font-mono">Awal {r.initialScore} → Akhir {r.followUpScore ?? '-'}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {menu === 'kalender' && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
              <h2 className="text-lg font-bold">Kalender & Agenda Kelas</h2>
              {calendarEvents.length === 0 && assignments.length === 0 ? (
                <p className="text-xs text-slate-500">Belum ada agenda terjadwal.</p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                  {calendarEvents.map((ev) => (
                    <div key={ev.id} className="py-2.5 flex justify-between">
                      <div>
                        <div className="font-bold">{ev.title}</div>
                        <div className="text-xs text-slate-500">{ev.eventType} · {ev.startTime}</div>
                      </div>
                      <span className="font-mono text-xs">{ev.date}</span>
                    </div>
                  ))}
                  {assignments.map((a) => (
                    <div key={a.id} className="py-2.5 flex justify-between">
                      <div>
                        <div className="font-bold">Tenggat Tugas: {a.title}</div>
                        <div className="text-xs text-slate-500">{a.topic}</div>
                      </div>
                      <span className="font-mono text-xs text-amber-700 dark:text-amber-400">{a.dueDate}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {menu === 'pengumuman' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
                <h2 className="text-base font-bold">Pengumuman Kelas</h2>
                {announcements.length === 0 ? (
                  <p className="text-xs text-slate-500">Belum ada pengumuman.</p>
                ) : (
                  announcements.map((a) => (
                    <div key={a.id} className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800 space-y-1">
                      <div className="text-xs font-semibold text-amber-700 dark:text-amber-400">{a.category}</div>
                      <div className="text-sm font-bold">{a.title}</div>
                      <p className="text-xs text-slate-600 dark:text-slate-300">{a.content}</p>
                    </div>
                  ))
                )}
              </div>

              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
                <h2 className="text-base font-bold">Forum Tanya Jawab & Pesan Guru</h2>
                <div className="space-y-2 max-h-52 overflow-y-auto">
                  {discussions.map((d) => (
                    <div key={d.id} className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 text-xs">
                      <strong>{d.senderName}:</strong> {d.content}
                    </div>
                  ))}
                </div>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!activeClass || !forumMsg.trim()) return;
                    await addDoc(collection(db, 'classes', activeClass.id, 'discussions'), {
                      classId: activeClass.id,
                      senderUid: profile.uid,
                      senderName: profile.displayName,
                      senderRole: 'student',
                      content: forumMsg.trim(),
                      createdAt: serverTimestamp(),
                    });
                    setForumMsg('');
                  }}
                  className="flex gap-2"
                >
                  <input value={forumMsg} onChange={(e) => setForumMsg(e.target.value)} placeholder="Tanya di forum kelas..." className="flex-1 px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
                  <button type="submit" className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#0F2544] text-white"><Send className="w-3.5 h-3.5" /></button>
                </form>

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
                  <div className="text-xs font-bold">Pesan Privat ke Guru</div>
                  <div className="space-y-1 max-h-32 overflow-y-auto">
                    {privateMessages.map((m) => (
                      <div key={m.id} className="text-xs p-2 rounded bg-sky-50 dark:bg-sky-950/30">
                        <strong>{m.senderName}:</strong> {m.content}
                      </div>
                    ))}
                  </div>
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (!activeClass || !pmMsg.trim()) return;
                      await addDoc(collection(db, 'privateMessages'), {
                        classId: activeClass.id,
                        studentUid: profile.uid,
                        senderUid: profile.uid,
                        senderName: profile.displayName,
                        senderRole: 'student',
                        content: pmMsg.trim(),
                        createdAt: serverTimestamp(),
                      });
                      setPmMsg('');
                    }}
                    className="flex gap-2"
                  >
                    <input value={pmMsg} onChange={(e) => setPmMsg(e.target.value)} placeholder="Kirim pesan pribadi ke guru..." className="flex-1 px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
                    <button type="submit" className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#0F2544] text-white">Kirim</button>
                  </form>
                </div>
              </div>
            </div>
          )}

          {menu === 'profil' && (
            <form onSubmit={handleSaveProfile} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 max-w-md space-y-4">
              <h2 className="text-lg font-bold">Profil Murid</h2>
              <div>
                <label className="block text-xs font-medium mb-1">Email Akun</label>
                <input disabled value={profile.email} className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 opacity-80" />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Nama Lengkap</label>
                <input required value={editName} onChange={(e) => setEditName(e.target.value)} className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">NIS / NISN</label>
                <input value={editNis} onChange={(e) => setEditNis(e.target.value)} className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Kontak (Opsional)</label>
                <input value={editPhone} onChange={(e) => setEditPhone(e.target.value)} className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
              </div>
              <button type="submit" className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#0F2544] text-white">Simpan Perubahan</button>
            </form>
          )}
        </main>
      </div>

      {/* Modal Pengumpulan Tugas */}
      {activeAssignment && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4 overflow-y-auto">
          <form onSubmit={handleSubmitAssignment} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-2xl w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold">Kumpulkan: {activeAssignment.title}</h3>
              <button type="button" onClick={() => setActiveAssignment(null)}><X className="w-5 h-5 text-slate-400" /></button>
            </div>
            <AksaraStudio value={subText} onChange={setSubText} compact label="Jawaban Teks / Aksara Jawa" />
            <div>
              <label className="block text-xs font-medium mb-1">Tautan Karya / Video / Drive (Opsional)</label>
              <input value={subLink} onChange={(e) => setSubLink(e.target.value)} placeholder="https://..." className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Unggah Berkas (PDF/Doc/Gambar ≤ 420KB)</label>
              <input type="file" onChange={handleAssignmentFileChange} className="w-full text-xs" />
              {subFileName && <span className="text-xs text-emerald-600">Berkas siap: {subFileName}</span>}
            </div>
            {activeAssignment.submissionMode === 'group' && (
              <div>
                <label className="block text-xs font-medium mb-1">Anggota Kelompok</label>
                <input value={subGroup} onChange={(e) => setSubGroup(e.target.value)} placeholder="Nama anggota kelompok..." className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
              </div>
            )}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setActiveAssignment(null)} className="px-4 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700">Batal</button>
              <button type="submit" disabled={submittingAss} className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#0F2544] text-white">
                {submittingAss ? 'Mengirim...' : 'Kirim Tugas'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
