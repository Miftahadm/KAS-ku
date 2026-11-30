import { BellRing, Check, KeyRound, Lock, LogOut, Save, ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { formatDateTime } from '../lib/format';
import { getAccentClasses } from '../lib/themeTokens';
import type {
  AccentColorToken,
  AppSettings,
  MonitoringEvent,
  TableDensity,
  ThemeMode,
} from '../types/finance';
import { KaskuLogo } from './KaskuLogo';

interface AdminCmsViewProps {
  settings: AppSettings;
  adminToken: string | null;
  onSetAdminToken: (token: string | null) => void;
  onSettingsUpdated: (next: AppSettings) => void;
}

export function AdminCmsView({
  settings,
  adminToken,
  onSetAdminToken,
  onSettingsUpdated,
}: AdminCmsViewProps) {
  const [adminStatus, setAdminStatus] = useState<{
    configured: boolean;
    source: 'env' | 'claimed' | 'unclaimed';
  } | null>(null);
  const [pinInput, setPinInput] = useState('');
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  // Dynamic UI/UX Control State
  const [draft, setDraft] = useState<AppSettings>(settings);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState('');

  // Layer 6 Monitoring State
  const [logs, setLogs] = useState<MonitoringEvent[]>([]);
  const [testingAlert, setTestingAlert] = useState(false);

  useEffect(() => {
    setDraft(settings);
  }, [settings]);

  useEffect(() => {
    fetch('/api/admin/status')
      .then((r) => r.json())
      .then((res) => {
        if (res.ok) {
          setAdminStatus({ configured: res.configured, source: res.source });
        }
      })
      .catch(() => {});

    fetch('/api/monitoring/logs')
      .then((r) => r.json())
      .then((res) => {
        if (res.ok && Array.isArray(res.logs)) {
          setLogs(res.logs);
        }
      })
      .catch(() => {});
  }, []);

  const accent = getAccentClasses(settings.accentColor);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthLoading(true);
    try {
      const endpoint =
        adminStatus?.configured === false ? '/api/admin/claim' : '/api/admin/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: pinInput }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setAuthError(data.error || 'Otentikasi gagal.');
        return;
      }
      onSetAdminToken(data.token);
      setAdminStatus({ configured: true, source: adminStatus?.source === 'env' ? 'env' : 'claimed' });
      setPinInput('');
    } catch {
      setAuthError('Gagal menghubungi server otentikasi.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = async () => {
    if (adminToken) {
      await fetch('/api/admin/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
      }).catch(() => {});
    }
    onSetAdminToken(null);
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    setSaving(true);
    setSaveSuccess('');
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify(draft),
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        onSettingsUpdated(data.appSettings);
        setSaveSuccess('Konfigurasi UI/UX dinamis berhasil disimpan & diterapkan.');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleTestMonitoring = async (level: 'info' | 'error') => {
    setTestingAlert(true);
    try {
      const res = await fetch('/api/monitoring/alert', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          level,
          source: level === 'error' ? 'sentry' : 'telegram',
          title:
            level === 'error'
              ? 'Uji Error Kritis Sentry & Telegram'
              : 'Uji Laporan Harian Arus Kas Telegram',
          message:
            level === 'error'
              ? 'Simulasi pengecualian sinkronisasi untuk verifikasi jalur monitoring Lapisan 6.'
              : `Ringkasan operasional ${settings.entityName}: semua dompet dan buku kas dalam status sehat.`,
        }),
      });
      const data = await res.json();
      if (res.ok && data.event) {
        setLogs((prev) => [data.event, ...prev].slice(0, 20));
      }
    } finally {
      setTestingAlert(false);
    }
  };

  if (!adminToken) {
    const isUnclaimed = adminStatus?.configured === false;
    return (
      <div className="max-w-md mx-auto py-8">
        <div className="p-6 sm:p-8 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-5">
          <div className="flex items-center gap-3">
            <KaskuLogo size={38} accentColor={settings.accentColor} />
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                {isUnclaimed ? <KeyRound className="h-4 w-4 shrink-0" /> : <Lock className="h-4 w-4 shrink-0" />}
                <span>{isUnclaimed ? 'Klaim PIN Admin Pertama' : 'Admin CMS Terenkripsi'}</span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isUnclaimed
                  ? 'ADMIN_SECRET_HASH belum diset di Secrets. Tetapkan PIN Admin (mis. 2011) yang akan di-hash via scrypt.'
                  : 'Masukkan PIN Admin untuk membuka kontrol UI/UX dinamis & monitoring.'}
              </p>
            </div>
          </div>

          <form onSubmit={handleAuthSubmit} className="space-y-4">
            <div>
              <label htmlFor="admin-pin" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                {isUnclaimed ? 'Buat PIN Admin Baru (min. 4 karakter)' : 'PIN Admin'}
              </label>
              <input
                id="admin-pin"
                type="password"
                required
                minLength={4}
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                placeholder="••••"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono-tabular text-sm text-slate-900 dark:text-white"
              />
            </div>

            {authError && (
              <p className="text-xs font-medium text-rose-600 dark:text-rose-400" role="alert">
                {authError}
              </p>
            )}

            <button
              type="submit"
              disabled={authLoading}
              className={`w-full py-2.5 px-4 rounded-lg text-sm font-semibold ${accent.primaryBtn}`}
            >
              {authLoading
                ? 'Memverifikasi...'
                : isUnclaimed
                ? 'Simpan & Klaim Akses Admin'
                : 'Buka Dashboard Admin'}
            </button>
          </form>

          <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
            Kredensial diverifikasi secara eksklusif di server menggunakan <code className="font-mono">scrypt</code> + <code className="font-mono">timingSafeEqual</code>. Token sesi disimpan hanya di memori sesi aktif.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-emerald-700 dark:text-emerald-400">
            <ShieldCheck className="h-4 w-4" />
            <span>Sesi Admin Terenkripsi Aktif</span>
          </div>
          <h2 className="mt-1 font-display text-xl font-bold text-slate-900 dark:text-white">
            Admin CMS — Kontrol UI/UX Dinamis & Monitoring
          </h2>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>Kunci Sesi</span>
        </button>
      </div>

      {/* Dynamic UI/UX Control Form */}
      <form
        onSubmit={handleSaveSettings}
        className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-6"
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Nama Aplikasi (Brand)
            </label>
            <input
              type="text"
              value={draft.brandName}
              onChange={(e) => setDraft({ ...draft, brandName: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Nama Entitas / UMKM
            </label>
            <input
              type="text"
              value={draft.entityName}
              onChange={(e) => setDraft({ ...draft, entityName: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Headline Beranda
            </label>
            <input
              type="text"
              value={draft.welcomeHeadline}
              onChange={(e) => setDraft({ ...draft, welcomeHeadline: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Subjudul / Tagline
            </label>
            <input
              type="text"
              value={draft.tagline}
              onChange={(e) => setDraft({ ...draft, tagline: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Warna Aksen Utama (10% Budget)
            </label>
            <select
              value={draft.accentColor}
              onChange={(e) =>
                setDraft({ ...draft, accentColor: e.target.value as AccentColorToken })
              }
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            >
              <option value="emerald">Emerald Fintech (Default)</option>
              <option value="indigo">Slate Indigo</option>
              <option value="teal">Deep Teal</option>
              <option value="amber">Amber Gold</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Tema Bawaan
              </label>
              <select
                value={draft.defaultTheme}
                onChange={(e) =>
                  setDraft({ ...draft, defaultTheme: e.target.value as ThemeMode })
                }
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              >
                <option value="light">Terang (Light)</option>
                <option value="dark">Gelap (Dark)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Kerapatan Tabel
              </label>
              <select
                value={draft.tableDensity}
                onChange={(e) =>
                  setDraft({ ...draft, tableDensity: e.target.value as TableDensity })
                }
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              >
                <option value="comfortable">Nyaman</option>
                <option value="compact">Rapat (Compact)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Versi Rilis APK
            </label>
            <input
              type="text"
              value={draft.apkVersion}
              onChange={(e) => setDraft({ ...draft, apkVersion: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono-tabular text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              URL Unduh APK (S3 / R2 Public HTTPS)
            </label>
            <input
              type="url"
              value={draft.apkDownloadUrl}
              onChange={(e) => setDraft({ ...draft, apkDownloadUrl: e.target.value })}
              placeholder="https://cdn.kasku.id/releases/kasku-v2.4.0.apk"
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-6 pt-2 border-t border-slate-100 dark:border-slate-800 text-sm">
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={draft.enableReceiptOcr}
              onChange={(e) => setDraft({ ...draft, enableReceiptOcr: e.target.checked })}
              className="rounded border-slate-300"
            />
            <span>Aktifkan Upload Struk Transaksi</span>
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={draft.enableBudgetAlerts}
              onChange={(e) => setDraft({ ...draft, enableBudgetAlerts: e.target.checked })}
              className="rounded border-slate-300"
            />
            <span>Aktifkan Peringatan Anggaran</span>
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={draft.autoSyncOnOnline}
              onChange={(e) => setDraft({ ...draft, autoSyncOnOnline: e.target.checked })}
              className="rounded border-slate-300"
            />
            <span>Auto-Sync saat Kembali Online</span>
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4">
          {saveSuccess ? (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
              <Check className="h-4 w-4" />
              {saveSuccess}
            </span>
          ) : (
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Perubahan langsung diterapkan ke seluruh pengguna tanpa redeploy.
            </span>
          )}

          <button
            type="submit"
            disabled={saving}
            className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-medium ${accent.primaryBtn}`}
          >
            <Save className="h-4 w-4" />
            <span>{saving ? 'Menyimpan...' : 'Terapkan Perubahan UI/UX'}</span>
          </button>
        </div>
      </form>

      {/* Layer 6 Monitoring & Alert Dispatch Console */}
      <section className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Monitoring Lapisan 6 (Sentry & Telegram/Webhook)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Uji pengiriman notifikasi error kritis dan ringkasan arus kas ke Telegram Admin
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={testingAlert}
              onClick={() => handleTestMonitoring('info')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <BellRing className="h-3.5 w-3.5" />
              <span>Kirim Laporan Telegram</span>
            </button>
            <button
              type="button"
              disabled={testingAlert}
              onClick={() => handleTestMonitoring('error')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-rose-200 dark:border-rose-900 text-xs font-medium text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30"
            >
              <span>Simulasi Error Sentry</span>
            </button>
          </div>
        </div>

        <div className="divide-y divide-slate-100 dark:divide-slate-800 border-t border-slate-100 dark:border-slate-800">
          {logs.length === 0 ? (
            <p className="py-4 text-xs text-slate-500">
              Belum ada log monitoring tercatat.
            </p>
          ) : (
            logs.slice(0, 8).map((ev) => (
              <div key={ev.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <div>
                  <span className="font-semibold text-slate-900 dark:text-slate-100">
                    [{ev.level.toUpperCase()}] {ev.title}
                  </span>
                  <p className="text-slate-600 dark:text-slate-400 mt-0.5">{ev.message}</p>
                </div>
                <div className="text-slate-500 dark:text-slate-400 font-mono-tabular whitespace-nowrap shrink-0">
                  {ev.deliveredTo.join(' · ')} · {formatDateTime(ev.createdAt)}
                </div>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
