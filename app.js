(() => {
  const DATA = window.IK09_DATA;
  const STORAGE_KEY = "ik09_lambar_demo_events_v1";

  // State
  let baseEvents = DATA.titik.features.map(f => ({ ...f.properties, isDemo: false }));
  let userDemoEvents = loadSavedEvents();
  let allEvents = [...baseEvents, ...userDemoEvents];

  let activeYears = computeAvailableYears();
  let selectedPeriod = "ALL"; // "ALL" or number year
  let playTimer = null;
  let pickMode = false;

  // Map Init
  const map = L.map("map", { zoomControl: true }).setView([-5.06, 104.18], 10);

  const basemaps = {
    osm: L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors", maxZoom: 18
    }),
    esriGray: L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}", {
      attribution: "&copy; Esri Light Gray", maxZoom: 16
    }),
    sat: L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", {
      attribution: "&copy; Esri World Imagery", maxZoom: 18
    })
  };
  let currentBasemap = basemaps.osm.addTo(map);

  // Layer groups
  const mainLayerGroup = L.layerGroup().addTo(map);
  const pekonLayerGroup = L.layerGroup();
  const kecOutlineGroup = L.layerGroup().addTo(map);
  const pointsLayerGroup = L.layerGroup().addTo(map);

  // Color Palettes
  const P1_COLORS = [
    "#8dd3c7","#ffffb3","#bebada","#fb8072","#80b1d3",
    "#fdb462","#b3de69","#fccde5","#d9d9d9","#bc80bd",
    "#ccebc5","#ffed6f","#a6cee3","#b2df8a","#fdbf6f"
  ];
  const kecNamesSorted = DATA.kecamatan.features.map(f => f.properties.kecamatan).sort();
  const kecColorMap = {};
  kecNamesSorted.forEach((n, i) => { kecColorMap[n] = P1_COLORS[i % P1_COLORS.length]; });

  const TUPLAH_COLORS = {
    "Hutan Lahan Kering Primer": "#14532d",
    "Hutan Lahan Kering Sekunder": "#16a34a",
    "Belukar": "#84cc16",
    "Belukar Rawa": "#65a30d",
    "Sawah": "#fde047",
    "Pertanian Lahan Kering": "#facc15",
    "Pertanian Lahan Kering Campur": "#fbbf24",
    "Pemukiman": "#ef4444",
    "Tanah Terbuka": "#d97706",
    "Badan Air / Danau": "#38bdf8"
  };

  const TANAH_COLORS = {
    "Humic Andosols": "#7c2d12",
    "Chromic Luvisols": "#c2410c",
    "Orthic Acrisols": "#ea580c",
    "Humic Cambisols": "#eab308",
    "Eutric Fluvisols": "#84cc16",
    "Badan Air (Danau)": "#38bdf8"
  };

  function getRiskColor(kls) {
    if (kls === "Sangat Tinggi") return "#b91c1c";
    if (kls === "Tinggi") return "#f97316";
    if (kls === "Sedang") return "#eab308";
    return "#22c55e";
  }

  function getKerColor(val) {
    if (val > 3.65) return "#d7191c";
    if (val > 3.25) return "#fdae61";
    if (val > 2.95) return "#ffff8c";
    if (val > 2.60) return "#a6d96a";
    return "#1a9641";
  }

  function getRainColor(mm) {
    if (mm >= 3600) return "#08519c";
    if (mm >= 3250) return "#3182bd";
    if (mm >= 2950) return "#6baed6";
    if (mm >= 2650) return "#bdd7e7";
    return "#eff3ff";
  }

  function getKepadColor(v) {
    if (v >= 280) return "#a50f15";
    if (v >= 200) return "#de2d26";
    if (v >= 150) return "#fb6a4a";
    if (v >= 100) return "#fcae91";
    return "#fee5d9";
  }

  function getYearColor(yr) {
    if (yr === 2021) return "#fbbf24";
    if (yr === 2022) return "#f97316";
    if (yr === 2023) return "#dc2626";
    return "#2563eb"; // demo tahun baru (>=2024)
  }

  // Helpers
  function loadSavedEvents() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      return JSON.parse(raw).map(e => ({ ...e, isDemo: true }));
    } catch { return []; }
  }

  function saveUserEvents() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(userDemoEvents));
  }

  function computeAvailableYears() {
    const yrs = new Set([2021, 2022, 2023]);
    allEvents.forEach(e => yrs.add(Number(e.tahun)));
    return Array.from(yrs).sort((a, b) => a - b);
  }

  function getFilteredEvents() {
    if (selectedPeriod === "ALL") return allEvents;
    return allEvents.filter(e => Number(e.tahun) === Number(selectedPeriod));
  }

  function countEventsByKecamatan(eventsList) {
    const counts = {};
    kecNamesSorted.forEach(k => { counts[k] = 0; });
    eventsList.forEach(e => {
      counts[e.kecamatan] = (counts[e.kecamatan] || 0) + 1;
    });
    return counts;
  }

  function buildKecPopup(p) {
    const evAll = countEventsByKecamatan(allEvents)[p.kecamatan] || 0;
    const chVal = selectedPeriod === 2021 ? p.ch_2021 :
                  selectedPeriod === 2022 ? p.ch_2022 :
                  selectedPeriod === 2023 ? p.ch_2023 : p.ch_mean;
    const chLbl = selectedPeriod === "ALL" || selectedPeriod > 2023 ? "Rata-rata CH 2021–2023" : `CH Tahun ${selectedPeriod}`;
    return `
      <div style="min-width:235px;font-family:Inter,sans-serif;font-size:12px;">
        <div style="font-weight:800;font-size:13.5px;margin-bottom:4px;color:#0f172a;">Kecamatan ${p.kecamatan}</div>
        <div style="color:#64748b;font-size:11px;margin-bottom:6px;">Kode: ${p.kode_kec} &bull; Peringkat Risiko #${p.rank_risk}</div>
        <table style="width:100%;border-collapse:collapse;font-size:11.5px;">
          <tr><td>Penduduk (2023)</td><td style="text-align:right;font-weight:600;">${Number(p.pddk_2023).toLocaleString("id-ID")} jiwa</td></tr>
          <tr><td>Kepadatan</td><td style="text-align:right;font-weight:600;">${Number(p.kepad_2023).toFixed(1)} jiwa/km²</td></tr>
          <tr><td>${chLbl}</td><td style="text-align:right;font-weight:600;">${Number(chVal).toFixed(0)} mm/thn</td></tr>
          <tr><td>Indeks Kerentanan</td><td style="text-align:right;font-weight:700;">${p.idx_ker} (${p.kls_ker})</td></tr>
          <tr><td>Luas Rawan Tinggi/S.Tinggi</td><td style="text-align:right;font-weight:600;">${p.pct_rawan}%</td></tr>
          <tr><td>Indeks Risiko</td><td style="text-align:right;font-weight:700;color:#b91c1c;">${p.idx_risiko} (${p.kls_risiko})</td></tr>
          <tr><td>Kejadian Longsor (Total)</td><td style="text-align:right;font-weight:700;">${evAll} kejadian</td></tr>
        </table>
      </div>
    `;
  }

  // Render Main Layer
  function renderMainLayer() {
    mainLayerGroup.clearLayers();
    const mode = document.getElementById("activeMapSelect").value;

    if (mode === "P4_raster") {
      L.imageOverlay("data/kerentanan_longsor_overlay.png", DATA.overlayBounds.kerentanan, { opacity: 0.85 }).addTo(mainLayerGroup);
      // Transparent interactive kecamatan overlay for popups
      L.geoJSON(DATA.kecamatan, {
        style: { color: "transparent", weight: 0, fillOpacity: 0.01 },
        onEachFeature: (f, l) => l.bindPopup(() => buildKecPopup(f.properties))
      }).addTo(mainLayerGroup);
    } else if (mode === "P3") {
      L.imageOverlay("data/kelas_lereng_overlay.png", DATA.overlayBounds.lereng, { opacity: 0.85 }).addTo(mainLayerGroup);
      L.geoJSON(DATA.kecamatan, {
        style: { color: "transparent", weight: 0, fillOpacity: 0.01 },
        onEachFeature: (f, l) => l.bindPopup(() => buildKecPopup(f.properties))
      }).addTo(mainLayerGroup);
    } else if (mode === "P2") {
      L.geoJSON(DATA.tuplah, {
        style: f => {
          const c = TUPLAH_COLORS[f.properties.kelas_tup] || "#94a3b8";
          return { color: c, weight: 0.4, fillColor: c, fillOpacity: 0.82 };
        },
        onEachFeature: (f, l) => {
          const p = f.properties;
          l.bindPopup(`<strong>${p.kelas_tup}</strong><br/>Skor Kerentanan: ${p.skor_tup}/5<br/>Luas Poligon: ${p.area_km2} km²`);
        }
      }).addTo(mainLayerGroup);
    } else if (mode === "TANAH") {
      L.geoJSON(DATA.tanah, {
        style: f => {
          const c = TANAH_COLORS[f.properties.nama_tanah] || "#94a3b8";
          return { color: "#475569", weight: 0.8, fillColor: c, fillOpacity: 0.78 };
        },
        onEachFeature: (f, l) => {
          const p = f.properties;
          l.bindPopup(`<strong>${p.nama_tanah}</strong> (${p.FAOSOIL})<br/>${p.karakter}<br/>Skor Kepekaan: ${p.skor_tanah}/5`);
        }
      }).addTo(mainLayerGroup);
    } else {
      // Kecamatan polygon choropleth / korokromatik modes
      L.geoJSON(DATA.kecamatan, {
        style: f => {
          const p = f.properties;
          let fill = "#94a3b8";
          if (mode === "P1") fill = kecColorMap[p.kecamatan];
          else if (mode === "P4_kec") fill = getKerColor(p.idx_ker);
          else if (mode === "RISIKO") fill = getRiskColor(p.kls_risiko);
          else if (mode === "P6") fill = getKepadColor(p.kepad_2023);
          else if (mode === "CHIRPS") {
            const val = selectedPeriod === 2021 ? p.ch_2021 :
                        selectedPeriod === 2022 ? p.ch_2022 :
                        selectedPeriod === 2023 ? p.ch_2023 : p.ch_mean;
            fill = getRainColor(val);
          }
          return { color: "#1e293b", weight: 1.4, fillColor: fill, fillOpacity: 0.82 };
        },
        onEachFeature: (f, l) => l.bindPopup(() => buildKecPopup(f.properties))
      }).addTo(mainLayerGroup);
    }

    renderLegend(mode);
  }

  // Kecamatan Outlines & Labels
  function renderOutlines() {
    kecOutlineGroup.clearLayers();
    if (document.getElementById("chkKecOutline").checked) {
      L.geoJSON(DATA.kecamatan, {
        interactive: false,
        style: { color: "#0f172a", weight: 1.5, fillOpacity: 0 },
        onEachFeature: (f, l) => {
          l.bindTooltip(f.properties.kecamatan, {
            permanent: true, direction: "center", className: "kec-label"
          });
        }
      }).addTo(kecOutlineGroup);
    }
    pekonLayerGroup.clearLayers();
    if (document.getElementById("chkPekon").checked) {
      L.geoJSON(DATA.pekon, {
        style: { color: "#64748b", weight: 0.7, dashArray: "3,3", fillOpacity: 0.02 },
        onEachFeature: (f, l) => {
          const p = f.properties;
          l.bindPopup(`<strong>Pekon ${p.pekon}</strong><br/>Kecamatan: ${p.kecamatan}<br/>Penduduk (2019): ${Number(p.pddk_2019).toLocaleString("id-ID")}`);
        }
      }).addTo(pekonLayerGroup);
      if (!map.hasLayer(pekonLayerGroup)) pekonLayerGroup.addTo(map);
    } else {
      map.removeLayer(pekonLayerGroup);
    }
  }

  // Landslide Event Points (P5)
  function renderPoints() {
    pointsLayerGroup.clearLayers();
    const visible = document.getElementById("chkPoints").checked;
    const filtered = getFilteredEvents();
    document.getElementById("lblPointCount").textContent = filtered.length;
    if (!visible) return;

    filtered.forEach(ev => {
      const col = getYearColor(Number(ev.tahun));
      const marker = L.circleMarker([ev.lat, ev.lon], {
        radius: ev.isDemo ? 9 : 7,
        fillColor: col,
        color: ev.isDemo ? "#1d4ed8" : "#ffffff",
        weight: ev.isDemo ? 2.5 : 1.8,
        fillOpacity: 0.95
      });
      const badge = ev.isDemo ? `<span style="background:#dbeafe;color:#1d4ed8;padding:1px 6px;border-radius:99px;font-size:10px;font-weight:700;">INPUT DEMO</span>` : "";
      const linkHtml = ev.sumber_url && ev.sumber_url.startsWith("http")
        ? `<a href="${ev.sumber_url.split("|")[0].trim()}" target="_blank" rel="noopener">Buka Sumber Berita/BPBD &rarr;</a>`
        : "-";
      marker.bindPopup(`
        <div style="min-width:240px;font-family:Inter,sans-serif;font-size:12px;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
            <strong style="color:#dc2626;">${ev.id}</strong> ${badge}
          </div>
          <div style="font-weight:700;margin-bottom:3px;">Kec. ${ev.kecamatan} — Pekon ${ev.pekon}</div>
          <div style="font-size:11px;color:#475569;margin-bottom:5px;">
            <strong>Tanggal:</strong> ${ev.tanggal} (${ev.tahun})<br/>
            <strong>Lokasi:</strong> ${ev.lokasi}<br/>
            <strong>Rumah Terdampak:</strong> ${ev.rumah_terd || 0} unit
          </div>
          <div style="font-size:11px;background:#f8fafc;padding:5px 7px;border-radius:5px;border:1px solid #e2e8f0;margin-bottom:6px;">
            ${ev.dampak}
          </div>
          <div style="font-size:10.5px;color:#64748b;margin-bottom:4px;"><em>${ev.ketelitian || ""}</em></div>
          <div style="font-size:11px;">${linkHtml}</div>
        </div>
      `);
      marker._eventId = ev.id;
      marker.addTo(pointsLayerGroup);
    });
  }

  // Dynamic Legend
  function renderLegend(mode) {
    const el = document.getElementById("mapLegend");
    let title = "";
    let rows = [];
    let meta = "";

    if (mode === "P4_raster") {
      title = "Zonasi Kerentanan Longsor (P4)";
      rows = [
        ["#1a9641", "Sangat Rendah (<= 2.30)"],
        ["#a6d96a", "Rendah (2.31 – 2.90)"],
        ["#ffff8c", "Sedang (2.91 – 3.45)"],
        ["#fdae61", "Tinggi (3.46 – 4.00)"],
        ["#d7191c", "Sangat Tinggi (> 4.00)"]
      ];
      meta = "Satuan: Indeks (1.0–5.0) &bull; Metode: Weighted Overlay (Lereng 35%, CH 25%, Tuplah 25%, Tanah 15%) &bull; Periode: 2021–2023";
    } else if (mode === "P4_kec") {
      title = "Rata-rata Kerentanan Kecamatan";
      rows = [
        ["#1a9641", "Sangat Rendah (<= 2.60)"],
        ["#a6d96a", "Rendah (2.61 – 2.95)"],
        ["#ffff8c", "Sedang (2.96 – 3.25)"],
        ["#fdae61", "Tinggi (3.26 – 3.65)"],
        ["#d7191c", "Sangat Tinggi (> 3.65)"]
      ];
      meta = "Satuan: Indeks Zonal Mean (1.0–5.0) &bull; 15 Kecamatan &bull; Periode: 2021–2023";
    } else if (mode === "RISIKO") {
      title = "Zonasi Risiko Tanah Longsor";
      rows = [
        ["#22c55e", "Rendah"],
        ["#eab308", "Sedang"],
        ["#f97316", "Tinggi"],
        ["#b91c1c", "Sangat Tinggi"]
      ];
      meta = "Satuan: Indeks Risiko (0.70 Kerentanan + 0.30 Paparan Penduduk) &bull; Klasifikasi: Kuantil 4 Kelas";
    } else if (mode === "P1") {
      title = "Lokasi Penelitian (P1)";
      rows = [["#8dd3c7", "15 Kecamatan Kab. Lampung Barat (Korokromatik)"]];
      meta = "Satuan: Wilayah Administrasi Kecamatan &bull; Sumber: BIG / Satu Data";
    } else if (mode === "P2") {
      title = "Jenis Tutupan Lahan (P2)";
      rows = Object.entries(TUPLAH_COLORS).map(([k, c]) => [c, k]);
      meta = "Satuan: Kelas Tutupan Lahan (Nominal) &bull; Sumber: Indonesia Geospasial (2019)";
    } else if (mode === "P3") {
      title = "Kemiringan Lereng (P3)";
      rows = [
        ["#1a9641", "Datar (0–8%)"],
        ["#a6d96a", "Landai (8–15%)"],
        ["#ffff8c", "Agak Curam (15–25%)"],
        ["#fdae61", "Curam (25–45%)"],
        ["#d7191c", "Sangat Curam (>45%)"]
      ];
      meta = "Satuan: Kemiringan (%) &bull; Simbologi: Ordinal Sequential &bull; Sumber: DEM SRTM 30m";
    } else if (mode === "CHIRPS") {
      const perLbl = selectedPeriod === "ALL" || selectedPeriod > 2023 ? "Rata-rata 2021–2023" : `Tahun ${selectedPeriod}`;
      title = `Curah Hujan CHIRPS (${perLbl})`;
      rows = [
        ["#eff3ff", "< 2.650 mm/tahun"],
        ["#bdd7e7", "2.650 – 2.950 mm/tahun"],
        ["#6baed6", "2.950 – 3.250 mm/tahun"],
        ["#3182bd", "3.250 – 3.600 mm/tahun"],
        ["#08519c", ">= 3.600 mm/tahun"]
      ];
      meta = "Satuan: mm/tahun &bull; Metode: Zonal Statistics Mean &bull; Sumber: UCSB CHIRPS v3.0";
    } else if (mode === "P6") {
      title = "Kepadatan Penduduk 2023 (P6)";
      rows = [
        ["#fee5d9", "75 – 100 jiwa/km²"],
        ["#fcae91", "100 – 150 jiwa/km²"],
        ["#fb6a4a", "150 – 200 jiwa/km²"],
        ["#de2d26", "200 – 280 jiwa/km²"],
        ["#a50f15", "280 – 350 jiwa/km²"]
      ];
      meta = "Satuan: jiwa/km² &bull; Normalisasi: Luas Wilayah &bull; Sumber: Dukcapil 2023 & BPS";
    } else if (mode === "TANAH") {
      title = "Jenis Tanah FAO DSMW";
      rows = Object.entries(TANAH_COLORS).map(([k, c]) => [c, k]);
      meta = "Satuan: Kelas Tanah FAO/UNESCO &bull; Skala 1:5.000.000";
    }

    const ptLegend = document.getElementById("chkPoints").checked ? `
      <div style="margin-top:6px;padding-top:5px;border-top:1px solid #e2e8f0;">
        <div style="font-weight:700;margin-bottom:4px;">Titik Longsor (P5)</div>
        <div class="legend-item"><span class="legend-dot" style="background:#fbbf24;"></span><span>2021</span></div>
        <div class="legend-item"><span class="legend-dot" style="background:#f97316;"></span><span>2022</span></div>
        <div class="legend-item"><span class="legend-dot" style="background:#dc2626;"></span><span>2023</span></div>
        ${userDemoEvents.length > 0 ? `<div class="legend-item"><span class="legend-dot" style="background:#2563eb;border-color:#1d4ed8;"></span><span>Input Demo Baru</span></div>` : ""}
      </div>` : "";

    el.innerHTML = `
      <div class="legend-title">${title}</div>
      ${rows.map(([c, l]) => `<div class="legend-item"><span class="legend-swatch" style="background:${c}"></span><span>${l}</span></div>`).join("")}
      ${ptLegend}
      <div class="legend-meta">${meta}</div>
    `;
  }

  // Time Slider Controls
  function renderTimeControls() {
    activeYears = computeAvailableYears();
    const pills = document.getElementById("yearButtons");
    const slider = document.getElementById("yearSlider");
    const options = ["ALL", ...activeYears];
    slider.max = options.length - 1;
    slider.value = options.indexOf(selectedPeriod);

    pills.innerHTML = options.map(opt => {
      const label = opt === "ALL" ? "Semua" : String(opt);
      const cls = String(selectedPeriod) === String(opt) ? "year-pill active" : "year-pill";
      return `<button class="${cls}" data-period="${opt}">${label}</button>`;
    }).join("");

    pills.querySelectorAll(".year-pill").forEach(btn => {
      btn.addEventListener("click", () => {
        const val = btn.dataset.period;
        setPeriod(val === "ALL" ? "ALL" : Number(val));
      });
    });

    const badge = document.getElementById("activePeriodBadge");
    badge.textContent = selectedPeriod === "ALL"
      ? `Semua Periode (${activeYears[0]}–${activeYears[activeYears.length - 1]})`
      : `Tahun ${selectedPeriod}`;
  }

  function setPeriod(period) {
    selectedPeriod = period;
    renderTimeControls();
    renderMainLayer();
    renderPoints();
    updateDashboard();
  }

  document.getElementById("yearSlider").addEventListener("input", e => {
    const options = ["ALL", ...computeAvailableYears()];
    const v = options[Number(e.target.value)];
    setPeriod(v);
  });

  document.getElementById("btnPlayTime").addEventListener("click", () => {
    const btn = document.getElementById("btnPlayTime");
    if (playTimer) {
      clearInterval(playTimer);
      playTimer = null;
      btn.innerHTML = "&#9654; Putar";
      return;
    }
    btn.innerHTML = "&#9646;&#9646; Jeda";
    const options = ["ALL", ...computeAvailableYears()];
    let idx = options.indexOf(selectedPeriod);
    playTimer = setInterval(() => {
      idx = (idx + 1) % options.length;
      setPeriod(options[idx]);
    }, 1500);
  });

  // Charts
  let chartTrend = null, chartKec = null, chartValid = null;

  function updateDashboard() {
    const filtered = getFilteredEvents();
    document.getElementById("kpiEvents").textContent = filtered.length;
    document.getElementById("kpiEventsSub").textContent = selectedPeriod === "ALL"
      ? `Total periode ${activeYears[0]}–${activeYears[activeYears.length - 1]}`
      : `Kejadian pada tahun ${selectedPeriod}`;
    document.getElementById("newsTabCount").textContent = filtered.length;

    // Mean rain KPI for active period
    const kecProps = DATA.kecamatan.features.map(f => f.properties);
    const rainKey = selectedPeriod === 2021 ? "ch_2021" :
                    selectedPeriod === 2022 ? "ch_2022" :
                    selectedPeriod === 2023 ? "ch_2023" : "ch_mean";
    const avgRain = kecProps.reduce((s, p) => s + Number(p[rainKey]), 0) / kecProps.length;
    document.getElementById("kpiRain").textContent = Math.round(avgRain).toLocaleString("id-ID");

    // Validation %
    const validHits = filtered.filter(e => ["Sedang", "Tinggi", "Sangat Tinggi"].includes(e.kls_kerent)).length;
    const validPct = filtered.length > 0 ? ((100 * validHits) / filtered.length).toFixed(1) : "0.0";
    document.getElementById("kpiValid").textContent = `${validPct}%`;

    // Trend Chart (Year vs Events & Mean Rainfall)
    const yrs = computeAvailableYears();
    const yrCounts = yrs.map(y => allEvents.filter(e => Number(e.tahun) === y).length);
    const yrRains = yrs.map(y => {
      if (y === 2021 || y === 2022 || y === 2023) {
        return Math.round(kecProps.reduce((s, p) => s + Number(p[`ch_${y}`]), 0) / kecProps.length);
      }
      return null;
    });

    if (chartTrend) chartTrend.destroy();
    chartTrend = new Chart(document.getElementById("chartTrend"), {
      data: {
        labels: yrs.map(String),
        datasets: [
          {
            type: "bar",
            label: "Jumlah Kejadian Longsor",
            data: yrCounts,
            backgroundColor: yrs.map(y => getYearColor(y)),
            borderRadius: 5,
            yAxisID: "y"
          },
          {
            type: "line",
            label: "Rata-rata Curah Hujan (mm/thn)",
            data: yrRains,
            borderColor: "#2563eb",
            backgroundColor: "#2563eb",
            borderWidth: 2,
            tension: 0.25,
            yAxisID: "y1"
          }
        ]
      },
      options: {
        responsive: true,
        plugins: { legend: { position: "bottom", labels: { boxWidth: 11, font: { size: 10 } } } },
        scales: {
          y: { beginAtZero: true, ticks: { stepSize: 1, font: { size: 10 } }, title: { display: true, text: "Kejadian", font: { size: 10 } } },
          y1: { position: "right", grid: { drawOnChartArea: false }, ticks: { font: { size: 10 } }, title: { display: true, text: "mm/thn", font: { size: 10 } } }
        }
      }
    });

    // Kecamatan Chart
    const kecCounts = countEventsByKecamatan(filtered);
    const sortedKec = [...kecProps].sort((a, b) => (kecCounts[b.kecamatan] - kecCounts[a.kecamatan]) || (b.idx_risiko - a.idx_risiko)).slice(0, 10);
    if (chartKec) chartKec.destroy();
    chartKec = new Chart(document.getElementById("chartKec"), {
      type: "bar",
      data: {
        labels: sortedKec.map(p => p.kecamatan),
        datasets: [{
          label: "Jumlah Kejadian Longsor",
          data: sortedKec.map(p => kecCounts[p.kecamatan]),
          backgroundColor: sortedKec.map(p => getRiskColor(p.kls_risiko)),
          borderRadius: 4
        }]
      },
      options: {
        indexAxis: "y",
        responsive: true,
        plugins: { legend: { display: false } },
        scales: {
          x: { beginAtZero: true, ticks: { stepSize: 1, font: { size: 10 } } },
          y: { ticks: { font: { size: 10 } } }
        }
      }
    });

    // Validation Chart
    const classesOrder = ["Sangat Tinggi", "Tinggi", "Sedang", "Rendah", "Sangat Rendah"];
    const clsColors = ["#d7191c", "#fdae61", "#eab308", "#a6d96a", "#1a9641"];
    const clsCounts = classesOrder.map(c => filtered.filter(e => e.kls_kerent === c).length);
    if (chartValid) chartValid.destroy();
    chartValid = new Chart(document.getElementById("chartValid"), {
      type: "doughnut",
      data: {
        labels: classesOrder,
        datasets: [{ data: clsCounts, backgroundColor: clsColors }]
      },
      options: {
        responsive: true,
        plugins: { legend: { position: "bottom", labels: { boxWidth: 11, font: { size: 10 } } } }
      }
    });

    renderKecTable();
    renderNewsList();
  }

  function renderKecTable() {
    const q = document.getElementById("searchKec").value.trim().toLowerCase();
    const sortBy = document.getElementById("sortKec").value;
    const counts = countEventsByKecamatan(getFilteredEvents());

    let list = DATA.kecamatan.features.map(f => ({
      ...f.properties,
      live_lgs: counts[f.properties.kecamatan] || 0,
      geom: f
    }));
    if (q) list = list.filter(r => r.kecamatan.toLowerCase().includes(q));

    list.sort((a, b) => {
      if (sortBy === "rank_risk") return a.rank_risk - b.rank_risk;
      if (sortBy === "jml_lgs") return b.live_lgs - a.live_lgs;
      return b[sortBy] - a[sortBy];
    });

    const badgeCls = k => k === "Sangat Tinggi" ? "b-st" : k === "Tinggi" ? "b-t" : k === "Sedang" ? "b-s" : "b-r";

    const tbody = document.getElementById("kecTableBody");
    tbody.innerHTML = list.map(r => `
      <tr data-kec="${r.kecamatan}">
        <td><strong>#${r.rank_risk}</strong></td>
        <td><strong>${r.kecamatan}</strong><br/><span style="font-size:10px;color:#64748b;">${Number(r.kepad_2023).toFixed(0)} jiwa/km²</span></td>
        <td>${r.idx_ker}<br/><span class="badge ${badgeCls(r.kls_ker)}">${r.kls_ker}</span></td>
        <td>${r.idx_risiko}<br/><span class="badge ${badgeCls(r.kls_risiko)}">${r.kls_risiko}</span></td>
        <td style="text-align:center;font-weight:700;">${r.live_lgs}</td>
      </tr>
    `).join("");

    tbody.querySelectorAll("tr").forEach(tr => {
      tr.addEventListener("click", () => {
        const nm = tr.dataset.kec;
        const feat = DATA.kecamatan.features.find(f => f.properties.kecamatan === nm);
        if (!feat) return;
        const layer = L.geoJSON(feat);
        map.fitBounds(layer.getBounds(), { padding: [40, 40] });
        L.popup().setLatLng(layer.getBounds().getCenter()).setContent(buildKecPopup(feat.properties)).openOn(map);
      });
    });
  }

  function renderNewsList() {
    const q = document.getElementById("searchNews").value.trim().toLowerCase();
    const kecFilter = document.getElementById("filterNewsKec").value;
    let list = getFilteredEvents();
    if (kecFilter) list = list.filter(e => e.kecamatan === kecFilter);
    if (q) {
      list = list.filter(e =>
        (e.kecamatan + " " + e.pekon + " " + e.lokasi + " " + e.dampak + " " + e.id).toLowerCase().includes(q)
      );
    }
    list = [...list].sort((a, b) => (b.isDemo - a.isDemo) || b.tanggal.localeCompare(a.tanggal));

    const container = document.getElementById("newsList");
    if (list.length === 0) {
      container.innerHTML = `<p class="hint-text">Tidak ada kejadian longsor pada filter ini.</p>`;
      return;
    }

    container.innerHTML = list.map(ev => {
      const url = ev.sumber_url && ev.sumber_url.startsWith("http") ? ev.sumber_url.split("|")[0].trim() : "";
      return `
        <div class="news-card" data-id="${ev.id}">
          <div class="news-card-top">
            <span class="news-id">${ev.id} &bull; ${ev.tanggal}</span>
            <span class="news-year ${ev.isDemo ? "demo" : ""}">${ev.isDemo ? `${ev.tahun} (Demo)` : ev.tahun}</span>
          </div>
          <div class="news-loc">Kec. ${ev.kecamatan} — Pekon ${ev.pekon}</div>
          <div class="news-desc"><strong>Lokasi:</strong> ${ev.lokasi}<br/>${ev.dampak}</div>
          <div class="news-foot">
            <span>Kelas Zona: <strong>${ev.kls_kerent}</strong></span>
            ${url ? `<a href="${url}" target="_blank" rel="noopener" onclick="event.stopPropagation()">Sumber &nearr;</a>` : ""}
          </div>
        </div>
      `;
    }).join("");

    container.querySelectorAll(".news-card").forEach(card => {
      card.addEventListener("click", () => {
        const ev = allEvents.find(x => x.id === card.dataset.id);
        if (!ev) return;
        map.flyTo([ev.lat, ev.lon], 13, { duration: 0.8 });
        pointsLayerGroup.eachLayer(m => {
          if (m._eventId === ev.id) setTimeout(() => m.openPopup(), 500);
        });
      });
    });
  }

  // Populate dropdowns
  function initDropdowns() {
    const selForm = document.getElementById("evKecamatan");
    const selNews = document.getElementById("filterNewsKec");
    kecNamesSorted.forEach(nm => {
      selForm.add(new Option(nm, nm));
      selNews.add(new Option(nm, nm));
    });
  }

  // Tabs
  document.querySelectorAll(".tab-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".tab-btn").forEach(b => b.classList.remove("active"));
      document.querySelectorAll(".tab-content").forEach(c => c.classList.remove("active"));
      btn.classList.add("active");
      document.getElementById(btn.dataset.tab).classList.add("active");
      if (btn.dataset.tab === "tab-overview") {
        if (chartTrend) chartTrend.resize();
        if (chartKec) chartKec.resize();
        if (chartValid) chartValid.resize();
      }
    });
  });

  // Layer panel events
  document.getElementById("activeMapSelect").addEventListener("change", renderMainLayer);
  document.getElementById("chkPoints").addEventListener("change", () => { renderPoints(); renderLegend(document.getElementById("activeMapSelect").value); });
  document.getElementById("chkKecOutline").addEventListener("change", renderOutlines);
  document.getElementById("chkPekon").addEventListener("change", renderOutlines);
  document.getElementById("basemapSelect").addEventListener("change", e => {
    map.removeLayer(currentBasemap);
    currentBasemap = basemaps[e.target.value].addTo(map);
  });
  document.getElementById("toggleLayerPanel").addEventListener("click", () => {
    const body = document.getElementById("layerPanelBody");
    const btn = document.getElementById("toggleLayerPanel");
    body.classList.toggle("hidden");
    btn.textContent = body.classList.contains("hidden") ? "+" : "−";
  });

  document.getElementById("searchKec").addEventListener("input", renderKecTable);
  document.getElementById("sortKec").addEventListener("change", renderKecTable);
  document.getElementById("searchNews").addEventListener("input", renderNewsList);
  document.getElementById("filterNewsKec").addEventListener("change", renderNewsList);

  // Demo Modal & Pick Coordinate on Map
  const modal = document.getElementById("modalOverlay");
  const pickBanner = document.getElementById("pickBanner");

  function openModal() { modal.classList.remove("hidden"); }
  function closeModal() { modal.classList.add("hidden"); exitPickMode(); }
  function exitPickMode() {
    pickMode = false;
    pickBanner.classList.add("hidden");
    document.getElementById("map").style.cursor = "";
  }

  document.getElementById("btnAddEvent").addEventListener("click", openModal);
  document.getElementById("btnCloseModal").addEventListener("click", closeModal);
  document.getElementById("btnCancelModal").addEventListener("click", closeModal);

  document.getElementById("btnPickOnMap").addEventListener("click", () => {
    modal.classList.add("hidden");
    pickMode = true;
    pickBanner.classList.remove("hidden");
    document.getElementById("map").style.cursor = "crosshair";
  });
  document.getElementById("btnCancelPick").addEventListener("click", () => {
    exitPickMode();
    openModal();
  });

  map.on("click", e => {
    if (!pickMode) return;
    const lat = Number(e.latlng.lat.toFixed(6));
    const lon = Number(e.latlng.lng.toFixed(6));
    document.getElementById("evLat").value = lat;
    document.getElementById("evLon").value = lon;

    // Auto-detect Kecamatan & Pekon using Turf.js
    const pt = turf.point([lon, lat]);
    for (const f of DATA.kecamatan.features) {
      if (turf.booleanPointInPolygon(pt, f)) {
        document.getElementById("evKecamatan").value = f.properties.kecamatan;
        break;
      }
    }
    for (const pf of DATA.pekon.features) {
      if (turf.booleanPointInPolygon(pt, pf)) {
        document.getElementById("evPekon").value = pf.properties.pekon;
        break;
      }
    }
    exitPickMode();
    openModal();
  });

  // Save Demo Event
  document.getElementById("formNewEvent").addEventListener("submit", e => {
    e.preventDefault();
    const tanggal = document.getElementById("evTanggal").value;
    const tahun = Number(tanggal.slice(0, 4)) || 2023;
    const kec = document.getElementById("evKecamatan").value;
    const pekon = document.getElementById("evPekon").value.trim();
    const lokasi = document.getElementById("evLokasi").value.trim();
    const dampak = document.getElementById("evDampak").value.trim();
    const rumah = Number(document.getElementById("evRumah").value) || 0;
    const lat = Number(document.getElementById("evLat").value);
    const lon = Number(document.getElementById("evLon").value);
    const sumber = document.getElementById("evSumber").value.trim();

    // Lookup kecamatan class as indicative zone for new point
    const kecFeat = DATA.kecamatan.features.find(f => f.properties.kecamatan === kec);
    const klsKer = kecFeat ? kecFeat.properties.kls_ker : "Sedang";
    const idxKer = kecFeat ? kecFeat.properties.idx_ker : 3.2;

    const newEv = {
      id: `LB-DEMO-${String(userDemoEvents.length + 1).padStart(2, "0")}`,
      tanggal,
      tahun,
      kecamatan: kec,
      pekon,
      lokasi,
      jenis: "Tanah longsor",
      dampak,
      rumah_terd: rumah,
      ketelitian: "Input langsung via WebGIS (Demo)",
      sumber_url: sumber,
      jns_sumber: "Input Demo WebGIS",
      lat,
      lon,
      idx_kerent: idxKer,
      kls_kerent: klsKer,
      isDemo: true
    };

    userDemoEvents.push(newEv);
    saveUserEvents();
    allEvents = [...baseEvents, ...userDemoEvents];
    closeModal();

    // Switch to ALL or the new event's year and highlight it!
    setPeriod("ALL");
    map.flyTo([lat, lon], 13, { duration: 0.8 });
    setTimeout(() => {
      pointsLayerGroup.eachLayer(m => {
        if (m._eventId === newEv.id) m.openPopup();
      });
    }, 600);
  });

  // Reset & Export
  document.getElementById("btnResetDemo").addEventListener("click", () => {
    if (!confirm("Hapus semua data input demo dan kembalikan ke 18 data awal (2021–2023)?")) return;
    userDemoEvents = [];
    saveUserEvents();
    allEvents = [...baseEvents];
    setPeriod("ALL");
  });

  document.getElementById("btnExportGeoJSON").addEventListener("click", () => {
    const fc = {
      type: "FeatureCollection",
      features: allEvents.map(ev => ({
        type: "Feature",
        geometry: { type: "Point", coordinates: [ev.lon, ev.lat] },
        properties: { ...ev }
      }))
    };
    const blob = new Blob([JSON.stringify(fc, null, 2)], { type: "application/geo+json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "titik_longsor_lambar_ik09_terbaru.geojson";
    a.click();
  });

  // Initial Boot
  initDropdowns();
  renderTimeControls();
  renderMainLayer();
  renderOutlines();
  renderPoints();
  updateDashboard();
})();
