// VPN Mini App
// API базовый URL — тот же worker, что и бот
const API = "https://vpnvlad.vana30421.workers.dev";

const tg = window.Telegram?.WebApp;
tg?.ready();
tg?.expand();
tg?.setHeaderColor?.(tg.themeParams?.bg_color || "#0f1320");

let me = null;

const $ = (id) => document.getElementById(id);

function toast(text) {
  const t = $("toast");
  t.textContent = text;
  t.hidden = false;
  setTimeout(() => (t.hidden = true), 2200);
}

// Получаем tg_id из initData (initDataUnsafe)
function getTgId() {
  try {
    return tg?.initDataUnsafe?.user?.id || null;
  } catch (e) { return null; }
}

// Кэш данных, чтобы не дёргать API на каждый клик
let tariffsCache = null;
let subCache = null;

async function api(path) {
  const id = getTgId();
  if (!id) throw new Error("no_tg_id");
  const full = API + path + (path.includes("?") ? "&" : "?") + "tg_id=" + id;
  const res = await fetch(full);
  return res.json();
}

async function loadStatus() {
  try {
    const sub = await api("/app/subscription");
    subCache = sub;
  } catch (e) {
    setStatus("error", "Нет доступа к боту");
    return;
  }
  if (!subCache || subCache.error) {
    setStatus("no", "У вас нет подписки");
    return;
  }
  const used = (subCache.traffic_used || 0) / 1e9;
  const limit = subCache.traffic_limit || 0;
  const pct = limit === 0 ? 100 : Math.min(100, Math.round((used / limit) * 100));
  setStatus("ok", "Подписка активна");
  $("trafficLabel").textContent = "Трафик: " + used.toFixed(2) + " ГБ / " + (limit === 0 ? "∞" : limit + " ГБ");
  const exp = subCache.expires_at?.slice(0, 10);
  $("expireLabel").textContent = "до " + (exp || "—");
  $("trafficBar").style.width = pct + "%";
}

function setStatus(kind, text) {
  const badge = $("statusBadge");
  badge.textContent = kind === "ok" ? "✅ Активна" : kind === "no" ? "❌ Нет" : kind === "error" ? "⚠️ Ошибка" : "⏳";
  badge.className = "badge " + (kind === "ok" ? "ok" : kind === "no" ? "no" : "load");
  $("statusText").textContent = text;
  if (kind === "no") $("trafficBar").style.width = "0%";
}

function renderTariffs(list) {
  const wrap = $("tariffs");
  wrap.innerHTML = "";
  if (!list || !list.length) {
    wrap.innerHTML = '<div class="loading">Тарифов пока нет</div>';
    return;
  }
  for (const t of list) {
    const traffic = t.traffic_gb === 0 ? "∞ безлимит" : t.traffic_gb + " ГБ";
    const card = document.createElement("div");
    card.className = "t-card";
    card.innerHTML =
      '<div class="t-info">' +
        "<h3>" + escapeHtml(t.name) + "</h3>" +
        "<p>" + traffic + " · " + (t.device_limit || 1) + " устр.</p>" +
        '<button class="t-cta" onclick="openBot()">Купить в боте</button>' +
      "</div>" +
      '<div class="t-price">' +
        '<div class="val">' + (t.price || 0) + "₽</div>" +
        '<div class="per">' + (t.duration_days || 0) + " дн</div>" +
      "</div>";
    wrap.appendChild(card);
  }
}

function escapeHtml(s) {
  return String(s == null ? "" : s)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

async function init() {
  const id = getTgId();
  if (!id) {
    setStatus("error", "Откройте из Telegram");
    return;
  }
  try {
    const user = await api("/app/user");
    me = user;
    if (user?.error) { setStatus("no", "Откройте через бота первым"); }
    else {
      $("greeting").textContent = "Привет, " + (user.first_name || "пользователь");
      $("subtitle").textContent = "Ваш VPN аккаунт";
    }
  } catch (e) { /* статус ниже покажет ошибку */ }

  await loadStatus();

  try {
    const r = await fetch(API + "/app/tariffs");
    const list = await r.json();
    renderTariffs(list);
  } catch (e) {
    $("tariffs").innerHTML = '<div class="loading">Не удалось загрузить тарифы</div>';
  }
}

function openBot() {
  if (tg) { tg.close(); }
  else window.open("https://t.me/vpnvpnvpn55bot", "_blank");
}

$("copyLink").addEventListener("click", () => {
  const text = "https://t.me/vpnvpnvpn55bot";
  (navigator.clipboard?.writeText(text) || Promise.resolve()).then(() => toast("Ссылка скопирована"));
});

$("closeApp").addEventListener("click", () => tg?.close());

init();