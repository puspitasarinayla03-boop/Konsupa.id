/**
 * UploadData.jsx — konsupa.id
 * Halaman Upload Dataset Terbaru (.csv):
 * - Drag & drop / pilih file .csv (maks 15 MB)
 * - Validasi instan 5 kolom wajib (Tahun, Kode_Wilayah, Kelompok_Bahan_Pangan, Komoditas, Konsumsi_Pangan)
 * - Kolom No, Provinsi, Kabupaten_Kota bersifat opsional
 * - Deteksi periode tahun otomatis dari CSV & tolak periode yang sudah tersedia (2024–2025)
 * - Menampilkan 5 langkah preprocessing otomatis & hasil clustering GMM
 */

import { useState, useRef } from "react";
import {
  Upload,
  FileSpreadsheet,
  CheckCircle2,
  AlertCircle,
  RotateCcw,
  ArrowRight,
  Loader2,
  Info,
  X,
} from "lucide-react";
import { uploadDataset, deleteUploadedYear } from "../api.js";

const MAX_FILE_SIZE_MB = 15;
const MAX_FILE_BYTES = MAX_FILE_SIZE_MB * 1024 * 1024;

const REQUIRED_COLS = [
  "Tahun",
  "Kode_Wilayah",
  "Kelompok_Bahan_Pangan",
  "Komoditas",
  "Konsumsi_Pangan",
];

const DEFAULT_STEPS = [
  {
    step: 1,
    title: "Audit & Pembersihan Baris Kosong / Duplikat",
    placeholder: "Mendeteksi pemisah kolom (; atau ,), membersihkan token rusak (#REF!, -), serta menghapus baris kosong dan duplikat.",
  },
  {
    step: 2,
    title: "Deteksi Periode & Normalisasi Wilayah/Kategori",
    placeholder: "Membaca kolom Tahun otomatis, menormalisasi teks kategori pangan, dan menyinkronkan Kode_Wilayah.",
  },
  {
    step: 3,
    title: "Pemisahan Hierarki 8 Kelompok vs 26 Komoditas",
    placeholder: "Memisahkan baris total 8 kelompok pangan utama dari baris rincian 26 komoditas penyusun.",
  },
  {
    step: 4,
    title: "Pivot Tabel Lebar & Konversi Satuan (g/kapita/hari)",
    placeholder: "Membentuk tabel lebar per wilayah dan mengonversi satuan ke gram/kapita/hari.",
  },
  {
    step: 5,
    title: "Transformasi Yeo-Johnson & Clustering GMM",
    placeholder: "Menerapkan PowerTransformer (Yeo-Johnson) dan model GMM untuk memetakan wilayah ke 4 tipe pola.",
  },
];

export default function UploadData({
  availableYears = [2024, 2025],
  uploadResult = null,
  onSetUploadResult,
  onYearsChanged,
  onUploadSuccess,
}) {
  const fileInputRef = useRef(null);
  const [selectedFile, setSelectedFile] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const [validationError, setValidationError] = useState(null);
  const [detectedYearPreview, setDetectedYearPreview] = useState(null);
  const [isValidFile, setIsValidFile] = useState(false);

  const [loading, setLoading] = useState(false);
  const [serverError, setServerError] = useState(null);

  const setUploadResult = (val) => {
    if (onSetUploadResult) onSetUploadResult(val);
  };

  const inspectCsvFile = (file) => {
    setServerError(null);
    setUploadResult(null);
    setValidationError(null);
    setDetectedYearPreview(null);
    setIsValidFile(false);

    if (!file) return;

    if (!file.name.toLowerCase().endsWith(".csv")) {
      setSelectedFile(file);
      setValidationError("Format file tidak didukung. Harap unggah file berekstensi .csv saja.");
      return;
    }

    if (file.size > MAX_FILE_BYTES) {
      setSelectedFile(file);
      setValidationError(`Ukuran file (${(file.size / (1024 * 1024)).toFixed(2)} MB) melebihi batas maksimal ${MAX_FILE_SIZE_MB} MB.`);
      return;
    }

    setSelectedFile(file);

    // Baca seluruh file CSV untuk validasi header & deteksi semua periode Tahun
    const reader = new FileReader();
    reader.onload = (e) => {
      const text = String(e.target?.result || "");
      const lines = text.split(/\r?\n/);
      let headerLine = "";
      let headerIdx = -1;
      for (let i = 0; i < lines.length; i++) {
        if (lines[i].trim() !== "") {
          headerLine = lines[i].replace(/^\uFEFF/, "");
          headerIdx = i;
          break;
        }
      }
      if (headerIdx === -1 || lines.length < 2) {
        setValidationError("File CSV kosong atau tidak memiliki baris data.");
        return;
      }

      const sep = (headerLine.match(/;/g) || []).length >= (headerLine.match(/,/g) || []).length ? ";" : ",";
      const headers = headerLine.split(sep).map((h) => h.trim().replace(/^"|"$/g, ""));

      const missing = REQUIRED_COLS.filter((col) => !headers.includes(col));
      if (missing.length > 0) {
        setValidationError(
          `Struktur kolom tidak lengkap, kolom wajib tidak terdeteksi: ${missing.join(", ")}.`
        );
        return;
      }

      // Deteksi semua tahun unik di seluruh baris file
      const tahunIdx = headers.indexOf("Tahun");
      const foundYears = new Set();
      for (let i = headerIdx + 1; i < lines.length; i++) {
        const line = lines[i];
        if (!line || !line.trim()) continue;
        const cols = line.split(sep);
        const y = parseInt((cols[tahunIdx] || "").trim().replace(/^"|"$/g, ""), 10);
        if (!isNaN(y) && y > 1900 && y < 2100) {
          foundYears.add(y);
        }
      }

      if (foundYears.size > 0) {
        const yearsArr = Array.from(foundYears).sort((a, b) => a - b);
        setDetectedYearPreview(yearsArr.join(", "));
        const conflict = yearsArr.filter((y) => availableYears.includes(y) || y <= 2025);
        if (conflict.length > 0) {
          setValidationError(
            `Periode tahun ${conflict.join(", ")} sudah tersedia atau termasuk periode lama (2024–2025). Harap unggah data tahun terbaru (2026 ke atas).`
          );
          return;
        }
      }

      setIsValidFile(true);
    };
    reader.onerror = () => {
      setValidationError("Gagal membaca file CSV di browser.");
    };
    reader.readAsText(file);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) inspectCsvFile(file);
  };

  const handleReset = () => {
    setSelectedFile(null);
    setValidationError(null);
    setDetectedYearPreview(null);
    setIsValidFile(false);
    setServerError(null);
    setUploadResult(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleSubmit = async () => {
    if (!selectedFile || !isValidFile || loading) return;

    setLoading(true);
    setServerError(null);
    try {
      const res = await uploadDataset(selectedFile);
      if (res?.data) {
        setUploadResult(res.data);
        if (onYearsChanged) onYearsChanged();
      } else {
        throw new Error("Format respons server tidak sesuai.");
      }
    } catch (err) {
      setServerError(err.message || "Gagal memproses dataset CSV.");
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteYear = async (yr) => {
    setServerError(null);
    setValidationError(null);
    try {
      await deleteUploadedYear(yr);
      if (uploadResult?.years?.includes(yr) || uploadResult?.tahun === yr) {
        setUploadResult(null);
      }
      if (onYearsChanged) onYearsChanged();
      if (selectedFile) {
        setTimeout(() => inspectCsvFile(selectedFile), 150);
      }
    } catch (err) {
      setServerError(err.message || `Gagal menghapus data Tahun ${yr}.`);
    }
  };

  const stepsToDisplay = uploadResult?.steps || DEFAULT_STEPS;

  return (
    <div style={{ padding: "24px 24px 48px", display: "flex", flexDirection: "column", gap: 16 }}>
      {/* TOP BANNER */}
      <div
        style={{
          background: "#FFFFFF",
          border: "none",
          borderRadius: 14,
          padding: "16px 20px",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 12,
          boxShadow: "0 2px 10px rgba(19, 78, 24, 0.06)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <img
            src="/maskot.png"
            alt="Si Supa"
            style={{ width: 42, height: 42, objectFit: "contain", flexShrink: 0 }}
          />
          <div>
            <h1 style={{ fontSize: 18, fontWeight: 800, color: "#134E18", margin: 0 }}>
              Upload Dataset Terbaru
            </h1>
            <p style={{ fontSize: 11.5, color: "#546E60", margin: "2px 0 0 0" }}>
              Unggah dataset mentah berformat .csv untuk dijalankan preprocessing otomatis dan pemetaan klaster GMM.
            </p>
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
          <div
            style={{
              background: "#F0FDF4",
              borderRadius: 9999,
              padding: "5px 12px",
              fontSize: 11,
              fontWeight: 700,
              color: "#134E18",
              display: "flex",
              alignItems: "center",
              gap: 6,
            }}
          >
            <Info size={13} />
            <span>Data bawaan: {availableYears.filter((y) => y <= 2025).join(", ")}</span>
          </div>
          {availableYears
            .filter((y) => y > 2025)
            .map((yr) => (
              <span
                key={yr}
                style={{
                  background: "#134E18",
                  color: "#FFFFFF",
                  borderRadius: 9999,
                  padding: "4px 10px",
                  fontSize: 11,
                  fontWeight: 700,
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                }}
              >
                <span>Upload: {yr}</span>
                <button
                  type="button"
                  onClick={() => handleDeleteYear(yr)}
                  title={`Hapus data Tahun ${yr}`}
                  style={{
                    background: "rgba(255,255,255,0.2)",
                    border: "none",
                    borderRadius: 9999,
                    width: 16,
                    height: 16,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    color: "#FFFFFF",
                    cursor: "pointer",
                    padding: 0,
                  }}
                >
                  <X size={11} />
                </button>
              </span>
            ))}
        </div>
      </div>

      {/* 2-COLUMN LAYOUT: LEFT UPLOAD CARD, RIGHT 5-STEP PREPROCESSING LOG */}
      <div style={{ display: "grid", gridTemplateColumns: "0.95fr 1.05fr", gap: 16, alignItems: "start" }}>
        {/* LEFT COLUMN: UPLOAD CARD */}
        <div
          style={{
            background: "#FFFFFF",
            border: "none",
            borderRadius: 16,
            padding: "20px 22px",
            boxShadow: "0 2px 10px rgba(19, 78, 24, 0.06)",
            display: "flex",
            flexDirection: "column",
            gap: 14,
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <h2 style={{ fontSize: 14.5, fontWeight: 800, color: "#134E18", margin: 0 }}>
              Unggah File Dataset (.csv)
            </h2>
            <span style={{ fontSize: 10.5, fontWeight: 700, color: "#546E60" }}>
              Maks. {MAX_FILE_SIZE_MB} MB
            </span>
          </div>

          {/* Drag & Drop Zone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            style={{
              background: isDragging ? "#ECFDF5" : "#F4F8F5",
              border: `2px dashed ${isDragging ? "#166520" : validationError ? "#DC2626" : isValidFile ? "#16A34A" : "#9CA3AF"}`,
              borderRadius: 14,
              padding: "28px 20px",
              textAlign: "center",
              cursor: "pointer",
              transition: "all 0.15s ease",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 8,
            }}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              style={{ display: "none" }}
              onChange={(e) => inspectCsvFile(e.target.files?.[0])}
            />
            <div
              style={{
                width: 46,
                height: 46,
                borderRadius: 9999,
                background: isValidFile ? "#134E18" : "#FFFFFF",
                color: isValidFile ? "#FFFFFF" : "#134E18",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                boxShadow: "0 2px 8px rgba(19, 78, 24, 0.12)",
              }}
            >
              {selectedFile ? <FileSpreadsheet size={22} /> : <Upload size={22} />}
            </div>

            {selectedFile ? (
              <div>
                <div style={{ fontSize: 13, fontWeight: 800, color: "#134E18" }}>
                  {selectedFile.name}
                </div>
                <div style={{ fontSize: 11, color: "#546E60", marginTop: 2 }}>
                  {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB
                  {detectedYearPreview ? ` • Tahun terdeteksi: ${detectedYearPreview}` : ""}
                </div>
              </div>
            ) : (
              <div>
                <div style={{ fontSize: 13, fontWeight: 700, color: "#134E18" }}>
                  Tarik &amp; lepas file .csv di sini, atau klik untuk memilih
                </div>
                <div style={{ fontSize: 11, color: "#546E60", marginTop: 3 }}>
                  Hanya menerima berkas CSV dataset konsumsi pangan
                </div>
              </div>
            )}
          </div>

          {/* Info Kolom Wajib */}
          <div style={{ background: "#F9FAFB", borderRadius: 10, padding: "10px 12px", fontSize: 11, color: "#374151", lineHeight: "17px" }}>
            <strong style={{ color: "#134E18" }}>5 Kolom Wajib:</strong>{" "}
            <code>Tahun</code>, <code>Kode_Wilayah</code>, <code>Kelompok_Bahan_Pangan</code>, <code>Komoditas</code>, <code>Konsumsi_Pangan</code>.
            <div style={{ color: "#6B7280", marginTop: 2 }}>
              Kolom <code>No</code>, <code>Provinsi</code>, dan <code>Kabupaten_Kota</code> bersifat opsional. Periode tahun dideteksi otomatis dari isi file.
            </div>
          </div>

          {/* Error / Validation Alert */}
          {(validationError || serverError) && (
            <div
              style={{
                background: "#FEF2F2",
                borderLeft: "4px solid #DC2626",
                borderRadius: 8,
                padding: "10px 12px",
                display: "flex",
                alignItems: "flex-start",
                gap: 8,
                fontSize: 11.5,
                fontWeight: 600,
                color: "#991B1B",
                lineHeight: "17px",
              }}
            >
              <AlertCircle size={16} color="#DC2626" style={{ flexShrink: 0, marginTop: 1 }} />
              <span>{validationError || serverError}</span>
            </div>
          )}

          {/* Action Buttons */}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, paddingTop: 4 }}>
            <button
              type="button"
              onClick={handleReset}
              disabled={!selectedFile && !uploadResult}
              style={{
                background: "#F3F4F6",
                color: "#374151",
                border: "none",
                borderRadius: 9999,
                padding: "9px 16px",
                fontSize: 12,
                fontWeight: 700,
                display: "flex",
                alignItems: "center",
                gap: 6,
                cursor: selectedFile || uploadResult ? "pointer" : "not-allowed",
                opacity: selectedFile || uploadResult ? 1 : 0.5,
              }}
            >
              <RotateCcw size={13} />
              Reset
            </button>

            <button
              type="button"
              onClick={handleSubmit}
              disabled={!isValidFile || loading}
              style={{
                background: isValidFile && !loading
                  ? "linear-gradient(135deg, #167D26 0%, #134E18 100%)"
                  : "#9CA3AF",
                color: "#FFFFFF",
                border: "none",
                borderRadius: 9999,
                padding: "9px 20px",
                fontSize: 12,
                fontWeight: 700,
                display: "flex",
                alignItems: "center",
                gap: 7,
                cursor: isValidFile && !loading ? "pointer" : "not-allowed",
                boxShadow: isValidFile && !loading ? "0 4px 12px rgba(19, 78, 24, 0.22)" : "none",
              }}
            >
              {loading ? <Loader2 size={14} className="spin" /> : <Upload size={14} />}
              {loading ? "Memproses & Clustering..." : "Proses & Clustering Data"}
            </button>
          </div>
        </div>

        {/* RIGHT COLUMN: 5 STEP PREPROCESSING & CLUSTERING LOG */}
        <div
          style={{
            background: "#FFFFFF",
            border: "none",
            borderRadius: 16,
            padding: "20px 22px",
            boxShadow: "0 2px 10px rgba(19, 78, 24, 0.06)",
            display: "flex",
            flexDirection: "column",
            gap: 12,
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <h2 style={{ fontSize: 14.5, fontWeight: 800, color: "#134E18", margin: 0 }}>
              5 Tahap Preprocessing &amp; Clustering Otomatis
            </h2>
            {uploadResult && (
              <span
                style={{
                  background: "#134E18",
                  color: "#FFFFFF",
                  fontSize: 10.5,
                  fontWeight: 800,
                  padding: "3px 10px",
                  borderRadius: 9999,
                }}
              >
                Tahun {(uploadResult.years || [uploadResult.tahun]).join(", ")} Selesai
              </span>
            )}
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 9 }}>
            {stepsToDisplay.map((st) => {
              const isDone = Boolean(uploadResult);
              return (
                <div
                  key={st.step}
                  style={{
                    background: isDone ? "#F4F8F5" : "#F9FAFB",
                    borderLeft: `4px solid ${isDone ? "#134E18" : loading ? "#E5B324" : "#D1D5DB"}`,
                    borderRadius: 8,
                    padding: "10px 14px",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 7, marginBottom: 3 }}>
                    {isDone ? (
                      <CheckCircle2 size={15} color="#134E18" />
                    ) : (
                      <span
                        style={{
                          width: 17,
                          height: 17,
                          borderRadius: 9999,
                          background: loading ? "#E5B324" : "#E5E7EB",
                          color: loading ? "#134E18" : "#374151",
                          fontSize: 10,
                          fontWeight: 800,
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                      >
                        {st.step}
                      </span>
                    )}
                    <span style={{ fontSize: 12, fontWeight: 800, color: "#143224" }}>
                      {st.title}
                    </span>
                  </div>
                  <div style={{ fontSize: 11, color: "#374151", lineHeight: "16px", paddingLeft: 24 }}>
                    {isDone ? st.summary : st.placeholder}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Bottom-right CTA to view clustering result in PetaKlaster */}
          {uploadResult && (
            <div style={{ display: "flex", justifyContent: "flex-end", paddingTop: 6 }}>
              <button
                type="button"
                onClick={() => onUploadSuccess && onUploadSuccess(uploadResult.tahun)}
                style={{
                  background: "linear-gradient(135deg, #167D26 0%, #134E18 100%)",
                  color: "#FFFFFF",
                  border: "none",
                  borderRadius: 9999,
                  padding: "10px 20px",
                  fontSize: 12,
                  fontWeight: 800,
                  display: "flex",
                  alignItems: "center",
                  gap: 7,
                  cursor: "pointer",
                  boxShadow: "0 4px 12px rgba(19, 78, 24, 0.22)",
                }}
              >
                <span>Lihat Hasil Clustering Tahun {uploadResult.tahun}</span>
                <ArrowRight size={14} />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
