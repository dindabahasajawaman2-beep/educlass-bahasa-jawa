import { useState, useEffect } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import {
  auth,
  db,
  TEACHER_ADMIN_EMAIL,
  testFirestoreConnection,
  handleFirestoreError,
  OperationType,
} from './lib/firebase';
import { UserProfile } from './types/lms';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthGate } from './components/AuthGate';
import { TeacherDashboard } from './components/teacher/TeacherDashboard';
import { StudentPortal } from './components/student/StudentPortal';

export default function App() {
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('educlass_theme') === 'dark';
    } catch {
      return false;
    }
  });
  const [authReady, setAuthReady] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [pendingInviteCode, setPendingInviteCode] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const joinCode = params.get('join');
    if (joinCode) setPendingInviteCode(joinCode.toUpperCase());
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    try {
      window.localStorage.setItem('educlass_theme', darkMode ? 'dark' : 'light');
    } catch {
      // ignore storage failure
    }
  }, [darkMode]);

  useEffect(() => {
    testFirestoreConnection();
    const unsub = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        setProfile(null);
        setAuthReady(true);
        return;
      }

      const email = (user.email || '').toLowerCase();
      const isTeacher = email === TEACHER_ADMIN_EMAIL.toLowerCase();
      const userRef = doc(db, 'users', user.uid);

      try {
        const snap = await getDoc(userRef);
        if (snap.exists()) {
          const data = snap.data() as UserProfile;
          const resolvedRole = isTeacher ? 'teacher' : data.role || 'student';
          setProfile({ ...data, role: resolvedRole });
        } else {
          const newProfile: UserProfile = {
            uid: user.uid,
            email: user.email || '',
            displayName: user.displayName || user.email?.split('@')[0] || 'Pengguna',
            role: isTeacher ? 'teacher' : 'student',
            photoURL: user.photoURL || '',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          await setDoc(userRef, newProfile);
          setProfile(newProfile);
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}`);
      } finally {
        setAuthReady(true);
      }
    });

    return () => unsub();
  }, []);

  const toggleDark = () => setDarkMode((d) => !d);

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-200">
        <div className="text-center space-y-2">
          <div className="text-lg font-bold text-[#0F2544] dark:text-white font-display">
            EDUCLASS BAHASA JAWA
          </div>
          <div className="text-xs text-slate-500">Memuat ruang belajar Bahasa Jawa...</div>
        </div>
      </div>
    );
  }

  return (
    <ErrorBoundary>
      {!profile ? (
        <AuthGate
          darkMode={darkMode}
          onToggleDark={toggleDark}
          pendingInviteCode={pendingInviteCode}
        />
      ) : profile.role === 'teacher' ? (
        <TeacherDashboard
          profile={profile}
          darkMode={darkMode}
          onToggleDark={toggleDark}
        />
      ) : (
        <StudentPortal
          profile={profile}
          darkMode={darkMode}
          onToggleDark={toggleDark}
          initialInviteCode={pendingInviteCode}
          onUpdateProfile={setProfile}
        />
      )}
    </ErrorBoundary>
  );
}
