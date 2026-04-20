# FreeRADIUS Dashboard

Aplikasi web untuk memonitor dan mengelola FreeRADIUS server secara real-time.

## Stack
- Backend: Node.js + Express 4.x
- Database: PostgreSQL (via `pg`)
- Frontend: HTML + CSS + JavaScript vanilla + Chart.js (CDN)

## Setup

1. Clone repo dan install dependencies:
```bash
npm install
```

2. Salin `.env` dan sesuaikan konfigurasi:
```bash
cp .env.example .env
```

3. Isi `.env` dengan kredensial database FreeRADIUS kamu:
```
DB_HOST=localhost
DB_PORT=5432
DB_NAME=radius
DB_USER=radius
DB_PASSWORD=your_password_here
APP_PORT=3000
```

4. Test koneksi database:
```bash
node -e "require('./config/db').query('SELECT 1').then(()=>console.log('DB OK')).catch(e=>console.error('DB Error:',e.message))"
```

5. Jalankan server:
```bash
npm run dev
```

6. Buka browser: http://localhost:3000

## API Endpoints

| Method | Endpoint | Deskripsi |
|--------|----------|-----------|
| GET | /api/health | Health check + status DB |
| GET | /api/stats | Ringkasan dashboard |
| GET | /api/stats/auth-hourly | Auth per jam hari ini |
| GET | /api/stats/auth-methods | Distribusi metode autentikasi |
| GET | /api/sessions | Sesi aktif |
| DELETE | /api/sessions/:id | Disconnect sesi |
| GET | /api/users | Daftar user |
| POST | /api/users | Tambah user |
| DELETE | /api/users/:username | Hapus user |
| GET | /api/users/groups | Daftar group |
| GET | /api/nas | Daftar NAS |
| POST | /api/nas | Tambah NAS |
| DELETE | /api/nas/:id | Hapus NAS |
| GET | /api/logs | Auth log |
| GET | /api/accounting | Riwayat sesi |
| GET | /api/accounting/top-users | Top 10 user by usage |
