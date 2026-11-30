/**
 * PetaKlaster.jsx — konsupa.id
 * Sesuai desain UI/UX Figma (media_1794827174011_0b1b53dc.png)
 */

import { useState, useEffect, useMemo, useRef } from "react";
import {
  ScatterChart as ScatterIcon,
  Filter,
  Maximize2,
  ArrowRight,
  TrendingUp,
  Layers,
  MapPin,
  CheckCircle2,
  RotateCcw,
} from "lucide-react";
import { getAllWilayah } from "../api.js";
import preloadedWilayah from "../data/data_wilayah.json";
import { CLUSTER_CONFIG, CLUSTER_PROFILES } from "../clusterConfig.js";

function sanitizeWilayah(raw, targetYear = null) {
  const rows = Array.isArray(raw) ? raw : [];
  const hasTahun = rows.some((item) => item.Tahun != null);
  const yearToFilter = targetYear ?? 2025;
  const filtered = hasTahun
    ? rows.filter((item) => item.Tahun == null || Number(item.Tahun) === Number(yearToFilter))
    : rows;

  const unique = [];
  const seen = new Set();
  for (const item of filtered) {
    const key = item.Kode_Wilayah ?? item.Kabupaten_Kota ?? item.wilayah ?? item.nama;
    const name = item.Kabupaten_Kota || item.wilayah || item.nama || `Wilayah ${item.Kode_Wilayah}`;
    if (key != null && !seen.has(String(key))) {
      seen.add(String(key));
      let pc1 = Number(item.pc1);
      let pc2 = Number(item.pc2);
      if (isNaN(pc1) || isNaN(pc2)) {
        const angle = (unique.length / 514) * 2 * Math.PI;
        const r = 1.5 + (unique.length % 7) * 0.4;
        pc1 = Math.cos(angle) * r;
        pc2 = Math.sin(angle) * r;
      }
      const rawProb = item.Prob_Max ?? item.prob_max;
      const probMax = rawProb != null && !isNaN(Number(rawProb)) ? Number(rawProb) : 1.0;
      const isTransition = probMax < 0.7;
      const clusterId = Number(item.Cluster ?? item.cluster ?? 0) % 4;
      const composition = [0, 1, 2, 3]
        .map((cid) => ({
          id: cid,
          pct: Number(item[`prob_${cid}`] ?? (cid === clusterId ? probMax * 100 : 0)),
        }))
        .filter((c) => c.pct >= 1)
        .sort((a, b) => b.pct - a.pct);

      unique.push({
        ...item,
        name,
        Kabupaten_Kota: name,
        pc1,
        pc2,
        cluster: clusterId,
        Cluster: clusterId,
        probMax,
        Prob_Max: probMax,
        isTransition,
        isBorder: isTransition,
        composition,
      });
    }
  }
  return unique;
}

export default function PetaKlaster({
  availableYears = [2024, 2025],
  selectedYear = 2025,
  onChangeYear,
  onResetBaseline,
  onSelectRegion,
  onNavigate,
}) {
  const [wilayahList, setWilayahList] = useState(() => sanitizeWilayah(preloadedWilayah, selectedYear));
  const [loading, setLoading] = useState(false);

  // Filters
  const [filterCluster, setFilterCluster] = useState("all");
  const [filterProvinsi, setFilterProvinsi] = useState("all");
  const [highlightBorder, setHighlightBorder] = useState(false);

  // Hovered dot
  const [hoveredPoint, setHoveredPoint] = useState(null);

  // Fetch data sesuai tahun terpilih
  useEffect(() => {
    getAllWilayah(selectedYear)
      .then((res) => {
        const raw = res?.data || res || [];
        if (Array.isArray(raw) && raw.length > 0) {
          setWilayahList(sanitizeWilayah(raw, selectedYear));
        }
      })
      .catch((err) => {
        console.warn("Backend API offline, memakai data lokal terpetakan:", err);
      });
  }, [selectedYear]);

  // Distinct provinces
  const provinces = useMemo(() => {
    const list = Array.from(
      new Set(wilayahList.map((w) => w.Provinsi).filter(Boolean))
    ).sort();
    return list;
  }, [wilayahList]);

  // Dynamic cluster counts & percentages for Tahun 2025
  const clusterStats = useMemo(() => {
    const total = wilayahList.length || 1;
    const stats = {};
    [0, 1, 2, 3].forEach((id) => {
      const count = wilayahList.filter((w) => Number(w.cluster) === id).length;
      stats[id] = {
        count,
        pct: ((count / total) * 100).toFixed(1) + "%",
      };
    });
    return stats;
  }, [wilayahList]);

  // Filtered points
  const points = useMemo(() => {
    return wilayahList.filter((p) => {
      const matchC = filterCluster === "all" || String(p.cluster) === filterCluster;
      const matchP = filterProvinsi === "all" || p.Provinsi === filterProvinsi;
      return matchC && matchP;
    });
  }, [wilayahList, filterCluster, filterProvinsi]);

  // Coordinate Bounds
  const { minX, maxX, minY, maxY } = useMemo(() => {
    if (!wilayahList.length) return { minX: -4, maxX: 12, minY: -4, maxY: 5 };
    let minX = -3, maxX = 12, minY = -4, maxY = 5;
    wilayahList.forEach((p) => {
      if (p.pc1 < minX) minX = p.pc1;
      if (p.pc1 > maxX) maxX = p.pc1;
      if (p.pc2 < minY) minY = p.pc2;
      if (p.pc2 > maxY) maxY = p.pc2;
    });
    return { minX: minX - 0.5, maxX: maxX + 0.5, minY: minY - 0.5, maxY: maxY + 0.5 };
  }, [wilayahList]);

  // Coordinate to SVG Viewport (Width 640, Height 460)
  const svgWidth = 640;
  const svgHeight = 440;
  const pad = 40;

  const toSvgX = (x) => {
    return pad + ((x - minX) / (maxX - minX)) * (svgWidth - pad * 2);
  };
  const toSvgY = (y) => {
    // invert Y for SVG
    return svgHeight - pad - ((y - minY) / (maxY - minY)) * (svgHeight - pad * 2);
  };

  const zeroX = toSvgX(0);
  const zeroY = toSvgY(0);

  return (
    <div style={{ padding: "24px 24px 16px", display: "flex", flexDirection: "column", gap: 16 }}>
      {/* =========================================================================
          TOP HEADER & CONTROLS
      ========================================================================= */}
      <div
        style={{
          background: "#FFFFFF",
          border: "1px solid rgba(6, 78, 59, 0.1)",
          borderRadius: 14,
          padding: "16px 20px",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 14,
          boxShadow: "0px 1px 3px rgba(0, 0, 0, 0.03)",
        }}
      >
        {/* Left: Title & Subtitle */}
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <h1 style={{ fontSize: 18, fontWeight: 800, color: "#143224", margin: 0 }}>
              Peta Sebaran Pola Konsumsi Pangan
            </h1>
            <span
              style={{
                fontSize: 11,
                fontWeight: 700,
                color: "#065F46",
                background: "#D1FAE5",
                borderRadius: 9999,
                padding: "2px 8px",
              }}
            >
              514 Wilayah
            </span>
          </div>
          <p style={{ fontSize: 11, color: "#546E60", margin: "4px 0 0 0" }}>
            Pemetaan {wilayahList.length} kabupaten/kota berdasarkan kemiripan 8 kelompok konsumsi pangan Bapanas Tahun {selectedYear}.
          </p>
        </div>

        {/* Right: Controls & Filters */}
        <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          {/* Dropdown Pemilih Tahun */}
          <select
            name="filter-tahun-data"
            autoComplete="off"
            value={selectedYear}
            onChange={(e) => onChangeYear && onChangeYear(Number(e.target.value))}
            style={{
              padding: "6px 12px",
              borderRadius: 8,
              border: "none",
              background: "#134E18",
              fontSize: 11,
              fontWeight: 700,
              color: "#FFFFFF",
              outline: "none",
              cursor: "pointer",
            }}
          >
            {availableYears.map((yr) => (
              <option key={yr} value={yr}>
                Tahun {yr}
              </option>
            ))}
          </select>

          {/* Filter Tipe Pola */}
          <select
            name="filter-tipe-pola"
            autoComplete="off"
            value={filterCluster}
            onChange={(e) => setFilterCluster(e.target.value)}
            style={{
              padding: "6px 12px",
              borderRadius: 8,
              border: "1px solid #CADED2",
              background: "#F6FAF7",
              fontSize: 11,
              fontWeight: 600,
              color: "#1C553D",
              outline: "none",
              cursor: "pointer",
            }}
          >
            <option value="all">Semua Tipe Pola ({wilayahList.length} Wilayah)</option>
            {Object.entries(CLUSTER_CONFIG).map(([id, cfg]) => (
              <option key={id} value={id}>
                {cfg.label} ({clusterStats[id]?.count ?? 0} Wilayah)
              </option>
            ))}
          </select>

          {/* Checkbox Sorot Pola Campuran */}
          <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 11, fontWeight: 600, color: "#143224", cursor: "pointer" }}>
            <input
              type="checkbox"
              checked={highlightBorder}
              onChange={(e) => setHighlightBorder(e.target.checked)}
              style={{ accentColor: "#16A34A", cursor: "pointer" }}
            />
            Sorot Pola Campuran
          </label>

          {/* Button Reset Data Awal (2024–2025) */}
          <button
            type="button"
            onClick={() => onResetBaseline && onResetBaseline()}
            disabled={!availableYears.some((y) => y > 2025)}
            title="Hapus data tahun upload tambahan dan kembalikan ke data awal 2024–2025"
            style={{
              background: availableYears.some((y) => y > 2025) ? "#FEE2E2" : "#F3F4F6",
              border: "none",
              borderRadius: 8,
              padding: "6px 11px",
              fontSize: 11,
              fontWeight: 700,
              color: availableYears.some((y) => y > 2025) ? "#991B1B" : "#9CA3AF",
              display: "flex",
              alignItems: "center",
              gap: 5,
              cursor: availableYears.some((y) => y > 2025) ? "pointer" : "not-allowed",
            }}
          >
            <RotateCcw size={12} />
            Reset 2024–2025
          </button>
        </div>
      </div>

      {/* =========================================================================
          MAIN 2-COLUMN LAYOUT: PCA 2D SCATTER PLOT & ANALYTICAL TILES
      ========================================================================= */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 400px", gap: 16, alignItems: "start" }}>
        {/* -----------------------------------------------------------------------
            LEFT: PCA 2D SCATTER PLOT
        ----------------------------------------------------------------------- */}
        <div
          style={{
            background: "#FFFFFF",
            border: "1px solid rgba(6, 78, 59, 0.1)",
            borderRadius: 14,
            padding: "20px",
            boxShadow: "0px 1px 3px rgba(0, 0, 0, 0.03)",
            position: "relative",
          }}
        >
          {/* SVG Canvas for Scatter Plot */}
          <div style={{ position: "relative", width: "100%", height: 460, background: "#FAFDFB", borderRadius: 12, border: "1px solid #EDF4F0", overflow: "hidden" }}>
            <svg
              viewBox={`0 0 ${svgWidth} ${svgHeight}`}
              style={{ width: "100%", height: "100%", display: "block" }}
            >
              {/* Background grid lines */}
              <defs>
                <pattern id="grid" width="30" height="30" patternUnits="userSpaceOnUse">
                  <path d="M 30 0 L 0 0 0 30" fill="none" stroke="#E6EFE9" strokeWidth="0.8" />
                </pattern>
              </defs>
              <rect width="100%" height="100%" fill="url(#grid)" />

              {/* Zero Crosshair Lines */}
              <line
                x1={pad}
                y1={zeroY}
                x2={svgWidth - pad}
                y2={zeroY}
                stroke="#BEDFC9"
                strokeWidth="1.5"
                strokeDasharray="4 4"
              />
              <line
                x1={zeroX}
                y1={pad}
                x2={zeroX}
                y2={svgHeight - pad}
                stroke="#BEDFC9"
                strokeWidth="1.5"
                strokeDasharray="4 4"
              />

              {/* Scatter Points */}
              {points.map((p, idx) => {
                const cx = toSvgX(p.pc1);
                const cy = toSvgY(p.pc2);
                const cfg = CLUSTER_CONFIG[p.cluster] || CLUSTER_CONFIG[0];
                const isSelected = hoveredPoint?.name === p.name;
                const showRing = highlightBorder && p.isBorder;

                return (
                  <g
                    key={p.name + idx}
                    onClick={() => {
                      if (onSelectRegion) onSelectRegion(p.name);
                    }}
                    onMouseEnter={() => setHoveredPoint(p)}
                    onMouseLeave={() => setHoveredPoint(null)}
                    style={{ cursor: "pointer" }}
                  >
                    {/* Border highlight concentric ring */}
                    {showRing && (
                      <circle
                        cx={cx}
                        cy={cy}
                        r={10}
                        fill="none"
                        stroke="#DC2626"
                        strokeWidth="1.5"
                        strokeDasharray="2 2"
                        opacity={0.8}
                      />
                    )}

                    {/* Point Dot */}
                    <circle
                      cx={cx}
                      cy={cy}
                      r={isSelected ? 6 : 4}
                      fill={cfg.color}
                      stroke="#FFFFFF"
                      strokeWidth={1.2}
                      opacity={isSelected ? 1 : 0.85}
                    />
                  </g>
                );
              })}
            </svg>

            {/* Empty State Fallback if Filter Yields 0 Results */}
            {points.length === 0 && (
              <div
                style={{
                  position: "absolute",
                  top: "50%",
                  left: "50%",
                  transform: "translate(-50%, -50%)",
                  background: "rgba(255, 255, 255, 0.95)",
                  border: "1px solid #D1E5D8",
                  borderRadius: 10,
                  padding: "16px 20px",
                  textAlign: "center",
                  boxShadow: "0 4px 12px rgba(0,0,0,0.06)",
                  zIndex: 5,
                }}
              >
                <div style={{ fontSize: 13, fontWeight: 700, color: "#143224" }}>
                  Tidak ada wilayah yang sesuai filter
                </div>
                <div style={{ fontSize: 11, color: "#546E60", margin: "4px 0 10px" }}>
                  Kombinasi tipe klaster dan provinsi ini tidak memiliki data wilayah.
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setFilterCluster("all");
                    setFilterProvinsi("all");
                  }}
                  style={{
                    background: "#064E3B",
                    color: "#FFFFFF",
                    border: "none",
                    borderRadius: 6,
                    padding: "6px 12px",
                    fontSize: 11,
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  Reset Semua Filter
                </button>
              </div>
            )}

            {/* Y-Axis Label (Rotated on the Left) */}
            <div
              style={{
                position: "absolute",
                left: -46,
                top: "50%",
                transform: "translateY(-50%) rotate(-90deg)",
                fontSize: 10,
                fontWeight: 600,
                color: "#4A6354",
                background: "rgba(255, 255, 255, 0.9)",
                padding: "2px 8px",
                borderRadius: 4,
                border: "none",
              }}
            >
              ↕ Variasi Pangan Pelengkap
            </div>

            {/* X-Axis Label (Bottom Center) */}
            <div
              style={{
                position: "absolute",
                bottom: 12,
                left: "50%",
                transform: "translateX(-50%)",
                fontSize: 10,
                fontWeight: 600,
                color: "#1C553D",
                background: "rgba(255, 255, 255, 0.95)",
                padding: "4px 12px",
                borderRadius: 9999,
                border: "1px solid #CFE3D6",
                boxShadow: "0px 1px 3px rgba(0,0,0,0.04)",
              }}
            >
              ↔ Variasi Pangan Pokok &amp; Keragaman
            </div>

            {/* Interactive Tooltip Card */}
            {hoveredPoint && (
              <div
                style={{
                  position: "absolute",
                  left: Math.min(svgWidth - 210, Math.max(10, toSvgX(hoveredPoint.pc1) - 90)),
                  top: Math.max(10, toSvgY(hoveredPoint.pc2) - 65),
                  background: "#FFFFFF",
                  border: "1px solid #CFE3D6",
                  borderRadius: 8,
                  padding: "6px 10px",
                  boxShadow: "0px 4px 12px rgba(0, 0, 0, 0.08)",
                  fontSize: 11,
                  pointerEvents: "none",
                  zIndex: 10,
                }}
              >
                <div style={{ fontWeight: 700, color: "#143224" }}>
                  {hoveredPoint.name}
                </div>
                <div style={{ color: "#546E60", fontSize: 10 }}>
                  Tipe {hoveredPoint.cluster} • {CLUSTER_CONFIG[hoveredPoint.cluster]?.short}
                </div>
                {hoveredPoint.composition?.length > 0 && (
                  <div style={{ color: "#1C553D", fontSize: 10, fontWeight: 600, marginTop: 2 }}>
                    Komposisi:{" "}
                    {hoveredPoint.composition
                      .slice(0, 3)
                      .map((c) => `${c.pct.toFixed(0)}% Tipe ${c.id}`)
                      .join(" • ")}
                  </div>
                )}
                {hoveredPoint.Provinsi && (
                  <div style={{ color: "#6A8374", fontSize: 10 }}>
                    Provinsi {hoveredPoint.Provinsi}
                  </div>
                )}
                {hoveredPoint.isTransition && (
                  <div style={{ color: "#B45309", fontWeight: 700, fontSize: 10, marginTop: 2 }}>
                    Wilayah Pola Konsumsi Campuran
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* -----------------------------------------------------------------------
            RIGHT COLUMN: DISTRIBUSI 4 TIPE KLASTER & METRIK VALIDASI
        ----------------------------------------------------------------------- */}
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          {/* Card 1: Distribusi 4 Tipe Klaster */}
          <div
            style={{
              background: "#FFFFFF",
              border: "1px solid rgba(6, 78, 59, 0.1)",
              borderRadius: 14,
              padding: "16px 18px",
              boxShadow: "0px 1px 3px rgba(0, 0, 0, 0.03)",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <Layers size={16} color="#006C48" />
                <h3 style={{ fontSize: 13, fontWeight: 800, color: "#143224", margin: 0, letterSpacing: 0.3 }}>
                  DISTRIBUSI 4 TIPE POLA PANGAN
                </h3>
              </div>
              <span
                style={{
                  fontSize: 10,
                  fontWeight: 600,
                  color: "#4A6354",
                  background: "#E8F2EC",
                  borderRadius: 4,
                  padding: "1px 6px",
                }}
              >
                514 Wilayah
              </span>
            </div>

            {/* 2x2 Tiles Grid */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
              {Object.entries(CLUSTER_CONFIG).map(([id, cfg]) => (
                <div
                  key={id}
                  onClick={() => setFilterCluster(id)}
                  style={{
                    background: filterCluster === id ? "#E8F5EE" : "#F8FBFA",
                    border: `1px solid ${filterCluster === id ? "#74C69D" : "#E2EDE6"}`,
                    borderRadius: 8,
                    padding: "8px 10px",
                    cursor: "pointer",
                    transition: "all 0.15s",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <span style={{ width: 6, height: 6, background: cfg.color, borderRadius: 9999 }} />
                    <span style={{ fontSize: 11, fontWeight: 700, color: "#143224" }}>
                      Tipe {id}: {cfg.short}
                    </span>
                  </div>
                  <div style={{ fontSize: 10, color: "#546E60", marginTop: 4 }}>
                    {clusterStats[id]?.count ?? 0} Wilayah ({clusterStats[id]?.pct ?? "0%"})
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Card 2: Profil Karakteristik 4 Klaster */}
          <div
            style={{
              background: "#FFFFFF",
              border: "none",
              borderRadius: 20,
              padding: "18px 20px",
              boxShadow: "6px 10px 22px rgba(20, 52, 35, 0.05), -3px -3px 10px rgba(255, 255, 255, 0.95), inset 1.5px 1.5px 3px rgba(255, 255, 255, 0.9), inset -1.5px -1.5px 3px rgba(20, 52, 35, 0.03)",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
                <Layers size={16} color="#143224" />
                <h3 style={{ fontSize: 13, fontWeight: 800, color: "#143224", margin: 0, letterSpacing: 0.3 }}>
                  PROFIL KARAKTERISTIK POLA PANGAN
                </h3>
              </div>
              <span style={{ fontSize: 10, color: "#546E60", fontWeight: 500 }}>
                Klik untuk sorot
              </span>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {CLUSTER_PROFILES.map((prof) => {
                const isActive = filterCluster === String(prof.id);
                return (
                  <div
                    key={prof.id}
                    onClick={() => setFilterCluster(isActive ? "all" : String(prof.id))}
                    style={{
                      background: isActive ? "#F0F9F4" : "#F9FBFA",
                      border: "none",
                      borderRadius: 12,
                      padding: "9px 12px",
                      cursor: "pointer",
                      boxShadow: isActive
                        ? "inset 1px 1px 3px rgba(22, 101, 52, 0.15), 0 0 0 1.5px " + prof.color
                        : "inset 1px 1px 2px rgba(255, 255, 255, 0.9), inset -1px -1px 2px rgba(20, 52, 35, 0.02)",
                      transition: "all 0.15s ease",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: 7, marginBottom: 3 }}>
                      <span
                        style={{
                          fontSize: 10,
                          fontWeight: 800,
                          background: prof.bg,
                          color: prof.textColor,
                          padding: "1px 6px",
                          borderRadius: 9999,
                        }}
                      >
                        {prof.tag}
                      </span>
                      <span style={{ fontSize: 11, fontWeight: 700, color: "#143224" }}>
                        {prof.name}
                      </span>
                    </div>
                    <div style={{ fontSize: 10.5, color: "#4B6354", lineHeight: "14px" }}>
                      {prof.desc}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Card 3: Prediksi & Klasifikasi Tipe Pola Banner (Gaya Bapanas) */}
          <div
            style={{
              background: "#FEF8E6",
              border: "none",
              borderRadius: 20,
              padding: "16px 18px",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 10,
              boxShadow: "6px 10px 22px rgba(20, 52, 35, 0.05), -3px -3px 10px rgba(255, 255, 255, 0.95), inset 1.5px 1.5px 3px rgba(255, 255, 255, 0.9), inset -1.5px -1.5px 3px rgba(180, 130, 15, 0.06)",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <img
                src="/maskot.png"
                alt="Si Supa"
                style={{ width: 38, height: 38, objectFit: "contain", flexShrink: 0 }}
              />
              <div>
                <div style={{ fontSize: 12, fontWeight: 800, color: "#134E18" }}>
                  Prediksi &amp; Klasifikasi Tipe Pola
                </div>
                <div style={{ fontSize: 10, color: "#506352" }}>
                  Uji simulasi pola konsumsi pangan mandiri
                </div>
              </div>
            </div>
            <button
              onClick={() => onNavigate("cek")}
              style={{
                background: "linear-gradient(135deg, #167D26 0%, #134E18 100%)",
                color: "#FFFFFF",
                border: "none",
                borderRadius: 9999,
                padding: "8px 14px",
                fontSize: 11,
                fontWeight: 700,
                display: "flex",
                alignItems: "center",
                gap: 5,
                cursor: "pointer",
                boxShadow: "3px 5px 10px rgba(19, 78, 24, 0.2), inset 1px 1px 2px rgba(255, 255, 255, 0.25)",
              }}
            >
              <span>Cek Wilayah</span>
              <ArrowRight size={13} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
