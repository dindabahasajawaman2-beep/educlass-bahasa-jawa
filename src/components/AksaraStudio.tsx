import React, { useState } from 'react';
import { Copy, Check, Download, Delete, Keyboard } from 'lucide-react';
import {
  AKSARA_CARAKAN,
  AKSARA_SANDHANGAN,
  AKSARA_MURDA_SWARA_REKAN,
  ANGKA_JAWA,
  AksaraChar,
} from '../utils/javanese';

interface AksaraStudioProps {
  value: string;
  onChange: (val: string) => void;
  label?: string;
  placeholder?: string;
  compact?: boolean;
}

export const AksaraStudio: React.FC<AksaraStudioProps> = ({
  value,
  onChange,
  label = 'Area Tulis Aksara Jawa (Unicode)',
  placeholder = 'Ketik utawi pilih aksara Jawa ing ngandhap punika (tuladha: ꦧꦱꦗꦮ)...',
  compact = false,
}) => {
  const [tab, setTab] = useState<'carakan' | 'sandhangan' | 'murda' | 'angka'>('carakan');
  const [copied, setCopied] = useState(false);

  const insertChar = (ch: string) => {
    onChange(value + ch);
  };

  const handleBackspace = () => {
    const chars = Array.from(value);
    chars.pop();
    onChange(chars.join(''));
  };

  const handleCopy = async () => {
    if (!value) return;
    await navigator.clipboard.writeText(value);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleDownloadTxt = () => {
    const blob = new Blob([value], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'aksara-jawa.txt';
    a.click();
    URL.revokeObjectURL(url);
  };

  const currentList: AksaraChar[] =
    tab === 'carakan'
      ? AKSARA_CARAKAN
      : tab === 'sandhangan'
      ? AKSARA_SANDHANGAN
      : tab === 'murda'
      ? AKSARA_MURDA_SWARA_REKAN
      : ANGKA_JAWA;

  return (
    <div className="border border-slate-200 dark:border-slate-800 rounded-xl bg-slate-50/70 dark:bg-slate-900/60 p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Keyboard className="w-4 h-4 text-[#0F2544] dark:text-sky-400" />
          <span className="text-sm font-semibold text-slate-800 dark:text-slate-100">{label}</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Tersalin' : 'Salin'}
          </button>
          <button
            type="button"
            onClick={handleDownloadTxt}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            Unduh .txt
          </button>
        </div>
      </div>

      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        rows={compact ? 2 : 3}
        placeholder={placeholder}
        className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-xl font-javanese text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
      />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-lg">
          {[
            { key: 'carakan', text: 'Carakan (20)' },
            { key: 'sandhangan', text: 'Sandhangan & Pangkon' },
            { key: 'murda', text: 'Murda, Swara & Rekan' },
            { key: 'angka', text: 'Angka & Pada' },
          ].map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key as any)}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                tab === item.key
                  ? 'bg-white dark:bg-slate-700 text-[#0F2544] dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {item.text}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => insertChar(' ')}
            className="px-2.5 py-1 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
          >
            Spasi
          </button>
          <button
            type="button"
            onClick={handleBackspace}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
          >
            <Delete className="w-3.5 h-3.5" />
            Hapus
          </button>
        </div>
      </div>

      <div className="grid grid-cols-5 sm:grid-cols-10 gap-1.5">
        {currentList.map((item) => (
          <button
            key={item.label + item.char}
            type="button"
            onClick={() => insertChar(item.char)}
            className="flex flex-col items-center justify-center py-1.5 px-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-sky-400 dark:hover:border-sky-500 hover:bg-sky-50/60 dark:hover:bg-slate-700 transition-colors"
            title={item.label}
          >
            <span className="text-lg font-javanese text-slate-900 dark:text-slate-100 leading-tight">
              {item.char}
            </span>
            <span className="text-[10px] text-slate-500 dark:text-slate-400 truncate max-w-full">
              {item.label}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
};
