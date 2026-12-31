# Menjalankan SAFERA di komputer lokal

Gunakan Node.js 22, pnpm, dan Python 3.13. Jalankan perintah dari direktori yang berisi `api.py` dan `package.json`.

## Instalasi pertama

```bash
pnpm install --frozen-lockfile
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
pnpm dev
```

Di Windows gunakan `py -m venv .venv` dan `.venv\Scripts\python.exe -m pip install -r requirements.txt` untuk dua langkah Python.

Untuk sesi berikutnya, jalankan `pnpm dev`. Peluncur memakai kembali layanan SAFERA yang aktif. Untuk menghentikan layanan yang baru dijalankan, tekan Ctrl+C di terminal tersebut.

## Mencoba aplikasi

1. [Halaman utama](http://127.0.0.1:5173/) menyediakan akun simulasi Dishub dan BPJS. Pilih **Ganti akun** untuk kembali. Data laporan pengemudi tersimpan di tab browser yang sama.
2. [Demo ANTAR](http://127.0.0.1:5173/prototipe-mitra) dapat diputar otomatis atau dicoba secara manual. Ketuk ikon ANTAR untuk memulai sendiri. Pemutaran otomatis berhenti saat tiba dan tidak mengirim laporan. Tombol **Dasbor K3** membuka ringkasan SAFERA di tab yang sama dan memilih akun demo Dishub. Di ponsel, buka **Menu demo** untuk menemukan tombol ini. Setelah mengirim laporan, pilih **Lihat di dasbor Dishub** untuk meninjau lokasinya.
3. [Uji SAFERA API](http://127.0.0.1:5173/uji-rute) menghitung dua rute dari data Banda Aceh. **Coba di ANTAR** membuka pilihan yang direkomendasikan. Peta di ANTAR merupakan ilustrasi. Peta halaman uji memakai koordinat hasil API.
4. [Dokumentasi API](http://127.0.0.1:8017/docs) menggunakan Swagger UI lokal dari pnpm. Buka **POST /api/demo/routes** lalu pilih **Try it out** dan **Execute**. Untuk mengirim dua kandidat sendiri gunakan **POST /api/v1/routes/evaluate**. Nilai `start` dan `edges` adalah indeks dari `data/devkit/graph.json`.

Indeks paparan merupakan hasil simulasi, bukan perkiraan langsung jumlah kecelakaan. Peta **Lengkap** memerlukan akses ke layanan ubin OpenStreetMap. Peta **Jalan** memakai data lokal.

## Pemeriksaan sebelum presentasi

Jalankan `pnpm lint` dan `pnpm build`. Jika hanya API yang perlu dijalankan, gunakan `pnpm run api`.
