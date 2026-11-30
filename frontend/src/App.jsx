/**
 * App.jsx — konsupa.id
 * Layout terintegrasi dengan Header & Footer sesuai spesifikasi Figma
 */

import { useState, useRef, useEffect } from "react";
import { Map, SlidersHorizontal, Cpu, Upload } from "lucide-react";
import "./App.css";

import JelajahWilayah from "./components/JelajahWilayah.jsx";
import PetaKlaster from "./components/PetaKlaster.jsx";
import CekTipePola from "./components/CekTipePola.jsx";
import MetodologiModel from "./components/MetodologiModel.jsx";
import UploadData from "./components/UploadData.jsx";
import { getAvailableYears, resetBaselineYears } from "./api.js";

const PAGES = [
  { id: "peta", label: "Sebaran & Jelajah Wilayah", shortTag: "Peta 514 Daerah", icon: Map },
  { id: "cek", label: "Cek Tipe Pola", shortTag: "Simulasi 8 Pangan", icon: SlidersHorizontal },
  { id: "upload", label: "Upload Data", shortTag: "Dataset Baru", icon: Upload },
];

export default function App() {
  const [page, setPage] = useState("peta");
  const [selectedRegion, setSelectedRegion] = useState("Kabupaten Banyumas");
  const [availableYears, setAvailableYears] = useState([2024, 2025]);
  const [selectedYear, setSelectedYear] = useState(2025);
  const [lastUploadResult, setLastUploadResult] = useState(null);
  const jelajahRef = useRef(null);

  const refreshYears = (preferredYear = null) => {
    getAvailableYears()
      .then((res) => {
        const yrs = res?.data;
        if (Array.isArray(yrs) && yrs.length > 0) {
          setAvailableYears(yrs);
          if (preferredYear && yrs.includes(preferredYear)) {
            setSelectedYear(preferredYear);
          } else if (!yrs.includes(selectedYear)) {
            setSelectedYear(Math.max(...yrs));
          }
        }
      })
      .catch(() => {});
  };

  useEffect(() => {
    refreshYears(2025);
  }, []);

  const handleUploadSuccess = (newYear) => {
    refreshYears(newYear);
    setSelectedYear(newYear);
    setPage("peta");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleResetBaseline = async () => {
    try {
      const res = await resetBaselineYears();
      const yrs = res?.data?.years || [2024, 2025];
      setAvailableYears(yrs);
      setSelectedYear(2025);
      setLastUploadResult(null);
    } catch (err) {
      console.warn("Gagal reset data awal:", err);
    }
  };

  const handleNavigate = (targetPage, region = null) => {
    if (region) setSelectedRegion(region);
    setPage(targetPage);
    if (targetPage === "peta" && region) {
      setTimeout(() => {
        jelajahRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 60);
    } else {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handleSelectRegionFromMap = (region) => {
    setSelectedRegion(region);
    jelajahRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const renderPage = () => {
    switch (page) {
      case "upload":
        return (
          <UploadData
            availableYears={availableYears}
            uploadResult={lastUploadResult}
            onSetUploadResult={setLastUploadResult}
            onYearsChanged={() => refreshYears()}
            onUploadSuccess={handleUploadSuccess}
          />
        );
      case "metodologi":
        return <MetodologiModel onNavigate={handleNavigate} />;
      case "cek":
        return <CekTipePola onNavigate={handleNavigate} />;
      case "peta":
      default:
        return (
          <div style={{ display: "flex", flexDirection: "column" }}>
            <PetaKlaster
              availableYears={availableYears}
              selectedYear={selectedYear}
              onChangeYear={setSelectedYear}
              onResetBaseline={handleResetBaseline}
              onSelectRegion={handleSelectRegionFromMap}
              onNavigate={handleNavigate}
            />
            <div
              ref={jelajahRef}
              id="jelajah-wilayah-section"
              style={{ scrollMarginTop: 72 }}
            >
              <JelajahWilayah
                initialRegion={selectedRegion}
                selectedYear={selectedYear}
                onNavigate={handleNavigate}
              />
            </div>
          </div>
        );
    }
  };

  return (
    <div className="app-viewport">
      {/* Top Navbar Figma */}
      <header className="header-wrapper">
        <div className="header-container">
          {/* Brand Logo & Title */}
          <div 
            className="header-brand-group" 
            onClick={() => {
              setPage("peta");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            style={{ cursor: "pointer", display: "flex", alignItems: "center", gap: 10 }}
            title="konsupa.id: Sebaran & Jelajah Wilayah"
          >
            <img 
              src="/logo.png" 
              alt="Logo konsupa.id" 
              style={{ height: 32, width: "auto", objectFit: "contain", display: "block" }} 
            />
            <span className="header-brand-title">konsupa.id</span>
            <span style={{ width: 1, height: 22, background: "rgba(19, 78, 24, 0.18)", margin: "0 2px" }} />
            <img 
              src="/logo_bapanas.png" 
              alt="Logo Badan Pangan Nasional" 
              style={{ height: 26, width: "auto", objectFit: "contain", display: "block" }} 
            />
          </div>

          {/* Expandable Navigation Pills */}
          <nav className="nav-pill-container">
            {PAGES.map(({ id, label, shortTag, icon: Icon }) => {
              const isActive = page === id;
              return (
                <button
                  key={id}
                  className={`nav-pill-btn${isActive ? " active" : ""}`}
                  onClick={() => setPage(id)}
                >
                  <Icon size={14} className="nav-pill-icon" />
                  <span>{label}</span>
                  <span className="nav-pill-expand">{shortTag}</span>
                </button>
              );
            })}
          </nav>

          {/* Right Controls */}
          <div className="header-meta-group" style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <button
              type="button"
              onClick={() => {
                setPage("metodologi");
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              style={{
                background: page === "metodologi" ? "#134E18" : "#FFFFFF",
                color: page === "metodologi" ? "#FFFFFF" : "#134E18",
                border: "none",
                borderRadius: 9999,
                padding: "6px 13px",
                fontSize: 11.5,
                fontWeight: 700,
                display: "flex",
                alignItems: "center",
                gap: 6,
                cursor: "pointer",
                boxShadow: "0 2px 8px rgba(19, 78, 24, 0.1)",
                whiteSpace: "nowrap",
              }}
            >
              <Cpu size={13} />
              <span>Tentang Model</span>
            </button>
            <div className="header-status-badge">
              <span className="header-pulse-dot" />
              <strong style={{ color: "#134E18" }}>514</strong>
              <span style={{ color: "#506352" }}>Kab/Kota</span>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="app-content">{renderPage()}</main>

      {/* Footer Figma */}
      <footer className="footer-wrapper">
        <div className="footer-container">
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <strong style={{ color: "#143B29" }}>konsupa.id</strong>
            <span>•</span>
            <span>Sistem Informasi Pola Konsumsi Pangan Indonesia</span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
            <span>Badan Pangan Nasional (Bapanas) & BPS</span>
            <span>© 2025 Hak Cipta Dilindungi</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
