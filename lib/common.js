import { Redis } from "@upstash/redis";
import { createHmac } from "node:crypto";

// Nama aspek harus sama persis dengan yang ada di index.html
export const ASPEK = ["Tampilan", "Kemudahan", "Kecepatan", "Fitur"];

// Vercel mengisi salah satu pasangan variabel ini saat Upstash Redis dihubungkan
const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;

export const siap = Boolean(url && token);
export const redis = siap ? new Redis({ url, token }) : null;

// Sidik jari pengunjung HANYA untuk pembatas spam / satu suka per orang.
// Dibuat dengan HMAC (tidak bisa dibalik jadi IP), tidak pernah disimpan
// bersama isi evaluasi, dan kuncinya otomatis kedaluwarsa.
export function sidikJari(req) {
  const ip =
    String(req.headers["x-real-ip"] || req.headers["x-forwarded-for"] || "")
      .split(",")[0]
      .trim() || "tidak-diketahui";
  return createHmac("sha256", token || "x").update(ip).digest("hex").slice(0, 32);
}

// Pemeriksaan umum: database siap, dan permintaan berasal dari web sendiri
export function jaga(req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  if (!siap) {
    res.status(500).json({ error: "Database belum terhubung" });
    return false;
  }
  const asal = req.headers.origin;
  if (asal) {
    let sama = false;
    try {
      sama = new URL(asal).host === req.headers.host;
    } catch {
      sama = false;
    }
    if (!sama) {
      res.status(403).json({ error: "Permintaan ditolak" });
      return false;
    }
  }
  return true;
}
