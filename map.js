/**
 * Modul Peta Leaflet, Layer P1-P6, & Analisis Spasial (Anggota 2)
 * Mengelola basemap, layer P1-P6 sesuai Rencana Peta IK-09, legenda,
 * serta analisis spasial Buffer (radius) dan Point-in-Polygon (Turf.js).
 */
window.IK09Map = (() => {
  const map = L.map("map").setView([-5.06, 104.18], 10);

  const basemaps = {
    osm: L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors", maxZoom: 18
    }),
    sat: L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", {
      attribution: "&copy; Esri World Imagery", maxZoom: 18
    })
  };
  let activeBasemap = basemaps.osm.addTo(map);

  const mainGroup = L.layerGroup().addTo(map);
  const batasGroup = L.layerGroup().addTo(map);
  const bufferGroup = L.layerGroup().addTo(map);
  const titikGroup = L.layerGroup().addTo(map);

  const P1_COLORS = [
    "#8dd3c7","#ffffb3","#bebada","#fb8072","#80b1d3",
    "#fdb462","#b3de69","#fccde5","#d9d9d9","#bc80bd",
    "#ccebc5","#ffed6f","#a6cee3","#b2df8a","#fdbf6f"
  ];
  const TUPLAH_COLORS = {
    "Hutan Lahan Kering Primer": "#14532d",
    "Hutan Lahan Kering Sekunder": "#16a34a",
    "Belukar": "#84cc16",
    "Belukar Rawa": "#65a30d",
    "Sawah": "#fde047",
    "Pertanian Lahan Kering": "#facc15",
    "Pertanian Lahan Kering Campur": "#fbbf24",
    "Pemukiman": "#ef4444",
    "Tanah Terbuka": "#b45309"
  };
  const YLORBR = {
    1: "#fff7bc",
    2: "#fec44f",
    3: "#fe9929",
    4: "#d95f0e",
    5: "#993404"
  };
  const YLORRD = {
    1: "#ffffb2",
    2: "#fecc5c",
    3: "#fd8d3c",
    4: "#f03b20",
    5: "#bd0026"
  };
  const P6_COLORS = ["#fee5d9", "#fcae91", "#fb6a4a", "#de2d26", "#a50f15"];

  function setBasemap(key) {
    map.removeLayer(activeBasemap);
    activeBasemap = basemaps[key].addTo(map);
  }

  function getP6Color(val, b6) {
    if (val <= b6[1]) return P6_COLORS[0];
    if (val <= b6[2]) return P6_COLORS[1];
    if (val <= b6[3]) return P6_COLORS[2];
    if (val <= b6[4]) return P6_COLORS[3];
    return P6_COLORS[4];
  }

  function getYearColor(yr) {
    if (Number(yr) === 2021) return "#fed976";
    if (Number(yr) === 2022) return "#fd8d3c";
    return "#bd0026";
  }

  function renderMainLayer(mode, state) {
    mainGroup.clearLayers();
    const { kecamatanGeo, tuplahGeo, lerengGeo, jenks } = state;
    const kecNames = kecamatanGeo.features.map(f => f.properties.kecamatan).sort();
    const kecCol = {};
    kecNames.forEach((n, i) => { kecCol[n] = P1_COLORS[i % P1_COLORS.length]; });

    if (mode === "P1") {
      L.geoJSON(kecamatanGeo, {
        style: f => ({ color: "#374151", weight: 1.2, fillColor: kecCol[f.properties.kecamatan], fillOpacity: 0.78 }),
        onEachFeature: (f, l) => {
          const p = f.properties;
          l.bindPopup(`<strong>Kabupaten Lampung Barat</strong><br/>Kecamatan: <strong>${p.kecamatan}</strong> (${p.kode_kec})<br/>Luas: ${p.luas_km2} km²`);
        }
      }).addTo(mainGroup);
    } else if (mode === "P2") {
      L.geoJSON(tuplahGeo, {
        style: f => {
          const c = TUPLAH_COLORS[f.properties.kelas_tup] || "#94a3b8";
          return { color: c, weight: 0.3, fillColor: c, fillOpacity: 0.82 };
        },
        onEachFeature: (f, l) => l.bindPopup(`<strong>Jenis Tutupan Lahan:</strong><br/>${f.properties.kelas_tup}`)
      }).addTo(mainGroup);
    } else if (mode === "P3") {
      L.geoJSON(lerengGeo, {
        style: f => {
          const c = YLORBR[f.properties.kode_ler] || "#fe9929";
          return { color: c, weight: 0.3, fillColor: c, fillOpacity: 0.85 };
        },
        onEachFeature: (f, l) => {
          const p = f.properties;
          l.bindPopup(`<strong>Kelas Kemiringan Lereng:</strong><br/>${p.kelas_ler} (${p.kemiringan})<br/>Luas kelas: ${p.area_km2} km²`);
        }
      }).addTo(mainGroup);
    } else if (mode === "P4") {
      L.imageOverlay("data/kerentanan_longsor_overlay.png", jenks.p4_bounds, { opacity: 0.85 }).addTo(mainGroup);
      L.geoJSON(kecamatanGeo, {
        style: { color: "transparent", weight: 0, fillOpacity: 0.01 },
        onEachFeature: (f, l) => {
          const p = f.properties;
          l.bindPopup(`<strong>Kecamatan ${p.kecamatan}</strong><br/>Indeks Kerentanan Rata-rata: <strong>${p.idx_ker}</strong> (${p.kls_ker})<br/>Curah Hujan 2021–2023: ${p.ch_mean} mm/thn`);
        }
      }).addTo(mainGroup);
    } else if (mode === "P5") {
      L.geoJSON(kecamatanGeo, {
        style: { color: "#475569", weight: 1.2, fillColor: "#f8fafc", fillOpacity: 0.45 },
        onEachFeature: (f, l) => l.bindPopup(`<strong>Kecamatan ${f.properties.kecamatan}</strong>`)
      }).addTo(mainGroup);
    } else if (mode === "P6") {
      const b6 = jenks.p6_jenks;
      L.geoJSON(kecamatanGeo, {
        style: f => ({ color: "#374151", weight: 1.2, fillColor: getP6Color(f.properties.kepad_2023, b6), fillOpacity: 0.85 }),
        onEachFeature: (f, l) => {
          const p = f.properties;
          l.bindPopup(`<strong>Kecamatan ${p.kecamatan}</strong><br/>Penduduk (2023): ${Number(p.pddk_2023).toLocaleString("id-ID")} jiwa<br/>Luas: ${p.luas_km2} km²<br/>Kepadatan: <strong>${Number(p.kepad_2023).toFixed(1)} jiwa/km²</strong>`);
        }
      }).addTo(mainGroup);
    }

    renderLegend(mode, state);
  }

  function renderBatas(show, kecamatanGeo) {
    batasGroup.clearLayers();
    if (!show) return;
    L.geoJSON(kecamatanGeo, {
      interactive: false,
      style: { color: "#1e293b", weight: 1.3, fillOpacity: 0 },
      onEachFeature: (f, l) => l.bindTooltip(f.properties.kecamatan, { permanent: true, direction: "center", className: "kec-lbl" })
    }).addTo(batasGroup);
  }

  function renderTitik(show, eventsList, onEdit, onDelete) {
    titikGroup.clearLayers();
    if (!show) return;
    eventsList.forEach(ev => {
      const m = L.circleMarker([ev.lat, ev.lon], {
        radius: 7,
        fillColor: getYearColor(ev.tahun),
        color: "#0f172a",
        weight: 1.5,
        fillOpacity: 0.95
      });
      const srcLink = ev.sumber_url && ev.sumber_url.startsWith("http")
        ? `<a href="${ev.sumber_url.split("|")[0].trim()}" target="_blank" rel="noopener">Sumber Berita/BPBD</a>`
        : "-";

      const div = document.createElement("div");
      div.style.minWidth = "230px";
      div.style.fontSize = "12px";
      div.innerHTML = `
        <strong style="color:#dc2626;">${ev.id}</strong> (${ev.tahun})<br/>
        <strong>Kec. ${ev.kecamatan} — Pekon ${ev.pekon}</strong><br/>
        <span style="color:#475569;font-size:11px;">Tanggal: ${ev.tanggal}<br/>Lokasi: ${ev.lokasi}<br/>Rumah Terdampak: ${ev.rumah_terd || 0}</span>
        <p style="margin:5px 0;font-size:11px;background:#f8fafc;padding:5px;border-radius:4px;">${ev.dampak}</p>
        <div style="font-size:11px;margin-bottom:6px;">${srcLink}</div>
        <div style="display:flex;gap:6px;">
          <button class="btn btn-sm btn-outline-dark js-edit">Ubah</button>
          <button class="btn btn-sm btn-danger js-del">Hapus</button>
        </div>
      `;
      div.querySelector(".js-edit").addEventListener("click", () => onEdit(ev));
      div.querySelector(".js-del").addEventListener("click", () => onDelete(ev));
      m.bindPopup(div);
      m._evId = ev.id;
      m.addTo(titikGroup);
    });
  }

  function renderLegend(mode, state) {
    const box = document.getElementById("legendBox");
    const { jenks } = state;
    const b4 = jenks.p4_jenks;
    const b6 = jenks.p6_jenks;
    let title = "", rows = [], meta = "";

    if (mode === "P1") {
      title = "Nama Kecamatan (Kab. Lampung Barat)";
      rows = [["#8dd3c7", "15 Kecamatan (Unique Values)"]];
      meta = "Sumber: BIG / Satu Data Indonesia (2021–2023)";
    } else if (mode === "P2") {
      title = "Jenis Tutupan Lahan (P2)";
      rows = Object.entries(TUPLAH_COLORS).map(([k, c]) => [c, k]);
      meta = "Sumber: Tuplah_Lampung_2019.shp (KLHK)";
    } else if (mode === "P3") {
      title = "Kelas Kemiringan Lereng (%)";
      rows = [
        [YLORBR[1], "0–8% (Datar)"],
        [YLORBR[2], "8–15% (Landai)"],
        [YLORBR[3], "15–25% (Agak Curam)"],
        [YLORBR[4], "25–45% (Curam)"],
        [YLORBR[5], ">45% (Sangat Curam)"]
      ];
      meta = "Skema: Sequential Cokelat Topografi (5 Kelas) &bull; Sumber: DEM SRTM 30m";
    } else if (mode === "P4") {
      title = "Indeks Kerentanan (skor)";
      rows = [
        [YLORRD[1], `Sangat Rendah (${b4[0].toFixed(2)}–${b4[1].toFixed(2)})`],
        [YLORRD[2], `Rendah (${b4[1].toFixed(2)}–${b4[2].toFixed(2)})`],
        [YLORRD[3], `Sedang (${b4[2].toFixed(2)}–${b4[3].toFixed(2)})`],
        [YLORRD[4], `Tinggi (${b4[3].toFixed(2)}–${b4[4].toFixed(2)})`],
        [YLORRD[5], `Sangat Tinggi (${b4[4].toFixed(2)}–${b4[5].toFixed(2)})`]
      ];
      meta = "Klasifikasi: Natural Breaks (Jenks) &bull; Weighted Overlay 2021–2023";
    } else if (mode === "P5") {
      title = "Tahun Kejadian (2021, 2022, 2023)";
      rows = [];
      meta = "Data dinamis dari Database SQL (Tambah/Ubah/Hapus)";
    } else if (mode === "P6") {
      title = "Kepadatan Penduduk (jiwa/km²)";
      rows = [
        [P6_COLORS[0], `${b6[0].toFixed(1)} – ${b6[1].toFixed(1)}`],
        [P6_COLORS[1], `${b6[1].toFixed(1)} – ${b6[2].toFixed(1)}`],
        [P6_COLORS[2], `${b6[2].toFixed(1)} – ${b6[3].toFixed(1)}`],
        [P6_COLORS[3], `${b6[3].toFixed(1)} – ${b6[4].toFixed(1)}`],
        [P6_COLORS[4], `${b6[4].toFixed(1)} – ${b6[5].toFixed(1)}`]
      ];
      meta = "Klasifikasi: Natural Breaks (Jenks) &bull; Sumber: Dukcapil 2023 & BPS";
    }

    const ptRows = document.getElementById("chkTitik").checked ? `
      <div style="margin-top:5px;padding-top:5px;border-top:1px solid #e2e8f0;">
        <div style="font-weight:700;margin-bottom:3px;">Titik Longsor (P5)</div>
        <div class="legend-row"><span class="legend-dot" style="background:#fed976;"></span><span>Tahun 2021</span></div>
        <div class="legend-row"><span class="legend-dot" style="background:#fd8d3c;"></span><span>Tahun 2022</span></div>
        <div class="legend-row"><span class="legend-dot" style="background:#bd0026;"></span><span>Tahun 2023</span></div>
      </div>` : "";

    box.innerHTML = `
      <div class="legend-title">${title}</div>
      ${rows.map(([c, l]) => `<div class="legend-row"><span class="legend-swatch" style="background:${c}"></span><span>${l}</span></div>`).join("")}
      ${ptRows}
      <div class="legend-foot">${meta}</div>
    `;
  }

  // ANALISIS SPASIAL 1: BUFFER / RADIUS (Turf.js)
  function drawBufferAnalysis(centerEv, radiusKm, allEvents) {
    bufferGroup.clearLayers();
    const centerPt = turf.point([Number(centerEv.lon), Number(centerEv.lat)]);
    const buffered = turf.buffer(centerPt, Number(radiusKm), { units: "kilometers" });

    const layer = L.geoJSON(buffered, {
      style: { color: "#2563eb", weight: 2, dashArray: "5,4", fillColor: "#3b82f6", fillOpacity: 0.18 }
    }).addTo(bufferGroup);
    map.fitBounds(layer.getBounds(), { padding: [40, 40] });

    const inside = allEvents.filter(e => {
      const pt = turf.point([Number(e.lon), Number(e.lat)]);
      return turf.booleanPointInPolygon(pt, buffered);
    });
    return { areaKm2: turf.area(buffered) / 1e6, inside };
  }

  function clearBuffer() {
    bufferGroup.clearLayers();
  }

  // ANALISIS SPASIAL 3: CEK 3 KEJADIAN TERDEKAT (Nearest Neighbor)
  function drawNearestAnalysis(lat, lon, allEvents) {
    bufferGroup.clearLayers();
    const clickPt = turf.point([lon, lat]);
    L.circleMarker([lat, lon], {
      radius: 7, fillColor: "#2563eb", color: "#fff", weight: 2, fillOpacity: 1
    }).bindPopup("Lokasi Cek Pengguna").addTo(bufferGroup).openPopup();

    const ranked = allEvents.map(ev => {
      const target = turf.point([Number(ev.lon), Number(ev.lat)]);
      const distKm = turf.distance(clickPt, target, { units: "kilometers" });
      return { ev, distKm };
    }).sort((a, b) => a.distKm - b.distKm).slice(0, 3);

    ranked.forEach(item => {
      L.polyline([[lat, lon], [item.ev.lat, item.ev.lon]], {
        color: "#2563eb", weight: 2, dashArray: "5,5"
      }).addTo(bufferGroup);
    });
    return ranked;
  }

  // ANALISIS SPASIAL 2: QUERY TITIK DALAM WILAYAH KECAMATAN (Point-in-Polygon)
  function queryPointsInKecamatan(kecName, kecamatanGeo, allEvents) {
    const feat = kecamatanGeo.features.find(f => f.properties.kecamatan === kecName);
    if (!feat) return null;
    const ptsFc = turf.featureCollection(
      allEvents.map(e => turf.point([Number(e.lon), Number(e.lat)], e))
    );
    const matched = turf.pointsWithinPolygon(ptsFc, feat);
    const items = matched.features.map(f => f.properties);
    const totalRumah = items.reduce((s, r) => s + Number(r.rumah_terd || 0), 0);
    return { feat, items, totalRumah };
  }

  function zoomToPoint(ev) {
    map.flyTo([ev.lat, ev.lon], 13, { duration: 0.7 });
    titikGroup.eachLayer(m => {
      if (m._evId === ev.id) setTimeout(() => m.openPopup(), 450);
    });
  }

  function zoomToFeature(feat) {
    map.fitBounds(L.geoJSON(feat).getBounds(), { padding: [35, 35] });
  }

  return {
    map,
    setBasemap,
    renderMainLayer,
    renderBatas,
    renderTitik,
    drawBufferAnalysis,
    clearBuffer,
    drawNearestAnalysis,
    queryPointsInKecamatan,
    zoomToPoint,
    zoomToFeature
  };
})();
