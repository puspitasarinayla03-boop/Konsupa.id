"""
model_service.py
~~~~~~~~~~~~~~~~
Semua logika bisnis model Gaussian Mixture Model (GMM) pangan:
- Memuat artefak (gmm_pangan_bundle.pkl + hasil_clustering_gmm.csv + komoditas_wilayah.csv)
- Mendukung multi-tahun (2024, 2025, serta dataset tahun terbaru hasil upload)
- Transformasi Yeo-Johnson & inferensi soft-clustering GMM (predict_proba)
- Preprocessing otomatis 5 tahap & batch clustering untuk upload CSV tahun baru
"""

import io
import json
import joblib
import pandas as pd
import numpy as np
from pathlib import Path
from sklearn.decomposition import PCA

ARTIFACTS_DIR = Path(__file__).parent / "artifacts"
FRONTEND_WILAYAH_JSON = Path(__file__).resolve().parent.parent / "frontend" / "src" / "data" / "data_wilayah.json"

# ---------------------------------------------------------------------------
# Singleton: artefak dimuat sekali
# ---------------------------------------------------------------------------
_model_bundle     = None
_df_wilayah_all   = None   # Semua tahun di hasil_clustering_gmm.csv
_df_wilayah       = None   # Tahun terbaru (default untuk profil & similar regions)
_df_komoditas_all = None   # Semua tahun di komoditas_wilayah.csv
_df_profil        = None
_df_standar       = None
_pca_variance     = None

REQUIRED_UPLOAD_COLS = [
    "Tahun",
    "Kode_Wilayah",
    "Kelompok_Bahan_Pangan",
    "Komoditas",
    "Konsumsi_Pangan",
]

DEFAULT_FEATURES = [
    "padi-padian",
    "umbi-umbian",
    "pangan hewani",
    "minyak dan lemak",
    "buah/biji berminyak",
    "kacang-kacangan",
    "gula",
    "sayur dan buah",
]

DEFAULT_CLUSTER_NAMES = {
    0: "Pola Beras/Serealia Tinggi",
    1: "Pola Kacang-kacangan & Sayur-Buah Tinggi",
    2: "Pola Umbi-umbian Tinggi",
    3: "Pola Hewani & Minyak-Lemak Tinggi",
}

DEFAULT_PPH = {
    "padi-padian": 275,
    "umbi-umbian": 100,
    "pangan hewani": 150,
    "minyak dan lemak": 20,
    "buah/biji berminyak": 10,
    "kacang-kacangan": 35,
    "gula": 30,
    "sayur dan buah": 250,
}

DEFAULT_MEDIANS = {
    "padi-padian": 289.0,
    "umbi-umbian": 38.4,
    "pangan hewani": 132.3,
    "minyak dan lemak": 28.0,
    "buah/biji berminyak": 2.7,
    "kacang-kacangan": 20.3,
    "gula": 21.6,
    "sayur dan buah": 242.4,
}


def _load_wilayah_metadata() -> dict:
    """Muat mapping Kode_Wilayah -> {Kabupaten_Kota, Provinsi} dari data_wilayah.json jika tersedia."""
    if not FRONTEND_WILAYAH_JSON.exists():
        return {}
    try:
        with open(FRONTEND_WILAYAH_JSON, "r", encoding="utf-8") as f:
            records = json.load(f)
        return {
            int(r["Kode_Wilayah"]): {
                "Kabupaten_Kota": r.get("Kabupaten_Kota", ""),
                "Provinsi": r.get("Provinsi", ""),
            }
            for r in records
            if "Kode_Wilayah" in r
        }
    except Exception:
        return {}


def _load_artifacts():
    """Muat semua artefak GMM ke memori (dipanggil sekali)."""
    global _model_bundle, _df_wilayah_all, _df_wilayah, _df_komoditas_all, _df_profil, _df_standar, _pca_variance

    bundle_path = ARTIFACTS_DIR / "gmm_pangan_bundle.pkl"
    if not bundle_path.exists():
        raise FileNotFoundError(
            f"Bundle model GMM belum ditemukan di {bundle_path}. "
            "Pastikan file gmm_pangan_bundle.pkl berada di folder artifacts/."
        )

    _model_bundle = joblib.load(bundle_path)
    features = _model_bundle.get("features", DEFAULT_FEATURES)
    transformer = _model_bundle["transformer"]
    model = _model_bundle["model"]

    gmm_csv_path = ARTIFACTS_DIR / "hasil_clustering_gmm.csv"
    if not gmm_csv_path.exists():
        raise FileNotFoundError(f"File hasil clustering tidak ditemukan di {gmm_csv_path}.")

    df_gmm = pd.read_csv(gmm_csv_path)
    if "Tahun" in df_gmm.columns:
        df_gmm["Tahun"] = df_gmm["Tahun"].astype(int)
        df_gmm = df_gmm.drop_duplicates(subset=["Tahun", "Kode_Wilayah"]).reset_index(drop=True)
    else:
        df_gmm = df_gmm.drop_duplicates(subset=["Kode_Wilayah"]).reset_index(drop=True)

    meta_map = _load_wilayah_metadata()
    if "Kabupaten_Kota" not in df_gmm.columns:
        df_gmm["Kabupaten_Kota"] = df_gmm["Kode_Wilayah"].map(
            lambda k: meta_map.get(int(k), {}).get("Kabupaten_Kota", f"Wilayah {k}")
        )
    if "Provinsi" not in df_gmm.columns:
        df_gmm["Provinsi"] = df_gmm["Kode_Wilayah"].map(
            lambda k: meta_map.get(int(k), {}).get("Provinsi", "")
        )

    df_gmm["Cluster"] = df_gmm["Cluster"].astype(int)
    df_gmm["cluster"] = df_gmm["Cluster"]
    if "Prob_Max" in df_gmm.columns:
        df_gmm["Prob_Max"] = df_gmm["Prob_Max"].astype(float)
        df_gmm["prob_max"] = df_gmm["Prob_Max"]

    if all(f in df_gmm.columns for f in features):
        X_scaled = transformer.transform(df_gmm[features])
        probas = model.predict_proba(X_scaled)
        for cid in range(probas.shape[1]):
            df_gmm[f"prob_{cid}"] = np.round(probas[:, cid] * 100, 1)

        pca = PCA(n_components=2, random_state=42)
        coords = pca.fit_transform(X_scaled)
        df_gmm["pc1"] = np.round(coords[:, 0], 4)
        df_gmm["pc2"] = np.round(coords[:, 1], 4)
        _pca_variance = (
            round(float(pca.explained_variance_ratio_[0]) * 100, 1),
            round(float(pca.explained_variance_ratio_[1]) * 100, 1),
        )

    _df_wilayah_all = df_gmm

    # Default aktif: Tahun 2025 jika ada, atau tahun terbaru
    if "Tahun" in df_gmm.columns and not df_gmm.empty:
        years = sorted(df_gmm["Tahun"].unique().tolist())
        default_year = max(years) if max(years) > 2025 else (2025 if 2025 in years else max(years))
        _df_wilayah = df_gmm[df_gmm["Tahun"] == default_year].copy().reset_index(drop=True)
    else:
        _df_wilayah = df_gmm.copy()

    # Muat komoditas semua tahun
    komoditas_path = ARTIFACTS_DIR / "komoditas_wilayah.csv"
    df_kom = pd.read_csv(komoditas_path)
    if "Tahun" in df_kom.columns:
        df_kom["Tahun"] = df_kom["Tahun"].astype(int)
        df_kom = df_kom.drop_duplicates(subset=["Tahun", "Kode_Wilayah"]).reset_index(drop=True)
    else:
        df_kom = df_kom.drop_duplicates(subset=["Kode_Wilayah"]).reset_index(drop=True)
    _df_komoditas_all = df_kom

    # Profil klaster dari tahun default
    cluster_names = _model_bundle.get("cluster_names", DEFAULT_CLUSTER_NAMES)
    profil_rows = []
    total_wilayah = len(_df_wilayah)
    for cid in sorted(cluster_names.keys()):
        sub = _df_wilayah[_df_wilayah["Cluster"] == cid]
        row = {
            "Cluster": int(cid),
            "cluster_name": cluster_names[cid],
            "jumlah_wilayah": int(len(sub)),
            "persentase": round((len(sub) / total_wilayah) * 100, 1) if total_wilayah else 0.0,
        }
        for f in features:
            row[f] = round(float(sub[f].mean()), 2) if not sub.empty and f in sub.columns else 0.0
        if "Prob_Max" in sub.columns and not sub.empty:
            row["avg_prob_max"] = round(float(sub["Prob_Max"].mean()), 4)
        profil_rows.append(row)
    _df_profil = pd.DataFrame(profil_rows)

    pph_dict = _model_bundle.get("pph", DEFAULT_PPH)
    _df_standar = pd.DataFrame([
        {"kelompok_pangan": k, "standar_gram": v}
        for k, v in pph_dict.items()
    ])


def _ensure_loaded():
    if _model_bundle is None:
        _load_artifacts()


def get_available_years() -> list:
    """Kembalikan daftar tahun yang tersedia di dataset hasil clustering (terurut)."""
    _ensure_loaded()
    if "Tahun" in _df_wilayah_all.columns:
        return sorted([int(y) for y in _df_wilayah_all["Tahun"].unique().tolist()])
    return [2025]


def get_features() -> list:
    """Kembalikan daftar & urutan 8 fitur yang dipakai model GMM."""
    _ensure_loaded()
    return list(_model_bundle.get("features", DEFAULT_FEATURES))


def get_cluster_names() -> dict:
    """Kembalikan peta {cluster_id: nama_pola}."""
    try:
        _ensure_loaded()
        raw = _model_bundle.get("cluster_names", DEFAULT_CLUSTER_NAMES)
        return {int(k): v for k, v in raw.items()}
    except FileNotFoundError:
        return DEFAULT_CLUSTER_NAMES


def predict_cluster(input_values: dict) -> dict:
    """
    Tentukan klaster GMM & distribusi probabilitas keanggotaan untuk satu record input.
    Wajib seluruh 8 fitur terisi (nilai 0 diperbolehkan, nilai negatif ditolak).
    """
    _ensure_loaded()

    if not isinstance(input_values, dict):
        raise ValueError("Parameter input harus berupa dictionary pasangan nama fitur dan nilai numerik.")

    features = _model_bundle.get("features", DEFAULT_FEATURES)
    transformer = _model_bundle["transformer"]
    model = _model_bundle["model"]
    cluster_names = get_cluster_names()

    parsed_values = {}
    invalid_errors = []

    for f in features:
        raw_val = input_values.get(f)
        if raw_val is not None and str(raw_val).strip() != "":
            try:
                num = float(raw_val)
                if num < 0:
                    invalid_errors.append(f"Fitur '{f}' tidak boleh bernilai negatif ({num}).")
                elif num > 5000:
                    invalid_errors.append(f"Fitur '{f}' ({num} g) melebihi batas konsumsi realistis (>5000 g/hari).")
                else:
                    parsed_values[f] = num
            except (ValueError, TypeError):
                invalid_errors.append(f"Nilai untuk fitur '{f}' ('{raw_val}') bukan angka yang valid.")

    if invalid_errors:
        raise ValueError(" | ".join(invalid_errors))

    if len(parsed_values) < len(features):
        raise ValueError(
            f"Seluruh {len(features)} kelompok pangan wajib diisi "
            f"(saat ini hanya terisi {len(parsed_values)} kelompok pangan)."
        )

    x_new = pd.DataFrame([[float(parsed_values[f]) for f in features]], columns=features)
    x_scaled = transformer.transform(x_new)

    proba = model.predict_proba(x_scaled)[0]
    cluster_id = int(np.argmax(proba))
    nama_pola = cluster_names.get(cluster_id, f"Klaster {cluster_id}")
    prob_max = float(proba[cluster_id])

    probabilities = {
        int(i): round(float(proba[i]) * 100, 2)
        for i in range(len(proba))
    }

    is_transition = bool(prob_max < 0.7)
    confidence = (
        "Sangat Tinggi" if prob_max >= 0.90
        else "Tinggi" if prob_max >= 0.75
        else "Sedang" if prob_max >= 0.70
        else "Transisi (Pola Campuran)"
    )

    means = getattr(model, "means_", None)
    distances = {}
    if means is not None:
        distances = {
            int(i): round(float(np.linalg.norm(x_scaled[0] - means[i])), 2)
            for i in range(len(means))
        }

    return {
        "cluster_id": cluster_id,
        "cluster_name": nama_pola,
        "prob_max": round(prob_max, 4),
        "prob_max_pct": round(prob_max * 100, 2),
        "probabilities": probabilities,
        "is_transition": is_transition,
        "is_border": is_transition,
        "confidence": confidence,
        "distances": distances,
        "transformer_name": _model_bundle.get("transformer_name", "YeoJohnson"),
        "imputed_features": {},
        "validated_inputs": parsed_values,
    }


def get_similar_regions(cluster_id: int, exclude_wilayah: str = None, top_n: int = 5) -> list:
    """Kembalikan wilayah-wilayah dalam klaster GMM yang sama."""
    _ensure_loaded()

    df = _df_wilayah.copy()
    same_cluster = df[df["Cluster"] == int(cluster_id)]

    if exclude_wilayah:
        wilayah_col = "Kabupaten_Kota" if "Kabupaten_Kota" in df.columns else "Kode_Wilayah"
        target_row = df[df[wilayah_col].astype(str).str.lower() == exclude_wilayah.lower()]
        if target_row.empty:
            target_row = df[df[wilayah_col].astype(str).str.lower().str.contains(exclude_wilayah.lower(), regex=False)]

        same_cluster = same_cluster[
            same_cluster[wilayah_col].astype(str).str.lower() != exclude_wilayah.lower()
        ]

        features = get_features()
        if not target_row.empty and all(f in same_cluster.columns for f in features):
            target_vec = target_row.iloc[0][features].values.astype(float)
            cluster_matrix = same_cluster[features].values.astype(float)
            dists = np.linalg.norm(cluster_matrix - target_vec, axis=1)
            same_cluster = same_cluster.assign(distance=np.round(dists, 2))
            same_cluster = same_cluster.sort_values("distance", ascending=True)

    return same_cluster.head(top_n).to_dict(orient="records")


def get_komoditas_detail(wilayah_name: str, tahun: int = None) -> dict:
    """Kembalikan data rincian 26 komoditas pelengkap untuk satu wilayah pada tahun terpilih."""
    _ensure_loaded()

    df_k = _df_komoditas_all
    df_w = _df_wilayah_all

    if tahun is not None and "Tahun" in df_k.columns:
        sub_k = df_k[df_k["Tahun"] == int(tahun)]
        if not sub_k.empty:
            df_k = sub_k
    elif "Tahun" in df_k.columns:
        years = get_available_years()
        latest = max(years) if years else 2025
        df_k = df_k[df_k["Tahun"] == latest]

    if tahun is not None and "Tahun" in df_w.columns:
        sub_w = df_w[df_w["Tahun"] == int(tahun)]
        if not sub_w.empty:
            df_w = sub_w
    else:
        df_w = _df_wilayah

    kode = None
    if str(wilayah_name).isdigit():
        kode = int(wilayah_name)
    elif "Kabupaten_Kota" in df_w.columns:
        w_match = df_w[df_w["Kabupaten_Kota"].astype(str).str.lower() == str(wilayah_name).lower()]
        if w_match.empty:
            w_match = df_w[df_w["Kabupaten_Kota"].astype(str).str.lower().str.contains(str(wilayah_name).lower(), regex=False)]
        if not w_match.empty:
            kode = int(w_match.iloc[0]["Kode_Wilayah"])

    if kode is not None:
        row = df_k[df_k["Kode_Wilayah"] == kode]
        if not row.empty:
            res = row.iloc[0].to_dict()
            w_info = df_w[df_w["Kode_Wilayah"] == kode]
            if not w_info.empty:
                res["Kabupaten_Kota"] = w_info.iloc[0].get("Kabupaten_Kota", str(wilayah_name))
                res["Provinsi"] = w_info.iloc[0].get("Provinsi", "")
            return res

    return None


def get_profil_klaster(cluster_id: int) -> dict:
    """Kembalikan profil rata-rata klaster GMM."""
    _ensure_loaded()
    row = _df_profil[_df_profil["Cluster"] == int(cluster_id)]
    if row.empty:
        return {}
    return row.iloc[0].to_dict()


def get_standar_pph() -> list:
    """Kembalikan standar PPH dari bundle['pph']."""
    _ensure_loaded()
    return _df_standar.to_dict(orient="records")


def get_all_wilayah(tahun: int = None) -> list:
    """Kembalikan daftar seluruh wilayah pada tahun tertentu (default tahun terbaru/2025)."""
    _ensure_loaded()
    if tahun is not None and "Tahun" in _df_wilayah_all.columns:
        sub = _df_wilayah_all[_df_wilayah_all["Tahun"] == int(tahun)]
        if not sub.empty:
            return sub.to_dict(orient="records")
    return _df_wilayah.to_dict(orient="records")


def process_and_cluster_csv(file_bytes: bytes, filename: str = "upload.csv") -> dict:
    """
    Menjalankan 5 langkah preprocessing otomatis (sesuai EDA_n_Preprocessing.ipynb)
    dan melakukan clustering GMM untuk dataset tahun baru.
    """
    _ensure_loaded()

    if not filename.lower().endswith(".csv"):
        raise ValueError("Format file tidak valid. Hanya file berekstensi .csv yang diperbolehkan.")

    if len(file_bytes) > 15 * 1024 * 1024:
        raise ValueError("Ukuran file melebihi batas maksimal 15 MB.")

    # Deteksi pemisah (';' atau ',') dari baris awal
    try:
        text_preview = file_bytes[:8192].decode("utf-8-sig", errors="replace")
    except Exception:
        text_preview = file_bytes[:8192].decode("latin-1", errors="replace")

    first_line = text_preview.splitlines()[0] if text_preview.splitlines() else ""
    sep = ";" if first_line.count(";") >= first_line.count(",") else ","

    try:
        raw_df = pd.read_csv(io.BytesIO(file_bytes), sep=sep, dtype=str, encoding="utf-8-sig")
    except Exception:
        raw_df = pd.read_csv(io.BytesIO(file_bytes), sep=sep, dtype=str, encoding="latin-1")

    raw_df.columns = [str(c).strip().lstrip("\ufeff") for c in raw_df.columns]
    raw_rows = int(len(raw_df))

    # Validasi 5 kolom wajib (No, Provinsi, Kabupaten_Kota opsional)
    missing_cols = [col for col in REQUIRED_UPLOAD_COLS if col not in raw_df.columns]
    if missing_cols:
        raise ValueError(
            f"Struktur kolom tidak lengkap, kolom wajib tidak terdeteksi: {', '.join(missing_cols)}."
        )

    # -----------------------------------------------------------------------
    # STEP 1: Audit & Pembersihan Baris Kosong / Duplikat
    # -----------------------------------------------------------------------
    token_kosong = {"", "-", "nan", "na", "n/a", "#ref!", "#n/a", "null"}
    df = raw_df.copy()

    # Cek baris kosong / token rusak pada kolom wajib
    for col in REQUIRED_UPLOAD_COLS:
        df[col] = df[col].astype(str).str.strip()

    invalid_mask = pd.Series(False, index=df.index)
    for col in REQUIRED_UPLOAD_COLS:
        invalid_mask |= df[col].str.lower().isin(token_kosong)

    n_invalid_tokens = int(invalid_mask.sum())
    df = df[~invalid_mask].copy()

    n_before_dup = len(df)
    subset_cols = [c for c in ["Tahun", "Kode_Wilayah", "Kelompok_Bahan_Pangan", "Komoditas", "Konsumsi_Pangan"] if c in df.columns]
    df = df.drop_duplicates(subset=subset_cols).copy()
    n_dups = int(n_before_dup - len(df))

    # Parse numerik Konsumsi_Pangan & Tahun & Kode_Wilayah
    df["Konsumsi_Pangan"] = df["Konsumsi_Pangan"].str.replace(",", ".", regex=False)
    df["nilai"] = pd.to_numeric(df["Konsumsi_Pangan"], errors="coerce")
    df["Tahun_num"] = pd.to_numeric(df["Tahun"], errors="coerce")
    df["Kode_num"] = pd.to_numeric(df["Kode_Wilayah"], errors="coerce")

    n_bad_num = int((df["nilai"].isna() | df["Tahun_num"].isna() | df["Kode_num"].isna() | (df["nilai"] < 0)).sum())
    df = df[df["nilai"].notna() & df["Tahun_num"].notna() & df["Kode_num"].notna() & (df["nilai"] >= 0)].copy()

    df["Tahun"] = df["Tahun_num"].astype(int)
    df["Kode_Wilayah"] = df["Kode_num"].astype(int)

    step1_note = (
        f"Membaca {raw_rows:,} baris mentah; membuang {n_invalid_tokens + n_bad_num:,} baris kosong/tidak valid "
        f"dan menghapus {n_dups:,} baris duplikat."
    )

    if df.empty:
        raise ValueError("Tidak ada baris data yang valid setelah pembersihan.")

    # -----------------------------------------------------------------------
    # STEP 2: Deteksi Tahun, Normalisasi Kategori & Sinkronisasi Wilayah
    # -----------------------------------------------------------------------
    existing_years = set(get_available_years())
    detected_years = sorted(df["Tahun"].unique().tolist())

    conflict_years = [y for y in detected_years if y in existing_years or y <= 2025]
    if conflict_years:
        raise ValueError(
            f"Periode tahun {', '.join(map(str, conflict_years))} sudah tersedia atau termasuk periode lama (2024–2025). "
            "Harap unggah dataset untuk periode tahun terbaru (misalnya 2026 ke atas)."
        )

    years_label = ", ".join(map(str, detected_years))
    target_year = int(max(detected_years))

    df["kelompok_norm"] = df["Kelompok_Bahan_Pangan"].astype(str).str.replace(r"\s+", " ", regex=True).str.strip().str.lower()
    df["komoditas_norm"] = df["Komoditas"].astype(str).str.replace(r"\s+", " ", regex=True).str.strip().str.lower()

    unique_regions = int(df["Kode_Wilayah"].nunique())
    unique_groups = int(df["kelompok_norm"].nunique())

    step2_note = (
        f"Terdeteksi periode Tahun {years_label} ({unique_regions} wilayah unik per tahun) dengan "
        f"{unique_groups} kelompok bahan pangan setelah normalisasi teks."
    )

    # -----------------------------------------------------------------------
    # STEP 3: Pemisahan Hierarki 8 Kelompok Pangan vs 26 Komoditas
    # -----------------------------------------------------------------------
    features = get_features()
    feature_set = set(features)

    # Baris total kelompok: komoditas == kelompok (atau berada di daftar 8 fitur)
    is_group_row = (df["komoditas_norm"] == df["kelompok_norm"]) & df["kelompok_norm"].isin(feature_set)
    df_group = df[is_group_row].copy()
    df_komod = df[~is_group_row].copy()

    if df_group.empty:
        # Fallback jika baris total tidak berulang di kolom Komoditas: agregasi sum per kelompok
        df_group = (
            df[df["kelompok_norm"].isin(feature_set)]
            .groupby(["Tahun", "Kode_Wilayah", "kelompok_norm"], as_index=False)["nilai"]
            .sum()
        )

    step3_note = (
        f"Memisahkan {len(df_group):,} baris total 8 kelompok pangan inti dari "
        f"{len(df_komod):,} baris rincian komoditas penyusun."
    )

    # -----------------------------------------------------------------------
    # STEP 4: Pivot Tabel Lebar & Konversi Satuan (gram/kapita/hari)
    # -----------------------------------------------------------------------
    wide_group = df_group.pivot_table(
        index=["Tahun", "Kode_Wilayah"],
        columns="kelompok_norm",
        values="nilai",
        aggfunc="mean",
    ).reset_index()

    # Pastikan 8 fitur tersedia
    for f in features:
        if f not in wide_group.columns:
            wide_group[f] = np.nan

    # Deteksi satuan kg/kapita/tahun (median padi-padian < 180) -> konversi * 1000 / 365
    padi_med = wide_group["padi-padian"].median(skipna=True)
    converted_unit = False
    if pd.notna(padi_med) and padi_med < 180:
        converted_unit = True
        for f in features:
            wide_group[f] = wide_group[f] * 1000.0 / 365.0

    n_imputed = int(wide_group[features].isna().sum().sum())
    for f in features:
        med = wide_group[f].median(skipna=True)
        fill_val = float(med) if pd.notna(med) else DEFAULT_MEDIANS.get(f, 0.0)
        wide_group[f] = wide_group[f].fillna(fill_val).round(3)

    # Pivot 26 komoditas jika tersedia
    komod_csv_path = ARTIFACTS_DIR / "komoditas_wilayah.csv"
    existing_komod_df = pd.read_csv(komoditas_path := komod_csv_path)
    komod_cols = [c for c in existing_komod_df.columns if c not in ("Tahun", "Kode_Wilayah")]

    wide_komod = df_komod.pivot_table(
        index=["Tahun", "Kode_Wilayah"],
        columns="komoditas_norm",
        values="nilai",
        aggfunc="mean",
    ).reset_index()

    for kc in komod_cols:
        if kc not in wide_komod.columns:
            wide_komod[kc] = 0.0
        elif converted_unit:
            wide_komod[kc] = wide_komod[kc] * 1000.0 / 365.0
        wide_komod[kc] = wide_komod[kc].fillna(0.0).round(3)

    wide_komod = wide_komod[["Tahun", "Kode_Wilayah"] + komod_cols]

    unit_text = "dikonversi dari kg/tahun ke gram/kapita/hari (× 1000 / 365)" if converted_unit else "sudah dalam gram/kapita/hari"
    step4_note = (
        f"Membentuk tabel lebar ({len(wide_group)} wilayah × 8 fitur), {unit_text}, "
        f"dengan {n_imputed} sel kosong diimputasi."
    )

    # -----------------------------------------------------------------------
    # STEP 5: Transformasi Yeo-Johnson & Clustering GMM
    # -----------------------------------------------------------------------
    transformer = _model_bundle["transformer"]
    model = _model_bundle["model"]

    X_scaled = transformer.transform(wide_group[features])
    probas = model.predict_proba(X_scaled)
    clusters = np.argmax(probas, axis=1).astype(int)
    prob_max = np.max(probas, axis=1).astype(float)

    wide_group["Cluster"] = clusters
    wide_group["Prob_Max"] = np.round(prob_max, 6)

    gmm_csv_path = ARTIFACTS_DIR / "hasil_clustering_gmm.csv"
    existing_gmm_df = pd.read_csv(gmm_csv_path)
    ordered_gmm_cols = ["Tahun", "Kode_Wilayah"] + features + ["Cluster", "Prob_Max"]

    out_gmm = pd.concat([existing_gmm_df, wide_group[ordered_gmm_cols]], ignore_index=True)
    out_gmm.to_csv(gmm_csv_path, index=False)

    out_komod = pd.concat([existing_komod_df, wide_komod], ignore_index=True)
    out_komod.to_csv(komod_csv_path, index=False)

    reload_artifacts()

    n_transition = int((prob_max < 0.7).sum())
    cluster_counts = {int(i): int((clusters == i).sum()) for i in range(4)}
    step5_note = (
        f"Transformasi Yeo-Johnson & prediksi GMM selesai untuk {len(wide_group)} baris wilayah "
        f"(terdeteksi {n_transition} pola campuran). Data Tahun {years_label} tersimpan."
    )

    return {
        "tahun": target_year,
        "years": detected_years,
        "total_wilayah": int(len(wide_group)),
        "transition_count": n_transition,
        "cluster_counts": cluster_counts,
        "steps": [
            {"step": 1, "title": "Audit & Pembersihan Baris Kosong / Duplikat", "summary": step1_note},
            {"step": 2, "title": "Deteksi Periode & Normalisasi Wilayah/Kategori", "summary": step2_note},
            {"step": 3, "title": "Pemisahan Hierarki 8 Kelompok vs 26 Komoditas", "summary": step3_note},
            {"step": 4, "title": "Pivot Tabel Lebar & Konversi Satuan (g/kapita/hari)", "summary": step4_note},
            {"step": 5, "title": "Transformasi Yeo-Johnson & Clustering GMM", "summary": step5_note},
        ],
    }


def delete_uploaded_year(tahun: int) -> list:
    """Hapus dataset tahun hasil upload (hanya tahun > 2025, data bawaan 2024–2025 dilindungi)."""
    _ensure_loaded()
    target = int(tahun)
    if target <= 2025:
        raise ValueError("Data bawaan Tahun 2024 dan 2025 tidak dapat dihapus.")

    gmm_csv_path = ARTIFACTS_DIR / "hasil_clustering_gmm.csv"
    komod_csv_path = ARTIFACTS_DIR / "komoditas_wilayah.csv"

    df_gmm = pd.read_csv(gmm_csv_path)
    if "Tahun" in df_gmm.columns:
        df_gmm = df_gmm[df_gmm["Tahun"] != target]
        df_gmm.to_csv(gmm_csv_path, index=False)

    df_kom = pd.read_csv(komod_csv_path)
    if "Tahun" in df_kom.columns:
        df_kom = df_kom[df_kom["Tahun"] != target]
        df_kom.to_csv(komod_csv_path, index=False)

    reload_artifacts()
    return get_available_years()


def reset_to_baseline_years() -> list:
    """Hapus seluruh tahun hasil upload (> 2025) dan kembalikan ke data awal 2024–2025."""
    _ensure_loaded()

    gmm_csv_path = ARTIFACTS_DIR / "hasil_clustering_gmm.csv"
    komod_csv_path = ARTIFACTS_DIR / "komoditas_wilayah.csv"

    df_gmm = pd.read_csv(gmm_csv_path)
    if "Tahun" in df_gmm.columns:
        df_gmm = df_gmm[df_gmm["Tahun"] <= 2025]
        df_gmm.to_csv(gmm_csv_path, index=False)

    df_kom = pd.read_csv(komod_csv_path)
    if "Tahun" in df_kom.columns:
        df_kom = df_kom[df_kom["Tahun"] <= 2025]
        df_kom.to_csv(komod_csv_path, index=False)

    reload_artifacts()
    return get_available_years()


def reload_artifacts():
    """Force reload semua artefak (berguna setelah upload dataset atau model baru)."""
    global _model_bundle, _df_wilayah_all, _df_wilayah, _df_komoditas_all, _df_profil, _df_standar, _pca_variance
    _model_bundle = _df_wilayah_all = _df_wilayah = _df_komoditas_all = _df_profil = _df_standar = _pca_variance = None
    _load_artifacts()
