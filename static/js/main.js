const SCHOOL = { lat: 41.32585, lng: 69.26742 };

const PHOTO = {
  chinor: "/static/img/chinor.jpg",
  eman: "/static/img/eman.jpg",
  archa: "/static/img/archa.jpg",
  kashtan: "/static/img/kashtan.jpg",
  terak: "/static/img/terak.jpg",
  qayragoch: "/static/img/qayragoch.jpg",
};

function photoUrl(key) {
  return PHOTO[key] || PHOTO.chinor;
}

function statusColor(status) {
  if (status === "Xavfli") return "#ef4444";
  if (status === "Parvarish talab") return "#f59e0b";
  return "#22c55e";
}

function treeIcon(status) {
  const color = statusColor(status);
  return L.divIcon({
    className: "custom-pin",
    html: `<div style="width:30px;height:40px;filter:drop-shadow(0 4px 6px rgba(0,0,0,.28))">
      <svg viewBox="0 0 30 40" width="30" height="40">
        <path d="M15 38s11-12 11-20A11 11 0 1 0 4 18c0 8 11 20 11 20z" fill="${color}"/>
        <circle cx="15" cy="16" r="7.2" fill="#fff"/>
        <path d="M15 10.2c2.8 1.7 3.8 3.8 3.5 5.8-1.8-.5-2.9.2-3.5 1.6-.6-1.4-1.7-2.1-3.5-1.6-.3-2 1-4.1 3.5-5.8z" fill="${color}"/>
        <rect x="14.2" y="17.4" width="1.6" height="4.2" rx=".6" fill="${color}"/>
      </svg>
    </div>`,
    iconSize: [30, 40],
    iconAnchor: [15, 38],
    popupAnchor: [0, -30],
  });
}

function schoolIcon() {
  return L.divIcon({
    className: "custom-pin",
    html: `<div style="display:flex;flex-direction:column;align-items:center;filter:drop-shadow(0 6px 10px rgba(0,0,0,.25))">
      <div style="background:#16301d;color:#fff;border-radius:14px 14px 6px 6px;padding:6px 8px 5px;text-align:center;font-weight:800;font-size:11px;line-height:1.15;min-width:86px">
        <div style="font-size:14px">🎓</div>237-maktab
      </div>
      <div style="width:0;height:0;border-left:7px solid transparent;border-right:7px solid transparent;border-top:9px solid #16301d"></div>
    </div>`,
    iconSize: [92, 52],
    iconAnchor: [46, 52],
  });
}

function addBaseLayers(map, satellite = false) {
  const osm = L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: "&copy; OpenStreetMap",
  });
  const esri = L.tileLayer(
    "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    { maxZoom: 19, attribution: "Tiles &copy; Esri" }
  );
  (satellite ? esri : osm).addTo(map);
  return { osm, esri };
}

function bindTreePopup(marker, tree) {
  const age = 2026 - Number(tree.planted_year || tree.plantedYear || 2000);
  marker.bindPopup(
    `<b>${tree.species_name || tree.speciesName}</b><br>
     ${tree.health_status || tree.healthStatus}<br>
     ${age} yil · ${tree.height_m || tree.heightM || "-"} m<br>
     <a href="/daraxt/${tree.id}">Pasportni ko‘rish →</a>`
  );
}

document.addEventListener("DOMContentLoaded", () => {
  const btn = document.getElementById("menuBtn");
  const nav = document.getElementById("nav");
  if (btn && nav) btn.addEventListener("click", () => nav.classList.toggle("open"));

  document.querySelectorAll("[data-photo]").forEach((el) => {
    el.style.backgroundImage = `url('${photoUrl(el.dataset.photo)}')`;
  });
});

const SPECIES_INFO = [
  { key: "chinor", name: "Chinor", oxygen: 118, text: "Keng soyali shahar daraxti. Issiqda hovlini salqin tutadi va yiliga o‘rtacha 118 kg kislorod beradi." },
  { key: "eman", name: "Eman", oxygen: 102, text: "Uzoq yashaydigan, qattiq yog‘ochli daraxt. Yuz yillar davomida tuproqni ushlab turadi." },
  { key: "archa", name: "Archa", oxygen: 86, text: "Doim yashil ignabargli. Qishda ham yashil qoladi va shamolni to‘sadi." },
  { key: "kashtan", name: "Kashtan", oxygen: 94, text: "Bahorda yirik gullaydi. Soyabon shakli xiyobonlar uchun qulay." },
  { key: "terak", name: "Terak", oxygen: 72, text: "Tez o‘sadi. Yo‘l chetida yashil devor vazifasini bajaradi." },
  { key: "qayragoch", name: "Qayrag‘och", oxygen: 78, text: "Qurg‘oqchilikka chidamli. Shahar changi va issiqqa moslashadi." },
];

const quiz = { n: 0, score: 0, locked: false, current: null };
const oxygenState = { avg: 92, total: 0, oxygen: 0 };
let modalSeq = 0;
let searchTimer = 0;
let searchAbort = null;

function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (ch) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[ch]));
}

function fmt(n) {
  return Math.round(Number(n) || 0).toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ");
}

function statusChip(status) {
  const cls = status === "Xavfli" ? "danger" : status === "Parvarish talab" ? "warn" : "ok";
  return `<span class="badge ${cls}">${esc(status)}</span>`;
}

function toast(message, type) {
  const stack = document.getElementById("toastStack");
  if (!stack) return;
  const el = document.createElement("div");
  el.className = `toast ${type || "success"}`;
  el.textContent = message;
  stack.appendChild(el);
  setTimeout(() => {
    el.classList.add("out");
    setTimeout(() => el.remove(), 250);
  }, 3400);
}
window.ecoToast = toast;

function openModal({ title, html, wide }) {
  const root = document.getElementById("modalRoot");
  if (!root) return;
  const seq = ++modalSeq;
  root.dataset.seq = String(seq);
  root.hidden = false;
  root.classList.remove("show");
  root.innerHTML = `
    <div class="modal-backdrop" data-close></div>
    <div class="modal${wide ? " wide" : ""}" role="dialog" aria-modal="true" aria-labelledby="modalTitle">
      <button class="modal-x" type="button" data-close aria-label="Yopish">×</button>
      <h2 id="modalTitle">${esc(title)}</h2>
      <div class="modal-body">${html}</div>
    </div>`;
  document.body.classList.add("modal-open");
  requestAnimationFrame(() => {
    if (root.dataset.seq === String(seq)) root.classList.add("show");
  });
}

function closeModal() {
  const root = document.getElementById("modalRoot");
  if (!root || root.hidden) return;
  const seq = ++modalSeq;
  root.dataset.seq = String(seq);
  root.classList.remove("show");
  document.body.classList.remove("modal-open");
  setTimeout(() => {
    if (root.dataset.seq === String(seq)) {
      root.hidden = true;
      root.innerHTML = "";
    }
  }, 260);
}

function closeDial() {
  document.getElementById("speedDial")?.classList.remove("open");
  document.getElementById("fabMain")?.setAttribute("aria-expanded", "false");
}

function toggleDial() {
  const dial = document.getElementById("speedDial");
  const fab = document.getElementById("fabMain");
  if (!dial) return;
  const open = dial.classList.toggle("open");
  fab?.setAttribute("aria-expanded", open ? "true" : "false");
}

function openSearch() {
  openModal({
    title: "Daraxt qidirish",
    html: `
      <input class="search-input" id="modalSearch" type="search" placeholder="Chinor, Eman, UZ-237-0012" autocomplete="off">
      <div id="modalHits" class="hits"><p class="hint">Tur nomi yoki kod yozing.</p></div>
      <p class="hint">Esc — yopish · / — qidiruvni ochish</p>`,
  });
  document.getElementById("modalSearch")?.focus();
}

async function runSearch(raw) {
  const box = document.getElementById("modalHits");
  if (!box) return;
  const q = raw.trim();
  if (!q) {
    box.innerHTML = `<p class="hint">Tur nomi yoki kod yozing.</p>`;
    return;
  }
  if (searchAbort) searchAbort.abort();
  searchAbort = new AbortController();
  box.innerHTML = `<p class="hint">Qidirilmoqda…</p>`;
  try {
    const res = await fetch(`/api/qidiruv?q=${encodeURIComponent(q)}`, { signal: searchAbort.signal });
    const rows = await res.json();
    if (!document.getElementById("modalHits")) return;
    if (!rows.length) {
      box.innerHTML = `<p class="hint">Hech narsa topilmadi.</p>`;
      return;
    }
    box.innerHTML = rows.map((t) => {
      const age = 2026 - Number(t.planted_year);
      return `<a class="search-hit" href="/daraxt/${t.id}">
        <span class="thumb" style="background-image:url('${photoUrl(t.photo_key)}')"></span>
        <span><b>${esc(t.species_name)}</b><small>${esc(t.public_code)} · ${age} yil · ${esc(t.height_m)} m</small></span>
        ${statusChip(t.health_status)}
      </a>`;
    }).join("");
  } catch (err) {
    if (err.name === "AbortError") return;
    box.innerHTML = `<p class="hint">Qidiruv vaqtincha ishlamadi.</p>`;
  }
}

function openSignal() {
  const lat = document.body.dataset.lat || "41.32585";
  const lng = document.body.dataset.lng || "69.26742";
  openModal({
    title: "Tezkor Eco-Signal",
    html: `
      <p class="lead" style="margin-bottom:10px">Qurigan daraxt, singan shox yoki kesish xavfini shu yerdan yuboring.</p>
      <form class="form" method="post" action="/eco-signal/yuborish" enctype="multipart/form-data">
        <label>Sarlavha</label>
        <input name="title" required placeholder="Masalan: Chinor sug‘orishni talab qiladi">
        <label>Tavsif</label>
        <textarea name="description" rows="4" required placeholder="Nima bo‘lganini yozing"></textarea>
        <label>Ismingiz</label>
        <input name="reporter" placeholder="F.I.Sh">
        <div class="grid-2">
          <input id="mLat" name="latitude" value="${esc(lat)}" aria-label="Kenglik">
          <input id="mLng" name="longitude" value="${esc(lng)}" aria-label="Uzunlik">
        </div>
        <input type="file" name="photo" accept="image/*">
        <div class="hero-actions">
          <button class="btn btn-green" type="submit">Yuborish</button>
          <button class="btn btn-outline" type="button" data-geo>Mening joyim</button>
        </div>
      </form>`,
  });
}

function fillGeo() {
  if (!navigator.geolocation) return toast("Geolokatsiya bu qurilmada yo‘q.", "error");
  navigator.geolocation.getCurrentPosition((pos) => {
    const lat = document.getElementById("mLat");
    const lng = document.getElementById("mLng");
    if (lat) lat.value = pos.coords.latitude.toFixed(6);
    if (lng) lng.value = pos.coords.longitude.toFixed(6);
    toast("Joylashuv olindi.", "success");
  }, () => toast("Joylashuv ruxsat etilmadi.", "info"));
}

function updateOxygen(raw) {
  const box = document.getElementById("oxOut");
  if (!box) return;
  const people = Math.max(1, Number(raw) || 1);
  const need = people * 306.6;
  const trees = Math.ceil(need / (oxygenState.avg || 92));
  const cover = oxygenState.oxygen ? Math.min(100, Math.round((oxygenState.oxygen / need) * 100)) : 0;
  const days = Math.round((oxygenState.avg || 92) / 0.84);
  box.innerHTML = `
    <b>${fmt(trees)}</b>
    <span>ta o‘rtacha daraxt shu odamlarga bir yil yetadi</span>
    <p style="margin-top:8px">1 daraxt ≈ ${days} kunlik nafas. Maktab daraxtlari bu ehtiyojning ${cover}% ini qoplaydi.</p>
    <div class="bar"><span style="width:${cover}%"></span></div>`;
}

async function openOxygen() {
  openModal({
    title: "Kislorod kalkulyatori",
    html: `
      <p class="lead">Bir odam yiliga taxminan 307 kg kislorod oladi. Necha kishi uchun hisoblaymiz?</p>
      <label for="peopleInput">Odamlar soni</label>
      <input class="search-input" id="peopleInput" type="number" min="1" value="30" style="margin-top:6px">
      <div class="calc-result" id="oxOut"></div>`,
  });
  try {
    const stat = await fetch("/api/stat").then((r) => r.json());
    oxygenState.avg = stat.total ? stat.oxygen / stat.total : 92;
    oxygenState.total = stat.total || 0;
    oxygenState.oxygen = stat.oxygen || 0;
  } catch (err) { /* lokal o‘rtacha qiymat qoladi */ }
  updateOxygen(document.getElementById("peopleInput")?.value || 30);
}

function question() {
  const correct = SPECIES_INFO[Math.floor(Math.random() * SPECIES_INFO.length)];
  const options = SPECIES_INFO.filter((s) => s.key !== correct.key)
    .sort(() => Math.random() - 0.5)
    .slice(0, 3)
    .concat(correct)
    .sort(() => Math.random() - 0.5);
  return { correct, options };
}

function openQuiz() {
  quiz.n = 0;
  quiz.score = 0;
  renderQuizQuestion();
}

function renderQuizQuestion() {
  quiz.locked = false;
  quiz.current = question();
  const q = quiz.current;
  openModal({
    title: `Daraxtni tani · ${quiz.n + 1}/5`,
    html: `
      <div class="quiz-photo" style="background-image:url('${photoUrl(q.correct.key)}')"></div>
      <p class="lead" style="margin:10px 0 4px">Bu qaysi tur?</p>
      ${q.options.map((s) => `<button class="quiz-opt" type="button" data-name="${esc(s.name)}">${esc(s.name)}</button>`).join("")}
      <p class="hint">Hisob: ${quiz.score} / ${quiz.n}</p>`,
  });
}

function renderQuizResult() {
  const perfect = quiz.score === 5;
  openModal({
    title: perfect ? "Ajoyib!" : "Natija",
    html: `
      <div class="calc-result"><b>${quiz.score}/5</b><span>${perfect ? "Barcha turlarni tanidingiz." : "Yana urinib ko‘ring — suratga qarab turni eslang."}</span></div>
      <div class="hero-actions">
        <button class="btn btn-green" type="button" data-modal="quiz">Qaytadan</button>
        <button class="btn btn-outline" type="button" data-close>Yopish</button>
      </div>`,
  });
  if (perfect) setTimeout(() => burst(document.querySelector(".modal")), 60);
}

function answerQuiz(name) {
  if (quiz.locked || !quiz.current) return;
  quiz.locked = true;
  const ok = name === quiz.current.correct.name;
  if (ok) quiz.score += 1;
  document.querySelectorAll(".quiz-opt").forEach((btn) => {
    if (btn.dataset.name === quiz.current.correct.name) btn.classList.add("good");
    else if (btn.dataset.name === name) btn.classList.add("bad");
    btn.disabled = true;
  });
  if (ok) burst(document.querySelector(".modal"));
  setTimeout(() => {
    quiz.n += 1;
    if (quiz.n >= 5) renderQuizResult();
    else renderQuizQuestion();
  }, 720);
}

function burst(parent) {
  if (!parent) return;
  const layer = document.createElement("div");
  layer.className = "confetti";
  const colors = ["#22c55e", "#f59e0b", "#38bdf8", "#f43f5e", "#a3e635"];
  for (let i = 0; i < 18; i += 1) {
    const bit = document.createElement("i");
    bit.style.left = `${12 + Math.random() * 76}%`;
    bit.style.background = colors[i % colors.length];
    bit.style.animationDelay = `${Math.random() * 0.12}s`;
    layer.appendChild(bit);
  }
  parent.appendChild(layer);
  setTimeout(() => layer.remove(), 1000);
}

function openSpecies() {
  openModal({
    title: "Turlar ensiklopediyasi",
    wide: true,
    html: `<div class="species-grid">${SPECIES_INFO.map((s) => `
      <button class="species-item" type="button" data-key="${s.key}">
        <span class="photo" style="background-image:url('${photoUrl(s.key)}')"></span>
        <span><b>${esc(s.name)}</b><small>~${s.oxygen} kg kislorod / yil</small></span>
      </button>`).join("")}</div>`,
  });
}

function openSpeciesDetail(key) {
  const item = SPECIES_INFO.find((s) => s.key === key);
  if (!item) return;
  openModal({
    title: item.name,
    html: `
      <div class="photo lightbox" style="background-image:url('${photoUrl(item.key)}')"></div>
      <p class="lead" style="margin:12px 0">${esc(item.text)}</p>
      <p><b>~${item.oxygen} kg</b> kislorod bir yilda — taxminan ${Math.round(item.oxygen / 0.84)} kunlik nafas.</p>
      <div class="hero-actions">
        <button class="btn btn-outline" type="button" data-modal="species">Barcha turlar</button>
        <a class="btn btn-green" href="/daraxtlar?tur=${encodeURIComponent(item.name)}">Katalogda ko‘rish</a>
      </div>`,
  });
}

function openShare() {
  const url = location.href;
  const text = "Eco-Map — 237-maktab ekologik xaritasi";
  openModal({
    title: "Loyihani ulashish",
    html: `
      <p class="lead" style="margin-bottom:12px">Havolani sinfdoshlaringizga yuboring.</p>
      <input class="search-input" readonly value="${esc(url)}">
      <div class="hero-actions">
        <button class="btn btn-green" type="button" data-copy>Nusxalash</button>
        <a class="btn btn-outline" target="_blank" rel="noreferrer" href="https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}">Telegram</a>
        ${navigator.share ? '<button class="btn btn-outline" type="button" data-native-share>Qurilmadan</button>' : ""}
      </div>`,
  });
}

function openLightbox(key, title) {
  openModal({
    title: title || "Surat",
    wide: true,
    html: `<div class="photo lightbox" style="background-image:url('${photoUrl(key)}')"></div>`,
  });
}

function openByName(name) {
  if (name === "search") openSearch();
  else if (name === "signal") openSignal();
  else if (name === "oxygen") openOxygen();
  else if (name === "quiz") openQuiz();
  else if (name === "species") openSpecies();
  else if (name === "share") openShare();
}

function countUp(el, to) {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    el.textContent = fmt(to);
    return;
  }
  const start = performance.now();
  const frame = (now) => {
    const t = Math.min(1, (now - start) / 900);
    el.textContent = fmt(to * (1 - Math.pow(1 - t, 3)));
    if (t < 1) requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

async function loadDaily() {
  const name = document.getElementById("dailyName");
  if (!name) return;
  try {
    const tree = await fetch("/api/tasodif").then((r) => r.json());
    if (!tree.id) return;
    name.textContent = tree.species_name;
    const age = 2026 - Number(tree.planted_year);
    document.getElementById("dailyMeta").textContent =
      `${tree.public_code} · ${age} yil · ${tree.height_m} m · ${tree.health_status} · ~${Math.round(tree.oxygen_kg)} kg kislorod`;
    const photo = document.getElementById("dailyPhoto");
    photo.dataset.photo = tree.photo_key;
    photo.style.backgroundImage = `url('${photoUrl(tree.photo_key)}')`;
    document.getElementById("dailyLink").href = `/daraxt/${tree.id}`;
  } catch (err) {
    name.textContent = "Hozircha yuklanmadi";
  }
}

document.addEventListener("DOMContentLoaded", () => {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const nodes = document.querySelectorAll(".stat, .card, .panel, .about-card, .feature-card, .signal, .daily, .impact");
  if (reduce) nodes.forEach((el) => el.classList.add("in"));
  else {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("in");
        io.unobserve(entry.target);
      });
    }, { threshold: 0.12 });
    nodes.forEach((el, i) => {
      el.style.transitionDelay = `${(i % 8) * 45}ms`;
      io.observe(el);
    });
  }

  document.querySelectorAll("[data-count]").forEach((el) => countUp(el, Number(el.dataset.count)));
  document.querySelectorAll(".stat b").forEach((el) => {
    const n = Number(String(el.textContent).replace(/\s/g, ""));
    if (!Number.isNaN(n)) countUp(el, n);
  });

  const impact = document.querySelector("[data-oxygen]");
  if (impact) {
    const people = Math.max(1, Math.round(Number(impact.dataset.oxygen || 0) / 306.6));
    const line = document.getElementById("breathLine");
    if (line) line.textContent = `Bu taxminan ${fmt(people)} kishining bir yillik nafasiga teng.`;
  }

  const bar = document.getElementById("scrollProgress");
  const toTop = document.getElementById("toTop");
  const onScroll = () => {
    const height = document.documentElement.scrollHeight - window.innerHeight;
    if (bar) bar.style.width = `${height > 0 ? (window.scrollY / height) * 100 : 0}%`;
    toTop?.classList.toggle("show", window.scrollY > 420);
    document.querySelector(".header")?.classList.toggle("scrolled", window.scrollY > 8);
  };
  document.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  let hadFlash = false;
  document.querySelectorAll(".flash").forEach((el) => {
    hadFlash = true;
    const type = el.classList.contains("error") ? "error" : el.classList.contains("info") ? "info" : "success";
    toast(el.textContent.trim(), type);
    el.remove();
  });
  if (!hadFlash && document.getElementById("dailyTree") && !sessionStorage.getItem("eco-hello")) {
    sessionStorage.setItem("eco-hello", "1");
    setTimeout(() => toast("Yashil tugma — tezkor vositalar. Qidiruv uchun / ni bosing.", "info"), 800);
  }

  document.getElementById("dailyNext")?.addEventListener("click", loadDaily);
  loadDaily();
});

document.addEventListener("click", (e) => {
  if (e.target.closest("#fabMain")) {
    toggleDial();
    return;
  }
  const opener = e.target.closest("[data-modal]");
  if (opener) {
    openByName(opener.dataset.modal);
    closeDial();
    return;
  }
  if (e.target.closest("[data-close]")) {
    closeModal();
    return;
  }
  const quizBtn = e.target.closest(".quiz-opt");
  if (quizBtn) {
    answerQuiz(quizBtn.dataset.name);
    return;
  }
  const species = e.target.closest(".species-item");
  if (species) {
    openSpeciesDetail(species.dataset.key);
    return;
  }
  if (e.target.closest("[data-geo]")) {
    fillGeo();
    return;
  }
  if (e.target.closest("[data-copy]")) {
    navigator.clipboard.writeText(location.href).then(
      () => toast("Havola nusxalandi.", "success"),
      () => toast("Nusxalab bo‘lmadi.", "error")
    );
    return;
  }
  if (e.target.closest("[data-native-share]") && navigator.share) {
    navigator.share({ title: "Eco-Map", text: "237-maktab ekologik xaritasi", url: location.href }).catch(() => {});
    return;
  }
  const photo = e.target.closest(".card .photo, .pass-photo .photo, #dailyPhoto");
  if (photo?.dataset.photo) {
    const title = photo.closest(".card, .daily, .page")?.querySelector("h3, h1")?.textContent || "Surat";
    openLightbox(photo.dataset.photo, title.trim());
    return;
  }
  if (e.target.closest("#toTop")) {
    window.scrollTo({ top: 0, behavior: "smooth" });
    return;
  }
  if (!e.target.closest("#speedDial")) closeDial();
});

document.addEventListener("input", (e) => {
  if (e.target.id === "modalSearch") {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => runSearch(e.target.value), 180);
  }
  if (e.target.id === "peopleInput") updateOxygen(e.target.value);
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    const root = document.getElementById("modalRoot");
    if (root && !root.hidden) closeModal();
    else closeDial();
    return;
  }
  const tag = document.activeElement?.tagName;
  const typing = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
  if (e.key === "/" && !e.metaKey && !e.ctrlKey && !typing) {
    e.preventDefault();
    openSearch();
  }
});
