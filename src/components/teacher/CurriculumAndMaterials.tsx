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
  CurriculumUnit,
  MaterialItem,
  SemesterType,
  DEFAULT_JAVANESE_TOPICS,
  LEARNING_ELEMENTS,
  CINTA_CURRICULUM_VALUES,
} from '../../types/lms';
import { AksaraStudio } from '../AksaraStudio';
import {
  Plus,
  BookOpen,
  Trash2,
  Edit3,
  Copy,
  Library,
  Youtube,
  FileUp,
  CheckCircle2,
  X,
} from 'lucide-react';

interface CurriculumAndMaterialsProps {
  classes: ClassRoom[];
  selectedClassId: string;
  onSelectClass: (id: string) => void;
  curriculumUnits: CurriculumUnit[];
  materials: MaterialItem[];
  onNotify: (msg: string, type?: 'success' | 'error') => void;
}

export const CurriculumAndMaterials: React.FC<CurriculumAndMaterialsProps> = ({
  classes,
  selectedClassId,
  onSelectClass,
  curriculumUnits,
  materials,
  onNotify,
}) => {
  const [tab, setTab] = useState<'materials' | 'curriculum' | 'bank'>('materials');
  const [customTopics, setCustomTopics] = useState<string[]>(DEFAULT_JAVANESE_TOPICS);
  const [newTopicInput, setNewTopicInput] = useState('');
  const [topicFilter, setTopicFilter] = useState('ALL');
  const [semesterFilter, setSemesterFilter] = useState<'ALL' | SemesterType>('ALL');

  // Curriculum Modal State
  const [showCurrModal, setShowCurrModal] = useState(false);
  const [editingCurr, setEditingCurr] = useState<CurriculumUnit | null>(null);
  const [cGrade, setCGrade] = useState('X');
  const [cPhase, setCPhase] = useState('Fase E');
  const [cSemester, setCSemester] = useState<SemesterType>('Ganjil');
  const [cBab, setCBab] = useState('Bab 1');
  const [cTopic, setCTopic] = useState(DEFAULT_JAVANESE_TOPICS[0]);
  const [cMeeting, setCMeeting] = useState(1);
  const [cElement, setCElement] = useState(LEARNING_ELEMENTS[0]);
  const [cCp, setCCp] = useState('');
  const [cTp, setCTp] = useState('');
  const [cAtp, setCAtp] = useState('');
  const [cIndicator, setCIndicator] = useState('');
  const [cKktp, setCKktp] = useState('Minimal skor 75 dan mampu menerapkan konteks unggah-ungguh dengan tepat.');
  const [cCinta, setCCinta] = useState<string[]>(['Cinta Ilmu', 'Cinta Tanah Air']);
  const [cNotes, setCNotes] = useState('');

  // Material Modal State
  const [showMatModal, setShowMatModal] = useState(false);
  const [editingMat, setEditingMat] = useState<MaterialItem | null>(null);
  const [mSemester, setMSemester] = useState<SemesterType>('Ganjil');
  const [mBab, setMBab] = useState('Bab 1');
  const [mTopic, setMTopic] = useState(DEFAULT_JAVANESE_TOPICS[0]);
  const [mMeeting, setMMeeting] = useState(1);
  const [mTitle, setMTitle] = useState('');
  const [mBody, setMBody] = useState('');
  const [mAksara, setMAksara] = useState('');
  const [mMediaType, setMMediaType] = useState<MaterialItem['mediaType']>('teks');
  const [mExternalUrl, setMExternalUrl] = useState('');
  const [mAttachName, setMAttachName] = useState('');
  const [mAttachData, setMAttachData] = useState('');
  const [mStarter, setMStarter] = useState('');
  const [mReflection, setMReflection] = useState('');
  const [mTeacherNote, setMTeacherNote] = useState('');
  const [mMandatory, setMMandatory] = useState(true);
  const [mPublished, setMPublished] = useState(true);
  const [mPublishDate, setMPublishDate] = useState(new Date().toISOString().slice(0, 10));
  const [mInBank, setMInBank] = useState(true);
  const [saving, setSaving] = useState(false);

  // Copy from Media Bank target class
  const [bankTargetClassId, setBankTargetClassId] = useState(selectedClassId);

  const activeClass = useMemo(
    () => classes.find((c) => c.id === selectedClassId) || classes[0] || null,
    [classes, selectedClassId]
  );

  const classCurriculum = useMemo(
    () =>
      curriculumUnits
        .filter((u) => !activeClass || u.classId === activeClass.id)
        .filter((u) => (topicFilter === 'ALL' ? true : u.topic === topicFilter))
        .filter((u) => (semesterFilter === 'ALL' ? true : u.semester === semesterFilter))
        .sort((a, b) => a.meetingNumber - b.meetingNumber),
    [curriculumUnits, activeClass, topicFilter, semesterFilter]
  );

  const classMaterials = useMemo(
    () =>
      materials
        .filter((m) => !activeClass || m.classId === activeClass.id)
        .filter((m) => (topicFilter === 'ALL' ? true : m.topic === topicFilter))
        .filter((m) => (semesterFilter === 'ALL' ? true : m.semester === semesterFilter))
        .sort((a, b) => a.meetingNumber - b.meetingNumber),
    [materials, activeClass, topicFilter, semesterFilter]
  );

  const mediaBankItems = useMemo(
    () => materials.filter((m) => m.inMediaBank),
    [materials]
  );

  const handleAddCustomTopic = () => {
    const t = newTopicInput.trim();
    if (!t) return;
    if (!customTopics.includes(t)) {
      setCustomTopics((prev) => [...prev, t]);
      onNotify(`Topik "${t}" ditambahkan ke daftar topik Anda.`, 'success');
    }
    setNewTopicInput('');
  };

  const openCurrForm = (u?: CurriculumUnit) => {
    if (u) {
      setEditingCurr(u);
      setCGrade(u.gradeLevel);
      setCPhase(u.phase);
      setCSemester(u.semester);
      setCBab(u.bab);
      setCTopic(u.topic);
      setCMeeting(u.meetingNumber);
      setCElement(u.element);
      setCCp(u.cp);
      setCTp(u.tp);
      setCAtp(u.atp);
      setCIndicator(u.indicator);
      setCKktp(u.kktp);
      setCCinta(u.cintaValues || []);
      setCNotes(u.notes || '');
    } else {
      setEditingCurr(null);
      setCGrade(activeClass?.gradeLevel || 'X');
      setCPhase('Fase E');
      setCSemester(activeClass?.semester || 'Ganjil');
      setCBab('Bab 1');
      setCTopic(customTopics[0]);
      setCMeeting(classCurriculum.length + 1);
      setCElement(LEARNING_ELEMENTS[0]);
      setCCp('');
      setCTp('');
      setCAtp('');
      setCIndicator('');
      setCKktp('Skor minimal 75 dan ketepatan konteks komunikasi Jawa.');
      setCCinta(['Cinta Ilmu', 'Cinta Budaya dan Kearifan Lokal']);
      setCNotes('');
    }
    setShowCurrModal(true);
  };

  const handleSaveCurr = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeClass) return;
    setSaving(true);
    try {
      const payload = {
        classId: activeClass.id,
        gradeLevel: cGrade,
        phase: cPhase,
        semester: cSemester,
        bab: cBab,
        topic: cTopic,
        meetingNumber: Number(cMeeting) || 1,
        element: cElement,
        cp: cCp.trim(),
        tp: cTp.trim(),
        atp: cAtp.trim(),
        indicator: cIndicator.trim(),
        kktp: cKktp.trim(),
        cintaValues: cCinta,
        notes: cNotes.trim(),
        updatedAt: serverTimestamp(),
      };
      if (editingCurr) {
        await updateDoc(doc(db, 'classes', activeClass.id, 'curriculumUnits', editingCurr.id), payload);
        onNotify('Perangkat CP/TP/ATP diperbarui.', 'success');
      } else {
        await addDoc(collection(db, 'classes', activeClass.id, 'curriculumUnits'), {
          ...payload,
          createdAt: serverTimestamp(),
        });
        onNotify('Perangkat CP/TP/ATP ditambahkan.', 'success');
      }
      setShowCurrModal(false);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `classes/${activeClass.id}/curriculumUnits`);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteCurr = async (u: CurriculumUnit) => {
    try {
      await deleteDoc(doc(db, 'classes', u.classId, 'curriculumUnits', u.id));
      onNotify('Unit kurikulum dihapus.', 'success');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `classes/${u.classId}/curriculumUnits/${u.id}`);
    }
  };

  const openMatForm = (m?: MaterialItem) => {
    if (m) {
      setEditingMat(m);
      setMSemester(m.semester);
      setMBab(m.bab);
      setMTopic(m.topic);
      setMMeeting(m.meetingNumber);
      setMTitle(m.title);
      setMBody(m.contentBody);
      setMAksara(m.aksaraJawaText || '');
      setMMediaType(m.mediaType);
      setMExternalUrl(m.externalUrl || '');
      setMAttachName(m.attachmentName || '');
      setMAttachData(m.attachmentDataUrl || '');
      setMStarter(m.starterQuestion || '');
      setMReflection(m.reflectionPrompt || '');
      setMTeacherNote(m.teacherNotes || '');
      setMMandatory(m.mandatory);
      setMPublished(m.published);
      setMPublishDate(m.publishDate || new Date().toISOString().slice(0, 10));
      setMInBank(Boolean(m.inMediaBank));
    } else {
      setEditingMat(null);
      setMSemester(activeClass?.semester || 'Ganjil');
      setMBab('Bab 1');
      setMTopic(customTopics[0]);
      setMMeeting(classMaterials.length + 1);
      setMTitle('');
      setMBody('');
      setMAksara('');
      setMMediaType('teks');
      setMExternalUrl('');
      setMAttachName('');
      setMAttachData('');
      setMStarter('');
      setMReflection('');
      setMTeacherNote('');
      setMMandatory(true);
      setMPublished(true);
      setMPublishDate(new Date().toISOString().slice(0, 10));
      setMInBank(true);
    }
    setShowMatModal(true);
  };

  const handleMaterialFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 420 * 1024) {
      onNotify('Ukuran berkas lampiran maksimal 420 KB untuk penyimpanan langsung. Untuk berkas besar, gunakan tautan eksternal/Drive/YouTube.', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setMAttachName(file.name);
      setMAttachData(String(reader.result || ''));
    };
    reader.readAsDataURL(file);
  };

  const handleSaveMaterial = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeClass || !mTitle.trim()) return;
    setSaving(true);
    try {
      const payload = {
        classId: activeClass.id,
        semester: mSemester,
        bab: mBab.trim(),
        topic: mTopic.trim(),
        meetingNumber: Number(mMeeting) || 1,
        title: mTitle.trim(),
        contentBody: mBody,
        aksaraJawaText: mAksara,
        mediaType: mMediaType,
        externalUrl: mExternalUrl.trim(),
        attachmentName: mAttachName,
        attachmentDataUrl: mAttachData,
        starterQuestion: mStarter.trim(),
        reflectionPrompt: mReflection.trim(),
        teacherNotes: mTeacherNote.trim(),
        mandatory: mMandatory,
        published: mPublished,
        publishDate: mPublishDate,
        inMediaBank: mInBank,
        updatedAt: serverTimestamp(),
      };
      if (editingMat) {
        await updateDoc(doc(db, 'classes', activeClass.id, 'materials', editingMat.id), payload);
        onNotify('Materi pembelajaran diperbarui.', 'success');
      } else {
        await addDoc(collection(db, 'classes', activeClass.id, 'materials'), {
          ...payload,
          createdAt: serverTimestamp(),
        });
        onNotify('Materi pembelajaran berhasil disimpan.', 'success');
      }
      setShowMatModal(false);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `classes/${activeClass.id}/materials`);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteMaterial = async (m: MaterialItem) => {
    try {
      await deleteDoc(doc(db, 'classes', m.classId, 'materials', m.id));
      onNotify('Materi dihapus.', 'success');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `classes/${m.classId}/materials/${m.id}`);
    }
  };

  const handleCloneFromBank = async (source: MaterialItem) => {
    const targetId = bankTargetClassId || activeClass?.id;
    if (!targetId) {
      onNotify('Pilih kelas tujuan terlebih dahulu.', 'error');
      return;
    }
    try {
      await addDoc(collection(db, 'classes', targetId, 'materials'), {
        classId: targetId,
        semester: source.semester,
        bab: source.bab,
        topic: source.topic,
        meetingNumber: source.meetingNumber,
        title: source.title,
        contentBody: source.contentBody,
        aksaraJawaText: source.aksaraJawaText || '',
        mediaType: source.mediaType,
        externalUrl: source.externalUrl || '',
        attachmentName: source.attachmentName || '',
        attachmentDataUrl: source.attachmentDataUrl || '',
        starterQuestion: source.starterQuestion || '',
        reflectionPrompt: source.reflectionPrompt || '',
        teacherNotes: source.teacherNotes || '',
        mandatory: source.mandatory,
        published: true,
        publishDate: new Date().toISOString().slice(0, 10),
        inMediaBank: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      onNotify(`Materi "${source.title}" disalin ke kelas tujuan tanpa unggah ulang.`, 'success');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `classes/${targetId}/materials`);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            Kurikulum, Materi & Bank Media Ajar
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Atur CP, TP, ATP, Kurikulum Berbasis Cinta, materi multimedia, Aksara Jawa Unicode, dan gunakan ulang dari Bank Media.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-lg">
          {[
            { id: 'materials', label: 'Materi Kelas' },
            { id: 'curriculum', label: 'CP, TP & ATP' },
            { id: 'bank', label: `Bank Media (${mediaBankItems.length})` },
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

      {/* Filter Bar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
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
          <select
            value={semesterFilter}
            onChange={(e) => setSemesterFilter(e.target.value as any)}
            className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
          >
            <option value="ALL">Semua Semester</option>
            <option value="Ganjil">Semester Ganjil</option>
            <option value="Genap">Semester Genap</option>
          </select>
          <select
            value={topicFilter}
            onChange={(e) => setTopicFilter(e.target.value)}
            className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 max-w-xs"
          >
            <option value="ALL">Semua Topik Bahasa Jawa</option>
            {customTopics.map((tp) => (
              <option key={tp} value={tp}>
                {tp}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5">
            <input
              type="text"
              value={newTopicInput}
              onChange={(e) => setNewTopicInput(e.target.value)}
              placeholder="Tambah topik baru..."
              className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 w-40"
            />
            <button
              type="button"
              onClick={handleAddCustomTopic}
              className="px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              + Topik
            </button>
          </div>

          {tab === 'materials' && activeClass && (
            <button
              type="button"
              onClick={() => openMatForm()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#0F2544] hover:bg-[#173663] dark:bg-sky-600 text-white rounded-lg whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              Buat Materi
            </button>
          )}
          {tab === 'curriculum' && activeClass && (
            <button
              type="button"
              onClick={() => openCurrForm()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#0F2544] hover:bg-[#173663] dark:bg-sky-600 text-white rounded-lg whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              Tambah CP / TP / ATP
            </button>
          )}
        </div>
      </div>

      {/* Materials Tab */}
      {tab === 'materials' && (
        <div className="space-y-3">
          {classMaterials.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center space-y-2">
              <BookOpen className="w-8 h-8 text-slate-400 mx-auto" />
              <p className="text-sm text-slate-600 dark:text-slate-300">
                Belum ada materi untuk filter ini. Buat materi baru atau salin dari Bank Media Ajar.
              </p>
            </div>
          ) : (
            classMaterials.map((m) => (
              <div
                key={m.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-2">
                      <span>Pertemuan {m.meetingNumber}</span>
                      <span>·</span>
                      <span>{m.bab}</span>
                      <span>·</span>
                      <span>{m.topic}</span>
                      <span>·</span>
                      <span>{m.semester}</span>
                      <span>·</span>
                      <span className={m.published ? 'text-emerald-600 dark:text-emerald-400 font-medium' : 'text-amber-600 font-medium'}>
                        {m.published ? 'Terpublikasi' : 'Draf / Terjadwal'}
                      </span>
                      {m.mandatory && (
                        <>
                          <span>·</span>
                          <span className="text-[#0F2544] dark:text-sky-400 font-medium">Wajib</span>
                        </>
                      )}
                    </div>
                    <h3 className="text-base font-bold text-slate-900 dark:text-white">{m.title}</h3>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openMatForm(m)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      Ubah
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteMaterial(m)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs text-rose-600 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Hapus
                    </button>
                  </div>
                </div>

                {m.contentBody && (
                  <p className="text-sm text-slate-700 dark:text-slate-300 whitespace-pre-wrap leading-relaxed">
                    {m.contentBody}
                  </p>
                )}

                {m.aksaraJawaText && (
                  <div className="p-3.5 rounded-lg bg-amber-50/70 dark:bg-amber-950/25 border border-amber-200/70 dark:border-amber-900/50 font-javanese text-xl text-slate-900 dark:text-amber-200">
                    {m.aksaraJawaText}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 dark:text-slate-400 pt-1">
                  {m.externalUrl && (
                    <a
                      href={m.externalUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-sky-700 dark:text-sky-400 hover:underline"
                    >
                      <Youtube className="w-3.5 h-3.5" />
                      Buka Tautan Media ({m.mediaType})
                    </a>
                  )}
                  {m.attachmentName && m.attachmentDataUrl && (
                    <a
                      href={m.attachmentDataUrl}
                      download={m.attachmentName}
                      className="inline-flex items-center gap-1 text-[#0F2544] dark:text-sky-400 hover:underline"
                    >
                      <FileUp className="w-3.5 h-3.5" />
                      Unduh Lampiran: {m.attachmentName}
                    </a>
                  )}
                  {m.starterQuestion && <span>Pemantik: {m.starterQuestion}</span>}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Curriculum Tab */}
      {tab === 'curriculum' && (
        <div className="space-y-3">
          {classCurriculum.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center space-y-2">
              <p className="text-sm text-slate-600 dark:text-slate-300">
                Belum ada perangkat CP, TP, dan ATP untuk kelas ini.
              </p>
            </div>
          ) : (
            classCurriculum.map((u) => (
              <div
                key={u.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="text-xs text-slate-500 flex flex-wrap gap-2">
                      <span>Kelas {u.gradeLevel} ({u.phase})</span>
                      <span>·</span>
                      <span>Semester {u.semester}</span>
                      <span>·</span>
                      <span>{u.bab} · Pertemuan {u.meetingNumber}</span>
                      <span>·</span>
                      <span>{u.element}</span>
                    </div>
                    <h3 className="text-base font-bold text-slate-900 dark:text-white mt-0.5">{u.topic}</h3>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openCurrForm(u)}
                      className="px-2.5 py-1 text-xs rounded-lg border border-slate-200 dark:border-slate-700"
                    >
                      Ubah
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteCurr(u)}
                      className="px-2.5 py-1 text-xs text-rose-600 rounded-lg border border-slate-200 dark:border-slate-700"
                    >
                      Hapus
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                  <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800">
                    <div className="font-semibold text-slate-700 dark:text-slate-200 mb-1">Capaian Pembelajaran (CP)</div>
                    <div className="text-slate-600 dark:text-slate-400 whitespace-pre-wrap">{u.cp || '-'}</div>
                  </div>
                  <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800">
                    <div className="font-semibold text-slate-700 dark:text-slate-200 mb-1">Tujuan Pembelajaran (TP)</div>
                    <div className="text-slate-600 dark:text-slate-400 whitespace-pre-wrap">{u.tp}</div>
                  </div>
                  <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800">
                    <div className="font-semibold text-slate-700 dark:text-slate-200 mb-1">Alur Tujuan Pembelajaran (ATP) & Indikator</div>
                    <div className="text-slate-600 dark:text-slate-400 whitespace-pre-wrap">{u.atp} {u.indicator ? `\nIndikator: ${u.indicator}` : ''}</div>
                  </div>
                  <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800">
                    <div className="font-semibold text-slate-700 dark:text-slate-200 mb-1">KKTP & Insersi Kurikulum Berbasis Cinta</div>
                    <div className="text-slate-600 dark:text-slate-400">{u.kktp}</div>
                    {u.cintaValues?.length > 0 && (
                      <div className="mt-1.5 text-amber-700 dark:text-amber-400 font-medium">
                        Nilai Cinta: {u.cintaValues.join(' · ')}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Bank Media Tab */}
      {tab === 'bank' && (
        <div className="space-y-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200">
              <Library className="w-4 h-4 text-[#0F2544] dark:text-sky-400" />
              <span>Salin materi dari Bank Media langsung ke kelas tujuan tanpa mengunggah ulang:</span>
            </div>
            <select
              value={bankTargetClassId}
              onChange={(e) => setBankTargetClassId(e.target.value)}
              className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            >
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  Kelas Tujuan: {c.name} ({c.rombel})
                </option>
              ))}
            </select>
          </div>

          {mediaBankItems.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center text-sm text-slate-500">
              Centang opsi "Simpan ke Bank Media Ajar" saat membuat materi agar dapat digunakan kembali lintas kelas.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {mediaBankItems.map((item) => (
                <div
                  key={item.id}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col justify-between space-y-3"
                >
                  <div>
                    <div className="text-xs text-slate-500">
                      {item.topic} · {item.mediaType.toUpperCase()} · {item.bab}
                    </div>
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">{item.title}</h4>
                    <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 mt-1">
                      {item.contentBody}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCloneFromBank(item)}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-[#0F2544] text-white hover:bg-[#173663]"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    Salin ke Kelas Terpilih
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Modal CP/TP/ATP */}
      {showCurrModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={handleSaveCurr}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-2xl w-full p-6 space-y-4 my-8 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold">
                {editingCurr ? 'Ubah Perangkat Kurikulum' : 'Tambah Perangkat CP / TP / ATP'}
              </h3>
              <button type="button" onClick={() => setShowCurrModal(false)}>
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">Jenjang</label>
                <input value={cGrade} onChange={(e) => setCGrade(e.target.value)} className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Fase</label>
                <input value={cPhase} onChange={(e) => setCPhase(e.target.value)} className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Semester</label>
                <select value={cSemester} onChange={(e) => setCSemester(e.target.value as SemesterType)} className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950">
                  <option value="Ganjil">Ganjil</option>
                  <option value="Genap">Genap</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Pertemuan Ke</label>
                <input type="number" min={1} value={cMeeting} onChange={(e) => setCMeeting(Number(e.target.value))} className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">Bab</label>
                <input value={cBab} onChange={(e) => setCBab(e.target.value)} className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Topik Bahasa Jawa</label>
                <select value={cTopic} onChange={(e) => setCTopic(e.target.value)} className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950">
                  {customTopics.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Elemen Pembelajaran</label>
                <select value={cElement} onChange={(e) => setCElement(e.target.value)} className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950">
                  {LEARNING_ELEMENTS.map((el) => <option key={el} value={el}>{el}</option>)}
                </select>
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium mb-1">Capaian Pembelajaran (CP)</label>
                <textarea rows={2} value={cCp} onChange={(e) => setCCp(e.target.value)} className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Tujuan Pembelajaran (TP)</label>
                <textarea rows={2} required value={cTp} onChange={(e) => setCTp(e.target.value)} className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Alur Tujuan Pembelajaran (ATP) & Indikator</label>
                <textarea rows={2} value={cAtp} onChange={(e) => setCAtp(e.target.value)} className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Kriteria Ketercapaian Tujuan Pembelajaran (KKTP)</label>
                <input value={cKktp} onChange={(e) => setCKktp(e.target.value)} className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1.5">Insersi Kurikulum Berbasis Cinta</label>
                <div className="flex flex-wrap gap-2">
                  {CINTA_CURRICULUM_VALUES.map((val) => {
                    const active = cCinta.includes(val);
                    return (
                      <button
                        key={val}
                        type="button"
                        onClick={() =>
                          setCCinta((prev) =>
                            active ? prev.filter((x) => x !== val) : [...prev, val]
                          )
                        }
                        className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs rounded-lg border transition-colors ${
                          active
                            ? 'bg-amber-100 dark:bg-amber-950/60 border-amber-400 text-amber-900 dark:text-amber-200 font-medium'
                            : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {active && <CheckCircle2 className="w-3 h-3" />}
                        {val}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowCurrModal(false)} className="px-4 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700">Batal</button>
              <button type="submit" disabled={saving} className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#0F2544] text-white">
                {saving ? 'Menyimpan...' : 'Simpan Perangkat'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Materi */}
      {showMatModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={handleSaveMaterial}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-3xl w-full p-6 space-y-4 my-8 max-h-[92vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold">
                {editingMat ? 'Ubah Materi Pembelajaran' : 'Buat Materi & Media Bahasa Jawa'}
              </h3>
              <button type="button" onClick={() => setShowMatModal(false)}>
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">Semester</label>
                <select value={mSemester} onChange={(e) => setMSemester(e.target.value as SemesterType)} className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950">
                  <option value="Ganjil">Ganjil</option>
                  <option value="Genap">Genap</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Bab</label>
                <input value={mBab} onChange={(e) => setMBab(e.target.value)} className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Pertemuan</label>
                <input type="number" min={1} value={mMeeting} onChange={(e) => setMMeeting(Number(e.target.value))} className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Jenis Media</label>
                <select value={mMediaType} onChange={(e) => setMMediaType(e.target.value as any)} className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950">
                  <option value="teks">Teks Terpadu</option>
                  <option value="pdf">PDF</option>
                  <option value="dokumen">Word / Dokumen</option>
                  <option value="presentasi">PowerPoint / Slide</option>
                  <option value="gambar">Gambar</option>
                  <option value="audio">Audio</option>
                  <option value="video">Video</option>
                  <option value="youtube">YouTube</option>
                  <option value="tautan">Tautan Eksternal</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">Topik Bahasa Jawa</label>
                <select value={mTopic} onChange={(e) => setMTopic(e.target.value)} className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950">
                  {customTopics.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Judul Materi</label>
                <input required value={mTitle} onChange={(e) => setMTitle(e.target.value)} placeholder="Contoh: Sandhangan Panyigeg Wanda" className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">Isi Materi / Penjelasan</label>
              <textarea rows={4} value={mBody} onChange={(e) => setMBody(e.target.value)} placeholder="Tulis penjelasan materi, tabel kosakata, atau ringkasan pelajaran..." className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
            </div>

            <AksaraStudio value={mAksara} onChange={setMAksara} compact label="Sisipan Aksara Jawa (Unicode)" />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">Tautan Eksternal / YouTube</label>
                <input value={mExternalUrl} onChange={(e) => setMExternalUrl(e.target.value)} placeholder="https://youtube.com/..." className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Unggah Berkas (PDF/Word/PPT/Excel/Gambar/Audio ≤ 420KB)</label>
                <input type="file" onChange={handleMaterialFileChange} className="w-full text-xs text-slate-600 dark:text-slate-300 file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-slate-100 dark:file:bg-slate-800 file:text-xs file:font-medium" />
                {mAttachName && <span className="text-[11px] text-emerald-600 mt-1 block">Terlampir: {mAttachName}</span>}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">Pertanyaan Pemantik</label>
                <input value={mStarter} onChange={(e) => setMStarter(e.target.value)} className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Panduan Refleksi Murid</label>
                <input value={mReflection} onChange={(e) => setMReflection(e.target.value)} className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Catatan Guru</label>
                <input value={mTeacherNote} onChange={(e) => setMTeacherNote(e.target.value)} className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-5 pt-1 text-xs">
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={mMandatory} onChange={(e) => setMMandatory(e.target.checked)} />
                Materi Wajib Dipelajari
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={mPublished} onChange={(e) => setMPublished(e.target.checked)} />
                Publikasikan ke Murid
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={mInBank} onChange={(e) => setMInBank(e.target.checked)} />
                Simpan ke Bank Media Ajar
              </label>
              <div className="flex items-center gap-2">
                <span>Tanggal Publikasi:</span>
                <input type="date" value={mPublishDate} onChange={(e) => setMPublishDate(e.target.value)} className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowMatModal(false)} className="px-4 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700">Batal</button>
              <button type="submit" disabled={saving} className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#0F2544] text-white">
                {saving ? 'Menyimpan...' : 'Simpan Materi'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
