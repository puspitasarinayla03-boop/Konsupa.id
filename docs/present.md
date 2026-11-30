# Panduan & Naskah Presentasi Kelompok — KONSUPA.ID

**Judul Project:** KONSUPA.ID — Sistem Informasi Pemetaan Pola Konsumsi Pangan Indonesia  
**Pendekatan:** *PowerTransformer (Yeo-Johnson)* + *Gaussian Mixture Model (GMM)*  
**Target Pengguna / Stakeholder:** Badan Pangan Nasional (Bapanas) & Pemerintah Daerah  
**Cakupan Data:** 514 Kabupaten/Kota Indonesia (2024–2025, total 1.028 baris; tampilan aktif peta Tahun 2025 = 514 wilayah unik)

---

## 1. Pembagian Peran & Alur Presentasi

| Urutan | Penyaji | Fokus Materi | Keterkaitan Rubrik Utama |
|---|---|---|---|
| **1** | **Adinda** | Masalah, Dataset, EDA & Preprocessing (*Yeo-Johnson PowerTransformer*) | *Implementasi model (25%)*, *Metode & kompleksitas (15%)*, *Keterlibatan pengembangan model (25%)* |
| **2** | **Zilfa** | Model Training GMM, Alasan Pilih GMM vs K-Means, Evaluasi & Justifikasi | *Metode & kompleksitas (15%)*, *Evaluasi model (15%)*, *Penguasaan teknis (20%)*, *Analisis & pertanggungjawaban (15%)* |
| **3** | **Nayla** | Integrasi Model (`pkl` $\rightarrow$ Flask API $\rightarrow$ React UI), Pemanfaatan Output & Live Demo | *Integrasi & fungsionalitas (25%)*, *Penyelesaian masalah (20%)*, *Keterlibatan integrasi sistem (20%)* |

> **Tips Penilaian Individu:** Saat sesi tanya jawab, pastikan ketiganya bisa menjelaskan alur besar project secara utuh (*Kontribusi perancangan solusi* & *Penguasaan teknis*), tidak hanya bagian masing-masing.

---

## 2. Bagian 1 — Adinda: EDA, Preprocessing & Yeo-Johnson

### A. Masalah & Kebutuhan yang Diidentifikasi
- Pola konsumsi pangan di **514 kabupaten/kota Indonesia** sangat beragam (ada yang beras-sentris, tinggi umbi lokal di Papua, tinggi kacang-sayur, hingga tinggi pangan hewani-lemak).
- Rata-rata nasional saja tidak cukup bagi **Bapanas** untuk merancang intervensi pangan per daerah.
- Diperlukan pengelompokan otomatis yang mampu membaca profil konsumsi 8 kelompok pangan sekaligus membandingkannya dengan standar **Pola Pangan Harapan (PPH)**.

### B. Sumber Dataset & Tahapan EDA (`docs/EDA_n_Preprocessing.ipynb`)
1. **Struktur Data Awal & Pemisahan Hierarki:**
   - Dataset Bapanas 2024–2025 berisi baris **8 kelompok pangan utama** dan **26 komoditas penyusun**.
   - Pada tahap EDA dilakukan pemisahan struktur hierarki agar baris total 8 kelompok tidak tercampur dengan 26 komoditas:
     - **8 Fitur Utama (`gram/kapita/hari`):** `padi-padian`, `umbi-umbian`, `pangan hewani`, `minyak dan lemak`, `buah/biji berminyak`, `kacang-kacangan`, `gula`, `sayur dan buah`.
     - **26 Komoditas Pelengkap:** disimpan terpisah di `komoditas_wilayah.csv` untuk detail profil wilayah di web.
2. **Audit Kualitas Data (Bagian A & B):**
   - Pemeriksaan *missing value*, duplikasi, konsistensi nama/kode wilayah (`Kode_Wilayah` 514 kabupaten/kota × 2 tahun = **1.028 baris**), serta konversi satuan ke **gram/kapita/hari** dalam format tabel lebar (*wide format*).
3. **Temuan EDA Data Bersih (Bagian C):**
   - **Distribusi sangat miring (*right-skewed*) & mengandung outlier ekstrem:**
     - `umbi-umbian`: min `3,0 g`, median `43,0 g`, maks `1.201,9 g/hari` (wilayah pegunungan Papua).
     - `buah/biji berminyak`: min `0,0 g`, median `2,5 g`, maks `26,8 g/hari`.
     - `padi-padian`: `41,4 – 450,1 g/hari` (median `283,6 g`).
     - `sayur dan buah`: `118,6 – 444,7 g/hari` (median `248,6 g`).

### C. Mengapa & Bagaimana Cara Kerja *PowerTransformer (Yeo-Johnson)*
- **Kenapa tidak cukup `StandardScaler` saja?**  
  `StandardScaler` hanya menggeser mean ke `0` dan standar deviasi ke `1`, **tetapi tidak memperbaiki kemiringan distribusi (*skewness*)**. Jika data tetap miring, algoritma clustering berbasis distribusi Gaussian akan terdistorsi oleh outlier seperti `umbi-umbian = 1.201,9 g`.
- **Kenapa Yeo-Johnson (bukan Box-Cox)?**  
  *Box-Cox* mewajibkan semua nilai $> 0$, sedangkan data kita memiliki nilai **`0,0 g`** (pada `buah/biji berminyak`). **Yeo-Johnson** aman untuk nilai `0` maupun negatif.
- **Cara Kerja Yeo-Johnson (`method='yeo-johnson', standardize=True`):**
  1. Untuk tiap fitur, sistem mencari parameter pangkat optimal **$\lambda$** menggunakan *Maximum Likelihood Estimation (MLE)* agar sebaran datanya paling mendekati kurva normal (lonceng simetris).
  2. Mentransformasi nilai $y \ge 0$ dengan rumus:
     $$\psi(\lambda, y) = \begin{cases} \dfrac{(y + 1)^\lambda - 1}{\lambda}, & \lambda \neq 0 \\[4pt] \ln(y + 1), & \lambda = 0 \end{cases}$$
     *(Contoh $\lambda$ terlatih di model kita: `umbi-umbian` $\lambda = -0{,}338$ untuk menekan ekor panjang >1.000 g; `buah/biji berminyak` $\lambda = -0{,}210$; `pangan hewani` $\lambda = 0{,}989$ karena sudah hampir normal; `padi-padian` $\lambda = 1{,}825$.)*
  3. Menstandarkan hasil transformasi ke **mean = `0`** dan **standar deviasi = `1`**.
  4. Objek `transformer` terlatih disimpan bersama model di `gmm_pangan_bundle.pkl` agar data baru saat prediksi memakai parameter $\lambda$, mean, dan std yang **persis sama**.

---

## 3. Bagian 2 — Zilfa: Model Training, Evaluasi & Justifikasi

### A. Mengapa Beralih dari K-Means ke Gaussian Mixture Model (GMM)?
- **Permasalahan pada K-Means:**
  1. **Bersifat *Hard-Clustering*:** K-Means memaksa setiap daerah masuk ke **1 klaster saja** tanpa informasi seberapa kuat kecocokannya. Padahal di dunia nyata, banyak kabupaten/kota berada di **perbatasan/transisi** antar dua pola konsumsi.
  2. **Asumsi Bentuk Klaster Bola (*Spherical*):** K-Means memakai jarak Euclidean biasa, sehingga mengasumsikan semua klaster berbentuk bulat dengan ukuran/varians yang sama. Padahal 8 kelompok pangan saling berkorelasi (mis. saat konsumsi beras turun, umbi atau hewani ikut bergeser).
- **Keunggulan GMM (`n_components=4`, `covariance_type='full'`):**
  1. **Bersifat *Soft-Clustering*:** Memodelkan data sebagai campuran 4 distribusi Gaussian multivariat dan menghasilkan **probabilitas keanggotaan (`predict_proba`)** ke seluruh 4 klaster (total `100%`), misal *Nagan Raya* = `47,9%` Tipe 3 + `34,9%` Tipe 0 + `17,1%` Tipe 1.
  2. **Kovarians Penuh (`full`):** Setiap klaster memiliki pusat $\mu_k$ dan matriks kovarians penuh $\Sigma_k$, sehingga bentuk klaster bisa berupa elips miring yang mengikuti korelasi alami antar 8 kelompok pangan.
  3. **Deteksi Wilayah Transisi:** Daerah dengan probabilitas tertinggi `Prob_Max < 0,70` otomatis terdeteksi sebagai **wilayah pola campuran**.

### B. Langkah Training GMM (Algoritma *Expectation-Maximization* / EM)
1. **Inisialisasi:** Tentukan $K = 4$ komponen, inisialisasi bobot $\pi_k$, pusat $\mu_k$, dan matriks kovarians $\Sigma_k$.
2. **E-Step (*Expectation*):** Hitung probabilitas posterior (*responsibility*) $\gamma(z_{ik})$ setiap wilayah $x_i$ terhadap tiap klaster $k$.
3. **M-Step (*Maximization*):** Perbarui $\mu_k$, $\Sigma_k$, dan $\pi_k$ secara terbobot menggunakan $\gamma(z_{ik})$ untuk memaksimalkan *log-likelihood*.
4. **Konvergensi:** Ulangi E-Step & M-Step hingga perubahan *log-likelihood* konvergen — pada model final kita, EM konvergen bersih (`converged = True`) dalam **19 iterasi**.

### C. Hasil Evaluasi Model & Pemilihan Konfigurasi Terbaik (`docs/Model Training.ipynb`)
1. **Penentuan Jumlah Klaster Optimal ($K = 4$) dengan BIC:**
   - `K = 2`: BIC = `21.228,34`
   - `K = 3`: BIC = `20.923,73`
   - **`K = 4`: BIC = `20.695,32` (Terendah / Optimal)**
   - `K = 5`: BIC = `20.748,23`
   - `K = 6`: BIC = `20.798,60`
2. **Perbandingan Tipe Kovarians (pada `K = 4`):**
   - **`full`:** **BIC = `20.695,32`**, **AIC = `19.811,89`**, **Avg. Log-Likelihood = `-9,4620`** (unggul ~920 poin BIC dibanding `tied` = `21.615,33`, `diag` = `21.628,42`, dan `spherical` = `21.974,75`).
   - Metrik geometri pada ruang Yeo-Johnson (`full`): *Silhouette Score* = `0,1074`, *Davies-Bouldin Index* = `2,3327`, *Calinski-Harabasz* = `119,51`.
3. **Stabilitas Probabilitas & Sebaran Klaster (Data Aktif Tahun 2025 — 514 Wilayah):**
   - **Median `Prob_Max` = `0,9798` (`97,98%`)**: Mayoritas wilayah terpetakan dengan keyakinan sangat tinggi.
   - **Wilayah Transisi (`Prob_Max < 0,70`) = `42` wilayah (`8,2%`)**.
   - **Distribusi 4 Klaster (2025):**
     - **Tipe 0 — Pola Beras/Serealia Tinggi:** `95` wilayah (`18,5%`) | rata-rata padi-padian `314,9 g`
     - **Tipe 1 — Pola Kacang-kacangan & Sayur-Buah Tinggi:** `152` wilayah (`29,6%`) | rata-rata kacang `34,8 g`, sayur-buah `279,0 g`
     - **Tipe 2 — Pola Umbi-umbian Tinggi:** `33` wilayah (`6,4%`) | rata-rata umbi `297,7 g`, padi-padian `179,7 g`
     - **Tipe 3 — Pola Hewani & Minyak-Lemak Tinggi:** `234` wilayah (`45,5%`) | rata-rata hewani `153,4 g`, minyak `29,9 g`

### D. Justifikasi Performa (Mengapa Silhouette `0,1074` Tetap Layak?)
- Pola konsumsi antar kabupaten/kota di Indonesia bersifat **kontinu dan bertumpang tindih (*overlapping*)**, bukan klaster diskret yang terpisah jauh.
- *Silhouette Score* mengukur jarak Euclidean dan mengasumsikan klaster berbentuk bola (*spherical*), sehingga memberi penalti pada klaster elips penuh milik GMM.
- Evaluasi GMM yang tepat adalah **BIC (`20.695,32`)**, **AIC (`19.811,89`)**, **konvergensi EM (`19` iterasi)**, dan **ketajaman probabilitas posterior (median `97,98%`)**, serta kemampuannya menangkap **42 wilayah transisi** yang tidak terlihat di K-Means.

---

## 4. Bagian 3 — Nayla: Integrasi Model & Pemanfaatan di Sistem (KONSUPA.ID)

### A. Arsitektur Integrasi End-to-End
1. **Paket Artefak Model (`backend/artifacts/`):**
   - `gmm_pangan_bundle.pkl` berisi dictionary lengkap: `model` (GMM terlatih), `transformer` (Yeo-Johnson terlatih), `features` (urutan 8 fitur), `cluster_names`, `pph` (standar PPH), `n_components`, dan `transformer_name`.
   - `hasil_clustering_gmm.csv` (hasil klaster seluruh wilayah) & `komoditas_wilayah.csv` (26 komoditas).
2. **Service Layer (`backend/model_service.py`):**
   - Memuat `gmm_pangan_bundle.pkl` sekali saat startup (`joblib.load`).
   - Memfilter data peta/tabel ke **`Tahun == 2025`** agar tiap `Kode_Wilayah` tampil 1 kali (514 wilayah) dan menghitung probabilitas ke-4 klaster tiap wilayah (`prob_0..prob_3`).
   - Alur fungsi **`predict_cluster(input_values)`** untuk data baru:
     1. Validasi seluruh 8 fitur wajib terisi (nilai `0` diperbolehkan, negatif `< 0` ditolak).
     2. Susun ke `pd.DataFrame` sesuai urutan `bundle['features']`.
     3. Transformasi dengan `bundle['transformer'].transform(x_new)` (Yeo-Johnson).
     4. Hitung probabilitas via `proba = bundle['model'].predict_proba(x_scaled)[0]`.
     5. Ambil `cluster_id = int(np.argmax(proba))`, `prob_max`, persentase 4 klaster (`probabilities`), dan flag `is_transition = prob_max < 0.7`.
3. **REST API Layer (`backend/app.py`):**
   - `GET /api/wilayah` $\rightarrow$ 514 wilayah Tahun 2025 beserta klaster, koordinat proyeksi 2D, dan `prob_0..prob_3`.
   - `GET /api/wilayah/<nama>/komoditas` $\rightarrow$ rincian 26 komoditas wilayah Tahun 2025.
   - `POST /api/predict` $\rightarrow$ menerima 8 input konsumsi baru, mengembalikan hasil klaster, komposisi probabilitas 4 klaster, flag transisi, dan 5 wilayah mirip.
   - `GET /api/standar-pph`, `GET /api/klaster/<id>/profil`, `POST /api/reload`.
4. **Frontend Layer (React + Vite — 2 Layar Utama + 1 Pop-up Modal):**
   - **Layar 1 — Sebaran & Jelajah Wilayah** (`PetaKlaster.jsx` + `JelajahWilayah.jsx`):
     - Peta sebaran 514 kabupaten/kota (2025), filter tipe pola & provinsi, sorot **Pola Campuran** (`Prob_Max < 70%`), tooltip komposisi persentase pola.
     - Detail wilayah terpilih: card Bapanas tegas dengan bar **Komposisi Kecenderungan Pola Pangan**, tabel/grafik **Komparasi 8 Kelompok Pangan vs Standar PPH**, **Rekomendasi Tindakan Bapanas & Pemda** (*Merah* = di bawah standar, *Biru* = melebihi standar/overachieve, *Hijau* = memenuhi), rincian **26 Komoditas**, dan **5 Wilayah Paling Mirip**.
   - **Layar 2 — Cek Tipe Pola** (`CekTipePola.jsx`):
     - **Pop-up Modal Input** 8 kelompok pangan (`8/8` wajib terisi, `0` diperbolehkan, tidak boleh negatif) dengan *soft warning* jika angka di luar rentang umum kab/kota Indonesia.
     - Setelah submit, pop-up menutup dan menampilkan **Tipe Pola Utama**, peringatan **Pola Campuran** (jika `prob_max < 70%`), bar **Komposisi Kecenderungan 4 Tipe Pola (%)**, ringkasan input, serta **Hal yang Perlu Diperhatikan (Standar PPH)**.

### B. Alur Live Demo (Disarankan ~2–3 Menit)
1. Buka `http://localhost:5173/` (pastikan Flask `:5000` & Vite `:5173` berjalan).
2. **Demo Layar 1 (Atas — Peta):** Tunjukkan filter tipe pola / provinsi dan centang **Sorot Pola Campuran** untuk memperlihatkan wilayah transisi (hover titik seperti *Nagan Raya* untuk melihat komposisi `%` antar klaster).
3. **Demo Layar 1 (Bawah — Jelajah Wilayah):** Klik satu titik atau cari wilayah, tunjukkan bar komposisi pola, tabel PPH, **Rekomendasi Tindakan Bapanas & Pemda**, dan 26 komoditas (status Hijau / Biru Overachieve / Merah).
4. **Demo Layar 2 (Cek Tipe Pola):** Klik tab **Cek Tipe Pola**, masukkan contoh skenario pada pop-up modal (mis. skenario umbi tinggi: `Padi-padian=180, Umbi-umbian=300, Hewani=120, Minyak=29, Buah/Biji=1, Kacang=10, Gula=20, Sayur=245`), klik **Cek Tipe Pola**, lalu tunjukkan hasil Tipe 2, komposisi `%`, dan rekomendasi PPH-nya.

---

## 5. Checklist Pemetaan ke Rubrik Penilaian

### Rubrik Kelompok (Target: *Excellent* di Semua Kriteria)
- [x] **Implementasi model (25%):** Pipeline lengkap dari `EDA_n_Preprocessing.ipynb` $\rightarrow$ `Model Training.ipynb` $\rightarrow$ `gmm_pangan_bundle.pkl` berjalan baik.
- [x] **Metode & kompleksitas (15%):** Justifikasi jelas mengapa Yeo-Johnson (data *skewed* + ada nilai `0`) dan GMM `full` (klaster elips berkorelasi + *soft-clustering* wilayah transisi) menggantikan K-Means.
- [x] **Penyelesaian masalah (20%):** Output model langsung menjawab kebutuhan Bapanas (pemetaan 514 daerah, deteksi pola campuran, komparasi PPH, rekomendasi tindakan, dan simulasi input baru).
- [x] **Evaluasi model (15%):** Evaluasi menyeluruh menggunakan BIC (`20.695,32`), AIC (`19.811,89`), Log-Likelihood (`-9,4620`), Silhouette (`0,1074`), Davies-Bouldin (`2,3327`), dan median `Prob_Max` (`97,98%`).
- [x] **Integrasi & fungsionalitas (25%):** Model terintegrasi penuh lewat Flask REST API (`model_service.py` + `app.py`) ke React UI 2 layar + pop-up modal.

---

## 6. Bank Pertanyaan Dosen & Cara Menjawab (*Defense*)

1. **T: Kenapa pakai GMM, bukan K-Means saja?**  
   **J:** K-Means memaksa *hard-clustering* dengan asumsi klaster berbentuk bulat (jarak Euclidean), sehingga kehilangan informasi wilayah peralihan dan korelasi antar 8 kelompok pangan. GMM menghasilkan probabilitas ke seluruh 4 klaster (*soft-clustering*), mendukung bentuk elips miring (`covariance_type='full'`), dan mampu mendeteksi 42 wilayah pola campuran (`Prob_Max < 0,70`).

2. **T: Kenapa Silhouette Score cuma `0,1074`? Bukannya itu rendah?**  
   **J:** *Silhouette* mengasumsikan klaster terpisah tegas dan berbentuk bola, padahal data konsumsi pangan antar kabupaten/kota bersifat kontinu dan *overlapping*. Untuk model probabilistik GMM dengan kovarians penuh, metrik yang tepat adalah **BIC (`20.695,32` — terendah di $K=4$)**, **konvergensi EM (19 iterasi)**, dan **median `Prob_Max` (`97,98%`)**.

3. **T: Kenapa tidak pakai *Average Log-Likelihood* saja untuk memilih $K$?**  
   **J:** *Log-likelihood* hampir selalu naik jika $K$ diperbesar (rentan *overfitting*). Kita memakainya untuk cek konvergensi EM, sedangkan pemilihan $K=4$ dan `full` menggunakan **BIC/AIC** yang memberi penalti kompleksitas parameter.

4. **T: Kenapa preprocessing pakai Yeo-Johnson, bukan StandardScaler atau Box-Cox?**  
   **J:** `StandardScaler` tidak menghilangkan kemiringan ekstrem (mis. `umbi-umbian` hingga `1.201,9 g`), sedangkan *Box-Cox* tidak bisa memproses nilai `0,0 g` pada `buah/biji berminyak`. Yeo-Johnson menormalkan distribusi, aman untuk nilai `0`, lalu menstandarkan mean `0` dan std `1`.

5. **T: Kenapa Kepulauan Anambas masuk Tipe 2 (*Pola Umbi-umbian Tinggi*) padahal umbinya hanya `36 g`?**  
   **J:** Model menilai 8 dimensi sekaligus. Anambas masuk ke Tipe 2 karena 3 fitur lainnya identik dengan ciri Tipe 2 (*padi-padian* rendah `222 g`, *kacang-kacangan* rendah `12 g`, *buah/biji berminyak* rendah `2 g`). Nama klaster adalah label rata-rata kelompok (`297,7 g`), dan untuk kebijakan daerah sistem tetap membaca **Komparasi PPH** per wilayah (yang tetap menandai umbi Anambas di bawah standar).

6. **T: Kenapa sistem belum menyediakan upload dataset tahun 2026?**  
   **J:** Dashboard ini adalah *Decision Support System* untuk pengambil keputusan Bapanas dengan data resmi terkurasi, bukan portal upload data mentah. Namun secara teknis: (a) data 2026 sudah bisa diuji satuan di **Cek Tipe Pola**, (b) skema CSV sudah memiliki kolom `Tahun`, dan (c) backend sudah memisahkan artefak di `backend/artifacts/` serta memiliki endpoint `POST /api/reload` sehingga siap diperbarui kapan saja saat data resmi 2026 terbit.
