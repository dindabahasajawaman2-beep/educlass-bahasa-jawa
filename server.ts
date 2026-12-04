import express from 'express';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import firebaseConfig from './firebase-applet-config.json' with { type: 'json' };

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const TEACHER_ADMIN_EMAIL = 'dindabahasajawaman2@gmail.com';

function isGeminiConfigured(): boolean {
  const key = process.env.GEMINI_API_KEY;
  return Boolean(key && key.trim().length > 12 && key.trim() !== 'MY_GEMINI_API_KEY');
}

function getGeminiClient(): GoogleGenAI | null {
  if (!isGeminiConfigured()) return null;
  return new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function verifyFirebaseUser(authHeader?: string): Promise<{ uid: string; email: string; emailVerified: boolean } | null> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const idToken = authHeader.slice('Bearer '.length).trim();
  if (!idToken) return null;

  try {
    const resp = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${firebaseConfig.apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );
    if (!resp.ok) return null;
    const data = (await resp.json()) as {
      users?: Array<{ localId?: string; email?: string; emailVerified?: boolean }>;
    };
    const u = data.users?.[0];
    if (!u?.localId || !u?.email) return null;
    return {
      uid: u.localId,
      email: u.email,
      emailVerified: Boolean(u.emailVerified),
    };
  } catch (err) {
    console.error('Firebase token verification error:', err);
    return null;
  }
}

async function startServer() {
  const app = express();
  const port = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'EDUCLASS BAHASA JAWA' });
  });

  app.get('/api/ai/status', async (req, res) => {
    const user = await verifyFirebaseUser(req.headers.authorization);
    if (!user) {
      return res.status(401).json({ error: 'Autentikasi diperlukan untuk memeriksa status AI.' });
    }
    res.json({
      configured: isGeminiConfigured(),
      model: 'gemini-4-hydrogen',
      teacherEmail: TEACHER_ADMIN_EMAIL,
    });
  });

  app.post('/api/ai/generate', async (req, res) => {
    const user = await verifyFirebaseUser(req.headers.authorization);
    if (!user || !user.emailVerified) {
      return res.status(401).json({ error: 'Silakan masuk menggunakan akun Google terverifikasi terlebih dahulu.' });
    }

    if (user.email.toLowerCase() !== TEACHER_ADMIN_EMAIL.toLowerCase()) {
      return res.status(403).json({ error: 'AI Teaching Assistant hanya dapat diakses oleh akun Guru-Admin.' });
    }

    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        configured: false,
        error: 'AI Teaching Assistant belum aktif karena GEMINI_API_KEY belum terkonfigurasi pada server.',
      });
    }

    const { taskType, topic, gradeLevel, phase, contextNote, sourceText, speakerRelation, questionCount } = req.body ?? {};
    if (!taskType || typeof taskType !== 'string') {
      return res.status(400).json({ error: 'Parameter taskType wajib diisi.' });
    }

    const systemInstruction = [
      'Anda adalah AI Teaching Assistant khusus mata pelajaran Bahasa Jawa untuk guru di Indonesia.',
      'Gunakan bahasa pengantar Bahasa Indonesia yang rapi, akademis, dan praktis bagi guru, serta sertakan contoh teks Bahasa Jawa (Ngoko/Madya/Krama atau Aksara Jawa Unicode jika relevan) secara akurat.',
      'PENTING: Dalam Bahasa Jawa, jangan menganggap setiap bentuk krama hanya memiliki satu padanan mutlak. Selalu jelaskan konteks sosial, relasi penutur (usia/status/keakraban), variasi krama lugu/inggil, dan beri catatan agar guru memeriksa serta menyesuaikan hasil sebelum digunakan.',
      'Jika diminta membuat soal HOTS atau kisi-kisi, sertakan stimulus budaya/konteks, indikator, level kognitif, kunci jawaban, serta rubrik/pembahasan yang jelas.',
    ].join('\n');

    const safeCount = Math.min(Math.max(Number(questionCount) || 5, 1), 15);
    const promptParts: string[] = [];
    promptParts.push(`Jenis Tugas Guru: ${taskType}`);
    if (topic) promptParts.push(`Topik Bahasa Jawa: ${String(topic).slice(0, 200)}`);
    if (gradeLevel) promptParts.push(`Jenjang/Kelas: ${String(gradeLevel).slice(0, 60)}`);
    if (phase) promptParts.push(`Fase Kurikulum: ${String(phase).slice(0, 40)}`);
    if (speakerRelation) promptParts.push(`Relasi Penutur & Konteks Komunikasi: ${String(speakerRelation).slice(0, 300)}`);
    if (contextNote) promptParts.push(`Arahan Tambahan Guru: ${String(contextNote).slice(0, 2000)}`);
    if (sourceText) promptParts.push(`Materi / Teks Sumber / Tulisan Murid:\n${String(sourceText).slice(0, 8000)}`);
    if (taskType === 'soal_hots' || taskType === 'variasi_soal') {
      promptParts.push(`Jumlah butir soal yang diminta: ${safeCount}`);
    }

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: promptParts.join('\n\n'),
        config: {
          systemInstruction,
        },
      });

      const output = response.text;
      if (!output) {
        return res.status(502).json({ error: 'Respons AI kosong. Silakan coba lagi.' });
      }

      res.json({
        configured: true,
        output,
        model: 'gemini-4-hydrogen',
        disclaimer: 'Hasil draf AI bersifat bantuan awal. Guru tetap perlu meninjau variasi unggah-ungguh, konteks budaya, dan ketepatan Aksara Jawa sebelum dibagikan ke kelas.',
      });
    } catch (err: any) {
      console.error('Gemini API error:', err);
      const msg = err?.message || 'Gagal memanggil layanan Gemini AI.';
      res.status(500).json({ error: msg });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`EDUCLASS BAHASA JAWA server listening on http://0.0.0.0:${port}`);
  });
}

startServer();
