# konsupa.id — Sistem Informasi Pola Konsumsi Pangan Indonesia

Aplikasi web pendukung keputusan untuk menganalisis, memetakan, dan menjelajahi pola konsumsi pangan di **514 Kabupaten/Kota Indonesia** berbasis **8 kelompok pangan utama (standar Pola Pangan Harapan / PPH Bapanas)** serta rincian **26 jenis komoditas** (data bawaan Tahun 2024–2025, mendukung upload dataset tahun terbaru).

---

## Fitur & Halaman Aplikasi

1. **Sebaran & Jelajah Wilayah** *(Halaman Utama)*
   - **Peta Sebaran Pola Konsumsi Pangan:** Visualisasi interaktif 514 kabupaten/kota berdasarkan 4 tipe pola konsumsi pangan, **dropdown pemilih tahun** (`2024`, `2025`, serta tahun baru hasil upload), filter tipe pola, sorotan **Pola Campuran**, tooltip komposisi `%` pola, dan tombol **Reset 2024–2025**.
   - **Jelajah Wilayah *(scroll ke bawah atau klik titik di peta)*:** Pencarian kabupaten/kota lintas provinsi, bar **Komposisi Kecenderungan Pola Pangan**, komparasi 8 kelompok pangan terhadap standar PPH Bapanas (tabel & grafik), **Rekomendasi Tindakan Bapanas & Pemda**, rincian 26 komoditas (status Hijau/Biru Overachieve/Merah), dan 5 wilayah dengan profil konsumsi paling mirip.
2. **Cek Tipe Pola** *(Simulasi Kustom)*
   - **Form Input Pop-up (Modal):** Input 8 kelompok pangan (`gram/kapita/hari`) dengan validasi wajib terisi semua (`8/8`), nilai `0` diperbolehkan, angka negatif ditolak, serta *soft warning* jika nilai di luar rentang umum kab/kota Bapanas 2025.
   - **Layar Hasil:** Menampilkan tipe pola utama, komposisi persentase ke-4 tipe pola, indikator **Pola Campuran**, ringkasan 8 nilai input, dan hal yang perlu diperhatikan terhadap standar PPH.
3. **Upload Data** *(Dataset Terbaru)*
   - **Upload / Drag & Drop `.csv` (maks. 15 MB):** Validasi instan 5 kolom wajib (`Tahun`, `Kode_Wilayah`, `Kelompok_Bahan_Pangan`, `Komoditas`, `Konsumsi_Pangan`; kolom `No`, `Provinsi`, `Kabupaten_Kota` opsional) dan deteksi multi-tahun otomatis dari isi file (menolak periode yang sudah tersedia).
   - **5 Tahap Preprocessing Otomatis & Clustering GMM:** Audit/pembersihan baris kosong & duplikat, deteksi periode & normalisasi teks, pemisahan hierarki 8 kelompok vs 26 komoditas, pivot & konversi satuan ke `g/kapita/hari`, serta transformasi Yeo-Johnson & prediksi GMM. Dilengkapi tombol langsung ke hasil clustering di peta dan fitur hapus tahun upload.
4. **Tentang Model** *(Tombol di sebelah `514 Kab/Kota` pada Header)*
   - Penjelasan permasalahan, tahapan pengolahan data & Yeo-Johnson, alasan pemilihan GMM vs K-Means, tabel metrik evaluasi model, dan arsitektur integrasi ke sistem.

---

## 4 Tipe Pola Konsumsi Pangan (GMM)

| Tipe | Nama Pola |
|---|---|
| `0` | **Pola Beras/Serealia Tinggi** |
| `1` | **Pola Kacang-kacangan & Sayur-Buah Tinggi** |
| `2` | **Pola Umbi-umbian Tinggi** |
| `3` | **Pola Hewani & Minyak-Lemak Tinggi** |

---

## Struktur Proyek

```text
konsupa.id/
├── backend/
│   ├── app.py                        # REST API Flask (routing & validasi request)
│   ├── model_service.py              # Inferensi GMM + Yeo-Johnson, multi-tahun & preprocessing upload CSV
│   ├── artifacts/
│   │   ├── gmm_pangan_bundle.pkl     # Bundle model GMM, PowerTransformer (Yeo-Johnson), fitur, cluster_names & PPH
│   │   ├── hasil_clustering_gmm.csv  # Hasil clustering wilayah (2024, 2025, + tahun hasil upload)
│   │   └── komoditas_wilayah.csv     # Rincian 26 komoditas per wilayah per tahun
│   └── requirements.txt
├── frontend/
│   ├── public/
│   │   ├── logo.png                  # Logo resmi konsupa.id
│   │   ├── logo_bapanas.png          # Logo Badan Pangan Nasional
│   │   └── maskot.png                # Maskot Si Supa
│   ├── src/
│   │   ├── App.jsx                   # Layout utama, navigasi, state tahun & hasil upload
│   │   ├── api.js                    # Klien HTTP API (/api/*)
│   │   ├── clusterConfig.js          # Konfigurasi nama, deskripsi, dan warna 4 tipe pola pangan
│   │   ├── pphRecommendations.js     # Generator rekomendasi tindakan Bapanas berbasis standar PPH
│   │   ├── data/                     # Kamus metadata wilayah & fallback lokal 514 daerah
│   │   ├── components/
│   │   │   ├── PetaKlaster.jsx       # Peta sebaran, pemilih tahun, filter pola & reset data awal
│   │   │   ├── JelajahWilayah.jsx    # Profil PPH, rekomendasi Bapanas, 26 komoditas & wilayah mirip
│   │   │   ├── CekTipePola.jsx       # Pop-up form input 8 pangan & layar hasil tipe pola
│   │   │   ├── UploadData.jsx        # Upload CSV dataset terbaru & log 5 tahap preprocessing
│   │   │   └── MetodologiModel.jsx   # Halaman Tentang Model (metodologi, evaluasi & integrasi)
│   │   ├── App.css / index.css
│   │   └── main.jsx
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
└── docs/                             # Notebook EDA/Training, presentasi PPTX & panduan presentasi (present.md)
```

---

## Cara Menjalankan

### 1. Backend (Flask)
```bash
cd backend
python -m venv .venv
.venv\Scripts\activate          # Windows (Linux/Mac: source .venv/bin/activate)
pip install -r requirements.txt
python app.py                   # API berjalan di http://localhost:5000
```

### 2. Frontend (React + Vite)
```bash
cd frontend
npm install
npm run dev                     # Aplikasi berjalan di http://localhost:5173
```

Vite otomatis mem-proxy seluruh request `/api/*` ke `http://localhost:5000`.

---

## API Endpoints

| Method | Endpoint | Deskripsi |
|---|---|---|
| `GET` | `/api/health` | Liveness check |
| `GET` | `/api/years` | Daftar tahun dataset yang tersedia (`[2024, 2025, ...]`) |
| `DELETE` | `/api/years/<tahun>` | Hapus data tahun hasil upload (`> 2025`) |
| `POST` | `/api/years/reset` | Reset seluruh data kembali ke periode awal `2024–2025` |
| `POST` | `/api/upload-dataset` | Upload CSV baru, 5 tahap preprocessing otomatis & clustering GMM |
| `GET` | `/api/features` | Daftar & urutan 8 fitur kelompok pangan model GMM |
| `GET` | `/api/cluster-names` | Peta `cluster_id` → nama pola konsumsi |
| `POST` | `/api/predict` | Prediksi klaster GMM, distribusi probabilitas 4 klaster (`%`), `prob_max`, flag transisi, & wilayah mirip |
| `GET` | `/api/wilayah?tahun=YYYY` | Daftar seluruh 514 wilayah pada tahun terpilih beserta klaster & `prob_0..prob_3` |
| `GET` | `/api/wilayah/<nama>/komoditas?tahun=YYYY` | Detail 26 komoditas satu wilayah pada tahun terpilih |
| `GET` | `/api/klaster/<id>/profil` | Profil rata-rata konsumsi tiap klaster |
| `GET` | `/api/klaster/<id>/wilayah` | Daftar wilayah dalam klaster tertentu |
| `GET` | `/api/standar-pph` | Standar Pola Pangan Harapan (PPH) dari bundle model |
| `POST` | `/api/reload` | Reload artefak model (dev only) |
