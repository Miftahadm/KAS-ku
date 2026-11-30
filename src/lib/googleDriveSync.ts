import { initializeApp, getApps } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  type User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import { mergeEntitiesLWW } from './financeEngine';
import type { FinanceDataset } from '../types/finance';

export const SCOPES = ['https://www.googleapis.com/auth/drive.file'];
export const DEFAULT_DRIVE_FILENAME = 'KAS-ku-Database.json';
export const DEFAULT_DRIVE_FOLDER = 'KAS-ku';

export interface DriveStorageTarget {
  folderName: string;
  fileName: string;
  fileId?: string;
}

const app = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
const auth = getAuth(app);

function createGoogleProvider(): GoogleAuthProvider {
  const provider = new GoogleAuthProvider();
  for (const scope of SCOPES) {
    provider.addScope(scope);
  }
  // Selalu tampilkan pemilih akun agar pemilik dapat memilih atau mengganti Google Drive lainnya
  provider.setCustomParameters({ prompt: 'select_account' });
  return provider;
}

let isSigningIn = false;
// Access token held strictly in module memory — never persisted in localStorage/sessionStorage
let cachedAccessToken: string | null = null;

export function initGoogleAuth(
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: () => void
) {
  return onAuthStateChanged(auth, (user) => {
    if (user && cachedAccessToken) {
      onAuthSuccess?.(user, cachedAccessToken);
    } else if (!isSigningIn) {
      if (!user) cachedAccessToken = null;
      onAuthFailure?.();
    }
  });
}

export async function signInWithGoogleDrive(): Promise<{
  user: User;
  accessToken: string;
}> {
  try {
    isSigningIn = true;
    const provider = createGoogleProvider();
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Token akses Google Drive tidak diterima.');
    }
    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } finally {
    isSigningIn = false;
  }
}

export async function switchGoogleDriveAccount(): Promise<{
  user: User;
  accessToken: string;
}> {
  cachedAccessToken = null;
  await auth.signOut();
  return signInWithGoogleDrive();
}

export function getDriveAccessToken(): string | null {
  return cachedAccessToken;
}

export async function signOutGoogleDrive(): Promise<void> {
  cachedAccessToken = null;
  await auth.signOut();
}

export interface DriveFileMeta {
  id: string;
  name: string;
  modifiedTime?: string;
  parents?: string[];
}

function escapeDriveQuery(val: string): string {
  return val.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

export async function findOrCreateDriveFolder(
  accessToken: string,
  folderName: string
): Promise<string> {
  const cleanName = folderName.trim();
  const q = encodeURIComponent(
    `name='${escapeDriveQuery(cleanName)}' and mimeType='application/vnd.google-apps.folder' and trashed=false`
  );
  const searchRes = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name)&spaces=drive`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  if (!searchRes.ok) {
    throw new Error(`Gagal memeriksa folder Google Drive (HTTP ${searchRes.status}).`);
  }
  const searchJson = (await searchRes.json()) as { files?: Array<{ id: string; name: string }> };
  if (searchJson.files && searchJson.files.length > 0) {
    return searchJson.files[0].id;
  }

  const createRes = await fetch('https://www.googleapis.com/drive/v3/files?fields=id,name', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      name: cleanName,
      mimeType: 'application/vnd.google-apps.folder',
    }),
  });
  if (!createRes.ok) {
    throw new Error(`Gagal membuat folder di Google Drive (HTTP ${createRes.status}).`);
  }
  const created = (await createRes.json()) as { id: string };
  return created.id;
}

export async function listAppDriveFiles(accessToken: string): Promise<DriveFileMeta[]> {
  const q = encodeURIComponent(`mimeType='application/json' and trashed=false`);
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${q}&orderBy=modifiedTime desc&pageSize=20&fields=files(id,name,modifiedTime,parents)`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  if (!res.ok) {
    throw new Error(`Gagal membaca daftar berkas Google Drive (HTTP ${res.status}).`);
  }
  const data = (await res.json()) as { files?: DriveFileMeta[] };
  return data.files ?? [];
}

export async function findDriveDatabaseFile(
  accessToken: string,
  target: DriveStorageTarget
): Promise<{ file: DriveFileMeta | null; folderId?: string }> {
  const fileName = target.fileName.trim() || DEFAULT_DRIVE_FILENAME;
  let folderId: string | undefined;

  if (target.folderName.trim()) {
    folderId = await findOrCreateDriveFolder(accessToken, target.folderName.trim());
  }

  if (target.fileId) {
    const directRes = await fetch(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(target.fileId)}?fields=id,name,modifiedTime,trashed,parents`,
      { headers: { Authorization: `Bearer ${accessToken}` } }
    );
    if (directRes.ok) {
      const directFile = (await directRes.json()) as DriveFileMeta & { trashed?: boolean };
      if (!directFile.trashed) {
        return { file: directFile, folderId };
      }
    }
  }

  const parentFilter = folderId ? ` and '${folderId}' in parents` : '';
  const q = encodeURIComponent(
    `name='${escapeDriveQuery(fileName)}'${parentFilter} and trashed=false`
  );
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name,modifiedTime,parents)&spaces=drive`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  if (!res.ok) {
    throw new Error(`Gagal memeriksa berkas Google Drive (HTTP ${res.status}).`);
  }
  const data = (await res.json()) as { files?: DriveFileMeta[] };
  return { file: data.files?.[0] ?? null, folderId };
}

export async function readDatabaseFromDrive(
  accessToken: string,
  fileId: string
): Promise<FinanceDataset | null> {
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  if (!res.ok) {
    throw new Error(`Gagal membaca berkas Google Drive (HTTP ${res.status}).`);
  }
  const parsed = (await res.json()) as FinanceDataset;
  if (!parsed || !Array.isArray(parsed.wallets)) return null;
  return parsed;
}

export async function uploadDatabaseToDrive(
  accessToken: string,
  dataset: FinanceDataset,
  target: DriveStorageTarget,
  existingFileId?: string,
  folderId?: string
): Promise<DriveFileMeta> {
  const fileName = target.fileName.trim() || DEFAULT_DRIVE_FILENAME;
  const metadata: Record<string, unknown> = {
    name: fileName,
    mimeType: 'application/json',
    description: 'Database Offline-First KAS-ku (Manajemen Keuangan & Arus Kas)',
  };

  if (!existingFileId && folderId) {
    metadata.parents = [folderId];
  }

  const boundary = 'kasku_drive_sync_boundary';
  const body =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(metadata)}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(dataset, null, 2)}\r\n` +
    `--${boundary}--`;

  const url = existingFileId
    ? `https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(existingFileId)}?uploadType=multipart&fields=id,name,modifiedTime,parents`
    : `https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,modifiedTime,parents`;

  const res = await fetch(url, {
    method: existingFileId ? 'PATCH' : 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': `multipart/related; boundary=${boundary}`,
    },
    body,
  });

  if (!res.ok) {
    throw new Error(`Gagal menyimpan ke Google Drive (HTTP ${res.status}).`);
  }

  return (await res.json()) as DriveFileMeta;
}

export async function syncDatasetWithGoogleDrive(
  accessToken: string,
  localDataset: FinanceDataset,
  target: DriveStorageTarget
): Promise<{
  mergedDataset: FinanceDataset;
  driveFile: DriveFileMeta;
  resolvedConflicts: number;
}> {
  const { file: existingFile, folderId } = await findDriveDatabaseFile(accessToken, target);
  let remoteDataset: FinanceDataset | null = null;

  if (existingFile) {
    remoteDataset = await readDatabaseFromDrive(accessToken, existingFile.id);
  }

  let mergedDataset: FinanceDataset;
  let resolvedConflicts = 0;
  const nowIso = new Date().toISOString();

  if (remoteDataset) {
    const walletsMerge = mergeEntitiesLWW(remoteDataset.wallets ?? [], localDataset.wallets);
    const categoriesMerge = mergeEntitiesLWW(
      remoteDataset.categories ?? [],
      localDataset.categories
    );
    const txMerge = mergeEntitiesLWW(
      remoteDataset.transactions ?? [],
      localDataset.transactions.map((t) => ({ ...t, syncStatus: 'SYNCED' as const }))
    );
    const budgetsMerge = mergeEntitiesLWW(remoteDataset.budgets ?? [], localDataset.budgets);
    const posProductsMerge = mergeEntitiesLWW(
      remoteDataset.posProducts ?? [],
      localDataset.posProducts ?? []
    );
    const posOrdersMerge = mergeEntitiesLWW(
      remoteDataset.posOrders ?? [],
      (localDataset.posOrders ?? []).map((o) => ({ ...o, syncStatus: 'SYNCED' as const }))
    );
    const posCustomersMerge = mergeEntitiesLWW(
      remoteDataset.posCustomers ?? [],
      localDataset.posCustomers ?? []
    );
    const posShiftsMerge = mergeEntitiesLWW(
      remoteDataset.posShifts ?? [],
      localDataset.posShifts ?? []
    );

    const localSettingsTs = Date.parse(localDataset.appSettings?.updatedAt || '') || 0;
    const remoteSettingsTs = Date.parse(remoteDataset.appSettings?.updatedAt || '') || 0;
    const latestSettings =
      remoteSettingsTs > localSettingsTs ? remoteDataset.appSettings : localDataset.appSettings;

    resolvedConflicts =
      walletsMerge.conflictCount +
      categoriesMerge.conflictCount +
      txMerge.conflictCount +
      budgetsMerge.conflictCount +
      posProductsMerge.conflictCount +
      posOrdersMerge.conflictCount +
      posCustomersMerge.conflictCount +
      posShiftsMerge.conflictCount;

    mergedDataset = {
      wallets: walletsMerge.merged,
      categories: categoriesMerge.merged,
      transactions: txMerge.merged.sort((a, b) => b.occurredAt.localeCompare(a.occurredAt)),
      budgets: budgetsMerge.merged,
      posProducts: posProductsMerge.merged,
      posOrders: posOrdersMerge.merged.sort((a, b) => b.occurredAt.localeCompare(a.occurredAt)),
      posCustomers: posCustomersMerge.merged,
      posShifts: posShiftsMerge.merged.sort((a, b) => b.openedAt.localeCompare(a.openedAt)),
      appSettings: latestSettings,
      lastSyncedAt: nowIso,
    };
  } else {
    mergedDataset = {
      ...localDataset,
      transactions: localDataset.transactions.map((t) => ({
        ...t,
        syncStatus: 'SYNCED' as const,
      })),
      posOrders: (localDataset.posOrders ?? []).map((o) => ({
        ...o,
        syncStatus: 'SYNCED' as const,
      })),
      lastSyncedAt: nowIso,
    };
  }

  const savedFile = await uploadDatabaseToDrive(
    accessToken,
    mergedDataset,
    target,
    existingFile?.id,
    folderId
  );

  return {
    mergedDataset,
    driveFile: savedFile,
    resolvedConflicts,
  };
}
