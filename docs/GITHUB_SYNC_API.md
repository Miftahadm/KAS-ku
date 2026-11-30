# Dokumentasi API Sinkronisasi GitHub & Admin CMS — KAS-ku

## 1. Gambaran Umum Arsitektur Dual-Mode
KAS-ku menggunakan pola **Offline-First**:
1. Seluruh mutasi transaksi, dompet, kategori, dan anggaran ditulis langsung ke database lokal perangkat (**IndexedDB / SQLite**).
2. Mutasi dicatat ke dalam `sync_queue` dengan status `PENDING`.
3. Saat koneksi online aktif, klien memanggil `POST /api/sync/github` untuk menyatukan perubahan lokal dan cloud secara deterministik tanpa konflik (**Last-Write-Wins berdasarkan `updatedAt` + `syncVersion`**).

---

## 2. Endpoint Sinkronisasi & Operasional

### `GET /api/bootstrap`
Mengambil snapshot awal (`wallets`, `categories`, `transactions`, `budgets`, `appSettings`) dan status sinkronisasi cloud terakhir.

### `POST /api/sync/github`
Melakukan rekonsiliasi dua arah antara klien offline dan server store, serta mendorong snapshot terstruktur ke repositori GitHub melalui GitHub Contents API (`PUT /repos/{owner}/{repo}/contents/snapshots/kasku-backup.json`) apabila `GITHUB_ACCESS_TOKEN` dan `GITHUB_REPO` dikonfigurasi di `.env`.

**Request Body:**
```json
{
  "clientId": "web-client-01",
  "lastSyncedAt": "2026-11-30T00:00:00.000Z",
  "mutations": [
    {
      "id": "mut-101",
      "entity": "transaction",
      "action": "UPSERT",
      "payload": { "...": "..." },
      "queuedAt": "2026-11-30T00:15:00.000Z"
    }
  ],
  "snapshot": {
    "wallets": [],
    "categories": [],
    "transactions": [],
    "budgets": []
  }
}
```

**Response (`200 OK`):**
```json
{
  "ok": true,
  "mergedAt": "2026-11-30T00:20:00.000Z",
  "resolvedConflicts": 0,
  "acceptedMutations": 1,
  "githubSync": {
    "mode": "github-api | local-cloud-ledger",
    "commitSha": "7f9a21...",
    "filePath": "snapshots/kasku-backup.json"
  },
  "data": {
    "wallets": [],
    "categories": [],
    "transactions": [],
    "budgets": [],
    "appSettings": {}
  }
}
```

---

## 3. Endpoint Admin CMS Terenkripsi (Lapisan Keamanan)

| Method | Endpoint | Auth | Deskripsi |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/admin/status` | Publik | Memeriksa apakah kredensial admin sudah di-set via `ADMIN_SECRET_HASH` atau klaim pertama. |
| `POST` | `/api/admin/claim` | Publik (Sekali) | Mengklaim PIN Admin pertama saat `ADMIN_SECRET_HASH` belum diisi; di-hash dengan `scrypt`. |
| `POST` | `/api/admin/login` | Publik | Memverifikasi PIN di server (`timingSafeEqual`) dan mengembalikan token `Bearer`. |
| `PUT` | `/api/admin/settings` | `Bearer Token` | Memperbarui konfigurasi UI/UX dinamis (`AppSettings`), tema, teks header, dan URL APK. |

---

## 4. Endpoint Monitoring Lapisan 6 (`POST /api/monitoring/alert`)
Mengirimkan payload error kritis atau ringkasan arus kas harian ke:
- **Sentry** (jika `SENTRY_DSN` terkonfigurasi)
- **Telegram Bot API** (jika `TELEGRAM_BOT_TOKEN` & `TELEGRAM_CHAT_ID` terkonfigurasi)
- **Zapier / Custom Webhook** (jika `ZAPIER_WEBHOOK_URL` terkonfigurasi)
