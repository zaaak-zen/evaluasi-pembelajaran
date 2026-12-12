import { randomUUID } from "node:crypto";
import { ASPEK, redis, sidikJari, jaga } from "../lib/common.js";

export default async function handler(req, res) {
  if (!jaga(req, res)) return;
  try {
    if (req.method === "GET") return await baca(res);
    if (req.method === "POST") return await kirim(req, res);
    res.setHeader("Allow", "GET, POST");
    return res.status(405).json({ error: "Metode tidak diizinkan" });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Terjadi kesalahan di server" });
  }
}

async function baca(res) {
  const [daftar, suka, stat] = await Promise.all([
    redis.lrange("evals", 0, 49),
    redis.hgetall("likes"),
    redis.hgetall("stats"),
  ]);
  const s = stat || {};
  const l = suka || {};
  const n = Number(s.n) || 0;
  const avg = {};
  for (const k of ASPEK) avg[k] = n ? (Number(s["s_" + k]) || 0) / n : 0;
  const items = (daftar || [])
    .filter((e) => e && typeof e === "object" && e.id)
    .map((e) => ({ id: e.id, v: e.v, c: e.c, t: e.t, l: Number(l[e.id]) || 0 }));
  return res.status(200).json({ items, n, avg });
}

async function kirim(req, res) {
  const b = req.body;
  if (!b || typeof b !== "object" || JSON.stringify(b).length > 3000) {
    return res.status(400).json({ error: "Data tidak valid" });
  }
  // Validasi ulang di server: jangan percaya data dari browser
  const v = {};
  for (const k of ASPEK) {
    const n = Number(b.v && b.v[k]);
    if (!Number.isInteger(n) || n < 1 || n > 5) {
      return res.status(400).json({ error: "Nilai evaluasi tidak valid" });
    }
    v[k] = n;
  }
  const c =
    typeof b.c === "string"
      ? b.c.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").trim().slice(0, 300)
      : "";

  // Pembatas spam: jeda 20 detik dan maksimal 30 kiriman per jam
  const h = sidikJari(req);
  const jeda = await redis.set("rl:" + h, 1, { nx: true, ex: 20 });
  if (!jeda) return res.status(429).json({ error: "Tunggu 20 detik lagi ya" });
  const jam = await redis.incr("rlh:" + h);
  if (jam === 1) await redis.expire("rlh:" + h, 3600);
  if (jam > 30) return res.status(429).json({ error: "Terlalu banyak kiriman, coba lagi nanti" });

  const item = { id: randomUUID(), v, c, t: Date.now() };
  const p = redis.pipeline();
  p.lpush("evals", item);
  p.ltrim("evals", 0, 499);
  p.hincrby("stats", "n", 1);
  for (const k of ASPEK) p.hincrby("stats", "s_" + k, v[k]);
  await p.exec();
  return res.status(200).json({ ok: true });
}
