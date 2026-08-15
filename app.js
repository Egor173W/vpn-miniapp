// VPN Mini App
const API = "https://vpnvlad.vana30421.workers.dev";
const BOT = "https://t.me/vpnvpnvpn55bot";

const tg = window.Telegram?.WebApp;
tg?.ready();
tg?.expand();
tg?.setHeaderColor?.(tg.themeParams?.bg_color || "#0f1320");

const $ = (id) => document.getElementById(id);

function toast(text) {
  const t = $("toast");
  t.textContent = text;
  t.hidden = false;
  clearTimeout(t._t);
  t._t = setTimeout(() => (t.hidden = true), 2200);
}

function getTgId() {
  try { return tg?.initDataUnsafe?.user?.id || null; } catch (e) { return null; }
}

async function api(path) {
  const id = getTgId();
  if (!id) throw new Error("no_tg_id");
  const full = API + path + (path.includes("?") ? "&" : "?") + "tg_id=" + id;
  const res = await fetch(full);
  return res.json();
}

function escapeHtml(s) {
  return String(s == null ? "" : s)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// ─── Tabs ─────────────────────────────────────────────
function switchTab(name) {
  document.querySelectorAll(".tab").forEach(t => t.classList.remove("active"));
  document.querySelectorAll(".nav-btn").forEach(b => b.classList.remove("active"));
  const tab = document.getElementById(name);
  if (tab) tab.classList.add("active");
  const navBtn = document.querySelector('.nav-btn[data-tab="' + name + '"]');
  if (navBtn) navBtn.classList.add("active");
  window.scrollTo(0, 0);
}

document.querySelectorAll("[data-tab]").forEach(el => {
  el.addEventListener("click", () => switchTab(el.dataset.tab));
});

// ─── Status ───────────────────────────────────────────
function setStatus(kind, text) {
  const badge = $("statusBadge");
  badge.textContent = kind === "ok" ? "✅ Активна" : kind === "no" ? "❌ Нет" : kind === "error" ? "⚠️ Ошибка" : "⏳";
  badge.className = "badge " + (kind === "ok" ? "ok" : kind === "no" ? "no" : "load");
  $("statusText").textContent = text;
  if (kind === "no") $("trafficBar").style.width = "0%";
}

async function loadStatus() {
  let sub;
  try { sub = await api("/app/subscription"); }
  catch (e) { setStatus("error", "Нет доступа к боту"); return; }

  if (!sub || sub.error) {
    setStatus("no", "У вас нет подписки");
    $("trafficLabel").textContent = "Трафик — / —";
    $("expireLabel").textContent = "—";
    $("statusDetail").innerHTML = '<button class="btn full" data-tab="tab-tariffs">📦 Выбрать тариф</button>';
    return;
  }

  const used = (sub.traffic_used || 0) / 1e9;
  const limit = sub.traffic_limit || 0;
  const pct = limit === 0 ? 100 : Math.min(100, Math.round((used / limit) * 100));
  setStatus("ok", "Подписка активна");
  $("trafficLabel").textContent = "Трафик: " + used.toFixed(2) + " ГБ / " + (limit === 0 ? "∞" : limit + " ГБ");
  $("expireLabel").textContent = "до " + (sub.expires_at?.slice(0, 10) || "—");
  $("trafficBar").style.width = pct + "%";

  const days = sub.days_left != null ? sub.days_left : "—";
  $("statusDetail").innerHTML =
    '<div>📌 Тариф: <b>' + escapeHtml(sub.tariff_name || "—") + "</b></div>" +
    '<div>🌐 Сервер: <b>' + escapeHtml(sub.server_name || "—") + "</b></div>" +
    '<div>📅 Осталось: <b>' + days + " дн.</b></div>" +
    '<div>📱 Устройства: <b>' + (sub.device_count || 0) + "/" + (sub.dl || 1) + "</b></div>";
}

// ─── Tariffs ──────────────────────────────────────────
function renderTariffs(list) {
  const wrap = $("tariffs");
  wrap.innerHTML = "";
  if (!list || !list.length) {
    wrap.innerHTML = '<div class="loading">Тарифов пока нет</div>';
    return;
  }
  list.forEach((t, i) => {
    const traffic = t.traffic_gb === 0 ? "∞ безлимит" : t.traffic_gb + " ГБ";
    const card = document.createElement("div");
    card.className = "t-card" + (i === 0 ? " hot" : "");
    card.innerHTML =
      '<div class="t-info">' +
        "<h3>" + escapeHtml(t.name) + "</h3>" +
        "<p>" + traffic + " · " + (t.device_limit || 1) + " устр.</p>" +
        '<button class="t-cta" data-buy="' + t.id + '">Купить в боте</button>' +
      "</div>" +
      '<div class="t-price">' +
        '<div class="val">' + (t.price || 0) + "₽</div>" +
        '<div class="per">' + (t.duration_days || 0) + " дн</div>" +
      "</div>";
    wrap.appendChild(card);
  });
  wrap.querySelectorAll("[data-buy]").forEach(b => b.addEventListener("click", openBot));
}

// ─── Referral ─────────────────────────────────────────
async function loadReferral() {
  try {
    const u = await api("/app/user");
    if (u && !u.error) {
      $("refBalance").textContent = (u.referral_balance || 0) + "₽";
      $("pBalance").textContent = (u.balance || 0) + "₽";
      $("pRefBalance").textContent = (u.referral_balance || 0) + "₽";
      $("pName").textContent = u.first_name || "пользователь";
      $("pId").textContent = "ID: " + (u.telegram_id || "—");
      $("pStatus").textContent = u.is_blocked ? "❌ Заблокирован" : "✅ Активен";
      $("avatar").textContent = (u.first_name || "?").charAt(0).toUpperCase();
    }
  } catch (e) {}

  // Ссылка на бота
  const id = getTgId();
  if (id) $("refLink").textContent = BOT + "?start=ref_" + id;
}

// ─── Actions ──────────────────────────────────────────
function openBot() {
  if (tg) { tg.close(); }
  else window.open(BOT, "_blank");
}

$("copyRef").addEventListener("click", () => {
  const text = $("refLink").textContent;
  (navigator.clipboard?.writeText(text) || Promise.resolve()).then(() => toast("Ссылка скопирована"));
});

$("openRefBot").addEventListener("click", openBot);
$("openHowtoBot").addEventListener("click", openBot);
$("openProfileBot").addEventListener("click", openBot);
$("refreshBtn").addEventListener("click", () => { toast("Обновляю..."); init(); });

// ─── Init ─────────────────────────────────────────────
async function init() {
  const id = getTgId();
  if (!id) {
    setStatus("error", "Откройте из Telegram");
    return;
  }
  try {
    const user = await api("/app/user");
    if (user && !user.error) {
      $("greeting").textContent = "Привет, " + (user.first_name || "пользователь");
      $("subtitle").textContent = "Ваш VPN аккаунт";
    }
  } catch (e) {}

  await loadStatus();
  await loadReferral();

  try {
    const r = await fetch(API + "/app/tariffs");
    renderTariffs(await r.json());
  } catch (e) {
    $("tariffs").innerHTML = '<div class="loading">Не удалось загрузить тарифы</div>';
  }
}

init();