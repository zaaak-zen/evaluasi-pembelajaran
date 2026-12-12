/* Logika evaluasi.anon: form, hasil, dan musik latar */
const ASP = [
  ["Tampilan", "Seberapa enak dilihat?"],
  ["Kemudahan", "Seberapa mudah dipakai?"],
  ["Kecepatan", "Seberapa cepat dibuka?"],
  ["Fitur", "Seberapa berguna?"],
];
const EM = ["😡", "😕", "😐", "🙂", "😍"];
const $ = (s) => document.querySelector(s),
  $$ = (s) => document.querySelectorAll(s);
const st = {
  get(k) {
    try {
      return localStorage.getItem(k);
    } catch (e) {
      return null;
    }
  },
  set(k, v) {
    try {
      localStorage.setItem(k, v);
    } catch (e) {}
  },
};
const h = (t, c, x) => {
  const e = document.createElement(t);
  if (c) e.className = c;
  if (x != null) e.textContent = x;
  return e;
};
let data = [],
  stats = { n: 0, avg: {} };
let liked = [];
try {
  liked = JSON.parse(st.get("liked") || "[]");
  if (!Array.isArray(liked)) liked = [];
} catch (e) {
  liked = [];
}
const em = (a) => EM[Math.min(4, Math.max(0, Math.round(a) - 1))];
function toast(t) {
  const e = $("#toast");
  e.textContent = t;
  e.classList.add("s");
  setTimeout(() => e.classList.remove("s"), 2400);
}
async function api(path, body) {
  const r = await fetch(
    path,
    body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : { cache: "no-store" },
  );
  let j = {};
  try {
    j = await r.json();
  } catch (e) {}
  if (!r.ok) throw new Error(j.error || "Gagal terhubung ke server");
  return j;
}
async function load() {
  try {
    const j = await api("/api/evaluasi");
    data = Array.isArray(j.items) ? j.items : [];
    stats = { n: Number(j.n) || 0, avg: j.avg || {} };
    render();
  } catch (e) {
    $("#feed").replaceChildren(h("div", "empty", e.message));
  }
}
const vals = {};
ASP.forEach(([k, t]) => {
  vals[k] = 0;
  const q = h("div", "q"),
    l = h("label"),
    r = h("div", "rx");
  l.append(h("span", "", k), h("small", "", t));
  EM.forEach((e, i) => {
    const b = h("button", "", e);
    b.setAttribute("aria-label", k + " " + (i + 1));
    b.onclick = () => {
      vals[k] = i + 1;
      [...r.children].forEach((x, j) => x.classList.toggle("on", j === i));
    };
    r.append(b);
  });
  q.append(l, r);
  $("#qs").append(q);
});
let busy = false;
$("#send").onclick = async () => {
  if (busy) return;
  if (ASP.some(([k]) => !vals[k])) {
    toast("Pilih reaksi untuk semua aspek dulu 👆");
    return;
  }
  busy = true;
  $("#send").textContent = "Mengirim...";
  try {
    await api("/api/evaluasi", {
      v: { ...vals },
      c: $("#cm").value.slice(0, 300),
    });
    ASP.forEach(([k]) => (vals[k] = 0));
    $$(".rx button").forEach((b) => b.classList.remove("on"));
    $("#cm").value = "";
    toast("Terkirim secara anonim ✨");
    load();
  } catch (e) {
    toast(e.message);
  }
  busy = false;
  $("#send").textContent = "Kirim!";
};
const ago = (t) => {
  const s = (Date.now() - t) / 1000;
  return s < 60
    ? "baru saja"
    : s < 3600
      ? ((s / 60) | 0) + " mnt lalu"
      : s < 86400
        ? ((s / 3600) | 0) + " jam lalu"
        : ((s / 86400) | 0) + " hari lalu";
};
function render() {
  const n = stats.n,
    bars = $("#bars"),
    feed = $("#feed");
  bars.replaceChildren();
  feed.replaceChildren();
  if (!n) {
    $("#oe").textContent = "🤔";
    $("#on").textContent = "-";
    $("#oc").textContent = "belum ada evaluasi";
    feed.append(
      h("div", "empty", "Belum ada evaluasi. Jadi yang pertama kirim! ✉️"),
    );
    return;
  }
  let tot = 0;
  ASP.forEach(([k]) => {
    const a = Number(stats.avg[k]) || 0;
    tot += a;
    const d = h("div", "ib"),
      r = h("div"),
      b = h("div", "bar"),
      i = document.createElement("i");
    r.append(h("span", "", k), h("span", "", em(a) + " " + a.toFixed(1)));
    i.style.width = Math.min(100, (a / 5) * 100) + "%";
    b.append(i);
    d.append(r, b);
    bars.append(d);
  });
  const o = tot / ASP.length;
  $("#oe").textContent = em(o);
  $("#on").textContent = o.toFixed(1) + " / 5";
  $("#oc").textContent = "dari " + n + " evaluasi anonim";
  data.slice(0, 20).forEach((e) => {
    const p = h("article", "post"),
      ph = h("div", "ph"),
      av = h("div", "av", "🤫");
    const w = h("div");
    w.append(h("b", "", "Anonim"), h("small", "", ago(e.t)));
    ph.append(av, w);
    const tg = h("div", "tags");
    ASP.forEach(([k]) => tg.append(h("span", "", k + " " + em(e.v[k]))));
    const sudah = liked.includes(e.id);
    const pf = h("div", "pf"),
      lk = h(
        "button",
        sudah ? "on" : "",
        (sudah ? "👍" : "👍🏻") + " Suka" + (e.l ? " · " + e.l : ""),
      );
    lk.onclick = async () => {
      if (liked.includes(e.id)) return;
      try {
        const j = await api("/api/suka", { id: e.id });
        e.l = Number(j.l) || e.l + 1;
        liked.push(e.id);
        liked = liked.slice(-500);
        st.set("liked", JSON.stringify(liked));
        render();
      } catch (err) {
        toast(err.message);
      }
    };
    pf.append(lk);
    p.append(
      ph,
      e.c ? h("p", "", e.c) : h("p", "none", "tanpa komentar"),
      tg,
      pf,
    );
    feed.append(p);
  });
}
load();
setInterval(() => {
  if (!$("#v-feed").hidden && !document.hidden) load();
}, 30000);

$$(".tabs button").forEach(
  (b) =>
    (b.onclick = () => {
      $$(".tabs button").forEach((x) => x.classList.toggle("on", x === b));
      $("#v-send").hidden = b.dataset.v !== "send";
      $("#v-feed").hidden = b.dataset.v !== "feed";
      if (b.dataset.v === "feed") load();
      scrollTo(0, 0);
    }),
);

/* Musik latar: file musik.mp3 (taruh satu folder dengan index.html) */
const bgm = new Audio("Backstreet Boys - Shape Of My Heart (Official HD Video).mp3");
bgm.loop = true;
bgm.volume = 0.4;
bgm.preload = "auto";
let pl = false;
bgm.onerror = () => toast("File musik.mp3 tidak ditemukan");
function ui() {
  const m = $("#mus");
  m.textContent = pl ? "🔊" : "🔇";
  m.classList.toggle("pl", pl);
  const t = pl ? "Matikan musik" : "Nyalakan musik";
  m.title = t;
  m.setAttribute("aria-label", t);
}
function start() {
  bgm
    .play()
    .then(() => {
      pl = true;
      ui();
    })
    .catch(() => {});
}
function stop() {
  bgm.pause();
  pl = false;
  ui();
}
$("#mus").onclick = () => {
  if (pl) {
    stop();
    st.set("muted", "1");
  } else {
    st.set("muted", "0");
    start();
  }
};
function arm() {
  const ev = ["pointerdown", "keydown", "touchstart"];
  const go = (e) => {
    if (e.target.closest && e.target.closest("#mus")) return;
    ev.forEach((t) => removeEventListener(t, go, true));
    if (st.get("muted") !== "1") start();
  };
  ev.forEach((t) => addEventListener(t, go, true));
}
function autoplay() {
  if (st.get("muted") === "1") {
    ui();
    return;
  }
  bgm
    .play()
    .then(() => {
      pl = true;
      ui();
    })
    .catch((e) => {
      if (e && e.name === "NotAllowedError") {
        arm();
        toast("Sentuh layar sekali, musik langsung mulai 🎵");
      }
    });
}
document.addEventListener("visibilitychange", () => {
  if (!pl) return;
  document.hidden ? bgm.pause() : bgm.play().catch(() => {});
});
autoplay();
