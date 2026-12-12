# SOC-SQM-DASHBOARD

Dashboard statis untuk monitoring performa jaringan SOC-SQM.

## Struktur project
- `index.html` — struktur halaman dashboard.
- `style.css` — tampilan dashboard.
- `app.js` — pemrosesan data, filter, KPI, grafik, tabel, upload, dan Network Map.
- `auth.js` — autentikasi Supabase.
- `papaparse.min.js` — parser CSV/TSV/TXT.
- `data/manifest.json` — manifest data legacy yang masih dipakai untuk referensi file.

## Sumber data

Dashboard menggunakan Supabase sebagai sumber data utama:
- `raw_data_wilayah` — data performa berdasarkan Circle, Region, Branch, dan Kabupaten.
- `raw_data_sgw` — data performa traffic per SGW.
- `raw_data_dns` — data DNS Performance, terpisah dari Wilayah dan SGW Traffic.

Wilayah dan SGW menggunakan tampilan dashboard utama dengan state filter yang disimpan terpisah. DNS memiliki halaman, filter tanggal, periode, dan multi-select SGW sendiri.

## Format upload DNS

File CSV, TSV, atau TXT harus memiliki kolom berikut (nama header harus sesuai):
- `Time`
- `SGW`
- `DNS Query Delay(ms)`
- `DNS Query Fail Times(times)`
- `DNS Query Success Rate(%)`

Timestamp tanpa zona waktu diperlakukan sebagai WIB (UTC+07:00). Timestamp ISO yang menyertakan zona waktu dipertahankan sesuai zona waktunya.

Upload DNS menggunakan mode append/upsert dengan kunci unik `(event_time, sgw)`. Baris dengan pasangan waktu dan SGW yang sudah tersimpan akan dilewati; data Wilayah dan SGW Traffic tidak diubah oleh upload DNS.

Kolom numerik kosong atau bernilai `--` disimpan sebagai `NULL`, bukan nol.

## Konvensi data
- Raw Data Wilayah menyimpan traffic dalam Byte.
- Raw Data SGW menyimpan traffic dalam TB.
- Network Map hanya tersedia untuk sumber Wilayah. Titik peta merupakan agregasi regional, bukan koordinat GPS cabang karena data tidak menyediakan koordinat.

## Catatan database
Skrip pembuatan tabel dan kebijakan akses tersedia di `supabase/raw_data_dns.sql`. Jalankan skrip tersebut melalui SQL Editor hanya jika menyiapkan project Supabase baru atau tabel DNS belum tersedia. Skrip hanya menyentuh `raw_data_dns`; tidak mengubah tabel Wilayah, SGW, maupun `upload_batches`.

Tabel `raw_data_dns` harus tersedia pada project Supabase yang terhubung, dengan kolom:
`id`, `uploaded_at`, `event_time`, `sgw`, `dns_query_delay_ms`, `dns_query_fail_times`, dan `dns_query_success_rate`.

Pastikan unique index pada `(event_time, sgw)` dan kebijakan RLS memberi akses SELECT/INSERT kepada pengguna yang sudah login. Jangan menonaktifkan RLS untuk mengatasi masalah izin.
