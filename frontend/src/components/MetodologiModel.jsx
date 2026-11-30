/**
 * MetodologiModel.jsx — konsupa.id
 * Halaman Dokumentasi Teknis & Evaluasi Model Machine Learning (GMM + Yeo-Johnson)
 * Diakses dari tombol "Tentang Model" di sebelah badge "514 Kab/Kota" pada header.
 */

import { ArrowRight, CheckCircle2, Cpu, Database, GitBranch, Layers, BarChart3 } from "lucide-react";

const CARD_STYLE = {
  background: "#FFFFFF",
  border: "none",
  borderRadius: 14,
  padding: "20px 22px",
  boxShadow: "0 2px 10px rgba(19, 78, 24, 0.06)",
};

export default function MetodologiModel({ onNavigate }) {
  return (
    <div style={{ padding: "24px 24px 48px", display: "flex", flexDirection: "column", gap: 16 }}>
      {/* =====================================================================
          HERO BANNER (BOLD BAPANAS GREEN)
      ===================================================================== */}
      <div
        style={{
          background: "linear-gradient(135deg, #166520 0%, #134E18 100%)",
          borderRadius: 18,
          padding: "24px 28px",
          color: "#FFFFFF",
          boxShadow: "0 10px 24px rgba(19, 78, 24, 0.18)",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 16,
        }}
      >
        <div style={{ maxWidth: 820 }}>
          <span
            style={{
              fontSize: 10,
              fontWeight: 800,
              background: "#E5B324",
              color: "#134E18",
              padding: "3px 10px",
              borderRadius: 9999,
            }}
          >
            Dokumentasi Model &amp; Integrasi Sistem
          </span>
          <h1 style={{ fontSize: 22, fontWeight: 800, margin: "10px 0 6px 0", color: "#FFFFFF" }}>
            Arsitektur Machine Learning KONSUPA.ID
          </h1>
          <p style={{ fontSize: 12.5, color: "#EAF5EC", margin: 0, lineHeight: "19px" }}>
            Penjelasan menyeluruh mulai dari identifikasi masalah, pengolahan data &amp; transformasi Yeo-Johnson, pemilihan Gaussian Mixture Model (GMM), evaluasi metrik, hingga integrasi ke sistem informasi Bapanas.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate("peta")}
          style={{
            background: "#E5B324",
            color: "#134E18",
            border: "none",
            borderRadius: 9999,
            padding: "9px 18px",
            fontSize: 12,
            fontWeight: 800,
            display: "flex",
            alignItems: "center",
            gap: 6,
            cursor: "pointer",
          }}
        >
          <span>Kembali ke Peta</span>
          <ArrowRight size={14} />
        </button>
      </div>

      {/* =====================================================================
          1. PERMASALAHAN & KEBUTUHAN YANG DIIDENTIFIKASI
      ===================================================================== */}
      <div style={CARD_STYLE}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
          <Layers size={18} color="#134E18" />
          <h2 style={{ fontSize: 15, fontWeight: 800, color: "#134E18", margin: 0 }}>
            1. Permasalahan &amp; Kebutuhan yang Diidentifikasi
          </h2>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
          <div style={{ background: "#F4F8F5", borderRadius: 10, padding: "12px 14px" }}>
            <div style={{ fontSize: 12, fontWeight: 800, color: "#134E18", marginBottom: 4 }}>
              Permasalahan di Lapangan
            </div>
            <div style={{ fontSize: 11.5, color: "#374151", lineHeight: "18px" }}>
              Pola konsumsi pangan di 514 kabupaten/kota Indonesia sangat beragam (beras-sentris, umbi lokal di Papua, dominan nabati, hingga tinggi protein hewani). Angka rata-rata nasional saja tidak mampu memetakan kebutuhan spesifik tiap daerah maupun mendeteksi wilayah yang berada di masa peralihan pola konsumsi.
            </div>
          </div>
          <div style={{ background: "#F4F8F5", borderRadius: 10, padding: "12px 14px" }}>
            <div style={{ fontSize: 12, fontWeight: 800, color: "#134E18", marginBottom: 4 }}>
              Kebutuhan Sistem Pendukung Keputusan
            </div>
            <div style={{ fontSize: 11.5, color: "#374151", lineHeight: "18px" }}>
              Bapanas &amp; pemerintah daerah membutuhkan model clustering yang tidak hanya mengelompokkan 514 wilayah ke dalam 4 tipe pola utama, tetapi juga mengukur tingkat kecenderungan terhadap semua tipe pola, menandai wilayah pola campuran, dan membandingkannya dengan standar Pola Pangan Harapan (PPH).
            </div>
          </div>
        </div>
      </div>

      {/* =====================================================================
          2. PROSES IMPLEMENTASI MODEL (END-TO-END)
      ===================================================================== */}
      <div style={CARD_STYLE}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
          <Database size={18} color="#134E18" />
          <h2 style={{ fontSize: 15, fontWeight: 800, color: "#134E18", margin: 0 }}>
            2. Proses Implementasi Model (Pengolahan Data hingga Output)
          </h2>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 10 }}>
          {[
            {
              step: "Tahap 1: Audit & Cleaning",
              desc: "Mengolah data Bapanas 2024–2025 (1.028 baris = 514 kab/kota × 2 tahun), membersihkan missing value & duplikat, mengonversi satuan ke gram/kapita/hari, serta memisahkan 8 kelompok pangan inti dari 26 komoditas penyusun.",
            },
            {
              step: "Tahap 2: Transformasi Yeo-Johnson",
              desc: "Data konsumsi sangat miring (umbi-umbian hingga 1.201,9 g) dan memiliki nilai 0 g (buah/biji berminyak). PowerTransformer (Yeo-Johnson, standardize=True) mencari pangkat lambda optimal agar distribusi mendekati normal dan berskala mean 0, std 1.",
            },
            {
              step: "Tahap 3: Training GMM (EM)",
              desc: "Melatih GaussianMixture(n_components=4, covariance_type='full') menggunakan algoritma Expectation-Maximization (E-Step & M-Step) hingga konvergen stabil dalam 19 iterasi.",
            },
            {
              step: "Tahap 4: Paket Artefak & Output",
              desc: "Menyimpan model, transformer, urutan 8 fitur, nama 4 klaster, dan standar PPH dalam gmm_pangan_bundle.pkl. Output berupa Cluster (0–3), Prob_Max, komposisi % 4 klaster, dan penanda Pola Campuran (< 70%).",
            },
          ].map((item) => (
            <div key={item.step} style={{ background: "#F4F8F5", borderRadius: 10, padding: "12px 14px" }}>
              <div style={{ fontSize: 11.5, fontWeight: 800, color: "#134E18", marginBottom: 5 }}>
                {item.step}
              </div>
              <div style={{ fontSize: 11, color: "#374151", lineHeight: "16px" }}>
                {item.desc}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* =====================================================================
          3. ALASAN PEMILIHAN ALGORITMA & KOMPLEKSITAS
      ===================================================================== */}
      <div style={CARD_STYLE}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
          <Cpu size={18} color="#134E18" />
          <h2 style={{ fontSize: 15, fontWeight: 800, color: "#134E18", margin: 0 }}>
            3. Alasan Pemilihan Algoritma &amp; Kompleksitas Pengembangan
          </h2>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
          <div style={{ background: "#F9FAFB", borderLeft: "4px solid #DC2626", borderRadius: 8, padding: "12px 14px" }}>
            <div style={{ fontSize: 12, fontWeight: 800, color: "#991B1B", marginBottom: 5 }}>
              Keterbatasan K-Means &amp; StandardScaler
            </div>
            <ul style={{ margin: 0, paddingLeft: 16, fontSize: 11.5, color: "#374151", lineHeight: "18px" }}>
              <li><strong>Hard-clustering:</strong> K-Means memaksa tiap daerah masuk ke 1 klaster saja tanpa informasi wilayah peralihan/campuran.</li>
              <li><strong>Asumsi klaster bulat (spherical):</strong> Jarak Euclidean mengabaikan korelasi antar 8 kelompok pangan dan ukuran klaster yang tidak seimbang.</li>
              <li><strong>StandardScaler &amp; Box-Cox:</strong> StandardScaler tidak menghilangkan kemiringan ekstrem, sedangkan Box-Cox gagal pada nilai 0 g.</li>
            </ul>
          </div>

          <div style={{ background: "#F4F8F5", borderLeft: "4px solid #134E18", borderRadius: 8, padding: "12px 14px" }}>
            <div style={{ fontSize: 12, fontWeight: 800, color: "#134E18", marginBottom: 5 }}>
              Keunggulan &amp; Kompleksitas GMM + Yeo-Johnson
            </div>
            <ul style={{ margin: 0, paddingLeft: 16, fontSize: 11.5, color: "#374151", lineHeight: "18px" }}>
              <li><strong>Soft-clustering (predict_proba):</strong> Menghasilkan persentase kecenderungan ke semua 4 klaster sekaligus (total 100%).</li>
              <li><strong>Kovarians penuh (full):</strong> Mengestimasi matriks kovarians 8×8 untuk masing-masing dari 4 klaster sehingga mampu membentuk elips miring sesuai korelasi nyata antar kelompok pangan.</li>
              <li><strong>Transformasi parametrik MLE:</strong> Estimasi 8 parameter lambda Yeo-Johnson yang aman untuk nilai 0 g.</li>
            </ul>
          </div>
        </div>
      </div>

      {/* =====================================================================
          4. HASIL EVALUASI MODEL & JUSTIFIKASI
      ===================================================================== */}
      <div style={CARD_STYLE}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
          <BarChart3 size={18} color="#134E18" />
          <h2 style={{ fontSize: 15, fontWeight: 800, color: "#134E18", margin: 0 }}>
            4. Hasil Evaluasi Model &amp; Justifikasi Performa
          </h2>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1.1fr 0.9fr", gap: 14, alignItems: "start" }}>
          {/* Tabel Metrik */}
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 11.5 }}>
              <thead>
                <tr style={{ background: "#134E18", color: "#FFFFFF", textAlign: "left" }}>
                  <th style={{ padding: "8px 10px", borderRadius: "6px 0 0 0" }}>Metrik Evaluasi</th>
                  <th style={{ padding: "8px 10px" }}>Nilai Model Final</th>
                  <th style={{ padding: "8px 10px", borderRadius: "0 6px 0 0" }}>Keterangan</th>
                </tr>
              </thead>
              <tbody>
                {[
                  ["BIC (K=4, full)", "20.695,32", "Terendah dibanding K=2,3,5,6 serta unggul ~920 poin atas tied/diag/spherical"],
                  ["AIC (K=4, full)", "19.811,89", "Terendah di antara semua tipe kovarians"],
                  ["Avg. Log-Likelihood", "-9,4620", "Konvergen stabil (converged = True) dalam 19 iterasi EM"],
                  ["Median Prob_Max (2025)", "97,98%", "Mayoritas dari 514 wilayah terpetakan dengan ketegasan sangat tinggi"],
                  ["Wilayah Transisi (< 70%)", "42 wilayah (8,2%)", "Berhasil dideteksi sebagai wilayah berpola konsumsi campuran"],
                  ["Silhouette / DB / CHI", "0,1074 / 2,33 / 119,5", "Metrik geometri Euclidean pada ruang Yeo-Johnson"],
                ].map(([m, v, k], i) => (
                  <tr key={m} style={{ background: i % 2 === 0 ? "#F9FAFB" : "#FFFFFF" }}>
                    <td style={{ padding: "7px 10px", fontWeight: 700, color: "#143224" }}>{m}</td>
                    <td style={{ padding: "7px 10px", fontWeight: 800, color: "#134E18" }}>{v}</td>
                    <td style={{ padding: "7px 10px", color: "#4B5563" }}>{k}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Justifikasi */}
          <div style={{ background: "#F4F8F5", borderRadius: 10, padding: "14px 16px", display: "flex", flexDirection: "column", gap: 8 }}>
            <div style={{ fontSize: 12, fontWeight: 800, color: "#134E18" }}>
              Mengapa Performa Model Layak Digunakan?
            </div>
            <div style={{ fontSize: 11.5, color: "#374151", lineHeight: "17px" }}>
              Nilai Silhouette <strong>0,1074</strong> wajar terjadi karena pola konsumsi pangan antar kabupaten/kota bersifat <strong>kontinu dan bertumpang tindih</strong>, serta Silhouette mengasumsikan bentuk klaster bulat (bukan elips kovarians penuh milik GMM).
            </div>
            <div style={{ fontSize: 11.5, color: "#374151", lineHeight: "17px" }}>
              Keandalan model dibuktikan oleh <strong>BIC terendah (20.695,32)</strong>, konvergensi EM yang bersih, <strong>median Prob_Max 97,98%</strong>, serta kesesuaian domain pada 4 klaster 2025: Tipe 0 Beras/Serealia (95), Tipe 1 Kacang &amp; Sayur-Buah (152), Tipe 2 Umbi-umbian (33), dan Tipe 3 Hewani &amp; Minyak-Lemak (234).
            </div>
          </div>
        </div>
      </div>

      {/* =====================================================================
          5. INTEGRASI MODEL ML DENGAN SISTEM INFORMASI
      ===================================================================== */}
      <div style={CARD_STYLE}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
          <GitBranch size={18} color="#134E18" />
          <h2 style={{ fontSize: 15, fontWeight: 800, color: "#134E18", margin: 0 }}>
            5. Integrasi Model dengan Sistem Informasi &amp; Pemanfaatan Output
          </h2>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
          <div style={{ background: "#F4F8F5", borderRadius: 10, padding: "12px 14px" }}>
            <div style={{ fontSize: 12, fontWeight: 800, color: "#134E18", marginBottom: 6 }}>
              Alur Integrasi Backend &amp; Frontend
            </div>
            <div style={{ fontSize: 11.5, color: "#374151", lineHeight: "18px" }}>
              1. <strong>Startup Backend (`model_service.py`):</strong> Memuat `gmm_pangan_bundle.pkl` via `joblib.load`, memfilter `hasil_clustering_gmm.csv` dan `komoditas_wilayah.csv` ke Tahun 2025 (514 wilayah), serta menghitung `prob_0..prob_3`.<br />
              2. <strong>REST API Flask (`app.py`):</strong> Mengekspos endpoint `GET /api/wilayah`, `GET /api/wilayah/&lt;nama&gt;/komoditas`, dan `POST /api/predict`.<br />
              3. <strong>Inferensi Real-Time (`predict_cluster`):</strong> Menerima 8 input dari pop-up modal, menyusun DataFrame sesuai `bundle['features']`, menjalankan `transformer.transform()`, lalu `model.predict_proba()`.
            </div>
          </div>

          <div style={{ background: "#F4F8F5", borderRadius: 10, padding: "12px 14px" }}>
            <div style={{ fontSize: 12, fontWeight: 800, color: "#134E18", marginBottom: 6 }}>
              Pemanfaatan Output oleh Pengguna (Bapanas)
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 11.5, color: "#374151", lineHeight: "17px" }}>
              <div style={{ display: "flex", alignItems: "flex-start", gap: 6 }}>
                <CheckCircle2 size={14} color="#166520" style={{ flexShrink: 0, marginTop: 2 }} />
                <span><strong>Peta Sebaran 514 Wilayah:</strong> Menampilkan klaster daerah, filter provinsi/tipe, dan sorotan 42 wilayah Pola Campuran (`Prob_Max &lt; 70%`).</span>
              </div>
              <div style={{ display: "flex", alignItems: "flex-start", gap: 6 }}>
                <CheckCircle2 size={14} color="#166520" style={{ flexShrink: 0, marginTop: 2 }} />
                <span><strong>Profil &amp; Rekomendasi Daerah:</strong> Menampilkan bar komposisi kecenderungan pola (%), komparasi 8 kelompok pangan vs standar PPH, rekomendasi tindakan, dan 26 komoditas.</span>
              </div>
              <div style={{ display: "flex", alignItems: "flex-start", gap: 6 }}>
                <CheckCircle2 size={14} color="#166520" style={{ flexShrink: 0, marginTop: 2 }} />
                <span><strong>Simulasi Cek Tipe Pola:</strong> Pop-up input 8 pangan menghasilkan tipe pola utama, persentase 4 tipe pola, peringatan pola campuran, dan evaluasi PPH secara instan.</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
