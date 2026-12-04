export type UserRole = 'teacher' | 'student';
export type SemesterType = 'Ganjil' | 'Genap';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  nis?: string;
  phone?: string;
  photoURL?: string;
  createdAt?: any;
  updatedAt?: any;
}

export interface ClassRoom {
  id: string;
  name: string;
  gradeLevel: string;
  rombel: string;
  academicYear: string;
  semester: SemesterType;
  schedule?: string;
  description?: string;
  inviteCode: string;
  curriculumType?: string;
  archived: boolean;
  createdAt?: any;
  updatedAt?: any;
}

export interface Enrollment {
  id: string;
  studentUid: string;
  classId: string;
  studentName: string;
  studentEmail?: string;
  nis?: string;
  absenNumber?: number;
  phone?: string;
  status: 'active' | 'inactive';
  inviteCode?: string;
  joinedAt?: any;
  updatedAt?: any;
}

export interface RosterEntry {
  id: string;
  classId: string;
  nis?: string;
  fullName: string;
  absenNumber: number;
  email?: string;
  phone?: string;
  status: 'active' | 'inactive';
  linkedUid?: string;
  createdAt?: any;
  updatedAt?: any;
}

export interface CurriculumUnit {
  id: string;
  classId: string;
  gradeLevel: string;
  phase: string;
  semester: SemesterType;
  bab: string;
  topic: string;
  meetingNumber: number;
  element: string;
  cp: string;
  tp: string;
  atp: string;
  indicator: string;
  kktp: string;
  cintaValues: string[];
  notes?: string;
  createdAt?: any;
  updatedAt?: any;
}

export interface MaterialItem {
  id: string;
  classId: string;
  semester: SemesterType;
  bab: string;
  topic: string;
  meetingNumber: number;
  title: string;
  contentBody: string;
  aksaraJawaText?: string;
  mediaType: 'teks' | 'pdf' | 'dokumen' | 'presentasi' | 'gambar' | 'video' | 'audio' | 'youtube' | 'tautan';
  externalUrl?: string;
  attachmentName?: string;
  attachmentDataUrl?: string;
  starterQuestion?: string;
  reflectionPrompt?: string;
  teacherNotes?: string;
  mandatory: boolean;
  published: boolean;
  publishDate?: string;
  inMediaBank?: boolean;
  createdAt?: any;
  updatedAt?: any;
}

export interface MaterialRead {
  id: string;
  studentUid: string;
  classId: string;
  materialId: string;
  reflectionNote?: string;
  readAt?: any;
}

export type InteractiveActivityType =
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

export interface InteractiveMediaItem {
  id: string;
  classId: string;
  title: string;
  activityType: InteractiveActivityType;
  topic: string;
  difficulty: 'Mudah' | 'Sedang' | 'Sulit';
  hint?: string;
  items: any[];
  published: boolean;
  createdAt?: any;
}

export interface InteractiveScore {
  id: string;
  studentUid: string;
  studentName?: string;
  classId?: string;
  activityId: string;
  activityTitle?: string;
  score: number;
  maxScore: number;
  difficulty?: string;
  completedAt?: any;
}

export interface AssignmentObjectiveQ {
  id: string;
  prompt: string;
  options: string[];
  correctIndex: number;
}

export interface RubricCriterion {
  name: string;
  maxPoints: number;
  description: string;
}

export interface AssignmentItem {
  id: string;
  classId: string;
  title: string;
  instructions: string;
  topic: string;
  tpCode?: string;
  assignmentType?: string;
  submissionMode: 'text' | 'file' | 'link' | 'objective' | 'group';
  objectiveQuestions?: AssignmentObjectiveQ[];
  rubricCriteria?: RubricCriterion[];
  weight: number;
  maxScore: number;
  startDate: string;
  dueDate: string;
  allowLate: boolean;
  latePenaltyPercent?: number;
  attachmentName?: string;
  attachmentUrl?: string;
  published: boolean;
  createdAt?: any;
  updatedAt?: any;
}

export interface SubmissionItem {
  id: string;
  assignmentId: string;
  classId: string;
  studentUid: string;
  studentName: string;
  textAnswer?: string;
  linkUrl?: string;
  fileName?: string;
  fileDataUrl?: string;
  groupMembers?: string;
  objectiveAnswers?: number[];
  status: 'terkumpul' | 'terlambat' | 'perlu_revisi' | 'dinilai';
  score?: number;
  rubricScores?: Record<string, number>;
  teacherFeedback?: string;
  submittedAt?: any;
  gradedAt?: any;
}

export type QuestionType = 'pg' | 'pg_kompleks' | 'benar_salah' | 'menjodohkan' | 'isian' | 'esai';
export type CognitiveLevel = 'LOTS' | 'MOTS' | 'HOTS';

export interface QuestionItem {
  id: string;
  topic: string;
  gradeLevel: string;
  semester: SemesterType;
  element: string;
  indicator: string;
  cognitiveLevel: CognitiveLevel;
  difficulty: 'Mudah' | 'Sedang' | 'Sulit';
  questionType: QuestionType;
  stimulus?: string;
  aksaraText?: string;
  mediaUrl?: string;
  prompt: string;
  options?: string[];
  correctAnswer: string;
  explanation?: string;
  points: number;
  createdAt?: any;
}

export interface QuizItem {
  id: string;
  classId: string;
  title: string;
  description?: string;
  quizType: 'kuis' | 'uts' | 'uas' | 'latihan';
  topic: string;
  durationMinutes: number;
  startDate: string;
  endDate: string;
  maxAttempts: number;
  shuffleQuestions: boolean;
  shuffleOptions?: boolean;
  kktp: number;
  questions: QuestionItem[];
  published: boolean;
  createdAt?: any;
}

export interface QuizAttempt {
  id: string;
  quizId: string;
  classId: string;
  studentUid: string;
  studentName: string;
  answers: Record<string, string>;
  objectiveScore: number;
  essayScore: number;
  totalScore: number;
  maxScore: number;
  passedKktp: boolean;
  status: 'submitted' | 'graded';
  teacherFeedback?: string;
  submittedAt?: any;
  gradedAt?: any;
}

export interface AttendanceSession {
  id: string;
  classId: string;
  meetingNumber: number;
  topic: string;
  date: string;
  token: string;
  qrSecret: string;
  expiresAtMs: number;
  status: 'open' | 'closed';
  createdAt?: any;
}

export type AttendanceStatus = 'Hadir' | 'Izin' | 'Sakit' | 'Alpa' | 'Terlambat';

export interface AttendanceRecord {
  id: string;
  sessionId: string;
  classId: string;
  studentUid: string;
  studentName: string;
  date: string;
  status: AttendanceStatus;
  method: 'token' | 'qr' | 'manual';
  tokenUsed?: string;
  note?: string;
  recordedAt?: any;
}

export interface GradeRecord {
  id: string;
  classId: string;
  studentUid: string;
  studentName: string;
  semester: SemesterType;
  topic: string;
  tpCode?: string;
  category: 'Pengetahuan' | 'Keterampilan' | 'Praktik' | 'Proyek' | 'Tugas' | 'Kuis' | 'Ujian' | 'Observasi';
  title: string;
  score: number;
  weight: number;
  kktp: number;
  rubricSkills?: {
    menyimak?: number;
    berbicara?: number;
    membaca?: number;
    menulis?: number;
    aksaraJawa?: number;
    unggahUngguh?: number;
    pelafalan?: number;
    strukturTeks?: number;
  };
  achievementDesc?: string;
  followUpNote?: string;
  published: boolean;
  updatedAt?: any;
}

export interface RemedialRecord {
  id: string;
  classId: string;
  studentUid: string;
  studentName: string;
  tpCode?: string;
  topic: string;
  programType: 'Remedial' | 'Pengayaan';
  initialScore: number;
  activityTitle: string;
  materialNote?: string;
  followUpScore?: number;
  achieved: boolean;
  notes?: string;
  updatedAt?: any;
}

export interface AnnouncementItem {
  id: string;
  classId: string;
  title: string;
  content: string;
  category: 'Pengumuman' | 'Materi' | 'Tugas' | 'Ujian' | 'Nilai';
  pinned: boolean;
  createdAt?: any;
}

export interface DiscussionMessage {
  id: string;
  classId: string;
  materialId?: string;
  senderUid: string;
  senderName: string;
  senderRole: UserRole;
  content: string;
  createdAt?: any;
}

export interface PrivateMessage {
  id: string;
  classId: string;
  studentUid: string;
  senderUid: string;
  senderName: string;
  senderRole: UserRole;
  content: string;
  createdAt?: any;
}

export interface TeachingJournal {
  id: string;
  classId: string;
  meetingNumber: number;
  date: string;
  semester: SemesterType;
  academicYear: string;
  topic: string;
  docType: 'Jurnal Mengajar' | 'Modul Ajar' | 'Kisi-Kisi' | 'LKPD' | 'Instrumen Asesmen' | 'Rubrik';
  title: string;
  activities: string;
  reflection: string;
  followUp: string;
  createdAt?: any;
  updatedAt?: any;
}

export interface CalendarEvent {
  id: string;
  classId: string;
  title: string;
  eventType: 'Mengajar' | 'Presensi' | 'Tugas' | 'Ujian' | 'Materi' | 'Agenda';
  date: string;
  startTime?: string;
  endTime?: string;
  description?: string;
  createdAt?: any;
}

export const DEFAULT_JAVANESE_TOPICS = [
  'Aksara Jawa',
  'Unggah-ungguh Basa',
  'Kawruh Basa',
  'Paramasastra',
  'Tembang Jawa',
  'Geguritan',
  'Cerkak',
  'Paribasan, Bebasan, dan Saloka',
  'Crita Rakyat dan Wayang',
  'Pranatacara',
  'Pidato / Sesorah',
  'Panyandra',
  'Pawarta',
  'Aksara lan Sastra',
  'Seni, Tradisi, Adat, dan Budaya Jawa',
  'Kejogjakartaan',
];

export const LEARNING_ELEMENTS = [
  'Menyimak (Nyemak)',
  'Membaca & Memirsa (Maca)',
  'Berbicara & Mempresentasikan (Micara)',
  'Menulis (Nulis)',
];

export const CINTA_CURRICULUM_VALUES = [
  'Cinta Ilmu',
  'Cinta Diri dan Sesama Manusia',
  'Cinta Tanah Air',
  'Cinta Budaya dan Kearifan Lokal',
  'Cinta Tuhan Yang Maha Esa',
];
