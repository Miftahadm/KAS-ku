import { useEffect, useState } from 'react';

interface DevOpsFile {
  name: string;
  content: string;
}

const LAYERS = [
  {
    layer: 'Lapisan 6 · Monitoring',
    title: 'Catat Error & Kabari HP Admin',
    detail: 'Integrasi Sentry ingest & Telegram Bot / Zapier Webhook untuk laporan arus kas harian serta error kritis.',
    file: 'GITHUB_SYNC_API.md',
  },
  {
    layer: 'Lapisan 5 · Deploy & APK',
    title: 'Vercel Web Admin & Expo EAS APK',
    detail: 'CI/CD otomatis menjalankan tes sebelum deploy ke Vercel serta memicu build APK Android untuk distribusi S3/R2.',
    file: 'ci-cd.yml',
  },
  {
    layer: 'Lapisan 4 · Environment',
    title: 'API Key & Hash di Luar Kode',
    detail: 'GITHUB_ACCESS_TOKEN, SENTRY_DSN, SUPABASE_URL, dan ADMIN_SECRET_HASH dikelola di .env dan dikecualikan via .gitignore.',
    file: '.env.example',
  },
  {
    layer: 'Lapisan 3 · Database Hybrid',
    title: 'Offline SQLite / IndexedDB & Supabase',
    detail: 'Skema Prisma & PostgreSQL DDL untuk Transactions, Categories, Wallets, Budgets, dan AppSettings.',
    file: 'schema.sql',
  },
  {
    layer: 'Lapisan 2 · Pengujian',
    title: 'Unit Test & Playwright Simulated Offline',
    detail: 'Pengujian deterministik logika keuangan serta skenario E2E offline-first dan ekspor PDF/Excel.',
    file: 'schema.prisma',
  },
  {
    layer: 'Lapisan 1 · Rules File',
    title: 'Aturan Ketat TypeScript & Keamanan',
    detail: 'File .cursorrules mewajibkan TypeScript strict, Clean Architecture sync, dan larangan hardcode kredensial.',
    file: '.cursorrules',
  },
];

export function DevOpsArchitectureView() {
  const [files, setFiles] = useState<DevOpsFile[]>([]);
  const [selectedFile, setSelectedFile] = useState('.cursorrules');

  useEffect(() => {
    fetch('/api/devops/files')
      .then((r) => r.json())
      .then((res) => {
        if (res.ok && Array.isArray(res.files)) {
          setFiles(res.files);
        }
      })
      .catch(() => {});
  }, []);

  const currentContent =
    files.find((f) => f.name === selectedFile)?.content ?? 'Memuat konfigurasi...';

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
          Arsitektur Enam Lapis & Dokumentasi Sinkronisasi GitHub
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
          Seluruh berkas konfigurasi produksi tersedia langsung di repositori proyek
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {LAYERS.map((item) => (
          <button
            key={item.layer}
            type="button"
            onClick={() => setSelectedFile(item.file)}
            className={`text-left p-5 rounded-xl border transition-colors ${
              selectedFile === item.file
                ? 'bg-slate-900 text-white border-slate-900 dark:bg-slate-100 dark:text-slate-900 dark:border-slate-100'
                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60'
            }`}
          >
            <p className="text-xs font-mono-tabular opacity-75">{item.layer}</p>
            <h3 className="mt-1 font-display text-sm font-semibold">{item.title}</h3>
            <p className="mt-1.5 text-xs opacity-80 leading-relaxed">{item.detail}</p>
          </button>
        ))}
      </div>

      <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 border-b border-slate-200 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-1.5">
            {files.map((f) => (
              <button
                key={f.name}
                type="button"
                onClick={() => setSelectedFile(f.name)}
                className={`px-2.5 py-1 rounded-md text-xs font-mono transition-colors ${
                  selectedFile === f.name
                    ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {f.name}
              </button>
            ))}
          </div>
        </div>
        <pre className="p-5 overflow-x-auto text-xs font-mono leading-relaxed text-slate-800 dark:text-slate-200 max-h-[460px] overflow-y-auto">
          <code>{currentContent}</code>
        </pre>
      </div>
    </div>
  );
}
