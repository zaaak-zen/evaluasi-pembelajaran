import { redis, sidikJari, jaga } from "../lib/common.js";

export default async function handler(req, res) {
  if (!jaga(req, res)) return;
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Metode tidak diizinkan" });
  }
  try {
    const id = req.body && req.body.id;
    if (typeof id !== "string" || !/^[0-9a-f-]{36}$/.test(id)) {
      return res.status(400).json({ error: "Data tidak valid" });
    }
    // Hanya evaluasi yang benar-benar ada yang boleh disukai
    const daftar = await redis.lrange("evals", 0, 199);
    if (!(daftar || []).some((e) => e && e.id === id)) {
      return res.status(404).json({ error: "Evaluasi tidak ditemukan" });
    }
    // Satu pengunjung hanya bisa menyukai satu evaluasi satu kali
    const baru = await redis.set(`lk:${id}:${sidikJari(req)}`, 1, { nx: true, ex: 60 * 60 * 24 * 30 });
    if (baru) await redis.hincrby("likes", id, 1);
    const l = Number(await redis.hget("likes", id)) || 0;
    return res.status(200).json({ l });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Terjadi kesalahan di server" });
  }
}
