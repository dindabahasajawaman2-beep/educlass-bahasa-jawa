import React, { useState } from 'react';
import { signInWithPopup } from 'firebase/auth';
import { auth, googleAuthProvider, TEACHER_ADMIN_EMAIL } from '../lib/firebase';
import { Moon, Sun, LogIn, BookOpen, ShieldCheck, Sparkles, QrCode } from 'lucide-react';

interface AuthGateProps {
  darkMode: boolean;
  onToggleDark: () => void;
  pendingInviteCode?: string | null;
}

export const AuthGate: React.FC<AuthGateProps> = ({
  darkMode,
  onToggleDark,
  pendingInviteCode,
}) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGoogleSignIn = async () => {
    setLoading(true);
    setError(null);
    try {
      await signInWithPopup(auth, googleAuthProvider);
    } catch (err: any) {
      console.error('Login error:', err);
      setError(
        err?.code === 'auth/popup-closed-by-user'
          ? 'Jendela masuk Google ditutup sebelum proses selesai.'
          : err?.message || 'Gagal masuk menggunakan akun Google.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col">
      {/* Top Bar Contract: 3 zones */}
      <header className="border-b border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 backdrop-blur-sm">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between gap-8">
          <span className="text-lg font-bold tracking-tight text-[#0F2544] dark:text-white whitespace-nowrap shrink-0 font-display">
            EDUCLASS BAHASA JAWA
          </span>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300">
            <a href="#ringkasan" className="hover:text-[#0F2544] dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Platform
            </a>
            <a href="#fitur" className="hover:text-[#0F2544] dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Fitur Pembelajaran
            </a>
            <a href="#aksara" className="hover:text-[#0F2544] dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Aksara Jawa
            </a>
            <a href="#akses" className="hover:text-[#0F2544] dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Hak Akses
            </a>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={loading}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#0F2544] hover:bg-[#173663] dark:bg-sky-600 dark:hover:bg-sky-500 rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
            >
              {loading ? 'Memproses...' : 'Masuk Google'}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-10 lg:py-14 space-y-12">
        {/* Hero Split */}
        <section id="ringkasan" className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-4">
                <span className="text-xs font-medium text-amber-700 dark:text-amber-400">
                  Sinau Basa, Nguri-uri Budaya
                </span>
                <button
                  type="button"
                  onClick={onToggleDark}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
                >
                  {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
                  {darkMode ? 'Mode Terang' : 'Mode Gelap'}
                </button>
              </div>

              <h1 className="text-3xl sm:text-4xl font-bold text-[#0F2544] dark:text-white leading-tight text-balance">
                Learning Management System Khusus Mata Pelajaran Bahasa Jawa
              </h1>

              <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed">
                Satu ruang terpadu bagi guru Bahasa Jawa mengelola banyak rombongan belajar—mulai dari CP/TP/ATP, materi Aksara Jawa Unicode, media ajar interaktif, tugas, kuis HOTS, presensi token & QR Code, hingga analisis hasil belajar.
              </p>

              <p className="font-javanese text-lg text-amber-800 dark:text-amber-300 bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-900/50 rounded-xl px-4 py-3">
                ꦱꦶꦤꦲꦸꦧꦱ꧈ꦔꦸꦫꦶꦃꦔꦸꦫꦶꦧꦸꦢꦪ
                <span className="block font-sans text-xs text-slate-600 dark:text-slate-400 mt-1">
                  Sinau Basa, Nguri-uri Budaya — Mendidik dengan unggah-ungguh dan teknologi modern.
                </span>
              </p>

              {pendingInviteCode && (
                <div className="p-3.5 rounded-xl bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800 text-sm text-sky-900 dark:text-sky-200">
                  Anda membuka tautan undangan kelas dengan kode <strong className="font-mono">{pendingInviteCode}</strong>. Masuk menggunakan akun Google Anda untuk bergabung ke kelas tersebut.
                </div>
              )}

              {error && (
                <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-sm text-rose-800 dark:text-rose-200">
                  {error}
                </div>
              )}
            </div>

            <div className="space-y-3 pt-2">
              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={loading}
                className="w-full inline-flex items-center justify-center gap-2.5 px-5 py-3 text-sm font-semibold text-white bg-[#0F2544] hover:bg-[#173663] dark:bg-sky-600 dark:hover:bg-sky-500 rounded-xl transition-colors disabled:opacity-60"
              >
                <LogIn className="w-4 h-4" />
                {loading ? 'Menghubungkan Akun Google...' : 'Masuk dengan Akun Google'}
              </button>

              <p className="text-xs text-slate-500 dark:text-slate-400">
                Akun Guru-Admin utama: <span className="font-mono">{TEACHER_ADMIN_EMAIL}</span> · Akun Murid: masuk dengan Google lalu masukkan kode undangan kelas dari guru.
              </p>
            </div>
          </div>

          <div className="lg:col-span-6 rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-[#0F2544] min-h-[320px] flex">
            <img
              src="/src/assets/images/hero_java_culture_1796387399222.jpg"
              alt="Ilustrasi Pendhapa Jawa EDUCLASS BAHASA JAWA"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
        </section>

        {/* Feature Strip */}
        <section id="fitur" className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {[
            {
              icon: BookOpen,
              title: 'Kurikulum & Aksara Jawa',
              desc: 'CP, TP, ATP, Kurikulum Berbasis Cinta, materi multimedia, serta papan ketik Unicode Aksara Jawa lengkap.',
            },
            {
              icon: Sparkles,
              title: 'Media Ajar Interaktif',
              desc: 'Flashcard Ngoko-Krama, simulasi unggah-ungguh, latihan Aksara, TTS, cari kata, tebak budaya, dan roda tantangan.',
            },
            {
              icon: QrCode,
              title: 'Presensi Token & QR Dinamis',
              desc: 'Sesi presensi berbatas waktu server, pemindai kamera QR untuk murid, cegah presensi ganda, dan rekap Excel/PDF.',
            },
            {
              icon: ShieldCheck,
              title: 'Satu Kendali Guru-Admin',
              desc: 'Data tiap kelas terpisah aman. Murid hanya mengakses kelas terdaftar serta nilai dan umpan baliknya sendiri.',
            },
          ].map((f) => {
            const Icon = f.icon;
            return (
              <div
                key={f.title}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-2.5"
              >
                <Icon className="w-5 h-5 text-[#0F2544] dark:text-sky-400" />
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  {f.title}
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {f.desc}
                </p>
              </div>
            );
          })}
        </section>
      </main>

      <footer id="akses" className="border-t border-slate-200 dark:border-slate-800 py-5 px-6 text-center text-xs text-slate-500 dark:text-slate-400">
        EDUCLASS BAHASA JAWA · Sinau Basa, Nguri-uri Budaya
      </footer>
    </div>
  );
};
