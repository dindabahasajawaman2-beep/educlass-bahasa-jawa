import React, { useState, useMemo } from 'react';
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
  InteractiveMediaItem,
  InteractiveActivityType,
  DEFAULT_JAVANESE_TOPICS,
} from '../../types/lms';
import {
  BUILTIN_FLASHCARDS,
  BUILTIN_UNGGAH_SCENARIOS,
  BUILTIN_AKSARA_DRILLS,
  BUILTIN_CULTURE_GUESS,
  BUILTIN_CROSSWORD,
  BUILTIN_WORDSEARCH,
  BUILTIN_WHEEL_CHALLENGES,
  BUILTIN_SENTENCE_SCRAMBLE,
} from '../../utils/javanese';
import {
  Sparkles,
  RotateCcw,
  ChevronRight,
  ChevronLeft,
  HelpCircle,
  CheckCircle2,
  XCircle,
  Plus,
  Trash2,
  Dices,
} from 'lucide-react';

interface InteractiveMediaModuleProps {
  role: 'teacher' | 'student';
  classes: ClassRoom[];
  selectedClassId: string;
  customActivities: InteractiveMediaItem[];
  onNotify: (msg: string, type?: 'success' | 'error') => void;
}

type ModeKey =
  | 'flashcard'
  | 'matching_basa'
  | 'unggah_ungguh'
  | 'aksara_latihan'
  | 'susun_ukara'
  | 'crossword'
  | 'word_search'
  | 'tebak_budaya'
  | 'wheel'
  | 'true_false';

const MODES: Array<{ key: ModeKey; title: string; desc: string }> = [
  { key: 'flashcard', title: 'Flashcard Kosakata', desc: 'Kartu bolak-balik Ngoko, Madya, Krama Inggil & artinya' },
  { key: 'matching_basa', title: 'Cocokkan Ngoko–Krama', desc: 'Pasangkan tembung Ngoko dengan padanan Krama tepat' },
  { key: 'unggah_ungguh', title: 'Simulasi Unggah-ungguh', desc: 'Pilih tuturan tepat sesuai relasi penutur & konteks' },
  { key: 'aksara_latihan', title: 'Latihan Aksara Jawa', desc: 'Carakan, Sandhangan, Pasangan, Murda, & Angka Jawa' },
  { key: 'susun_ukara', title: 'Susun Ukara (Kalimat)', desc: 'Rangkai potongan kata menjadi kalimat Krama baku' },
  { key: 'crossword', title: 'Teka-Teki Silang', desc: 'TTS Kawruh Basa, Tembang Macapat & Aksara' },
  { key: 'word_search', title: 'Cari Kata Budaya', desc: 'Temukan kosakata tembang & budaya pada kotak huruf' },
  { key: 'tebak_budaya', title: 'Tebak Gambar Budaya', desc: 'Identifikasi warisan budaya Jawa dari foto studio' },
  { key: 'wheel', title: 'Roda Keberuntungan', desc: 'Putar roda untuk tantangan lisan & praktik Bahasa Jawa' },
  { key: 'true_false', title: 'Kuis Benar / Salah', desc: 'Evaluasi cepat konsep paramasastra dan unggah-ungguh' },
];

export const InteractiveMediaModule: React.FC<InteractiveMediaModuleProps> = ({
  role,
  classes,
  selectedClassId,
  customActivities,
  onNotify,
}) => {
  const [mode, setMode] = useState<ModeKey>('flashcard');
  const [difficulty, setDifficulty] = useState<'Semua' | 'Mudah' | 'Sedang' | 'Sulit'>('Semua');
  const [showHint, setShowHint] = useState(false);

  // Flashcard state
  const [fcIndex, setFcIndex] = useState(0);
  const [fcFlipped, setFcFlipped] = useState(false);

  // Matching state
  const [matchSelectedLeft, setMatchSelectedLeft] = useState<string | null>(null);
  const [matchedIds, setMatchedIds] = useState<string[]>([]);
  const [matchError, setMatchError] = useState<string | null>(null);

  // Unggah-ungguh / Aksara / Tebak Budaya / True-False quiz state
  const [quizIndex, setQuizIndex] = useState(0);
  const [selectedOpt, setSelectedOpt] = useState<number | null>(null);
  const [quizScore, setQuizScore] = useState(0);
  const [quizFinished, setQuizFinished] = useState(false);

  // Susun Ukara state
  const [scrambleIdx, setScrambleIdx] = useState(0);
  const [chosenTokens, setChosenTokens] = useState<string[]>([]);
  const [scrambleResult, setScrambleResult] = useState<'idle' | 'correct' | 'wrong'>('idle');

  // Crossword state
  const [cwAnswers, setCwAnswers] = useState<Record<string, string>>({});
  const [cwChecked, setCwChecked] = useState(false);

  // Word Search state
  const [foundWords, setFoundWords] = useState<string[]>([]);
  const [wsInput, setWsInput] = useState('');

  // Wheel state
  const [wheelAngle, setWheelAngle] = useState(0);
  const [wheelResult, setWheelResult] = useState<string | null>(null);

  // Teacher Custom Activity Builder
  const [showBuilder, setShowBuilder] = useState(false);
  const [bTitle, setBTitle] = useState('');
  const [bType, setBType] = useState<InteractiveActivityType>('true_false');
  const [bTopic, setBTopic] = useState(DEFAULT_JAVANESE_TOPICS[1]);
  const [bDiff, setBDiff] = useState<'Mudah' | 'Sedang' | 'Sulit'>('Mudah');
  const [bHint, setBHint] = useState('');
  const [bPrompt, setBPrompt] = useState('');
  const [bAnswer, setBAnswer] = useState('Benar');
  const [activeCustom, setActiveCustom] = useState<InteractiveMediaItem | null>(null);

  const flashcards = useMemo(
    () =>
      difficulty === 'Semua'
        ? BUILTIN_FLASHCARDS
        : BUILTIN_FLASHCARDS.filter((f) => f.level === difficulty),
    [difficulty]
  );

  const unggahScenarios = useMemo(
    () =>
      difficulty === 'Semua'
        ? BUILTIN_UNGGAH_SCENARIOS
        : BUILTIN_UNGGAH_SCENARIOS.filter((u) => u.level === difficulty),
    [difficulty]
  );

  const recordScore = async (activityId: string, activityTitle: string, score: number, maxScore: number) => {
    const user = auth.currentUser;
    if (!user) return;
    try {
      await addDoc(collection(db, 'interactiveScores'), {
        studentUid: user.uid,
        studentName: user.displayName || user.email || 'Pengguna',
        classId: selectedClassId || 'GENERAL',
        activityId,
        activityTitle,
        score,
        maxScore,
        difficulty,
        completedAt: serverTimestamp(),
      });
      onNotify(`Skor ${score}/${maxScore} tersimpan ke riwayat belajar!`, 'success');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'interactiveScores');
    }
  };

  const resetAllActivityStates = (nextMode: ModeKey) => {
    setMode(nextMode);
    setActiveCustom(null);
    setShowHint(false);
    setFcIndex(0);
    setFcFlipped(false);
    setMatchSelectedLeft(null);
    setMatchedIds([]);
    setMatchError(null);
    setQuizIndex(0);
    setSelectedOpt(null);
    setQuizScore(0);
    setQuizFinished(false);
    setChosenTokens([]);
    setScrambleResult('idle');
    setCwChecked(false);
  };

  const handleSaveCustomActivity = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetClassId = selectedClassId || classes[0]?.id;
    if (!targetClassId) {
      onNotify('Buat/pilih kelas terlebih dahulu untuk menerbitkan media interaktif.', 'error');
      return;
    }
    try {
      await addDoc(collection(db, 'classes', targetClassId, 'interactiveMedia'), {
        classId: targetClassId,
        title: bTitle.trim(),
        activityType: bType,
        topic: bTopic,
        difficulty: bDiff,
        hint: bHint.trim(),
        items: [{ prompt: bPrompt.trim(), answer: bAnswer }],
        published: true,
        createdAt: serverTimestamp(),
      });
      onNotify('Media ajar interaktif berhasil diterbitkan ke kelas.', 'success');
      setShowBuilder(false);
      setBTitle('');
      setBPrompt('');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `classes/${targetClassId}/interactiveMedia`);
    }
  };

  const trueFalseBank = [
    {
      q: 'Tembung "dhahar" pareng dianggo kanggo awake dhewe nalika matur marang wong tuwa.',
      ans: false,
      exp: 'Salah. "Dhahar" iku Krama Inggil kanggo wong liya sing diajeni; kanggo awake dhewe gunakna "nedha".',
    },
    {
      q: 'Aksara Carakan ing Aksara Jawa cacahipun wonten 20 aksara.',
      ans: true,
      exp: 'Benar. Ha Na Ca Ra Ka ... nganti Tha Nga cacahe 20 aksara legena.',
    },
    {
      q: 'Sandhangan "wulu" (ꦶ) ndadekake swara vokal dadi /u/.',
      ans: false,
      exp: 'Salah. Wulu ngowahi swara dadi /i/, dene /u/ nggunakake sandhangan "suku" (ꦸ).',
    },
    {
      q: 'Tembang Pocung kalebu salah sawijining tembang Macapat.',
      ans: true,
      exp: 'Benar. Guru gatra tembang Pocung ana 4 larik (12u, 6a, 8i, 12a).',
    },
  ];

  const handleSpinWheel = () => {
    const idx = Math.floor(Math.random() * BUILTIN_WHEEL_CHALLENGES.length);
    const nextAngle = wheelAngle + 720 + idx * 45;
    setWheelAngle(nextAngle);
    setTimeout(() => {
      setWheelResult(BUILTIN_WHEEL_CHALLENGES[idx]);
    }, 550);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            Studio Media Ajar Interaktif Bahasa Jawa
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Latihan kosakata, unggah-ungguh basa, Aksara Jawa, TTS, cari kata, tebak budaya, dan tantangan kelas.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={difficulty}
            onChange={(e) => {
              setDifficulty(e.target.value as any);
              setFcIndex(0);
              setQuizIndex(0);
              setQuizScore(0);
              setQuizFinished(false);
            }}
            className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
          >
            <option value="Semua">Semua Tingkat Kesulitan</option>
            <option value="Mudah">Tingkat: Mudah</option>
            <option value="Sedang">Tingkat: Sedang</option>
            <option value="Sulit">Tingkat: Sulit</option>
          </select>

          {role === 'teacher' && (
            <button
              type="button"
              onClick={() => setShowBuilder(!showBuilder)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#0F2544] text-white hover:bg-[#173663]"
            >
              <Plus className="w-3.5 h-3.5" />
              Buat Aktivitas Kelas
            </button>
          )}
        </div>
      </div>

      {/* Mode Selector Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
        {MODES.map((m) => (
          <button
            key={m.key}
            type="button"
            onClick={() => resetAllActivityStates(m.key)}
            className={`text-left p-3 rounded-xl border transition-colors ${
              mode === m.key && !activeCustom
                ? 'bg-[#0F2544] text-white border-[#0F2544] dark:bg-sky-700 dark:border-sky-600'
                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-sky-400'
            }`}
          >
            <div className="text-xs font-bold truncate">{m.title}</div>
            <div
              className={`text-[11px] line-clamp-2 mt-0.5 ${
                mode === m.key && !activeCustom ? 'text-sky-100' : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {m.desc}
            </div>
          </button>
        ))}
      </div>

      {/* Custom Teacher-Built Activities */}
      {customActivities.length > 0 && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2.5">
          <div className="text-xs font-semibold text-slate-500">Aktivitas Tambahan dari Guru ({customActivities.length})</div>
          <div className="flex flex-wrap gap-2">
            {customActivities.map((act) => (
              <div key={act.id} className="inline-flex items-center gap-1.5 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-1.5 bg-slate-50 dark:bg-slate-950">
                <button
                  type="button"
                  onClick={() => setActiveCustom(act)}
                  className="text-xs font-semibold text-[#0F2544] dark:text-sky-400 hover:underline"
                >
                  {act.title} ({act.difficulty})
                </button>
                {role === 'teacher' && (
                  <button
                    type="button"
                    onClick={async () => {
                      await deleteDoc(doc(db, 'classes', act.classId, 'interactiveMedia', act.id));
                      onNotify('Aktivitas dihapus.', 'success');
                    }}
                    className="text-rose-500 hover:text-rose-700"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Teacher Custom Builder Form */}
      {showBuilder && role === 'teacher' && (
        <form
          onSubmit={handleSaveCustomActivity}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3"
        >
          <h3 className="text-sm font-bold">Buat Pertanyaan Interaktif Cepat untuk Kelas</h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input required value={bTitle} onChange={(e) => setBTitle(e.target.value)} placeholder="Judul aktivitas..." className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
            <select value={bTopic} onChange={(e) => setBTopic(e.target.value)} className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950">
              {DEFAULT_JAVANESE_TOPICS.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
            <select value={bDiff} onChange={(e) => setBDiff(e.target.value as any)} className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950">
              <option value="Mudah">Mudah</option>
              <option value="Sedang">Sedang</option>
              <option value="Sulit">Sulit</option>
            </select>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input required value={bPrompt} onChange={(e) => setBPrompt(e.target.value)} placeholder="Pernyataan / Pertanyaan Benar-Salah..." className="sm:col-span-2 px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
            <select value={bAnswer} onChange={(e) => setBAnswer(e.target.value)} className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950">
              <option value="Benar">Kunci: Benar</option>
              <option value="Salah">Kunci: Salah</option>
            </select>
          </div>
          <input value={bHint} onChange={(e) => setBHint(e.target.value)} placeholder="Petunjuk untuk murid (opsional)..." className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowBuilder(false)} className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700">Tutup</button>
            <button type="submit" className="px-4 py-1.5 text-xs font-semibold rounded-lg bg-[#0F2544] text-white">Simpan & Terbitkan</button>
          </div>
        </form>
      )}

      {/* Active Interactive Stage */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-5">
        {activeCustom ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-xs text-slate-500">{activeCustom.topic} · {activeCustom.difficulty}</span>
                <h3 className="text-lg font-bold">{activeCustom.title}</h3>
              </div>
              <button type="button" onClick={() => setActiveCustom(null)} className="text-xs text-sky-600 hover:underline">
                Kembali ke Daftar
              </button>
            </div>
            {activeCustom.items?.map((item: any, i: number) => (
              <div key={i} className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-3">
                <p className="text-sm font-medium">{item.prompt}</p>
                {activeCustom.hint && <p className="text-xs text-amber-700 dark:text-amber-400">Petunjuk: {activeCustom.hint}</p>}
                <div className="flex gap-3">
                  {['Benar', 'Salah'].map((choice) => (
                    <button
                      key={choice}
                      type="button"
                      onClick={() => {
                        const ok = choice === item.answer;
                        onNotify(ok ? 'Tepat sekali! Jawaban Anda benar.' : `Kurang tepat. Kunci: ${item.answer}`, ok ? 'success' : 'error');
                        if (ok) recordScore(activeCustom.id, activeCustom.title, 100, 100);
                      }}
                      className="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-[#0F2544] hover:text-white transition-colors"
                    >
                      {choice}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        ) : mode === 'flashcard' ? (
          <div className="space-y-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">
                Kartu {fcIndex + 1} dari {flashcards.length} · Klik kartu untuk membalik
              </span>
              <button
                type="button"
                onClick={() => setShowHint(!showHint)}
                className="inline-flex items-center gap-1 text-xs text-[#0F2544] dark:text-sky-400"
              >
                <HelpCircle className="w-3.5 h-3.5" />
                Petunjuk
              </button>
            </div>
            {showHint && (
              <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 text-xs text-amber-800 dark:text-amber-200">
                Gunakan Krama Inggil untuk menghormati lawan bicara yang lebih tua atau berstatus sosial lebih tinggi, dan Ngoko untuk teman sebaya akrab.
              </div>
            )}
            {flashcards[fcIndex] && (
              <button
                type="button"
                onClick={() => setFcFlipped(!fcFlipped)}
                className="w-full min-h-[210px] rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-6 flex flex-col items-center justify-center text-center space-y-3 hover:border-sky-400 transition-colors"
              >
                {!fcFlipped ? (
                  <>
                    <span className="text-xs text-slate-500">Kosakata Ngoko ({flashcards[fcIndex].level})</span>
                    <div className="text-3xl font-bold text-[#0F2544] dark:text-white">
                      {flashcards[fcIndex].ngoko}
                    </div>
                    <span className="text-xs text-slate-500">Klik untuk melihat Krama Madya, Krama Inggil & Arti</span>
                  </>
                ) : (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 w-full max-w-xl">
                      <div>
                        <div className="text-xs text-slate-500">Krama Madya</div>
                        <div className="text-lg font-bold text-slate-900 dark:text-white">{flashcards[fcIndex].madya}</div>
                      </div>
                      <div>
                        <div className="text-xs text-slate-500">Krama Inggil</div>
                        <div className="text-lg font-bold text-amber-700 dark:text-amber-400">{flashcards[fcIndex].kramaInggil}</div>
                      </div>
                      <div>
                        <div className="text-xs text-slate-500">Arti Indonesia</div>
                        <div className="text-lg font-bold text-sky-700 dark:text-sky-400">{flashcards[fcIndex].arti}</div>
                      </div>
                    </div>
                    <p className="text-sm text-slate-600 dark:text-slate-300 pt-2">
                      Tuladha: "{flashcards[fcIndex].contoh}"
                    </p>
                  </>
                )}
              </button>
            )}
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => {
                  setFcIndex((i) => (i - 1 + flashcards.length) % flashcards.length);
                  setFcFlipped(false);
                }}
                className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700"
              >
                <ChevronLeft className="w-4 h-4" /> Sebelumnya
              </button>
              <button
                type="button"
                onClick={() => recordScore('flashcard', 'Flashcard Kosakata Jawa', 100, 100)}
                className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-emerald-600 text-white"
              >
                Tandai Selesai Latihan
              </button>
              <button
                type="button"
                onClick={() => {
                  setFcIndex((i) => (i + 1) % flashcards.length);
                  setFcFlipped(false);
                }}
                className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700"
              >
                Berikutnya <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        ) : mode === 'matching_basa' ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold">
                Cocokkan Tembung Ngoko (Kiri) dengan Krama Inggil (Kanan)
              </span>
              <span className="text-xs font-mono tabular-nums">
                Terpasang: {matchedIds.length}/6
              </span>
            </div>
            {matchError && <p className="text-xs text-rose-600">{matchError}</p>}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                {BUILTIN_FLASHCARDS.slice(0, 6).map((item) => {
                  const done = matchedIds.includes(item.id);
                  const active = matchSelectedLeft === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      disabled={done}
                      onClick={() => {
                        setMatchSelectedLeft(item.id);
                        setMatchError(null);
                      }}
                      className={`w-full p-3 text-sm font-semibold rounded-xl border text-left transition-colors ${
                        done
                          ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-300 text-emerald-800 dark:text-emerald-300'
                          : active
                          ? 'bg-[#0F2544] text-white border-[#0F2544]'
                          : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      {item.ngoko} ({item.arti})
                    </button>
                  );
                })}
              </div>
              <div className="space-y-2">
                {[...BUILTIN_FLASHCARDS.slice(0, 6)]
                  .sort((a, b) => a.kramaInggil.localeCompare(b.kramaInggil))
                  .map((item) => {
                    const done = matchedIds.includes(item.id);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        disabled={done || !matchSelectedLeft}
                        onClick={() => {
                          if (matchSelectedLeft === item.id) {
                            const next = [...matchedIds, item.id];
                            setMatchedIds(next);
                            setMatchSelectedLeft(null);
                            if (next.length === 6) {
                              recordScore('matching_basa', 'Cocokkan Ngoko–Krama', 100, 100);
                            }
                          } else {
                            setMatchError('Pasangan belum tepat. Coba periksa kembali ragam krama-nya!');
                          }
                        }}
                        className={`w-full p-3 text-sm font-semibold rounded-xl border text-left transition-colors ${
                          done
                            ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-300 text-emerald-800 dark:text-emerald-300'
                            : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 hover:border-sky-400'
                        }`}
                      >
                        {item.kramaInggil} / {item.madya}
                      </button>
                    );
                  })}
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setMatchedIds([]);
                setMatchSelectedLeft(null);
                setMatchError(null);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Ulangi
            </button>
          </div>
        ) : mode === 'unggah_ungguh' ? (
          quizFinished ? (
            <div className="text-center py-8 space-y-3">
              <Sparkles className="w-8 h-8 text-amber-500 mx-auto" />
              <h3 className="text-lg font-bold">Simulasi Unggah-ungguh Selesai!</h3>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                Skor Anda: <strong className="font-mono">{quizScore}/{unggahScenarios.length}</strong>
              </p>
              <button
                type="button"
                onClick={() => resetAllActivityStates('unggah_ungguh')}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#0F2544] text-white"
              >
                Coba Lagi
              </button>
            </div>
          ) : (
            (() => {
              const curr = unggahScenarios[quizIndex] || unggahScenarios[0];
              return (
                <div className="space-y-4">
                  <div className="text-xs text-slate-500">
                    Situasi {quizIndex + 1} / {unggahScenarios.length} · Penutur: {curr.penutur} → Mitra: {curr.mitraTutur}
                  </div>
                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                    <div className="text-xs font-semibold text-amber-700 dark:text-amber-400 mb-1">Konteks: {curr.situasi}</div>
                    <div className="text-base font-bold text-slate-900 dark:text-white">{curr.pertanyaan}</div>
                  </div>
                  <div className="space-y-2">
                    {curr.pilihan.map((opt, idx) => {
                      const answered = selectedOpt !== null;
                      const isRight = idx === curr.jawabanBenar;
                      const isPicked = selectedOpt === idx;
                      return (
                        <button
                          key={idx}
                          type="button"
                          disabled={answered}
                          onClick={() => {
                            setSelectedOpt(idx);
                            if (idx === curr.jawabanBenar) setQuizScore((s) => s + 1);
                          }}
                          className={`w-full p-3.5 text-left text-sm rounded-xl border flex items-center justify-between gap-2 ${
                            answered
                              ? isRight
                                ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-400 text-emerald-900 dark:text-emerald-200'
                                : isPicked
                                ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-400 text-rose-900 dark:text-rose-200'
                                : 'opacity-60 border-slate-200 dark:border-slate-800'
                              : 'border-slate-200 dark:border-slate-800 hover:border-sky-400'
                          }`}
                        >
                          <span>{opt}</span>
                          {answered && isRight && <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />}
                          {answered && isPicked && !isRight && <XCircle className="w-4 h-4 text-rose-600 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                  {selectedOpt !== null && (
                    <div className="p-3.5 rounded-xl bg-sky-50 dark:bg-sky-950/30 text-xs text-sky-900 dark:text-sky-200 space-y-2">
                      <div><strong>Penjelasan:</strong> {curr.penjelasan}</div>
                      <button
                        type="button"
                        onClick={() => {
                          if (quizIndex + 1 < unggahScenarios.length) {
                            setQuizIndex((i) => i + 1);
                            setSelectedOpt(null);
                          } else {
                            setQuizFinished(true);
                            recordScore('unggah_ungguh', 'Simulasi Unggah-ungguh Basa', quizScore * 25, unggahScenarios.length * 25);
                          }
                        }}
                        className="px-4 py-1.5 text-xs font-semibold rounded-lg bg-[#0F2544] text-white"
                      >
                        {quizIndex + 1 < unggahScenarios.length ? 'Situasi Berikutnya' : 'Lihat Hasil'}
                      </button>
                    </div>
                  )}
                </div>
              );
            })()
          )
        ) : mode === 'aksara_latihan' ? (
          quizFinished ? (
            <div className="text-center py-8 space-y-3">
              <h3 className="text-lg font-bold">Latihan Aksara Jawa Selesai!</h3>
              <p className="text-sm">Skor: <strong className="font-mono">{quizScore}/{BUILTIN_AKSARA_DRILLS.length}</strong></p>
              <button type="button" onClick={() => resetAllActivityStates('aksara_latihan')} className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#0F2544] text-white">
                Ulangi Latihan
              </button>
            </div>
          ) : (
            (() => {
              const d = BUILTIN_AKSARA_DRILLS[quizIndex];
              return (
                <div className="space-y-4">
                  <div className="text-xs text-slate-500">
                    Soal {quizIndex + 1}/{BUILTIN_AKSARA_DRILLS.length} · Kategori: {d.kategori}
                  </div>
                  <div className="p-6 rounded-xl bg-amber-50/70 dark:bg-amber-950/25 border border-amber-200 dark:border-amber-900/50 text-center">
                    <div className="text-4xl font-javanese text-slate-900 dark:text-amber-200">{d.aksara}</div>
                    <div className="text-xs text-slate-500 mt-2">Pilih alih aksara (transliterasi) Latin yang paling tepat:</div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {d.opsi.map((o, idx) => {
                      const answered = selectedOpt !== null;
                      const isRight = o === d.latin;
                      const isPicked = selectedOpt === idx;
                      return (
                        <button
                          key={o}
                          type="button"
                          disabled={answered}
                          onClick={() => {
                            setSelectedOpt(idx);
                            if (o === d.latin) setQuizScore((s) => s + 1);
                          }}
                          className={`p-3.5 rounded-xl border text-sm font-semibold text-left ${
                            answered
                              ? isRight
                                ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-400'
                                : isPicked
                                ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-400'
                                : 'opacity-60 border-slate-200 dark:border-slate-800'
                              : 'border-slate-200 dark:border-slate-800 hover:border-sky-400'
                          }`}
                        >
                          {o}
                        </button>
                      );
                    })}
                  </div>
                  {selectedOpt !== null && (
                    <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs space-y-2">
                      <div>{d.penjelasan}</div>
                      <button
                        type="button"
                        onClick={() => {
                          if (quizIndex + 1 < BUILTIN_AKSARA_DRILLS.length) {
                            setQuizIndex((i) => i + 1);
                            setSelectedOpt(null);
                          } else {
                            setQuizFinished(true);
                            recordScore('aksara_latihan', 'Latihan Membaca Aksara Jawa', quizScore * 20, BUILTIN_AKSARA_DRILLS.length * 20);
                          }
                        }}
                        className="px-4 py-1.5 text-xs font-semibold rounded-lg bg-[#0F2544] text-white"
                      >
                        Lanjut
                      </button>
                    </div>
                  )}
                </div>
              );
            })()
          )
        ) : mode === 'susun_ukara' ? (
          (() => {
            const item = BUILTIN_SENTENCE_SCRAMBLE[scrambleIdx];
            const remaining = item.tokens.filter((t) => !chosenTokens.includes(t));
            const shuffledRemaining = [...remaining].sort();
            return (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-slate-500">Kalimat {scrambleIdx + 1}/{BUILTIN_SENTENCE_SCRAMBLE.length}</span>
                  <span className="text-xs font-medium text-sky-700 dark:text-sky-400">Arti: "{item.meaning}"</span>
                </div>
                <div className="min-h-[64px] p-4 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 flex flex-wrap gap-2">
                  {chosenTokens.length === 0 ? (
                    <span className="text-xs text-slate-400">Klik potongan kata di bawah untuk menyusun kalimat Krama...</span>
                  ) : (
                    chosenTokens.map((t, i) => (
                      <button
                        key={t + i}
                        type="button"
                        onClick={() => setChosenTokens((prev) => prev.filter((_, idx) => idx !== i))}
                        className="px-3 py-1.5 text-sm font-semibold rounded-lg bg-[#0F2544] text-white"
                      >
                        {t}
                      </button>
                    ))
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  {shuffledRemaining.map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => {
                        setChosenTokens((prev) => [...prev, t]);
                        setScrambleResult('idle');
                      }}
                      className="px-3 py-1.5 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      {t}
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const ok = chosenTokens.join(' ') === item.tokens.join(' ');
                      setScrambleResult(ok ? 'correct' : 'wrong');
                      if (ok) recordScore('susun_ukara', 'Susun Ukara Krama', 100, 100);
                    }}
                    className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#0F2544] text-white"
                  >
                    Periksa Susunan
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setChosenTokens([]);
                      setScrambleResult('idle');
                    }}
                    className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700"
                  >
                    Reset
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setScrambleIdx((i) => (i + 1) % BUILTIN_SENTENCE_SCRAMBLE.length);
                      setChosenTokens([]);
                      setScrambleResult('idle');
                    }}
                    className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700"
                  >
                    Kalimat Lain
                  </button>
                </div>
                {scrambleResult === 'correct' && (
                  <p className="text-xs font-semibold text-emerald-600">Leres! Susunan kalimat Anda sudah tepat.</p>
                )}
                {scrambleResult === 'wrong' && (
                  <p className="text-xs font-semibold text-rose-600">Urutan kata belum tepat. Coba perhatikan struktur Jejer-Wasesa-Lesan.</p>
                )}
              </div>
            );
          })()
        ) : mode === 'crossword' ? (
          <div className="space-y-4">
            <h3 className="text-base font-bold">{BUILTIN_CROSSWORD.title}</h3>
            <div className="space-y-3">
              {BUILTIN_CROSSWORD.clues.map((c) => {
                const val = (cwAnswers[c.id] || '').toUpperCase().trim();
                const ok = val === c.answer;
                return (
                  <div key={c.id} className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
                    <div className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      <span className="font-bold">{c.num}. ({c.dir})</span> {c.clue}
                    </div>
                    <div className="flex items-center gap-3">
                      <input
                        value={cwAnswers[c.id] || ''}
                        onChange={(e) => setCwAnswers((p) => ({ ...p, [c.id]: e.target.value }))}
                        placeholder={`Ketik ${c.answer.length} karakter...`}
                        className="px-3 py-1.5 text-sm font-mono uppercase rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 w-56"
                      />
                      {cwChecked && (
                        <span className={`text-xs font-semibold ${ok ? 'text-emerald-600' : 'text-rose-600'}`}>
                          {ok ? 'Benar' : `Belum tepat (${c.answer.length} huruf)`}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
            <button
              type="button"
              onClick={() => {
                setCwChecked(true);
                const correctCount = BUILTIN_CROSSWORD.clues.filter(
                  (c) => (cwAnswers[c.id] || '').toUpperCase().trim() === c.answer
                ).length;
                recordScore('crossword', BUILTIN_CROSSWORD.title, correctCount * 20, 100);
              }}
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#0F2544] text-white"
            >
              Periksa Jawaban TTS
            </button>
          </div>
        ) : mode === 'word_search' ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-base font-bold">{BUILTIN_WORDSEARCH.title}</h3>
              <span className="text-xs font-mono tabular-nums">
                Ditemukan: {foundWords.length}/{BUILTIN_WORDSEARCH.words.length}
              </span>
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-7 overflow-x-auto">
                <div className="inline-grid grid-cols-10 gap-1 p-3 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                  {BUILTIN_WORDSEARCH.grid.flat().map((ch, idx) => (
                    <div
                      key={idx}
                      className="w-8 h-8 flex items-center justify-center rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-mono font-bold"
                    >
                      {ch}
                    </div>
                  ))}
                </div>
              </div>
              <div className="lg:col-span-5 space-y-3">
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Temukan 8 kata Bahasa Jawa tersembunyi (mendatar/menurun) di kotak sebelah kiri, lalu ketikkan kata yang Anda temukan:
                </p>
                <div className="flex gap-2">
                  <input
                    value={wsInput}
                    onChange={(e) => setWsInput(e.target.value)}
                    placeholder="Ketik kata (misal: POCUNG)..."
                    className="flex-1 px-3 py-2 text-sm uppercase font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const clean = wsInput.trim().toUpperCase();
                      if (BUILTIN_WORDSEARCH.words.includes(clean) && !foundWords.includes(clean)) {
                        const next = [...foundWords, clean];
                        setFoundWords(next);
                        setWsInput('');
                        if (next.length === BUILTIN_WORDSEARCH.words.length) {
                          recordScore('word_search', BUILTIN_WORDSEARCH.title, 100, 100);
                        }
                      } else {
                        onNotify('Kata belum cocok atau sudah ditemukan.', 'error');
                      }
                    }}
                    className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#0F2544] text-white"
                  >
                    Cek Kata
                  </button>
                </div>
                <div className="text-xs space-y-1">
                  <div className="font-semibold">Kata Ditemukan:</div>
                  <div className="text-emerald-700 dark:text-emerald-400 font-mono">
                    {foundWords.length ? foundWords.join(', ') : 'Belum ada'}
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : mode === 'tebak_budaya' ? (
          quizFinished ? (
            <div className="text-center py-8 space-y-3">
              <h3 className="text-lg font-bold">Tebak Gambar Budaya Selesai!</h3>
              <p className="text-sm">Skor: <strong className="font-mono">{quizScore}/{BUILTIN_CULTURE_GUESS.length}</strong></p>
              <button type="button" onClick={() => resetAllActivityStates('tebak_budaya')} className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#0F2544] text-white">
                Main Lagi
              </button>
            </div>
          ) : (
            (() => {
              const g = BUILTIN_CULTURE_GUESS[quizIndex];
              return (
                <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-stretch">
                  <div className="md:col-span-5 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-900 min-h-[220px]">
                    <img
                      src={g.image}
                      alt={g.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="md:col-span-7 flex flex-col justify-between space-y-4">
                    <div className="space-y-2">
                      <div className="text-xs text-slate-500">Budaya {quizIndex + 1}/{BUILTIN_CULTURE_GUESS.length}</div>
                      <h3 className="text-base font-bold">{g.question}</h3>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {g.options.map((opt, idx) => {
                        const answered = selectedOpt !== null;
                        const isRight = idx === g.correctIndex;
                        const isPicked = selectedOpt === idx;
                        return (
                          <button
                            key={opt}
                            type="button"
                            disabled={answered}
                            onClick={() => {
                              setSelectedOpt(idx);
                              if (isRight) setQuizScore((s) => s + 1);
                            }}
                            className={`p-3 rounded-xl border text-sm font-semibold text-left ${
                              answered
                                ? isRight
                                  ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-400'
                                  : isPicked
                                  ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-400'
                                  : 'opacity-60 border-slate-200 dark:border-slate-800'
                                : 'border-slate-200 dark:border-slate-800 hover:border-sky-400'
                            }`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                    {selectedOpt !== null && (
                      <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 text-xs space-y-2">
                        <div>{g.fact}</div>
                        <button
                          type="button"
                          onClick={() => {
                            if (quizIndex + 1 < BUILTIN_CULTURE_GUESS.length) {
                              setQuizIndex((i) => i + 1);
                              setSelectedOpt(null);
                            } else {
                              setQuizFinished(true);
                              recordScore('tebak_budaya', 'Tebak Gambar Budaya Jawa', quizScore * 25, 100);
                            }
                          }}
                          className="px-4 py-1.5 text-xs font-semibold rounded-lg bg-[#0F2544] text-white"
                        >
                          Lanjut
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })()
          )
        ) : mode === 'wheel' ? (
          <div className="flex flex-col items-center justify-center py-6 space-y-5 text-center">
            <div
              style={{ transform: `rotate(${wheelAngle}deg)` }}
              className="w-44 h-44 rounded-full border-8 border-[#0F2544] dark:border-sky-500 bg-gradient-to-br from-amber-100 via-sky-100 to-white dark:from-slate-800 dark:to-slate-900 flex items-center justify-center transition-transform duration-500 ease-out"
            >
              <Dices className="w-10 h-10 text-[#0F2544] dark:text-sky-400" />
            </div>
            <button
              type="button"
              onClick={handleSpinWheel}
              className="px-5 py-2.5 text-sm font-semibold rounded-xl bg-[#0F2544] text-white hover:bg-[#173663]"
            >
              Putar Roda Tantangan Bahasa Jawa
            </button>
            {wheelResult && (
              <div className="max-w-lg p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 text-sm font-medium text-slate-900 dark:text-amber-100">
                {wheelResult}
              </div>
            )}
          </div>
        ) : (
          /* true_false */
          quizFinished ? (
            <div className="text-center py-8 space-y-3">
              <h3 className="text-lg font-bold">Kuis Benar/Salah Selesai!</h3>
              <p className="text-sm">Skor: <strong className="font-mono">{quizScore}/{trueFalseBank.length}</strong></p>
              <button type="button" onClick={() => resetAllActivityStates('true_false')} className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#0F2544] text-white">
                Ulangi
              </button>
            </div>
          ) : (
            (() => {
              const item = trueFalseBank[quizIndex];
              return (
                <div className="space-y-4">
                  <div className="text-xs text-slate-500">Pernyataan {quizIndex + 1}/{trueFalseBank.length}</div>
                  <p className="text-base font-bold">{item.q}</p>
                  <div className="flex gap-3">
                    {[
                      { label: 'Benar', val: true },
                      { label: 'Salah', val: false },
                    ].map((btn, idx) => (
                      <button
                        key={btn.label}
                        type="button"
                        disabled={selectedOpt !== null}
                        onClick={() => {
                          setSelectedOpt(idx);
                          if (btn.val === item.ans) setQuizScore((s) => s + 1);
                        }}
                        className="px-5 py-2.5 text-sm font-semibold rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
                      >
                        {btn.label}
                      </button>
                    ))}
                  </div>
                  {selectedOpt !== null && (
                    <div className="p-3 rounded-xl bg-sky-50 dark:bg-sky-950/30 text-xs space-y-2">
                      <div>{item.exp}</div>
                      <button
                        type="button"
                        onClick={() => {
                          if (quizIndex + 1 < trueFalseBank.length) {
                            setQuizIndex((i) => i + 1);
                            setSelectedOpt(null);
                          } else {
                            setQuizFinished(true);
                            recordScore('true_false', 'Kuis Benar / Salah Bahasa Jawa', quizScore * 25, 100);
                          }
                        }}
                        className="px-4 py-1.5 text-xs font-semibold rounded-lg bg-[#0F2544] text-white"
                      >
                        Lanjut
                      </button>
                    </div>
                  )}
                </div>
              );
            })()
          )
        )}
      </div>
    </div>
  );
};
