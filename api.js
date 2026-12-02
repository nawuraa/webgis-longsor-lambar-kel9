/**
 * Modul API Database WebGIS Kelompok IK-09 (Anggota 1)
 * Mendukung 2 mode otomatis:
 * 1) Mode Supabase (PostgreSQL/PostGIS online) jika SUPABASE_URL diisi di config.js
 * 2) Mode Lokal Python + SQLite (/api/...) jika dijalankan lewat server.py
 */
window.IK09Api = (() => {
  const cfg = window.IK09_CONFIG || {};
  const useSupabase = Boolean(cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY);

  function sbHeaders() {
    return {
      apikey: cfg.SUPABASE_ANON_KEY,
      Authorization: `Bearer ${cfg.SUPABASE_ANON_KEY}`,
      "Content-Type": "application/json",
      Prefer: "return=representation"
    };
  }

  async function fetchKecamatan() {
    if (useSupabase) {
      const url = `${cfg.SUPABASE_URL}/rest/v1/kecamatan?select=geojson&order=kecamatan.asc`;
      const res = await fetch(url, { headers: sbHeaders() });
      if (!res.ok) throw new Error("Gagal memuat kecamatan dari Supabase");
      const rows = await res.json();
      return { type: "FeatureCollection", features: rows.map(r => r.geojson) };
    }
    const res = await fetch("/api/kecamatan");
    if (!res.ok) throw new Error("Gagal memuat kecamatan dari database lokal");
    return res.json();
  }

  async function fetchTitikLongsor() {
    if (useSupabase) {
      const url = `${cfg.SUPABASE_URL}/rest/v1/titik_longsor?select=*&order=tahun.desc,tanggal.desc`;
      const res = await fetch(url, { headers: sbHeaders() });
      if (!res.ok) throw new Error("Gagal memuat titik longsor dari Supabase");
      return res.json();
    }
    const res = await fetch("/api/longsor");
    if (!res.ok) throw new Error("Gagal memuat titik longsor dari database lokal");
    return res.json();
  }

  async function createTitikLongsor(payload) {
    if (useSupabase) {
      const id = `LB-${payload.tahun}-WEB${Date.now().toString().slice(-4)}`;
      const res = await fetch(`${cfg.SUPABASE_URL}/rest/v1/titik_longsor`, {
        method: "POST",
        headers: sbHeaders(),
        body: JSON.stringify({ ...payload, id })
      });
      if (!res.ok) throw new Error("Gagal menyimpan ke Supabase");
      const rows = await res.json();
      return rows[0];
    }
    const res = await fetch("/api/longsor", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    if (!res.ok) throw new Error("Gagal menyimpan ke SQLite");
    return res.json();
  }

  async function updateTitikLongsor(id, payload) {
    if (useSupabase) {
      const res = await fetch(`${cfg.SUPABASE_URL}/rest/v1/titik_longsor?id=eq.${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: sbHeaders(),
        body: JSON.stringify(payload)
      });
      if (!res.ok) throw new Error("Gagal mengubah data di Supabase");
      const rows = await res.json();
      return rows[0];
    }
    const res = await fetch(`/api/longsor/${encodeURIComponent(id)}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    if (!res.ok) throw new Error("Gagal mengubah data di SQLite");
    return res.json();
  }

  async function deleteTitikLongsor(id) {
    if (useSupabase) {
      const res = await fetch(`${cfg.SUPABASE_URL}/rest/v1/titik_longsor?id=eq.${encodeURIComponent(id)}`, {
        method: "DELETE",
        headers: sbHeaders()
      });
      if (!res.ok) throw new Error("Gagal menghapus data di Supabase");
      return true;
    }
    const res = await fetch(`/api/longsor/${encodeURIComponent(id)}`, { method: "DELETE" });
    if (!res.ok) throw new Error("Gagal menghapus data di SQLite");
    return true;
  }

  async function resetDatabase() {
    if (useSupabase) {
      alert("Mode Supabase aktif. Untuk mereset data awal, jalankan ulang seed_titik_longsor.sql di SQL Editor Supabase.");
      return false;
    }
    const res = await fetch("/api/reset", { method: "POST" });
    return res.ok;
  }

  async function fetchStaticLayers() {
    const [tuplah, lereng, jenks] = await Promise.all([
      fetch("data/tutupan_lahan_lambar.geojson").then(r => r.json()),
      fetch("data/kelas_lereng_lambar_web.geojson").then(r => r.json()),
      fetch("data/jenks_breaks.json").then(r => r.json())
    ]);
    return { tuplah, lereng, jenks };
  }

  return {
    useSupabase,
    fetchKecamatan,
    fetchTitikLongsor,
    createTitikLongsor,
    updateTitikLongsor,
    deleteTitikLongsor,
    resetDatabase,
    fetchStaticLayers
  };
})();
