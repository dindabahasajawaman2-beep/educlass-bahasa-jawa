import React, { useState, useEffect, useMemo } from 'react';
import {
  collection,
  addDoc,
  deleteDoc,
  doc,
  serverTimestamp,
} from 'firebase/firestore';
import { db, auth, handleFirestoreError, OperationType } from '../../lib/firebase';
import {
  ClassRoom,
  AnnouncementItem,
  DiscussionMessage,
  PrivateMessage,
  TeachingJournal,
  CalendarEvent,
  AssignmentItem,
  QuizItem,
  Enrollment,
  DEFAULT_JAVANESE_TOPICS,
  SemesterType,
} from '../../types/lms';
import { exportToExcel, exportToPdfTable, exportWordDocument } from '../../utils/export';
import {
  Megaphone,
  MessageSquare,
  Calendar as CalendarIcon,
  FileText,
  Sparkles,
  Download,
  Send,
  Plus,
  Trash2,
  AlertCircle,
} from 'lucide-react';

interface CommsCalendarAdminAIProps {
  section: 'comms' | 'calendar' | 'admin' | 'ai';
  classes: ClassRoom[];
  selectedClassId: string;
  onSelectClass: (id: string) => void;
  enrollments: Enrollment[];
  announcements: AnnouncementItem[];
  discussions: DiscussionMessage[];
  privateMessages: PrivateMessage[];
  journals: TeachingJournal[];
  calendarEvents: CalendarEvent[];
  assignments: AssignmentItem[];
  quizzes: QuizItem[];
  onNotify: (msg: string, type?: 'success' | 'error') => void;
}

export const CommsCalendarAdminAI: React.FC<CommsCalendarAdminAIProps> = ({
  section,
  classes,
  selectedClassId,
  onSelectClass,
  enrollments,
  announcements,
  discussions,
  privateMessages,
  journals,
  calendarEvents,
  assignments,
  quizzes,
  onNotify,
}) => {
  const activeClass = useMemo(
    () => classes.find((c) => c.id === selectedClassId) || classes[0] || null,
    [classes, selectedClassId]
  );

  // Comms State
  const [commTab, setCommTab] = useState<'announcements' | 'forum' | 'private'>('announcements');
  const [annTitle, setAnnTitle] = useState('');
  const [annContent, setAnnContent] = useState('');
  const [annCategory, setAnnCategory] = useState<AnnouncementItem['category']>('Pengumuman');
  const [forumText, setForumText] = useState('');
  const [pmStudentUid, setPmStudentUid] = useState('');
  const [pmText, setPmText] = useState('');

  // Calendar State
  const [calView, setCalView] = useState<'monthly' | 'weekly' | 'daily'>('monthly');
  const [calDate, setCalDate] = useState(new Date().toISOString().slice(0, 10));
  const [evTitle, setEvTitle] = useState('');
  const [evType, setEvType] = useState<CalendarEvent['eventType']>('Mengajar');
  const [evDate, setEvDate] = useState(new Date().toISOString().slice(0, 10));
  const [evStart, setEvStart] = useState('07:30');
  const [evEnd, setEvEnd] = useState('09:00');
  const [evDesc, setEvDesc] = useState('');

  // Teaching Journal & Docs State
  const [jDocType, setJDocType] = useState<TeachingJournal['docType']>('Jurnal Mengajar');
  const [jSemester, setJSemester] = useState<SemesterType>('Ganjil');
  const [jTopic, setJTopic] = useState(DEFAULT_JAVANESE_TOPICS[0]);
  const [jMeeting, setJMeeting] = useState(1);
  const [jDate, setJDate] = useState(new Date().toISOString().slice(0, 10));
  const [jTitle, setJTitle] = useState('');
  const [jActivities, setJActivities] = useState('');
  const [jReflection, setJReflection] = useState('');
  const [jFollowUp, setJFollowUp] = useState('');
  const [jSearch, setJSearch] = useState('');

  // AI Assistant State
  const [aiStatus, setAiStatus] = useState<'checking' | 'ready' | 'unconfigured'>('checking');
  const [aiTaskType, setAiTaskType] = useState('modul_ajar');
  const [aiTopic, setAiTopic] = useState(DEFAULT_JAVANESE_TOPICS[1]);
  const [aiGrade, setAiGrade] = useState('X');
  const [aiPhase, setAiPhase] = useState('Fase E');
  const [aiRelation, setAiRelation] = useState('Murid berbicara kepada Guru (Krama Alus)');
  const [aiContext, setAiContext] = useState('');
  const [aiSourceText, setAiSourceText] = useState('');
  const [aiQuestionCount, setAiQuestionCount] = useState(5);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiOutput, setAiOutput] = useState('');
  const [aiDisclaimer, setAiDisclaimer] = useState('');

  useEffect(() => {
    if (section !== 'ai') return;
    let active = true;
    (async () => {
      try {
        const token = await auth.currentUser?.getIdToken();
        if (!token) return;
        const res = await fetch('/api/ai/status', {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) {
          if (active) setAiStatus('unconfigured');
          return;
        }
        const data = await res.json();
        if (active) setAiStatus(data.configured ? 'ready' : 'unconfigured');
      } catch {
        if (active) setAiStatus('unconfigured');
      }
    })();
    return () => {
      active = false;
    };
  }, [section]);

  const classEnrollments = useMemo(
    () => enrollments.filter((e) => !activeClass || e.classId === activeClass.id),
    [enrollments, activeClass]
  );

  // Merged Calendar Items
  const mergedEvents = useMemo(() => {
    const list: Array<{ id: string; date: string; time: string; type: string; title: string; detail?: string }> = [];
    calendarEvents
      .filter((ev) => !activeClass || ev.classId === activeClass.id)
      .forEach((ev) =>
        list.push({
          id: ev.id,
          date: ev.date,
          time: `${ev.startTime || ''}${ev.endTime ? ` - ${ev.endTime}` : ''}`,
          type: ev.eventType,
          title: ev.title,
          detail: ev.description,
        })
      );
    assignments
      .filter((a) => !activeClass || a.classId === activeClass.id)
      .forEach((a) =>
        list.push({
          id: `ass_${a.id}`,
          date: a.dueDate,
          time: '23:59',
          type: 'Tugas',
          title: `Tenggat: ${a.title}`,
          detail: a.topic,
        })
      );
    quizzes
      .filter((q) => !activeClass || q.classId === activeClass.id)
      .forEach((q) =>
        list.push({
          id: `qz_${q.id}`,
          date: q.endDate,
          time: `${q.durationMinutes} mnt`,
          type: 'Ujian',
          title: `Batas Kuis: ${q.title}`,
          detail: q.topic,
        })
      );
    return list.sort((a, b) => a.date.localeCompare(b.date));
  }, [calendarEvents, assignments, quizzes, activeClass]);

  const filteredCalendar = useMemo(() => {
    if (calView === 'daily') {
      return mergedEvents.filter((e) => e.date === calDate);
    }
    if (calView === 'weekly') {
      const base = new Date(calDate);
      const start = new Date(base);
      start.setDate(base.getDate() - base.getDay());
      const end = new Date(start);
      end.setDate(start.getDate() + 6);
      const sStr = start.toISOString().slice(0, 10);
      const eStr = end.toISOString().slice(0, 10);
      return mergedEvents.filter((e) => e.date >= sStr && e.date <= eStr);
    }
    const monthPrefix = calDate.slice(0, 7);
    return mergedEvents.filter((e) => e.date.startsWith(monthPrefix));
  }, [mergedEvents, calView, calDate]);

  const filteredJournals = useMemo(
    () =>
      journals
        .filter((j) => !activeClass || j.classId === activeClass.id)
        .filter((j) => {
          if (!jSearch.trim()) return true;
          const q = jSearch.toLowerCase();
          return (
            j.title.toLowerCase().includes(q) ||
            j.topic.toLowerCase().includes(q) ||
            j.docType.toLowerCase().includes(q)
          );
        }),
    [journals, activeClass, jSearch]
  );

  const handleCreateAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeClass || !annTitle.trim()) return;
    try {
      await addDoc(collection(db, 'classes', activeClass.id, 'announcements'), {
        classId: activeClass.id,
        title: annTitle.trim(),
        content: annContent.trim(),
        category: annCategory,
        pinned: true,
        createdAt: serverTimestamp(),
      });
      onNotify('Pengumuman kelas diterbitkan.', 'success');
      setAnnTitle('');
      setAnnContent('');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `classes/${activeClass.id}/announcements`);
    }
  };

  const handleSendForum = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeClass || !forumText.trim() || !auth.currentUser) return;
    try {
      await addDoc(collection(db, 'classes', activeClass.id, 'discussions'), {
        classId: activeClass.id,
        senderUid: auth.currentUser.uid,
        senderName: auth.currentUser.displayName || 'Guru Bahasa Jawa',
        senderRole: 'teacher',
        content: forumText.trim(),
        createdAt: serverTimestamp(),
      });
      setForumText('');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `classes/${activeClass.id}/discussions`);
    }
  };

  const handleSendPrivateMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeClass || !pmStudentUid || !pmText.trim() || !auth.currentUser) return;
    try {
      await addDoc(collection(db, 'privateMessages'), {
        classId: activeClass.id,
        studentUid: pmStudentUid,
        senderUid: auth.currentUser.uid,
        senderName: auth.currentUser.displayName || 'Guru Bahasa Jawa',
        senderRole: 'teacher',
        content: pmText.trim(),
        createdAt: serverTimestamp(),
      });
      setPmText('');
      onNotify('Pesan privat terkirim ke murid.', 'success');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'privateMessages');
    }
  };

  const handleSaveCalendarEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeClass || !evTitle.trim()) return;
    try {
      await addDoc(collection(db, 'classes', activeClass.id, 'calendarEvents'), {
        classId: activeClass.id,
        title: evTitle.trim(),
        eventType: evType,
        date: evDate,
        startTime: evStart,
        endTime: evEnd,
        description: evDesc.trim(),
        createdAt: serverTimestamp(),
      });
      onNotify('Agenda kalender ditambahkan.', 'success');
      setEvTitle('');
      setEvDesc('');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `classes/${activeClass.id}/calendarEvents`);
    }
  };

  const handleSaveJournal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeClass || !jTitle.trim()) return;
    try {
      await addDoc(collection(db, 'teachingJournals'), {
        classId: activeClass.id,
        meetingNumber: Number(jMeeting) || 1,
        date: jDate,
        semester: jSemester,
        academicYear: activeClass.academicYear,
        topic: jTopic,
        docType: jDocType,
        title: jTitle.trim(),
        activities: jActivities.trim(),
        reflection: jReflection.trim(),
        followUp: jFollowUp.trim(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      onNotify('Arsip administrasi / jurnal mengajar tersimpan.', 'success');
      setJTitle('');
      setJActivities('');
      setJReflection('');
      setJFollowUp('');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'teachingJournals');
    }
  };

  const handleRunAI = async (e: React.FormEvent) => {
    e.preventDefault();
    if (aiStatus !== 'ready') return;
    setAiLoading(true);
    setAiOutput('');
    try {
      const token = await auth.currentUser?.getIdToken();
      const res = await fetch('/api/ai/generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          taskType: aiTaskType,
          topic: aiTopic,
          gradeLevel: aiGrade,
          phase: aiPhase,
          speakerRelation: aiRelation,
          contextNote: aiContext,
          sourceText: aiSourceText,
          questionCount: aiQuestionCount,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify(data.error || 'Gagal memproses AI Teaching Assistant.', 'error');
        return;
      }
      setAiOutput(data.output);
      setAiDisclaimer(data.disclaimer || '');
    } catch (err: any) {
      onNotify(err?.message || 'Koneksi ke server AI gagal.', 'error');
    } finally {
      setAiLoading(false);
    }
  };

  const saveAiToArchive = async () => {
    if (!activeClass || !aiOutput.trim()) return;
    try {
      await addDoc(collection(db, 'teachingJournals'), {
        classId: activeClass.id,
        meetingNumber: 1,
        date: new Date().toISOString().slice(0, 10),
        semester: activeClass.semester,
        academicYear: activeClass.academicYear,
        topic: aiTopic,
        docType: aiTaskType === 'lkpd' ? 'LKPD' : aiTaskType === 'kisi_kisi' ? 'Kisi-Kisi' : aiTaskType === 'rubrik' ? 'Rubrik' : 'Modul Ajar',
        title: `Draf AI: ${aiTopic} (${aiTaskType})`,
        activities: aiOutput,
        reflection: 'Dihasilkan dengan bantuan AI dan ditinjau guru.',
        followUp: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      onNotify('Hasil suntingan AI disimpan ke Arsip Administrasi Guru.', 'success');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'teachingJournals');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header selector */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            {section === 'comms' && 'Komunikasi, Pengumuman & Diskusi'}
            {section === 'calendar' && 'Kalender Pembelajaran Bahasa Jawa'}
            {section === 'admin' && 'Administrasi Guru & Arsip Perangkat'}
            {section === 'ai' && 'AI Teaching Assistant Bahasa Jawa'}
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {section === 'comms' && 'Kirim pengumuman kelas, pantau forum tanya jawab, dan pesan privat guru-murid.'}
            {section === 'calendar' && 'Pantau jadwal mengajar, tenggat tugas, ujian, dan agenda dalam tampilan harian, mingguan, atau bulanan.'}
            {section === 'admin' && 'Kelola jurnal mengajar, refleksi, modul ajar, kisi-kisi, LKPD, serta ekspor ke Word, PDF, atau Excel.'}
            {section === 'ai' && 'Asisten penyusunan perangkat ajar, soal HOTS, dialog Ngoko/Krama berkonteks, dan draf umpan balik tulisan.'}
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

      {/* SECTION: COMMS */}
      {section === 'comms' && (
        <div className="space-y-5">
          <div className="flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-lg w-fit">
            {[
              { id: 'announcements', label: 'Pengumuman Kelas' },
              { id: 'forum', label: 'Forum Tanya Jawab' },
              { id: 'private', label: 'Pesan Privat Murid' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setCommTab(t.id as any)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md ${
                  commTab === t.id ? 'bg-white dark:bg-slate-700 text-[#0F2544] dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {commTab === 'announcements' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <form onSubmit={handleCreateAnnouncement} className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3 h-fit">
                <div className="flex items-center gap-2 text-sm font-bold"><Megaphone className="w-4 h-4" /> Buat Pengumuman</div>
                <select value={annCategory} onChange={(e) => setAnnCategory(e.target.value as any)} className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950">
                  <option value="Pengumuman">Pengumuman Umum</option>
                  <option value="Materi">Materi Baru</option>
                  <option value="Tugas">Pengingat Tugas</option>
                  <option value="Ujian">Jadwal Ujian</option>
                  <option value="Nilai">Publikasi Nilai</option>
                </select>
                <input required value={annTitle} onChange={(e) => setAnnTitle(e.target.value)} placeholder="Judul pengumuman..." className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
                <textarea required rows={3} value={annContent} onChange={(e) => setAnnContent(e.target.value)} placeholder="Isi pengumuman untuk kelas..." className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
                <button type="submit" disabled={!activeClass} className="w-full py-2 text-xs font-semibold rounded-lg bg-[#0F2544] text-white">Terbitkan Pengumuman</button>
              </form>
              <div className="lg:col-span-7 space-y-3">
                {announcements.filter((a) => !activeClass || a.classId === activeClass.id).length === 0 ? (
                  <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center text-xs text-slate-500">Belum ada pengumuman di kelas ini.</div>
                ) : (
                  announcements
                    .filter((a) => !activeClass || a.classId === activeClass.id)
                    .map((a) => (
                      <div key={a.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-amber-700 dark:text-amber-400">{a.category}</span>
                          <button type="button" onClick={() => deleteDoc(doc(db, 'classes', a.classId, 'announcements', a.id))} className="text-rose-500"><Trash2 className="w-3.5 h-3.5" /></button>
                        </div>
                        <h4 className="text-sm font-bold">{a.title}</h4>
                        <p className="text-xs text-slate-600 dark:text-slate-300 whitespace-pre-wrap">{a.content}</p>
                      </div>
                    ))
                )}
              </div>
            </div>
          )}

          {commTab === 'forum' && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
              <div className="space-y-3 max-h-80 overflow-y-auto">
                {discussions.filter((d) => !activeClass || d.classId === activeClass.id).length === 0 ? (
                  <p className="text-xs text-slate-500 text-center py-6">Belum ada diskusi di forum kelas.</p>
                ) : (
                  discussions
                    .filter((d) => !activeClass || d.classId === activeClass.id)
                    .map((d) => (
                      <div key={d.id} className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800">
                        <div className="text-xs font-semibold text-[#0F2544] dark:text-sky-400">
                          {d.senderName} · {d.senderRole === 'teacher' ? 'Guru' : 'Murid'}
                        </div>
                        <p className="text-sm mt-1">{d.content}</p>
                      </div>
                    ))
                )}
              </div>
              <form onSubmit={handleSendForum} className="flex gap-2">
                <input value={forumText} onChange={(e) => setForumText(e.target.value)} placeholder="Tulis jawaban atau arahan diskusi kelas..." className="flex-1 px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
                <button type="submit" className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#0F2544] text-white"><Send className="w-3.5 h-3.5" /> Kirim</button>
              </form>
            </div>
          )}

          {commTab === 'private' && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <MessageSquare className="w-4 h-4 text-[#0F2544] dark:text-sky-400" />
                <select value={pmStudentUid} onChange={(e) => setPmStudentUid(e.target.value)} className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                  <option value="">Pilih Murid Tujuan...</option>
                  {classEnrollments.map((en) => <option key={en.studentUid} value={en.studentUid}>{en.studentName}</option>)}
                </select>
              </div>
              {pmStudentUid && (
                <>
                  <div className="space-y-2 max-h-64 overflow-y-auto">
                    {privateMessages
                      .filter((m) => m.studentUid === pmStudentUid && (!activeClass || m.classId === activeClass.id))
                      .map((m) => (
                        <div key={m.id} className={`p-3 rounded-lg text-sm ${m.senderRole === 'teacher' ? 'bg-[#0F2544] text-white ml-8' : 'bg-slate-100 dark:bg-slate-800 mr-8'}`}>
                          <div className="text-[11px] opacity-80">{m.senderName}</div>
                          <div>{m.content}</div>
                        </div>
                      ))}
                  </div>
                  <form onSubmit={handleSendPrivateMessage} className="flex gap-2">
                    <input value={pmText} onChange={(e) => setPmText(e.target.value)} placeholder="Kirim pesan pribadi ke murid..." className="flex-1 px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
                    <button type="submit" className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#0F2544] text-white">Kirim</button>
                  </form>
                </>
              )}
            </div>
          )}
        </div>
      )}

      {/* SECTION: CALENDAR */}
      {section === 'calendar' && (
        <div className="space-y-5">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
                {[
                  { id: 'daily', label: 'Harian' },
                  { id: 'weekly', label: 'Mingguan' },
                  { id: 'monthly', label: 'Bulanan' },
                ].map((v) => (
                  <button key={v.id} type="button" onClick={() => setCalView(v.id as any)} className={`px-3 py-1 text-xs font-semibold rounded-md ${calView === v.id ? 'bg-white dark:bg-slate-700 shadow-sm' : 'text-slate-600 dark:text-slate-300'}`}>
                    {v.label}
                  </button>
                ))}
              </div>
              <input type="date" value={calDate} onChange={(e) => setCalDate(e.target.value)} className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <form onSubmit={handleSaveCalendarEvent} className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3 h-fit">
              <div className="flex items-center gap-2 text-sm font-bold"><CalendarIcon className="w-4 h-4" /> Tambah Agenda</div>
              <input required value={evTitle} onChange={(e) => setEvTitle(e.target.value)} placeholder="Judul agenda / pertemuan..." className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
              <select value={evType} onChange={(e) => setEvType(e.target.value as any)} className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950">
                {['Mengajar', 'Presensi', 'Tugas', 'Ujian', 'Materi', 'Agenda'].map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
              <input type="date" value={evDate} onChange={(e) => setEvDate(e.target.value)} className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
              <div className="grid grid-cols-2 gap-2">
                <input type="time" value={evStart} onChange={(e) => setEvStart(e.target.value)} className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
                <input type="time" value={evEnd} onChange={(e) => setEvEnd(e.target.value)} className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
              </div>
              <textarea rows={2} value={evDesc} onChange={(e) => setEvDesc(e.target.value)} placeholder="Catatan agenda..." className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
              <button type="submit" disabled={!activeClass} className="w-full py-2 text-xs font-semibold rounded-lg bg-[#0F2544] text-white">Simpan ke Kalender</button>
            </form>

            <div className="lg:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
              <h3 className="text-sm font-bold">Agenda Terjadwal ({filteredCalendar.length})</h3>
              {filteredCalendar.length === 0 ? (
                <p className="text-xs text-slate-500 py-8 text-center">Tidak ada agenda pada rentang waktu ini.</p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredCalendar.map((ev) => (
                    <div key={ev.id} className="py-3 flex items-center justify-between gap-4">
                      <div>
                        <div className="text-xs text-slate-500 font-mono tabular-nums">{ev.date} · {ev.time} · {ev.type}</div>
                        <div className="text-sm font-semibold">{ev.title}</div>
                        {ev.detail && <div className="text-xs text-slate-500">{ev.detail}</div>}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* SECTION: ADMIN (Jurnal Mengajar & Arsip Perangkat) */}
      {section === 'admin' && (
        <div className="space-y-6">
          <form onSubmit={handleSaveJournal} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
            <div className="flex items-center gap-2 text-sm font-bold"><FileText className="w-4 h-4" /> Buat Jurnal Mengajar / Perangkat Pembelajaran</div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              <select value={jDocType} onChange={(e) => setJDocType(e.target.value as any)} className="px-2.5 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950">
                {['Jurnal Mengajar', 'Modul Ajar', 'Kisi-Kisi', 'LKPD', 'Instrumen Asesmen', 'Rubrik'].map((d) => <option key={d} value={d}>{d}</option>)}
              </select>
              <select value={jTopic} onChange={(e) => setJTopic(e.target.value)} className="px-2.5 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950">
                {DEFAULT_JAVANESE_TOPICS.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
              <select value={jSemester} onChange={(e) => setJSemester(e.target.value as SemesterType)} className="px-2.5 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950">
                <option value="Ganjil">Ganjil</option>
                <option value="Genap">Genap</option>
              </select>
              <input type="number" min={1} value={jMeeting} onChange={(e) => setJMeeting(Number(e.target.value))} placeholder="Pertemuan" className="px-2.5 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
              <input type="date" value={jDate} onChange={(e) => setJDate(e.target.value)} className="px-2.5 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
            </div>
            <input required value={jTitle} onChange={(e) => setJTitle(e.target.value)} placeholder="Judul Jurnal / Perangkat..." className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
            <textarea rows={3} value={jActivities} onChange={(e) => setJActivities(e.target.value)} placeholder="Catatan kegiatan pembelajaran / isi perangkat..." className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input value={jReflection} onChange={(e) => setJReflection(e.target.value)} placeholder="Refleksi guru..." className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
              <input value={jFollowUp} onChange={(e) => setJFollowUp(e.target.value)} placeholder="Tindak lanjut..." className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
            </div>
            <div className="flex justify-end">
              <button type="submit" disabled={!activeClass} className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#0F2544] text-white"><Plus className="w-3.5 h-3.5" /> Simpan ke Arsip</button>
            </div>
          </form>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <input value={jSearch} onChange={(e) => setJSearch(e.target.value)} placeholder="Cari arsip perangkat / jurnal..." className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 w-64" />
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() =>
                    exportToExcel(
                      'Arsip_Administrasi_Guru.xlsx',
                      'Administrasi',
                      filteredJournals.map((j) => ({
                        Jenis: j.docType,
                        Tanggal: j.date,
                        Pertemuan: j.meetingNumber,
                        Topik: j.topic,
                        Judul: j.title,
                        Kegiatan: j.activities,
                        Refleksi: j.reflection,
                      }))
                    )
                  }
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700"
                >
                  <Download className="w-3.5 h-3.5" /> Excel
                </button>
                <button
                  type="button"
                  onClick={() =>
                    exportToPdfTable(
                      'Arsip_Administrasi_Guru.pdf',
                      'Jurnal Mengajar & Arsip Perangkat Bahasa Jawa',
                      `Total Dokumen: ${filteredJournals.length}`,
                      ['Tanggal', 'Jenis', 'Topik', 'Judul', 'Refleksi'],
                      filteredJournals.map((j) => [j.date, j.docType, j.topic, j.title, j.reflection])
                    )
                  }
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700"
                >
                  <Download className="w-3.5 h-3.5" /> PDF
                </button>
              </div>
            </div>

            {filteredJournals.length === 0 ? (
              <p className="text-xs text-slate-500 text-center py-6">Belum ada arsip jurnal atau perangkat ajar.</p>
            ) : (
              <div className="space-y-3">
                {filteredJournals.map((j) => (
                  <div key={j.id} className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-xs text-slate-500">{j.docType} · {j.date} · Pertemuan {j.meetingNumber} · {j.topic}</div>
                        <h4 className="text-sm font-bold">{j.title}</h4>
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => exportWordDocument(`${j.title}.doc`, j.title, `${j.activities}\n\nRefleksi:\n${j.reflection}\n\nTindak Lanjut:\n${j.followUp}`)}
                          className="px-2.5 py-1 text-xs rounded-lg border border-slate-200 dark:border-slate-700"
                        >
                          Unduh Word
                        </button>
                        <button type="button" onClick={() => deleteDoc(doc(db, 'teachingJournals', j.id))} className="text-rose-500">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <p className="text-xs text-slate-700 dark:text-slate-300 whitespace-pre-wrap">{j.activities}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* SECTION: AI TEACHING ASSISTANT */}
      {section === 'ai' && (
        <div className="space-y-5">
          {aiStatus === 'checking' && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 text-sm text-slate-500">
              Memeriksa koneksi AI Teaching Assistant...
            </div>
          )}

          {aiStatus === 'unconfigured' && (
            <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-800 rounded-xl p-6 space-y-2">
              <div className="flex items-center gap-2 text-sm font-bold text-amber-900 dark:text-amber-200">
                <AlertCircle className="w-4 h-4" />
                <span>Status AI Teaching Assistant: Belum Aktif</span>
              </div>
              <p className="text-xs text-amber-800 dark:text-amber-300 leading-relaxed">
                Layanan AI belum tersambung karena variabel <span className="font-mono">GEMINI_API_KEY</span> belum diatur pada panel <strong>Settings &gt; Secrets</strong> di server aplikasi. Sesuai kebijakan sistem, fitur ini tidak akan menampilkan jawaban simulasi sebelum API terhubung secara nyata.
              </p>
            </div>
          )}

          {aiStatus === 'ready' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <form onSubmit={handleRunAI} className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3 h-fit">
                <div className="flex items-center gap-2 text-sm font-bold">
                  <Sparkles className="w-4 h-4 text-amber-600" />
                  <span>Asisten Pengajaran Bahasa Jawa</span>
                </div>
                <div>
                  <label className="block text-[11px] mb-1">Jenis Bantuan</label>
                  <select value={aiTaskType} onChange={(e) => setAiTaskType(e.target.value)} className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950">
                    <option value="modul_ajar">Susun Modul Ajar & TP</option>
                    <option value="materi_ringkasan">Susun Materi & Ringkasan</option>
                    <option value="kisi_kisi">Susun Kisi-Kisi Asesmen</option>
                    <option value="soal_hots">Buat Soal HOTS + Kunci & Rubrik</option>
                    <option value="variasi_soal">Variasi Soal dari Materi Guru</option>
                    <option value="lkpd">Buat LKPD & Ide Media Ajar</option>
                    <option value="dialog_unggah_ungguh">Susun Dialog Ngoko/Krama Berkonteks</option>
                    <option value="umpan_balik_tulisan">Umpan Balik Awal Tulisan Murid</option>
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <select value={aiTopic} onChange={(e) => setAiTopic(e.target.value)} className="px-2.5 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950">
                    {DEFAULT_JAVANESE_TOPICS.map((t) => <option key={t} value={t}>{t}</option>)}
                  </select>
                  <input value={aiGrade} onChange={(e) => setAiGrade(e.target.value)} placeholder="Kelas (X/XI/XII)" className="px-2.5 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input value={aiPhase} onChange={(e) => setAiPhase(e.target.value)} placeholder="Fase (E/F)" className="px-2.5 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
                  <input type="number" min={1} max={15} value={aiQuestionCount} onChange={(e) => setAiQuestionCount(Number(e.target.value))} placeholder="Jumlah Soal" className="px-2.5 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
                </div>
                <input value={aiRelation} onChange={(e) => setAiRelation(e.target.value)} placeholder="Relasi penutur (misal: Murid -> Guru)..." className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
                <textarea rows={2} value={aiContext} onChange={(e) => setAiContext(e.target.value)} placeholder="Arahan khusus atau capaian yang dituju..." className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
                <textarea rows={3} value={aiSourceText} onChange={(e) => setAiSourceText(e.target.value)} placeholder="Tempel materi sumber / teks tulisan murid (opsional)..." className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
                <button type="submit" disabled={aiLoading} className="w-full py-2.5 text-xs font-semibold rounded-lg bg-[#0F2544] text-white hover:bg-[#173663] disabled:opacity-50">
                  {aiLoading ? 'Menyusun Draf Bahasa Jawa...' : 'Buat Draf dengan AI'}
                </button>
              </form>

              <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-bold">Hasil Draf (Dapat Disunting Guru)</span>
                  {aiOutput && (
                    <div className="flex gap-2">
                      <button type="button" onClick={saveAiToArchive} className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#0F2544] text-white">
                        Simpan ke Arsip Guru
                      </button>
                      <button type="button" onClick={() => exportWordDocument(`AI_${aiTopic}.doc`, aiTopic, aiOutput)} className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700">
                        Unduh Word
                      </button>
                    </div>
                  )}
                </div>
                {aiDisclaimer && (
                  <div className="p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/30 text-[11px] text-amber-800 dark:text-amber-300">
                    {aiDisclaimer}
                  </div>
                )}
                <textarea
                  rows={16}
                  value={aiOutput}
                  onChange={(e) => setAiOutput(e.target.value)}
                  placeholder="Hasil draf dari Gemini AI akan muncul di sini dan dapat Anda sunting langsung sebelum disimpan atau dibagikan ke kelas..."
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-sans leading-relaxed"
                />
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
