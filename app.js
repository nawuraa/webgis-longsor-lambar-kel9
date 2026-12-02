/**
 * Modul Kontrol UI, Slider Waktu P5, CRUD Form, & Grafik (Anggota 3)
 */
(async () => {
  const api = window.IK09Api;
  const mapCtrl = window.IK09Map;

  const state = {
    kecamatanGeo: null,
    tuplahGeo: null,
    lerengGeo: null,
    jenks: null,
    events: [],
    selectedYear: "ALL",
    pickMode: false,
    nearestMode: false
  };

  let chartTahun = null;
  let chartKec = null;

  async function init() {
    const badge = document.getElementById("dbStatusBadge");
    try {
      const [kecamatanGeo, events, staticLayers] = await Promise.all([
        api.fetchKecamatan(),
        api.fetchTitikLongsor(),
        api.fetchStaticLayers()
      ]);
      state.kecamatanGeo = kecamatanGeo;
      state.events = events;
      state.tuplahGeo = staticLayers.tuplah;
      state.lerengGeo = staticLayers.lereng;
      state.jenks = staticLayers.jenks;

      badge.textContent = api.useSupabase ? "Database: Supabase (Online)" : "Database: SQLite (Lokal)";
      populateDropdowns();
      refreshAll();
    } catch (err) {
      console.error(err);
      badge.textContent = "Error Koneksi DB";
      alert("Gagal memuat data dari database: " + err.message);
    }
  }

  function getFilteredEvents() {
    if (state.selectedYear === "ALL") return state.events;
    return state.events.filter(e => Number(e.tahun) === Number(state.selectedYear));
  }

  function populateDropdowns() {
    const names = state.kecamatanGeo.features.map(f => f.properties.kecamatan).sort();
    ["filterKecData", "inpKecamatan", "queryKecSelect"].forEach(id => {
      const sel = document.getElementById(id);
      const keepFirst = id === "filterKecData";
      while (sel.options.length > (keepFirst ? 1 : 0)) sel.remove(keepFirst ? 1 : 0);
      names.forEach(n => sel.add(new Option(n, n)));
    });
    document.getElementById("queryKecSelect").value = "Balik Bukit";
  }

  function refreshBufferSelect() {
    const sel = document.getElementById("bufTitikSelect");
    const cur = sel.value;
    sel.innerHTML = "";
    state.events.forEach(e => {
      sel.add(new Option(`${e.id} — ${e.kecamatan} (${e.pekon})`, e.id));
    });
    if (cur && state.events.some(e => e.id === cur)) sel.value = cur;
  }

  function renderYearPills() {
    const yrs = Array.from(new Set([2021, 2022, 2023, ...state.events.map(e => Number(e.tahun))])).sort((a, b) => a - b);
    const wrap = document.getElementById("yearButtons");
    const opts = ["ALL", ...yrs];
    wrap.innerHTML = opts.map(o => {
      const lbl = o === "ALL" ? "Semua" : String(o);
      const cls = String(state.selectedYear) === String(o) ? "year-btn active" : "year-btn";
      return `<button class="${cls}" data-yr="${o}">${lbl}</button>`;
    }).join("");

    wrap.querySelectorAll(".year-btn").forEach(b => {
      b.addEventListener("click", () => {
        state.selectedYear = b.dataset.yr === "ALL" ? "ALL" : Number(b.dataset.yr);
        refreshAll();
      });
    });

    document.getElementById("lblTahunAktif").textContent =
      state.selectedYear === "ALL" ? `Semua (${yrs[0]}–${yrs[yrs.length - 1]})` : `Tahun ${state.selectedYear}`;
  }

  function refreshAll() {
    const filtered = getFilteredEvents();
    document.getElementById("lblCountTitik").textContent = filtered.length;
    document.getElementById("tabDataCount").textContent = filtered.length;

    renderYearPills();
    refreshBufferSelect();

    const mode = document.getElementById("selectPeta").value;
    mapCtrl.renderMainLayer(mode, state);
    mapCtrl.renderBatas(document.getElementById("chkBatas").checked, state.kecamatanGeo);
    mapCtrl.renderTitik(document.getElementById("chkTitik").checked, filtered, openEditModal, handleDelete);

    renderEventList();
    runKecamatanQuery(false);
    renderCharts();
  }

  // TAB 1: QUERY POINT-IN-POLYGON PER KECAMATAN
  function runKecamatanQuery(zoom = false) {
    const kecName = document.getElementById("queryKecSelect").value;
    const res = mapCtrl.queryPointsInKecamatan(kecName, state.kecamatanGeo, state.events);
    if (!res) return;
    if (zoom) mapCtrl.zoomToFeature(res.feat);
    const p = res.feat.properties;
    const pct = state.events.length > 0 ? ((100 * res.items.length) / state.events.length).toFixed(1) : "0.0";

    document.getElementById("hasilQueryKec").innerHTML = `
      <strong>Kecamatan ${p.kecamatan}</strong><br/>
      &bull; Jumlah Kejadian (Point-in-Polygon): <strong>${res.items.length} titik (${pct}%)</strong><br/>
      &bull; Total Rumah Terdampak: <strong>${res.totalRumah} unit</strong><br/>
      &bull; Indeks Kerentanan: <strong>${p.idx_ker} (${p.kls_ker})</strong><br/>
      &bull; Kepadatan Penduduk: <strong>${Number(p.kepad_2023).toFixed(1)} jiwa/km²</strong>
      ${res.items.length > 0 ? `<hr style="margin:6px 0;border:none;border-top:1px solid #cbd5e1;"/><span style="font-size:11px;">Titik: ${res.items.map(i => i.id).join(", ")}</span>` : ""}
    `;
  }

  // TAB 2: DAFTAR KEJADIAN + UBAH / HAPUS
  function renderEventList() {
    const q = document.getElementById("cariKejadian").value.trim().toLowerCase();
    const fk = document.getElementById("filterKecData").value;
    let list = getFilteredEvents();
    if (fk) list = list.filter(e => e.kecamatan === fk);
    if (q) list = list.filter(e => (e.id + " " + e.kecamatan + " " + e.pekon + " " + e.lokasi + " " + e.dampak).toLowerCase().includes(q));

    const wrap = document.getElementById("daftarKejadian");
    if (list.length === 0) {
      wrap.innerHTML = `<p class="muted">Tidak ada data kejadian yang cocok.</p>`;
      return;
    }

    wrap.innerHTML = list.map(ev => `
      <div class="event-card" data-id="${ev.id}">
        <div class="event-top">
          <span class="event-id">${ev.id} &bull; ${ev.tanggal}</span>
          <span class="event-yr">${ev.tahun}</span>
        </div>
        <div><strong>Kec. ${ev.kecamatan}</strong> — Pekon ${ev.pekon}</div>
        <div class="muted">${ev.lokasi}</div>
        <div class="event-actions">
          <button class="btn btn-sm btn-outline-dark js-edit" data-id="${ev.id}">Ubah</button>
          <button class="btn btn-sm btn-danger js-del" data-id="${ev.id}">Hapus</button>
        </div>
      </div>
    `).join("");

    wrap.querySelectorAll(".event-card").forEach(card => {
      card.addEventListener("click", () => {
        const ev = state.events.find(x => x.id === card.dataset.id);
        if (ev) mapCtrl.zoomToPoint(ev);
      });
    });
    wrap.querySelectorAll(".js-edit").forEach(btn => {
      btn.addEventListener("click", e => {
        e.stopPropagation();
        const ev = state.events.find(x => x.id === btn.dataset.id);
        if (ev) openEditModal(ev);
      });
    });
    wrap.querySelectorAll(".js-del").forEach(btn => {
      btn.addEventListener("click", e => {
        e.stopPropagation();
        const ev = state.events.find(x => x.id === btn.dataset.id);
        if (ev) handleDelete(ev);
      });
    });
  }

  // TAB 3: GRAFIK
  function renderCharts() {
    const filtered = getFilteredEvents();
    document.getElementById("kpiTotal").textContent = filtered.length;

    const kecCounts = {};
    filtered.forEach(e => { kecCounts[e.kecamatan] = (kecCounts[e.kecamatan] || 0) + 1; });
    const sortedKec = Object.entries(kecCounts).sort((a, b) => b[1] - a[1]);
    document.getElementById("kpiKecTop").textContent = sortedKec.length ? `${sortedKec[0][0]} (${sortedKec[0][1]})` : "-";

    const yrs = Array.from(new Set([2021, 2022, 2023, ...state.events.map(e => Number(e.tahun))])).sort((a, b) => a - b);
    const yrCounts = yrs.map(y => state.events.filter(e => Number(e.tahun) === y).length);

    if (chartTahun) chartTahun.destroy();
    chartTahun = new Chart(document.getElementById("chartTahun"), {
      type: "bar",
      data: {
        labels: yrs.map(String),
        datasets: [{ label: "Kejadian", data: yrCounts, backgroundColor: ["#fed976", "#fd8d3c", "#bd0026", "#2563eb"] }]
      },
      options: { responsive: true, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, ticks: { stepSize: 1 } } } }
    });

    if (chartKec) chartKec.destroy();
    chartKec = new Chart(document.getElementById("chartKecamatan"), {
      type: "bar",
      data: {
        labels: sortedKec.map(x => x[0]),
        datasets: [{ label: "Kejadian", data: sortedKec.map(x => x[1]), backgroundColor: "#dc2626" }]
      },
      options: { indexAxis: "y", responsive: true, plugins: { legend: { display: false } }, scales: { x: { beginAtZero: true, ticks: { stepSize: 1 } } } }
    });
  }

  // MODAL TAMBAH / UBAH
  const modal = document.getElementById("modalForm");
  function openCreateModal() {
    document.getElementById("modalTitle").textContent = "Tambah Kejadian Tanah Longsor";
    document.getElementById("inpId").value = "";
    document.getElementById("inpTanggal").value = "2023-12-15";
    document.getElementById("inpKecamatan").value = "Balik Bukit";
    document.getElementById("inpPekon").value = "";
    document.getElementById("inpRumah").value = "0";
    document.getElementById("inpLokasi").value = "";
    document.getElementById("inpDampak").value = "";
    document.getElementById("inpLat").value = "-5.068000";
    document.getElementById("inpLon").value = "104.055000";
    document.getElementById("inpSumber").value = "";
    modal.classList.remove("hidden");
  }

  function openEditModal(ev) {
    document.getElementById("modalTitle").textContent = `Ubah Kejadian (${ev.id})`;
    document.getElementById("inpId").value = ev.id;
    document.getElementById("inpTanggal").value = /^\d{4}-\d{2}-\d{2}$/.test(ev.tanggal) ? ev.tanggal : `${ev.tahun}-01-01`;
    document.getElementById("inpKecamatan").value = ev.kecamatan;
    document.getElementById("inpPekon").value = ev.pekon;
    document.getElementById("inpRumah").value = ev.rumah_terd || 0;
    document.getElementById("inpLokasi").value = ev.lokasi;
    document.getElementById("inpDampak").value = ev.dampak;
    document.getElementById("inpLat").value = ev.lat;
    document.getElementById("inpLon").value = ev.lon;
    document.getElementById("inpSumber").value = ev.sumber_url || "";
    modal.classList.remove("hidden");
  }

  function closeModal() {
    modal.classList.add("hidden");
    state.pickMode = false;
    document.getElementById("pickBanner").classList.add("hidden");
    document.getElementById("map").style.cursor = "";
  }

  async function handleDelete(ev) {
    if (!confirm(`Hapus kejadian ${ev.id} (Kec. ${ev.kecamatan} — ${ev.pekon}) dari database?`)) return;
    await api.deleteTitikLongsor(ev.id);
    state.events = await api.fetchTitikLongsor();
    refreshAll();
  }

  document.getElementById("formKejadian").addEventListener("submit", async e => {
    e.preventDefault();
    const editId = document.getElementById("inpId").value;
    const tanggal = document.getElementById("inpTanggal").value;
    const payload = {
      tanggal,
      tahun: Number(tanggal.slice(0, 4)) || 2023,
      kecamatan: document.getElementById("inpKecamatan").value,
      pekon: document.getElementById("inpPekon").value.trim(),
      lokasi: document.getElementById("inpLokasi").value.trim(),
      dampak: document.getElementById("inpDampak").value.trim(),
      rumah_terd: Number(document.getElementById("inpRumah").value) || 0,
      sumber_url: document.getElementById("inpSumber").value.trim(),
      lat: Number(document.getElementById("inpLat").value),
      lon: Number(document.getElementById("inpLon").value)
    };
    const saved = editId
      ? await api.updateTitikLongsor(editId, payload)
      : await api.createTitikLongsor(payload);

    state.events = await api.fetchTitikLongsor();
    closeModal();
    state.selectedYear = "ALL";
    refreshAll();
    if (saved) mapCtrl.zoomToPoint(saved);
  });

  // EVENT LISTENERS
  document.getElementById("selectPeta").addEventListener("change", () => {
    mapCtrl.renderMainLayer(document.getElementById("selectPeta").value, state);
  });
  document.getElementById("chkTitik").addEventListener("change", () => refreshAll());
  document.getElementById("chkBatas").addEventListener("change", () => {
    mapCtrl.renderBatas(document.getElementById("chkBatas").checked, state.kecamatanGeo);
  });
  document.getElementById("selectBasemap").addEventListener("change", e => mapCtrl.setBasemap(e.target.value));
  document.getElementById("btnToggleLayer").addEventListener("click", () => {
    const b = document.getElementById("layerBody");
    b.classList.toggle("hidden");
    document.getElementById("btnToggleLayer").textContent = b.classList.contains("hidden") ? "+" : "−";
  });

  document.querySelectorAll(".tab-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".tab-btn").forEach(x => x.classList.remove("active"));
      document.querySelectorAll(".tab-panel").forEach(x => x.classList.remove("active"));
      btn.classList.add("active");
      document.getElementById(btn.dataset.tab).classList.add("active");
      if (btn.dataset.tab === "tab-grafik") {
        if (chartTahun) chartTahun.resize();
        if (chartKec) chartKec.resize();
      }
    });
  });

  document.getElementById("btnHitungBuffer").addEventListener("click", () => {
    const id = document.getElementById("bufTitikSelect").value;
    const rad = document.getElementById("bufRadiusSelect").value;
    const ev = state.events.find(x => x.id === id);
    if (!ev) return;
    const res = mapCtrl.drawBufferAnalysis(ev, rad, state.events);
    const box = document.getElementById("hasilBuffer");
    box.classList.remove("hidden");
    box.innerHTML = `
      <strong>Hasil Buffer ${rad} km dari ${ev.id}:</strong><br/>
      &bull; Luas Area Buffer: <strong>${res.areaKm2.toFixed(2)} km²</strong><br/>
      &bull; Kejadian di dalam radius: <strong>${res.inside.length} titik</strong><br/>
      <span class="muted">Titik: ${res.inside.map(i => i.id).join(", ")}</span>
    `;
  });

  document.getElementById("btnHapusBuffer").addEventListener("click", () => {
    mapCtrl.clearBuffer();
    document.getElementById("hasilBuffer").classList.add("hidden");
  });

  document.getElementById("btnModeNearest").addEventListener("click", () => {
    state.nearestMode = true;
    state.pickMode = false;
    document.getElementById("map").style.cursor = "crosshair";
  });
  document.getElementById("btnClearNearest").addEventListener("click", () => {
    state.nearestMode = false;
    document.getElementById("map").style.cursor = "";
    mapCtrl.clearBuffer();
    document.getElementById("hasilNearest").classList.add("hidden");
  });

  document.getElementById("queryKecSelect").addEventListener("change", () => runKecamatanQuery(true));
  document.getElementById("cariKejadian").addEventListener("input", renderEventList);
  document.getElementById("filterKecData").addEventListener("change", renderEventList);

  document.getElementById("btnTambahKejadian").addEventListener("click", openCreateModal);
  document.getElementById("btnTutupModal").addEventListener("click", closeModal);
  document.getElementById("btnBatalModal").addEventListener("click", closeModal);
  document.getElementById("btnResetDB").addEventListener("click", async () => {
    if (!confirm("Reset database SQLite ke 18 kejadian awal?")) return;
    const ok = await api.resetDatabase();
    if (ok) {
      state.events = await api.fetchTitikLongsor();
      state.selectedYear = "ALL";
      refreshAll();
    }
  });

  document.getElementById("btnPickMap").addEventListener("click", () => {
    modal.classList.add("hidden");
    state.pickMode = true;
    document.getElementById("pickBanner").classList.remove("hidden");
    document.getElementById("map").style.cursor = "crosshair";
  });
  document.getElementById("btnBatalPick").addEventListener("click", () => {
    state.pickMode = false;
    document.getElementById("pickBanner").classList.add("hidden");
    document.getElementById("map").style.cursor = "";
    modal.classList.remove("hidden");
  });

  mapCtrl.map.on("click", e => {
    if (state.nearestMode) {
      const lat = Number(e.latlng.lat.toFixed(6));
      const lon = Number(e.latlng.lng.toFixed(6));
      const ranked = mapCtrl.drawNearestAnalysis(lat, lon, state.events);
      const box = document.getElementById("hasilNearest");
      box.classList.remove("hidden");
      box.innerHTML = `<strong>3 Kejadian Longsor Terdekat:</strong><br/>` +
        ranked.map((r, idx) => `${idx + 1}. <strong>${r.ev.id}</strong> (${r.ev.kecamatan} - ${r.ev.pekon}): <strong>${r.distKm.toFixed(2)} km</strong>`).join("<br/>");
      state.nearestMode = false;
      document.getElementById("map").style.cursor = "";
      return;
    }
    if (!state.pickMode) return;
    const lat = Number(e.latlng.lat.toFixed(6));
    const lon = Number(e.latlng.lng.toFixed(6));
    document.getElementById("inpLat").value = lat;
    document.getElementById("inpLon").value = lon;
    const pt = turf.point([lon, lat]);
    for (const f of state.kecamatanGeo.features) {
      if (turf.booleanPointInPolygon(pt, f)) {
        document.getElementById("inpKecamatan").value = f.properties.kecamatan;
        break;
      }
    }
    state.pickMode = false;
    document.getElementById("pickBanner").classList.add("hidden");
    document.getElementById("map").style.cursor = "";
    modal.classList.remove("hidden");
  });

  init();
})();
