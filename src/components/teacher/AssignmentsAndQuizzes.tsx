import React, { useState, useMemo } from 'react';
import {
  collection,
  doc,
  addDoc,
  updateDoc,
  deleteDoc,
  serverTimestamp,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../../lib/firebase';
import {
  ClassRoom,
  AssignmentItem,
  SubmissionItem,
  QuestionItem,
  QuizItem,
  QuizAttempt,
  DEFAULT_JAVANESE_TOPICS,
  LEARNING_ELEMENTS,
  CognitiveLevel,
  QuestionType,
  SemesterType,
} from '../../types/lms';
import { downloadSubmissionsAsZip } from '../../utils/export';
import { AksaraStudio } from '../AksaraStudio';
import {
  Plus,
  Trash2,
  FileArchive,
  CheckCircle2,
  X,
  ClipboardCheck,
  Database,
  FileQuestion,
} from 'lucide-react';

interface AssignmentsAndQuizzesProps {
  classes: ClassRoom[];
  selectedClassId: string;
  onSelectClass: (id: string) => void;
  assignments: AssignmentItem[];
  submissions: SubmissionItem[];
  questionBank: QuestionItem[];
  quizzes: QuizItem[];
  quizAttempts: QuizAttempt[];
  onNotify: (msg: string, type?: 'success' | 'error') => void;
}

export const AssignmentsAndQuizzes: React.FC<AssignmentsAndQuizzesProps> = ({
  classes,
  selectedClassId,
  onSelectClass,
  assignments,
  submissions,
  questionBank,
  quizzes,
  quizAttempts,
  onNotify,
}) => {
  const [tab, setTab] = useState<'assignments' | 'quizzes' | 'bank'>('assignments');

  // Assignment Form
  const [showAssForm, setShowAssForm] = useState(false);
  const [aTitle, setATitle] = useState('');
  const [aInstructions, setAInstructions] = useState('');
  const [aTopic, setATopic] = useState(DEFAULT_JAVANESE_TOPICS[0]);
  const [aTpCode, setATpCode] = useState('TP-1.1');
  const [aMode, setAMode] = useState<AssignmentItem['submissionMode']>('text');
  const [aWeight, setAWeight] = useState(20);
  const [aMaxScore, setAMaxScore] = useState(100);
  const [aStartDate, setAStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [aDueDate, setADueDate] = useState(new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10));
  const [aAllowLate, setAAllowLate] = useState(true);
  const [aPublished, setAPublished] = useState(true);

  // Submission Review Modal
  const [reviewAss, setReviewAss] = useState<AssignmentItem | null>(null);
  const [gradingSub, setGradingSub] = useState<SubmissionItem | null>(null);
  const [gradeScore, setGradeScore] = useState(85);
  const [gradeFeedback, setGradeFeedback] = useState('');
  const [gradeStatus, setGradeStatus] = useState<'dinilai' | 'perlu_revisi'>('dinilai');

  // Question Bank Form & Filter
  const [showQForm, setShowQForm] = useState(false);
  const [qTopic, setQTopic] = useState(DEFAULT_JAVANESE_TOPICS[0]);
  const [qGrade, setQGrade] = useState('X');
  const [qSemester, setQSemester] = useState<SemesterType>('Ganjil');
  const [qElement, setQElement] = useState(LEARNING_ELEMENTS[1]);
  const [qIndicator, setQIndicator] = useState('');
  const [qCog, setQCog] = useState<CognitiveLevel>('HOTS');
  const [qDiff, setQDiff] = useState<'Mudah' | 'Sedang' | 'Sulit'>('Sedang');
  const [qType, setQType] = useState<QuestionType>('pg');
  const [qStimulus, setQStimulus] = useState('');
  const [qAksara, setQAksara] = useState('');
  const [qPrompt, setQPrompt] = useState('');
  const [qOptA, setQOptA] = useState('');
  const [qOptB, setQOptB] = useState('');
  const [qOptC, setQOptC] = useState('');
  const [qOptD, setQOptD] = useState('');
  const [qCorrect, setQCorrect] = useState('');
  const [qExplanation, setQExplanation] = useState('');
  const [qPoints, setQPoints] = useState(10);
  const [bankFilterCog, setBankFilterCog] = useState<'ALL' | CognitiveLevel>('ALL');
  const [bankFilterTopic, setBankFilterTopic] = useState('ALL');

  // Quiz Builder Form
  const [showQuizForm, setShowQuizForm] = useState(false);
  const [qzTitle, setQzTitle] = useState('');
  const [qzType, setQzType] = useState<QuizItem['quizType']>('kuis');
  const [qzTopic, setQzTopic] = useState(DEFAULT_JAVANESE_TOPICS[1]);
  const [qzDuration, setQzDuration] = useState(45);
  const [qzKktp, setQzKktp] = useState(75);
  const [qzMaxAtt, setQzMaxAtt] = useState(2);
  const [qzShuffle, setQzShuffle] = useState(true);
  const [selectedBankIds, setSelectedBankIds] = useState<string[]>([]);
  const [reviewQuiz, setReviewQuiz] = useState<QuizItem | null>(null);

  const activeClass = useMemo(
    () => classes.find((c) => c.id === selectedClassId) || classes[0] || null,
    [classes, selectedClassId]
  );

  const classAssignments = useMemo(
    () => assignments.filter((a) => !activeClass || a.classId === activeClass.id),
    [assignments, activeClass]
  );

  const classQuizzes = useMemo(
    () => quizzes.filter((q) => !activeClass || q.classId === activeClass.id),
    [quizzes, activeClass]
  );

  const filteredBank = useMemo(
    () =>
      questionBank.filter(
        (q) =>
          (bankFilterCog === 'ALL' || q.cognitiveLevel === bankFilterCog) &&
          (bankFilterTopic === 'ALL' || q.topic === bankFilterTopic)
      ),
    [questionBank, bankFilterCog, bankFilterTopic]
  );

  const handleSaveAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeClass) return;
    try {
      await addDoc(collection(db, 'classes', activeClass.id, 'assignments'), {
        classId: activeClass.id,
        title: aTitle.trim(),
        instructions: aInstructions.trim(),
        topic: aTopic,
        tpCode: aTpCode.trim(),
        submissionMode: aMode,
        weight: Number(aWeight) || 20,
        maxScore: Number(aMaxScore) || 100,
        startDate: aStartDate,
        dueDate: aDueDate,
        allowLate: aAllowLate,
        published: aPublished,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      onNotify('Tugas berhasil dibuat dan diterbitkan.', 'success');
      setShowAssForm(false);
      setATitle('');
      setAInstructions('');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `classes/${activeClass.id}/assignments`);
    }
  };

  const handleGradeSubmission = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!gradingSub) return;
    try {
      await updateDoc(doc(db, 'submissions', gradingSub.id), {
        score: Number(gradeScore),
        teacherFeedback: gradeFeedback.trim(),
        status: gradeStatus,
        gradedAt: serverTimestamp(),
      });
      onNotify(`Penilaian untuk ${gradingSub.studentName} tersimpan.`, 'success');
      setGradingSub(null);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `submissions/${gradingSub.id}`);
    }
  };

  const handleSaveQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const options =
        qType === 'pg' || qType === 'pg_kompleks'
          ? [qOptA, qOptB, qOptC, qOptD].filter((x) => x.trim().length > 0)
          : qType === 'benar_salah'
          ? ['Benar', 'Salah']
          : [];

      await addDoc(collection(db, 'questionBank'), {
        topic: qTopic,
        gradeLevel: qGrade,
        semester: qSemester,
        element: qElement,
        indicator: qIndicator.trim(),
        cognitiveLevel: qCog,
        difficulty: qDiff,
        questionType: qType,
        stimulus: qStimulus.trim(),
        aksaraText: qAksara.trim(),
        prompt: qPrompt.trim(),
        options,
        correctAnswer: qCorrect.trim(),
        explanation: qExplanation.trim(),
        points: Number(qPoints) || 10,
        createdAt: serverTimestamp(),
      });
      onNotify('Soal ditambahkan ke Bank Soal Bahasa Jawa.', 'success');
      setShowQForm(false);
      setQPrompt('');
      setQStimulus('');
      setQAksara('');
      setQCorrect('');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'questionBank');
    }
  };

  const handleSaveQuiz = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeClass) return;
    const chosenQuestions = questionBank.filter((q) => selectedBankIds.includes(q.id));
    if (chosenQuestions.length === 0) {
      onNotify('Pilih minimal 1 butir soal dari Bank Soal terlebih dahulu.', 'error');
      return;
    }
    try {
      await addDoc(collection(db, 'classes', activeClass.id, 'quizzes'), {
        classId: activeClass.id,
        title: qzTitle.trim(),
        quizType: qzType,
        topic: qzTopic,
        durationMinutes: Number(qzDuration) || 45,
        startDate: new Date().toISOString().slice(0, 10),
        endDate: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
        maxAttempts: Number(qzMaxAtt) || 1,
        shuffleQuestions: qzShuffle,
        kktp: Number(qzKktp) || 75,
        questions: chosenQuestions.map((q) => ({
          id: q.id,
          topic: q.topic,
          cognitiveLevel: q.cognitiveLevel,
          questionType: q.questionType,
          stimulus: q.stimulus || '',
          aksaraText: q.aksaraText || '',
          prompt: q.prompt,
          options: q.options || [],
          correctAnswer: q.correctAnswer,
          explanation: q.explanation || '',
          points: q.points,
        })),
        published: true,
        createdAt: serverTimestamp(),
      });
      onNotify('Kuis / Ujian berhasil diterbitkan ke kelas.', 'success');
      setShowQuizForm(false);
      setQzTitle('');
      setSelectedBankIds([]);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `classes/${activeClass.id}/quizzes`);
    }
  };

  const handleZipExport = async (ass: AssignmentItem) => {
    const subs = submissions.filter((s) => s.assignmentId === ass.id);
    try {
      await downloadSubmissionsAsZip(`Tugas_${ass.title.replace(/\s+/g, '_')}.zip`, subs);
      onNotify('Berkas pengumpulan tugas berhasil diunduh sebagai ZIP.', 'success');
    } catch (err: any) {
      onNotify(err?.message || 'Gagal membuat ZIP.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            Tugas, Kuis, Ujian & Bank Soal Bahasa Jawa
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Kelola penugasan praktik/esai/objektif, kumpulan berkas ZIP, bank soal LOTS-MOTS-HOTS, dan ujian berbatas waktu.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-lg">
          {[
            { id: 'assignments', label: `Tugas (${classAssignments.length})`, icon: ClipboardCheck },
            { id: 'quizzes', label: `Kuis & Ujian (${classQuizzes.length})`, icon: FileQuestion },
            { id: 'bank', label: `Bank Soal (${questionBank.length})`, icon: Database },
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

      {/* Toolbar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        {classes.length > 0 && (
          <select
            value={activeClass?.id || ''}
            onChange={(e) => onSelectClass(e.target.value)}
            className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
          >
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.rombel})
              </option>
            ))}
          </select>
        )}

        <div className="flex items-center gap-2">
          {tab === 'assignments' && activeClass && (
            <button
              type="button"
              onClick={() => setShowAssForm(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#0F2544] text-white"
            >
              <Plus className="w-3.5 h-3.5" /> Buat Tugas
            </button>
          )}
          {tab === 'quizzes' && activeClass && (
            <button
              type="button"
              onClick={() => setShowQuizForm(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#0F2544] text-white"
            >
              <Plus className="w-3.5 h-3.5" /> Buat Kuis / Ujian
            </button>
          )}
          {tab === 'bank' && (
            <button
              type="button"
              onClick={() => setShowQForm(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#0F2544] text-white"
            >
              <Plus className="w-3.5 h-3.5" /> Tambah Soal ke Bank
            </button>
          )}
        </div>
      </div>

      {/* Assignments Tab */}
      {tab === 'assignments' && (
        <div className="space-y-3">
          {classAssignments.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center text-sm text-slate-500">
              Belum ada tugas pada kelas ini. Klik "Buat Tugas" untuk membuat tugas menulis Aksara Jawa, dialog unggah-ungguh, geguritan, atau laporan budaya.
            </div>
          ) : (
            classAssignments.map((ass) => {
              const subs = submissions.filter((s) => s.assignmentId === ass.id);
              const ungraded = subs.filter((s) => s.status !== 'dinilai').length;
              return (
                <div
                  key={ass.id}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4"
                >
                  <div className="space-y-1 max-w-2xl">
                    <div className="text-xs text-slate-500 flex flex-wrap gap-2">
                      <span>{ass.topic}</span>
                      <span>·</span>
                      <span>Mode: {ass.submissionMode.toUpperCase()}</span>
                      <span>·</span>
                      <span>Tenggat: {ass.dueDate}</span>
                      <span>·</span>
                      <span className="font-mono tabular-nums">Bobot {ass.weight}%</span>
                    </div>
                    <h3 className="text-base font-bold text-slate-900 dark:text-white">{ass.title}</h3>
                    <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2">{ass.instructions}</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setReviewAss(ass)}
                      className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#0F2544] text-white"
                    >
                      Periksa ({subs.length} masuk · {ungraded} belum dinilai)
                    </button>
                    <button
                      type="button"
                      onClick={() => handleZipExport(ass)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700"
                    >
                      <FileArchive className="w-3.5 h-3.5" /> ZIP
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await deleteDoc(doc(db, 'classes', ass.classId, 'assignments', ass.id));
                        onNotify('Tugas dihapus.', 'success');
                      }}
                      className="p-1.5 text-rose-600 rounded-lg border border-slate-200 dark:border-slate-700"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Quizzes Tab */}
      {tab === 'quizzes' && (
        <div className="space-y-3">
          {classQuizzes.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center text-sm text-slate-500">
              Belum ada kuis atau ujian. Pastikan Bank Soal sudah terisi, lalu klik "Buat Kuis / Ujian".
            </div>
          ) : (
            classQuizzes.map((qz) => {
              const attempts = quizAttempts.filter((a) => a.quizId === qz.id);
              return (
                <div
                  key={qz.id}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4"
                >
                  <div>
                    <div className="text-xs text-slate-500 flex flex-wrap gap-2">
                      <span>{qz.quizType.toUpperCase()}</span>
                      <span>·</span>
                      <span>{qz.topic}</span>
                      <span>·</span>
                      <span className="font-mono tabular-nums">{qz.questions.length} soal · {qz.durationMinutes} menit · KKTP {qz.kktp}</span>
                    </div>
                    <h3 className="text-base font-bold mt-0.5">{qz.title}</h3>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setReviewQuiz(qz)}
                      className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#0F2544] text-white"
                    >
                      Hasil Murid ({attempts.length})
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await deleteDoc(doc(db, 'classes', qz.classId, 'quizzes', qz.id));
                        onNotify('Kuis dihapus.', 'success');
                      }}
                      className="p-1.5 text-rose-600 rounded-lg border border-slate-200 dark:border-slate-700"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Question Bank Tab */}
      {tab === 'bank' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-3">
            <select value={bankFilterTopic} onChange={(e) => setBankFilterTopic(e.target.value)} className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
              <option value="ALL">Semua Topik</option>
              {DEFAULT_JAVANESE_TOPICS.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
            <select value={bankFilterCog} onChange={(e) => setBankFilterCog(e.target.value as any)} className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
              <option value="ALL">Semua Level Kognitif</option>
              <option value="LOTS">LOTS</option>
              <option value="MOTS">MOTS</option>
              <option value="HOTS">HOTS</option>
            </select>
          </div>

          {filteredBank.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center text-sm text-slate-500">
              Bank soal masih kosong. Tambahkan soal pilihan ganda, benar/salah, isian singkat, atau esai berbasis stimulus budaya Jawa.
            </div>
          ) : (
            <div className="space-y-3">
              {filteredBank.map((q) => (
                <div key={q.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="text-xs text-slate-500 flex flex-wrap gap-2">
                      <span className="font-semibold text-[#0F2544] dark:text-sky-400">{q.cognitiveLevel}</span>
                      <span>·</span>
                      <span>{q.difficulty}</span>
                      <span>·</span>
                      <span>{q.questionType.toUpperCase()}</span>
                      <span>·</span>
                      <span>{q.topic}</span>
                      <span>·</span>
                      <span className="font-mono">{q.points} poin</span>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await deleteDoc(doc(db, 'questionBank', q.id));
                        onNotify('Soal dihapus dari bank.', 'success');
                      }}
                      className="text-rose-500"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  {q.stimulus && <p className="text-xs italic text-slate-600 dark:text-slate-400">{q.stimulus}</p>}
                  {q.aksaraText && <div className="font-javanese text-lg text-amber-800 dark:text-amber-300">{q.aksaraText}</div>}
                  <p className="text-sm font-semibold">{q.prompt}</p>
                  {q.options && q.options.length > 0 && (
                    <div className="text-xs text-slate-600 dark:text-slate-400">Opsi: {q.options.join(' | ')}</div>
                  )}
                  <div className="text-xs text-emerald-700 dark:text-emerald-400">Kunci: {q.correctAnswer || '(Koreksi manual esai)'}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Modal Buat Tugas */}
      {showAssForm && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4 overflow-y-auto">
          <form onSubmit={handleSaveAssignment} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-xl w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold">Buat Tugas Bahasa Jawa</h3>
              <button type="button" onClick={() => setShowAssForm(false)}><X className="w-5 h-5 text-slate-400" /></button>
            </div>
            <div className="space-y-3">
              <input required value={aTitle} onChange={(e) => setATitle(e.target.value)} placeholder="Judul Tugas (misal: Menulis Geguritan Tema Alam)" className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
              <textarea required rows={3} value={aInstructions} onChange={(e) => setAInstructions(e.target.value)} placeholder="Instruksi dan rubrik penilaian..." className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
              <div className="grid grid-cols-2 gap-3">
                <select value={aTopic} onChange={(e) => setATopic(e.target.value)} className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950">
                  {DEFAULT_JAVANESE_TOPICS.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
                <select value={aMode} onChange={(e) => setAMode(e.target.value as any)} className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950">
                  <option value="text">Jawaban Teks / Aksara Jawa</option>
                  <option value="file">Unggah Berkas (PDF/Doc/Gambar/Audio)</option>
                  <option value="link">Tautan Video / Drive (Pranatacara/Sesorah)</option>
                  <option value="group">Tugas Kelompok</option>
                </select>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-[11px] mb-1">Kode TP</label>
                  <input value={aTpCode} onChange={(e) => setATpCode(e.target.value)} className="w-full px-2.5 py-1.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
                </div>
                <div>
                  <label className="block text-[11px] mb-1">Bobot (%)</label>
                  <input type="number" value={aWeight} onChange={(e) => setAWeight(Number(e.target.value))} className="w-full px-2.5 py-1.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
                </div>
                <div>
                  <label className="block text-[11px] mb-1">Mulai</label>
                  <input type="date" value={aStartDate} onChange={(e) => setAStartDate(e.target.value)} className="w-full px-2 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
                </div>
                <div>
                  <label className="block text-[11px] mb-1">Tenggat</label>
                  <input type="date" value={aDueDate} onChange={(e) => setADueDate(e.target.value)} className="w-full px-2 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
                </div>
              </div>
              <div className="flex items-center gap-4 text-xs">
                <label className="flex items-center gap-1.5"><input type="checkbox" checked={aAllowLate} onChange={(e) => setAAllowLate(e.target.checked)} /> Izinkan pengumpulan terlambat</label>
                <label className="flex items-center gap-1.5"><input type="checkbox" checked={aPublished} onChange={(e) => setAPublished(e.target.checked)} /> Langsung terbitkan</label>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowAssForm(false)} className="px-4 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700">Batal</button>
              <button type="submit" className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#0F2544] text-white">Simpan Tugas</button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Review Submissions */}
      {reviewAss && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-3xl w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold">Pengumpulan: {reviewAss.title}</h3>
                <p className="text-xs text-slate-500">Periksa hasil murid, beri nilai, umpan balik, atau kembalikan untuk revisi.</p>
              </div>
              <button type="button" onClick={() => setReviewAss(null)}><X className="w-5 h-5 text-slate-400" /></button>
            </div>

            {submissions.filter((s) => s.assignmentId === reviewAss.id).length === 0 ? (
              <p className="text-sm text-slate-500 py-6 text-center">Belum ada murid yang mengumpulkan tugas ini.</p>
            ) : (
              <div className="space-y-3">
                {submissions
                  .filter((s) => s.assignmentId === reviewAss.id)
                  .map((sub) => (
                    <div key={sub.id} className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="text-sm font-bold">{sub.studentName}</div>
                          <div className="text-xs text-slate-500">
                            Status: <span className="font-semibold">{sub.status}</span>
                            {sub.score !== undefined && ` · Nilai: ${sub.score}`}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setGradingSub(sub);
                            setGradeScore(sub.score ?? 85);
                            setGradeFeedback(sub.teacherFeedback || '');
                            setGradeStatus(sub.status === 'perlu_revisi' ? 'perlu_revisi' : 'dinilai');
                          }}
                          className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#0F2544] text-white"
                        >
                          Nilai / Revisi
                        </button>
                      </div>
                      {sub.textAnswer && (
                        <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 text-sm font-javanese whitespace-pre-wrap">
                          {sub.textAnswer}
                        </div>
                      )}
                      {sub.linkUrl && (
                        <a href={sub.linkUrl} target="_blank" rel="noreferrer" className="text-xs text-sky-600 hover:underline block">
                          Tautan Karya: {sub.linkUrl}
                        </a>
                      )}
                      {sub.fileName && sub.fileDataUrl && (
                        <a href={sub.fileDataUrl} download={sub.fileName} className="text-xs text-[#0F2544] dark:text-sky-400 hover:underline block">
                          Unduh Berkas: {sub.fileName}
                        </a>
                      )}
                    </div>
                  ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modal Input Nilai Tugas */}
      {gradingSub && (
        <div className="fixed inset-0 z-[60] bg-slate-950/60 flex items-center justify-center p-4">
          <form onSubmit={handleGradeSubmission} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-md w-full p-6 space-y-4">
            <h3 className="text-base font-bold">Penilaian: {gradingSub.studentName}</h3>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium mb-1">Status Pengumpulan</label>
                <select value={gradeStatus} onChange={(e) => setGradeStatus(e.target.value as any)} className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950">
                  <option value="dinilai">Sudah Dinilai</option>
                  <option value="perlu_revisi">Kembalikan untuk Revisi</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Skor (0–100)</label>
                <input type="number" min={0} max={100} value={gradeScore} onChange={(e) => setGradeScore(Number(e.target.value))} className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Umpan Balik & Catatan Bahasa Jawa</label>
                <textarea rows={3} value={gradeFeedback} onChange={(e) => setGradeFeedback(e.target.value)} className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setGradingSub(null)} className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700">Batal</button>
              <button type="submit" className="px-4 py-1.5 text-xs font-semibold rounded-lg bg-[#0F2544] text-white">Simpan Nilai</button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Tambah Soal Bank Soal */}
      {showQForm && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4 overflow-y-auto">
          <form onSubmit={handleSaveQuestion} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-2xl w-full p-6 space-y-4 my-8 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold">Tambah Butir Soal ke Bank Soal</h3>
              <button type="button" onClick={() => setShowQForm(false)}><X className="w-5 h-5 text-slate-400" /></button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <select value={qTopic} onChange={(e) => setQTopic(e.target.value)} className="px-2.5 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950">
                {DEFAULT_JAVANESE_TOPICS.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
              <select value={qType} onChange={(e) => setQType(e.target.value as any)} className="px-2.5 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950">
                <option value="pg">Pilihan Ganda</option>
                <option value="benar_salah">Benar / Salah</option>
                <option value="isian">Isian Singkat</option>
                <option value="esai">Esai</option>
              </select>
              <select value={qCog} onChange={(e) => setQCog(e.target.value as any)} className="px-2.5 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950">
                <option value="LOTS">LOTS</option>
                <option value="MOTS">MOTS</option>
                <option value="HOTS">HOTS</option>
              </select>
              <select value={qDiff} onChange={(e) => setQDiff(e.target.value as any)} className="px-2.5 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950">
                <option value="Mudah">Mudah</option>
                <option value="Sedang">Sedang</option>
                <option value="Sulit">Sulit</option>
              </select>
            </div>
            <textarea rows={2} value={qStimulus} onChange={(e) => setQStimulus(e.target.value)} placeholder="Stimulus teks / dialog / situasi budaya (opsional untuk soal HOTS)..." className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
            <AksaraStudio value={qAksara} onChange={setQAksara} compact label="Teks Aksara Jawa Soal (Opsional)" />
            <textarea required rows={2} value={qPrompt} onChange={(e) => setQPrompt(e.target.value)} placeholder="Pertanyaan soal..." className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />

            {(qType === 'pg' || qType === 'pg_kompleks') && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input value={qOptA} onChange={(e) => setQOptA(e.target.value)} placeholder="Pilihan A" className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
                <input value={qOptB} onChange={(e) => setQOptB(e.target.value)} placeholder="Pilihan B" className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
                <input value={qOptC} onChange={(e) => setQOptC(e.target.value)} placeholder="Pilihan C" className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
                <input value={qOptD} onChange={(e) => setQOptD(e.target.value)} placeholder="Pilihan D" className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <input value={qCorrect} onChange={(e) => setQCorrect(e.target.value)} placeholder="Kunci jawaban persis (misal teks pilihan benar / Benar / kata isian)..." className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
              </div>
              <input type="number" min={1} value={qPoints} onChange={(e) => setQPoints(Number(e.target.value))} placeholder="Bobot Poin" className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
            </div>
            <input value={qExplanation} onChange={(e) => setQExplanation(e.target.value)} placeholder="Pembahasan kunci jawaban..." className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />

            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowQForm(false)} className="px-4 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700">Batal</button>
              <button type="submit" className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#0F2544] text-white">Simpan ke Bank Soal</button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Buat Kuis */}
      {showQuizForm && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4 overflow-y-auto">
          <form onSubmit={handleSaveQuiz} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-2xl w-full p-6 space-y-4 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold">Buat Kuis / Ujian dari Bank Soal</h3>
              <button type="button" onClick={() => setShowQuizForm(false)}><X className="w-5 h-5 text-slate-400" /></button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input required value={qzTitle} onChange={(e) => setQzTitle(e.target.value)} placeholder="Judul Kuis / Ujian..." className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
              <select value={qzType} onChange={(e) => setQzType(e.target.value as any)} className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950">
                <option value="kuis">Kuis Harian</option>
                <option value="latihan">Latihan Soal</option>
                <option value="uts">Penilaian Tengah Semester</option>
                <option value="uas">Penilaian Akhir Semester</option>
              </select>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] mb-1">Durasi (menit)</label>
                <input type="number" min={5} value={qzDuration} onChange={(e) => setQzDuration(Number(e.target.value))} className="w-full px-3 py-1.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
              </div>
              <div>
                <label className="block text-[11px] mb-1">Nilai Minimum KKTP</label>
                <input type="number" min={0} max={100} value={qzKktp} onChange={(e) => setQzKktp(Number(e.target.value))} className="w-full px-3 py-1.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
              </div>
              <div>
                <label className="block text-[11px] mb-1">Batas Percobaan</label>
                <input type="number" min={1} value={qzMaxAtt} onChange={(e) => setQzMaxAtt(Number(e.target.value))} className="w-full px-3 py-1.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
              </div>
            </div>
            <div className="space-y-2">
              <div className="text-xs font-semibold">Pilih Soal dari Bank Soal ({selectedBankIds.length} dipilih):</div>
              <div className="max-h-56 overflow-y-auto border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-100 dark:divide-slate-800">
                {questionBank.length === 0 ? (
                  <p className="p-4 text-xs text-slate-500">Bank soal masih kosong. Tambahkan soal pada tab Bank Soal terlebih dahulu.</p>
                ) : (
                  questionBank.map((q) => {
                    const checked = selectedBankIds.includes(q.id);
                    return (
                      <label key={q.id} className="flex items-start gap-2.5 p-3 text-xs cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setSelectedBankIds((prev) =>
                              checked ? prev.filter((id) => id !== q.id) : [...prev, q.id]
                            )
                          }
                          className="mt-0.5"
                        />
                        <div>
                          <div className="font-semibold">{q.prompt}</div>
                          <div className="text-slate-500">{q.topic} · {q.cognitiveLevel} · {q.questionType.toUpperCase()} ({q.points} poin)</div>
                        </div>
                      </label>
                    );
                  })
                )}
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowQuizForm(false)} className="px-4 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700">Batal</button>
              <button type="submit" className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#0F2544] text-white">Terbitkan Kuis</button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Hasil Kuis */}
      {reviewQuiz && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-2xl w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold">Hasil Kuis: {reviewQuiz.title}</h3>
              <button type="button" onClick={() => setReviewQuiz(null)}><X className="w-5 h-5 text-slate-400" /></button>
            </div>
            {quizAttempts.filter((a) => a.quizId === reviewQuiz.id).length === 0 ? (
              <p className="text-sm text-slate-500 py-6 text-center">Belum ada murid yang mengerjakan kuis ini.</p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl">
                {quizAttempts
                  .filter((a) => a.quizId === reviewQuiz.id)
                  .map((att) => (
                    <div key={att.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="text-sm font-bold">{att.studentName}</div>
                        <div className="text-xs text-slate-500">
                          Objektif: {att.objectiveScore} · Esai: {att.essayScore} · Total: {att.totalScore}/{att.maxScore} · {att.passedKktp ? 'Tuntas KKTP' : 'Perlu Pendampingan'}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          const input = window.prompt('Masukkan nilai tambahan untuk soal esai (angka):', String(att.essayScore));
                          if (input === null) return;
                          const essayScore = Number(input) || 0;
                          const totalScore = att.objectiveScore + essayScore;
                          const pct = att.maxScore > 0 ? (totalScore / att.maxScore) * 100 : 0;
                          await updateDoc(doc(db, 'quizAttempts', att.id), {
                            essayScore,
                            totalScore,
                            passedKktp: pct >= reviewQuiz.kktp,
                            status: 'graded',
                            gradedAt: serverTimestamp(),
                          });
                          onNotify('Nilai esai kuis diperbarui.', 'success');
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Koreksi Esai
                      </button>
                    </div>
                  ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
