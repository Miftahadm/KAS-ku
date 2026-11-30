import {
  Check,
  CloudUpload,
  FolderOpen,
  KeyRound,
  Lock,
  LogOut,
  RefreshCw,
  Save,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  clearDevicePin,
  getDevicePinStatus,
  setDevicePin,
  verifyDevicePin,
} from '../lib/deviceAuth';
import {
  DEFAULT_DRIVE_FILENAME,
  DEFAULT_DRIVE_FOLDER,
  type DriveFileMeta,
  type DriveStorageTarget,
} from '../lib/googleDriveSync';
import { getAccentClasses } from '../lib/themeTokens';
import type {
  AccentColorToken,
  AppSettings,
  TableDensity,
  ThemeMode,
} from '../types/finance';
import { KaskuLogo } from './KaskuLogo';
import { PWAInstallButton } from './PWAInstallButton';

interface AdminCmsViewProps {
  settings: AppSettings;
  isInstalled: boolean;
  isInstallable: boolean;
  isIOS: boolean;
  googleUser: User | null;
  hasDriveToken: boolean;
  driveTarget: DriveStorageTarget;
  onNativeInstall: () => Promise<'accepted' | 'dismissed' | 'manual'>;
  onConfirmManualInstall: () => Promise<void>;
  onGoogleSignIn: () => void;
  onSwitchGoogleAccount: () => void;
  onUpdateDriveTarget: (next: DriveStorageTarget) => Promise<void>;
  onListDriveFiles: () => Promise<DriveFileMeta[]>;
  onRequestDriveSync: () => void;
  onSettingsUpdated: (next: AppSettings) => Promise<void>;
}

export function AdminCmsView({
  settings,
  isInstalled,
  isInstallable,
  isIOS,
  googleUser,
  hasDriveToken,
  driveTarget,
  onNativeInstall,
  onConfirmManualInstall,
  onGoogleSignIn,
  onSwitchGoogleAccount,
  onUpdateDriveTarget,
  onListDriveFiles,
  onRequestDriveSync,
  onSettingsUpdated,
}: AdminCmsViewProps) {
  const [pinConfigured, setPinConfigured] = useState(false);
  const [isAdminUnlocked, setIsAdminUnlocked] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [confirmPinInput, setConfirmPinInput] = useState('');
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  // Dynamic UI/UX Control State
  const [draft, setDraft] = useState<AppSettings>(settings);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState('');

  // Change / Set PIN inside unlocked CMS
  const [newDevicePin, setNewDevicePin] = useState('');
  const [pinSavedMsg, setPinSavedMsg] = useState('');

  // Google Drive target folder & file customization
  const [folderDraft, setFolderDraft] = useState(driveTarget.folderName);
  const [fileDraft, setFileDraft] = useState(driveTarget.fileName);
  const [driveFiles, setDriveFiles] = useState<DriveFileMeta[]>([]);
  const [loadingDriveFiles, setLoadingDriveFiles] = useState(false);
  const [driveTargetMsg, setDriveTargetMsg] = useState('');

  useEffect(() => {
    setDraft(settings);
  }, [settings]);

  useEffect(() => {
    setFolderDraft(driveTarget.folderName);
    setFileDraft(driveTarget.fileName);
  }, [driveTarget]);

  useEffect(() => {
    void getDevicePinStatus().then((st) => {
      setPinConfigured(st.configured);
      if (!isInstalled || !st.configured) {
        setIsAdminUnlocked(true);
      } else {
        setIsAdminUnlocked(false);
      }
    });
  }, [isInstalled]);

  const accent = getAccentClasses(settings.accentColor);

  const handleSetInitialPin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    if (pinInput.trim().length < 4) {
      setAuthError('PIN perangkat minimal 4 karakter.');
      return;
    }
    if (pinInput.trim() !== confirmPinInput.trim()) {
      setAuthError('Konfirmasi PIN tidak cocok.');
      return;
    }
    setAuthLoading(true);
    try {
      await setDevicePin(pinInput);
      setPinConfigured(true);
      setIsAdminUnlocked(true);
      setPinInput('');
      setConfirmPinInput('');
      setPinSavedMsg('PIN Admin perangkat berhasil diaktifkan.');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Gagal menyimpan PIN.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleUnlockPin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthLoading(true);
    try {
      const ok = await verifyDevicePin(pinInput);
      if (!ok) {
        setAuthError('PIN Admin perangkat tidak sesuai.');
        return;
      }
      setIsAdminUnlocked(true);
      setPinInput('');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleUpdatePin = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinSavedMsg('');
    try {
      await setDevicePin(newDevicePin);
      setPinConfigured(true);
      setNewDevicePin('');
      setPinSavedMsg('PIN Admin perangkat diperbarui dan di-hash dengan PBKDF2.');
    } catch (err) {
      setPinSavedMsg(err instanceof Error ? err.message : 'Gagal memperbarui PIN.');
    }
  };

  const handleRemovePin = async () => {
    await clearDevicePin();
    setPinConfigured(false);
    setPinSavedMsg('PIN Admin perangkat dihapus.');
  };

  const handleSaveDriveTarget = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanFile = fileDraft.trim() || DEFAULT_DRIVE_FILENAME;
    const normalizedFile = cleanFile.endsWith('.json') ? cleanFile : `${cleanFile}.json`;
    await onUpdateDriveTarget({
      folderName: folderDraft.trim(),
      fileName: normalizedFile,
      fileId: undefined,
    });
    setDriveTargetMsg(
      `Target Google Drive diatur ke ${folderDraft.trim() ? `${folderDraft.trim()}/` : ''}${normalizedFile}.`
    );
  };

  const handleFetchDriveFiles = async () => {
    setLoadingDriveFiles(true);
    setDriveTargetMsg('');
    try {
      const files = await onListDriveFiles();
      setDriveFiles(files);
      if (files.length === 0) {
        setDriveTargetMsg('Belum ada berkas database KAS-ku di Google Drive akun ini.');
      }
    } catch (err) {
      setDriveTargetMsg(err instanceof Error ? err.message : 'Gagal memuat daftar berkas Drive.');
    } finally {
      setLoadingDriveFiles(false);
    }
  };

  const handleSelectExistingFile = async (f: DriveFileMeta) => {
    await onUpdateDriveTarget({
      folderName: folderDraft.trim() || DEFAULT_DRIVE_FOLDER,
      fileName: f.name,
      fileId: f.id,
    });
    setFileDraft(f.name);
    setDriveTargetMsg(`Berkas "${f.name}" dipilih sebagai penyimpanan Google Drive aktif.`);
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaveSuccess('');
    try {
      const next: AppSettings = {
        ...draft,
        updatedAt: new Date().toISOString(),
      };
      await onSettingsUpdated(next);
      setSaveSuccess('Konfigurasi UI/UX disimpan ke penyimpanan lokal.');
    } finally {
      setSaving(false);
    }
  };

  if (isInstalled && pinConfigured && !isAdminUnlocked) {
    return (
      <div className="max-w-md mx-auto py-8">
        <div className="p-6 sm:p-8 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-5">
          <div className="flex items-center gap-3">
            <KaskuLogo size={38} accentColor={settings.accentColor} />
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <Lock className="h-4 w-4 shrink-0" />
                <span>Admin CMS Perangkat Terkunci</span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Masukkan PIN yang telah Anda tentukan di perangkat ini.
              </p>
            </div>
          </div>

          <form onSubmit={handleUnlockPin} className="space-y-4">
            <div>
              <label htmlFor="device-admin-pin" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                PIN Pemilik Perangkat
              </label>
              <input
                id="device-admin-pin"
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
              {authLoading ? 'Memverifikasi...' : 'Buka Admin CMS'}
            </button>
          </form>

          <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
            PIN disimpan secara lokal di perangkat Anda menggunakan hash <code className="font-mono">PBKDF2-SHA256</code>.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <KaskuLogo size={36} accentColor={settings.accentColor} />
          <div>
            <div className="flex items-center gap-2 text-xs font-medium text-emerald-700 dark:text-emerald-400">
              <ShieldCheck className="h-4 w-4" />
              <span>
                {!isInstalled
                  ? 'Mode Offline Pratinjau · Tanpa Kunci PIN'
                  : pinConfigured
                  ? 'Admin Perangkat Terbuka'
                  : 'Perangkat Terinstal · Siap Atur PIN'}
              </span>
            </div>
            <h2 className="mt-0.5 font-display text-xl font-bold text-slate-900 dark:text-white">
              Admin CMS — Pengaturan Perangkat & Google Drive
            </h2>
          </div>
        </div>

        {isInstalled && pinConfigured && (
          <button
            type="button"
            onClick={() => setIsAdminUnlocked(false)}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Kunci Admin</span>
          </button>
        )}
      </div>

      {/* Activation Card: Install Required before PIN & Google Drive Sync */}
      {!isInstalled ? (
        <section className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              PIN Admin & Sinkronisasi Google Drive Terkunci Hingga Diinstal
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 max-w-2xl leading-relaxed">
              Aplikasi saat ini berjalan 100% offline. Instal aplikasi di perangkat ini terlebih dahulu agar pemilik dapat menentukan PIN Admin perangkat serta menghubungkan dan memilih lokasi penyimpanan Google Drive pribadi maupun menggantinya dengan akun Google Drive lainnya.
            </p>
          </div>
          <PWAInstallButton
            isInstallable={isInstallable}
            isInstalled={isInstalled}
            isIOS={isIOS}
            accentColor={settings.accentColor}
            onNativeInstall={onNativeInstall}
            onConfirmManualInstall={onConfirmManualInstall}
          />
        </section>
      ) : (
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Device PIN Setup / Management */}
          <div className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
            <div className="flex items-center gap-2.5">
              <KeyRound className="h-4 w-4 text-slate-700 dark:text-slate-300" />
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                {pinConfigured ? 'Kelola PIN Admin Perangkat' : 'Tentukan PIN Admin Perangkat'}
              </h3>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {pinConfigured
                ? 'PIN aktif melindungi akses Admin CMS pada perangkat yang terinstal ini.'
                : 'Aplikasi sudah terinstal. Tetapkan PIN Admin Anda sendiri untuk mengaktifkan penguncian Admin CMS di perangkat ini.'}
            </p>

            {!pinConfigured ? (
              <form onSubmit={handleSetInitialPin} className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="password"
                    required
                    minLength={4}
                    value={pinInput}
                    onChange={(e) => setPinInput(e.target.value)}
                    placeholder="PIN baru (min. 4 digit)"
                    aria-label="PIN baru"
                    className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono-tabular text-sm"
                  />
                  <input
                    type="password"
                    required
                    minLength={4}
                    value={confirmPinInput}
                    onChange={(e) => setConfirmPinInput(e.target.value)}
                    placeholder="Ulangi PIN baru"
                    aria-label="Ulangi PIN baru"
                    className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono-tabular text-sm"
                  />
                </div>
                {authError && (
                  <p className="text-xs font-medium text-rose-600 dark:text-rose-400">{authError}</p>
                )}
                <button
                  type="submit"
                  disabled={authLoading}
                  className={`px-4 py-2 rounded-lg text-xs font-semibold ${accent.primaryBtn}`}
                >
                  Aktifkan PIN Admin di Perangkat Ini
                </button>
              </form>
            ) : (
              <form onSubmit={handleUpdatePin} className="flex flex-wrap items-center gap-2">
                <input
                  type="password"
                  required
                  minLength={4}
                  value={newDevicePin}
                  onChange={(e) => setNewDevicePin(e.target.value)}
                  placeholder="PIN pengganti..."
                  aria-label="PIN pengganti"
                  className="flex-1 min-w-[160px] px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono-tabular text-sm"
                />
                <button
                  type="submit"
                  className={`px-3.5 py-2 rounded-lg text-xs font-semibold ${accent.primaryBtn}`}
                >
                  Ubah PIN
                </button>
                <button
                  type="button"
                  onClick={handleRemovePin}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-rose-200 dark:border-rose-900 text-xs font-medium text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Hapus PIN</span>
                </button>
              </form>
            )}

            {pinSavedMsg && (
              <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                {pinSavedMsg}
              </p>
            )}
          </div>

          {/* Google Drive Storage Target & Account Switcher */}
          <div className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <CloudUpload className="h-4 w-4 text-emerald-600" />
                <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  Penyimpanan Google Drive Pilihan Pemilik
                </h3>
              </div>
              {hasDriveToken && (
                <button
                  type="button"
                  onClick={onSwitchGoogleAccount}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                >
                  <RefreshCw className="h-3 w-3" />
                  <span>Ganti Google Drive Lain</span>
                </button>
              )}
            </div>

            {!hasDriveToken ? (
              <div className="space-y-3">
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  Pilih akun Google Drive yang akan digunakan sebagai penyimpanan online aplikasi ini. Anda dapat menggantinya ke akun Google Drive lain kapan saja.
                </p>
                <button
                  type="button"
                  onClick={onGoogleSignIn}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <svg className="h-4 w-4 shrink-0" viewBox="0 0 48 48" aria-hidden="true">
                    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
                  </svg>
                  <span>Sign in with Google (Pilih Google Drive)</span>
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <p className="text-xs text-emerald-700 dark:text-emerald-400 font-medium">
                  Akun aktif: {googleUser?.email}
                </p>

                <form onSubmit={handleSaveDriveTarget} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                      Folder di Google Drive (Opsional)
                    </label>
                    <input
                      type="text"
                      value={folderDraft}
                      onChange={(e) => setFolderDraft(e.target.value)}
                      placeholder="KAS-ku"
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                      Nama Berkas Database (.json)
                    </label>
                    <input
                      type="text"
                      required
                      value={fileDraft}
                      onChange={(e) => setFileDraft(e.target.value)}
                      placeholder="KAS-ku-Database.json"
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono"
                    />
                  </div>

                  <div className="sm:col-span-2 flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="submit"
                      className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      Tetapkan Lokasi Drive
                    </button>
                    <button
                      type="button"
                      onClick={handleFetchDriveFiles}
                      disabled={loadingDriveFiles}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      <FolderOpen className="h-3.5 w-3.5" />
                      <span>{loadingDriveFiles ? 'Memuat...' : 'Pilih Berkas di Drive'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={onRequestDriveSync}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold ${accent.primaryBtn}`}
                    >
                      <CloudUpload className="h-3.5 w-3.5" />
                      <span>Sinkronkan Sekarang</span>
                    </button>
                  </div>
                </form>

                {driveFiles.length > 0 && (
                  <div className="border-t border-slate-100 dark:border-slate-800 pt-3 space-y-1.5 max-h-36 overflow-y-auto">
                    <p className="text-[11px] font-medium text-slate-500">
                      Berkas database tersedia pada Google Drive ini:
                    </p>
                    {driveFiles.map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => handleSelectExistingFile(f)}
                        className={`w-full text-left px-2.5 py-1.5 rounded-md text-xs flex items-center justify-between border ${
                          driveTarget.fileId === f.id || driveTarget.fileName === f.name
                            ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/30 font-medium'
                            : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
                        }`}
                      >
                        <span className="font-mono truncate">{f.name}</span>
                        <span className="text-[10px] text-slate-500 shrink-0">Pilih</span>
                      </button>
                    ))}
                  </div>
                )}

                {driveTargetMsg && (
                  <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                    {driveTargetMsg}
                  </p>
                )}
              </div>
            )}
          </div>
        </section>
      )}

      {/* Dynamic UI/UX Control Form */}
      <form
        onSubmit={handleSaveSettings}
        className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-6"
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Mode Operasional Aplikasi
            </label>
            <select
              value={draft.appMode ?? 'kasku'}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  appMode: e.target.value as 'kasku' | 'kasplus',
                })
              }
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            >
              <option value="kasku">KAS-ku (Standar — Fitur POS Nonaktif)</option>
              <option value="kasplus">KAS-plus (Mode POS Terintegrasi Aktif)</option>
            </select>
          </div>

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
              Warna Aksen Utama (Logo & Tombol)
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

          {draft.appMode === 'kasplus' && (
            <>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Tarif Pajak / PPN Default POS (%)
                </label>
                <input
                  type="number"
                  min={0}
                  max={50}
                  value={draft.posTaxRatePct ?? 0}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      posTaxRatePct: Math.max(0, Number(e.target.value) || 0),
                    })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono-tabular text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Catatan Kaki Struk POS
                </label>
                <input
                  type="text"
                  value={draft.posReceiptFooter ?? ''}
                  onChange={(e) =>
                    setDraft({ ...draft, posReceiptFooter: e.target.value })
                  }
                  placeholder="Terima kasih telah berbelanja!"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
              </div>
            </>
          )}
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
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4">
          {saveSuccess ? (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
              <Check className="h-4 w-4" />
              {saveSuccess}
            </span>
          ) : (
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Perubahan langsung tersimpan lokal dan ikut tersinkron ke Google Drive pilihan Anda saat mode online aktif.
            </span>
          )}

          <button
            type="submit"
            disabled={saving}
            className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-medium ${accent.primaryBtn}`}
          >
            <Save className="h-4 w-4" />
            <span>{saving ? 'Menyimpan...' : 'Simpan Pengaturan'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
