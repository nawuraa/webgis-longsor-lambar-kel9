/**
 * Konfigurasi Koneksi Database WebGIS Kelompok IK-09
 *
 * 1. MODE LOKAL (Default):
 *    Biarkan SUPABASE_URL dan SUPABASE_ANON_KEY kosong ("").
 *    Jalankan `python server.py` -> data dibaca & disimpan ke database SQLite (ik09_longsor.db).
 *
 * 2. MODE HOSTING PUBLIK (Supabase + GitHub Pages / Vercel):
 *    Isi SUPABASE_URL dan SUPABASE_ANON_KEY dari Project Settings > API di dashboard Supabase Anda.
 */
window.IK09_CONFIG = {
  SUPABASE_URL: "https://gmgrcjcusatsxbcofjwh.supabase.co",
  SUPABASE_ANON_KEY: "sb_publishable_1NwuE9ZEiPY9ApfkPkGg_A_78fmckH4"
};
