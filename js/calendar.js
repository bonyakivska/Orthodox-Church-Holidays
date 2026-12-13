/**
 * Календарь храма Іоана Воїна (Полтава)
 * Статическая версия для GitHub Pages
 */

const CONFIG_KEY = "church-calendar-config";
const LOCAL_KEY = "church-local-feasts";

// ---------- Dates (UTC / Kyiv) ----------
function iso(y, m, d) {
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

function parseParts(value) {
  const [y, m, d] = value.split("-").map(Number);
  return [y, m, d];
}

function addDays(value, days) {
  const [y, m, d] = parseParts(value);
  const date = new Date(Date.UTC(y, m - 1, d));
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function daysBetween(later, earlier) {
  const [ay, am, ad] = parseParts(later);
  const [by, bm, bd] = parseParts(earlier);
  return Math.round((Date.UTC(ay, am - 1, ad) - Date.UTC(by, bm - 1, bd)) / 86400000);
}

function weekday(value) {
  // 0 = Sunday
  const [y, m, d] = parseParts(value);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

function monthDay(value) {
  const [, m, d] = parseParts(value);
  return m * 100 + d;
}

function kyivToday() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Kyiv",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function formatRu(value, opts = {}) {
  const [y, m, d] = parseParts(value);
  return new Intl.DateTimeFormat("ru-RU", {
    timeZone: "UTC",
    day: "numeric",
    month: "long",
    year: opts.year === false ? undefined : "numeric",
    weekday: opts.weekday ? "long" : undefined,
  }).format(new Date(Date.UTC(y, m - 1, d)));
}

function monthLabel(year, month) {
  return new Intl.DateTimeFormat("ru-RU", {
    timeZone: "UTC",
    month: "long",
    year: "numeric",
  }).format(new Date(Date.UTC(year, month - 1, 1)));
}

function shiftMonth(year, month, delta) {
  const date = new Date(Date.UTC(year, month - 1 + delta, 1));
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1 };
}

function monthGrid(year, month) {
  const first = iso(year, month, 1);
  const lead = (weekday(first) + 6) % 7; // Monday = 0
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const cells = [];
  for (let i = 0; i < lead; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(iso(year, month, d));
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

// ---------- Orthodox Easter & Fasting ----------
function orthodoxEaster(year) {
  const a = year % 19;
  const b = year % 4;
  const c = year % 7;
  const d = (19 * a + 15) % 30;
  const e = (2 * b + 4 * c + 6 * d + 6) % 7;
  let day = d + e;
  let month;
  if (day > 9) {
    month = 4;
    day -= 9;
  } else {
    month = 3;
    day += 22;
  }
  if (month === 4 && day === 26) day = 19;
  else if (month === 4 && day === 25 && d === 28 && e === 6 && a > 10) day = 18;
  const julian = new Date(Date.UTC(year, month - 1, day));
  julian.setUTCDate(julian.getUTCDate() + 13);
  return julian.toISOString().slice(0, 10);
}

const FAST_TEXT = {
  "feast-free": {
    allowed: "Поста нет — праздничная трапеза.",
    forbidden: "Ограничений по уставу нет.",
  },
  fish: {
    allowed: "Рыба, вино и растительное масло.",
    forbidden: "Мясо и молочное.",
  },
  oil: {
    allowed: "Растительная пища с маслом и вином.",
    forbidden: "Мясо, молочное и рыба.",
  },
  strict: {
    allowed: "Растительная пища без масла — по силам.",
    forbidden: "Мясо, молочное, рыба, вино и масло.",
  },
  cheese: {
    allowed: "Молочное, яйца и рыба. Мяса уже нет.",
    forbidden: "Мясо.",
  },
  caviar: {
    allowed: "Икра, вино и масло.",
    forbidden: "Мясо, молочное и рыба.",
  },
  sochelnik: {
    allowed: "Сочельник: варёное без масла, после службы, по силам.",
    forbidden: "Мясо, молочное, рыба, вино и масло.",
  },
};

function paschaOffset(value, year) {
  const easter = orthodoxEaster(year);
  const gap = daysBetween(value, easter);
  if (gap < -80 || gap > 80) return null;
  return gap;
}

function fastingOn(value) {
  const md = monthDay(value);
  const wd = weekday(value);
  const year = Number(value.slice(0, 4));

  // Christmas period (old style approx)
  if (md === 106 || md === 118) return FAST_TEXT.sochelnik;
  if (md >= 107 && md <= 117) return FAST_TEXT["feast-free"];
  if (md === 119) return FAST_TEXT["feast-free"];

  for (const candidate of [year - 1, year, year + 1]) {
    const offset = paschaOffset(value, candidate);
    if (offset === null) continue;

    // Bright Week & Pentecost week
    if (offset >= 0 && offset <= 6) return FAST_TEXT["feast-free"];
    if (offset >= 50 && offset <= 56) return FAST_TEXT["feast-free"];

    // Cheese week
    if (offset >= -55 && offset <= -49) return FAST_TEXT.cheese;

    // Great Lent
    if (offset === -8) return FAST_TEXT.caviar; // Lazarus Saturday
    if (offset === -7) return FAST_TEXT.fish;   // Palm Sunday
    if (offset >= -6 && offset <= -1) return FAST_TEXT.strict; // Holy Week

    if (offset >= -48 && offset <= -9) {
      if (md === 407) return FAST_TEXT.fish; // Annunciation
      if (wd === 0 || wd === 6) return FAST_TEXT.oil;
      return FAST_TEXT.strict;
    }

    // Apostles' fast (approx)
    const easter = orthodoxEaster(candidate);
    const apostlesStart = addDays(easter, 57);
    const apostlesEnd = `${easter.slice(0, 4)}-07-11`;
    if (value >= apostlesStart && value <= apostlesEnd) {
      if (wd === 0 || wd === 6) return FAST_TEXT.fish;
      if (wd === 3 || wd === 5) return FAST_TEXT.strict;
      return FAST_TEXT.oil;
    }

    // Dormition fast
    if (md >= 814 && md <= 827) {
      if (md === 819) return FAST_TEXT.fish; // Transfiguration
      if (wd === 0 || wd === 6) return FAST_TEXT.oil;
      return FAST_TEXT.strict;
    }

    // Nativity fast
    if (md >= 1128 || md <= 106) {
      if (md === 1204 || md === 1206) return FAST_TEXT.fish;
      if (wd === 0 || wd === 6) return FAST_TEXT.oil;
      if (wd === 3 || wd === 5) return FAST_TEXT.strict;
      return FAST_TEXT.oil;
    }
  }

  // Ordinary Wed/Fri
  if (wd === 3 || wd === 5) return FAST_TEXT.oil;
  return FAST_TEXT["feast-free"];
}

// Fixed parish feasts (examples)
function ustavInRange(from, to) {
  const items = [];
  const yearFrom = Number(from.slice(0, 4));
  const yearTo = Number(to.slice(0, 4));

  for (let y = yearFrom; y <= yearTo + 1; y++) {
    const easter = orthodoxEaster(y);
    const fixed = [
      { date: `${y}-01-07`, title: "Рождество Христово", summary: "Праздник Рождества по юлианскому календарю." },
      { date: `${y}-01-19`, title: "Крещение Господне (Богоявление)", summary: "Великий праздник." },
      { date: `${y}-04-07`, title: "Благовещение Пресвятой Богородицы", summary: "Один из двунадесятых праздников." },
      { date: easter, title: "Пасха — Светлое Христово Воскресение", summary: "Праздников праздник." },
      { date: addDays(easter, 39), title: "Вознесение Господне", summary: "Сороковой день после Пасхи." },
      { date: addDays(easter, 49), title: "День Святой Троицы (Пятидесятница)", summary: "Сошествие Святого Духа." },
      { date: `${y}-08-12`, title: "Престольный праздник — мч. Иоанна Воина", summary: "День памяти святого мученика Иоанна Воина — престольный праздник храма." },
      { date: `${y}-08-19`, title: "Преображение Господне", summary: "Яблочный Спас." },
      { date: `${y}-08-28`, title: "Успение Пресвятой Богородицы", summary: "Двунадесятый праздник." },
      { date: `${y}-09-27`, title: "Воздвижение Креста Господня", summary: "Двунадесятый праздник." },
      { date: `${y}-12-04`, title: "Введение во храм Пресвятой Богородицы", summary: "Двунадесятый праздник." },
    ];
    for (const f of fixed) {
      if (f.date >= from && f.date <= to) {
        const rule = fastingOn(f.date);
        items.push({
          id: `ustav-${f.date}`,
          date: f.date,
          title: f.title,
          summary: f.summary,
          allowed: rule.allowed,
          forbidden: rule.forbidden,
          source: "ustav",
          rank: "great",
          service: false,
        });
      }
    }
  }
  return items;
}

function rangeAround(today) {
  return {
    from: addDays(today, -40),
    to: addDays(today, 90),
  };
}

// ---------- Config & Google ----------
function loadConfig() {
  try {
    const raw = localStorage.getItem(CONFIG_KEY);
    if (!raw) return { calendarId: "", apiKey: "" };
    const parsed = JSON.parse(raw);
    return {
      calendarId: typeof parsed.calendarId === "string" ? parsed.calendarId : "",
      apiKey: typeof parsed.apiKey === "string" ? parsed.apiKey : "",
    };
  } catch {
    return { calendarId: "", apiKey: "" };
  }
}

function saveConfig(config) {
  localStorage.setItem(CONFIG_KEY, JSON.stringify(config));
}

async function loadFileConfig() {
  try {
    const res = await fetch("./calendar.json", { cache: "no-cache" });
    if (!res.ok) return { calendarId: "", apiKey: "" };
    const parsed = await res.json();
    return {
      calendarId: typeof parsed.calendarId === "string" ? parsed.calendarId : "",
      apiKey: typeof parsed.apiKey === "string" ? parsed.apiKey : "",
    };
  } catch {
    return { calendarId: "", apiKey: "" };
  }
}

function stripHtml(value) {
  return value
    .replace(/<br\s*\/?>|<\/?(?:p|div|li|ul|ol|h[1-6])\b[^>]*>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)));
}

function parseHolidayText(description) {
  const source = description || "";
  const htmlImages = [...source.matchAll(/<img\b[^>]*\bsrc\s*=\s*(["'])(.*?)\1[^>]*>/gi)]
    .map((match) => match[2])
    .filter(Boolean);
  const text = stripHtml(source);
  let summary = "", allowed = "", forbidden = "", photo = "";
  const markerPattern = /(?<![\p{L}\p{N}_])(КОРОТКО|НЕ\s*МОЖНО|НЕМОЖНО|НЕЛЬЗЯ|МОЖНО|МОЖНА|ФОТО|КАРТИНКА|ИЗОБРАЖЕНИЕ|IMAGE)\s*[:\-]\s*/giu;
  const markers = [...text.matchAll(markerPattern)];
  const rest = [];
  let structured = markers.length > 0;
  if (markers.length) {
    if (text.slice(0, markers[0].index).trim()) rest.push(text.slice(0, markers[0].index).trim());
    for (let i = 0; i < markers.length; i++) {
      const marker = markers[i];
      const end = markers[i + 1]?.index ?? text.length;
      const key = marker[1].toUpperCase().replace(/\s+/g, "");
      const val = text.slice(marker.index + marker[0].length, end).trim();
      if (key === "КОРОТКО") summary = val;
      else if (key === "МОЖНО" || key === "МОЖНА") allowed = val;
      else if (key.startsWith("НЕ") || key === "НЕЛЬЗЯ") forbidden = val;
      else if (key === "ФОТО" || key === "КАРТИНКА" || key === "ИЗОБРАЖЕНИЕ" || key === "IMAGE") photo = val;
    }
  }
  if (!summary) summary = rest.join(" ");
  if (!photo && htmlImages.length) photo = htmlImages[0];
  if (!photo) {
    const url = text.match(/https?:\/\/[^\s<>"']+/i);
    if (url) {
      photo = url[0].replace(/[),.;]+$/, "");
      summary = summary.replace(url[0], "").trim();
    }
  }
  photo = photo.replace(/[),.;]+$/, "");
  return { summary: summary.replace(/\s+/g, " ").trim(), allowed, forbidden, photo, structured };
}

const SERVICE_RE = /служб|литург|всенощн|молебн|панихид|вечерн|утрен/i;

async function fetchGoogleFeasts(config, from, to) {
  if (!config.calendarId || !config.apiKey) return [];
  const params = new URLSearchParams({
    key: config.apiKey,
    singleEvents: "true",
    orderBy: "startTime",
    timeMin: `${from}T00:00:00+02:00`,
    timeMax: `${addDays(to, 1)}T00:00:00+02:00`,
    maxResults: "250",
  });
  const url = `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(config.calendarId)}/events?${params}`;
  const response = await fetch(url);
  if (!response.ok) {
    let detail = "";
    try {
      const body = await response.json();
      detail = body.error?.message || "";
    } catch {}
    if (response.status === 404) throw new Error("Календарь не найден. Проверьте идентификатор и откройте к нему доступ.");
    if (response.status === 403) throw new Error(detail || "Ключ API отклонён. Включите Google Calendar API и проверьте ограничения ключа.");
    throw new Error(detail || "Не удалось прочитать календарь Google.");
  }
  const data = await response.json();
  return (data.items || [])
    .filter((ev) => ev.status !== "cancelled" && ev.summary)
    .map((ev) => {
      let date = null;
      if (ev.start?.date) date = ev.start.date;
      else if (ev.start?.dateTime) {
        date = new Intl.DateTimeFormat("en-CA", {
          timeZone: "Europe/Kyiv",
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
        }).format(new Date(ev.start.dateTime));
      }
      if (!date) return null;
      const parsed = parseHolidayText(ev.description);
      const service = !parsed.structured && SERVICE_RE.test(ev.summary || "");
      const imageAttachment = (ev.attachments || [])
        .find((attachment) => String(attachment.mimeType || "").startsWith("image/") || /(?:jpg|jpeg|png|webp|gif)$/i.test(attachment.fileUrl || ""));
      return {
        id: `g-${ev.id || date + "-" + ev.summary}`,
        date,
        title: ev.summary || "Праздник",
        summary: parsed.summary,
        allowed: parsed.allowed,
        forbidden: parsed.forbidden,
        customFast: Boolean(parsed.allowed || parsed.forbidden),
        photo: parsed.photo || imageAttachment?.fileUrl || undefined,
        source: "google",
        rank: "parish",
        service,
      };
    })
    .filter(Boolean);
}

// ---------- UI ----------
const WEEKDAYS = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];

let state = {
  today: kyivToday(),
  cursor: null,
  selected: null,
  config: { calendarId: "", apiKey: "" },
  published: { calendarId: "", apiKey: "" },
  google: [],
  ustav: [],
  status: "idle", // idle | loading | live | error
  error: "",
};

function groupByDate(list) {
  const map = new Map();
  for (const f of list) {
    const arr = map.get(f.date) || [];
    arr.push(f);
    map.set(f.date, arr);
  }
  return map;
}

function allFeasts() {
  const googleLive = state.status === "live";
  const byDate = new Map();
  for (const f of state.ustav) {
    const list = byDate.get(f.date) || [];
    list.push(f);
    byDate.set(f.date, list);
  }
  if (googleLive) {
    for (const f of state.google) {
      const list = byDate.get(f.date) || [];
      // prefer google over ustav for same title/date roughly
      list.push(f);
      byDate.set(f.date, list);
    }
  }
  return byDate;
}

function renderCalendar() {
  const gridEl = document.getElementById("days-grid");
  const labelEl = document.getElementById("month-label");
  if (!gridEl || !labelEl) return;

  labelEl.textContent = monthLabel(state.cursor.year, state.cursor.month);
  const cells = monthGrid(state.cursor.year, state.cursor.month);
  const byDate = allFeasts();

  gridEl.innerHTML = cells
    .map((date) => {
      if (!date) return `<button class="day-cell empty" disabled></button>`;
      const has = byDate.has(date);
      const isToday = date === state.today;
      const isSelected = date === state.selected;
      const classes = ["day-cell"];
      if (isToday) classes.push("today");
      if (isSelected) classes.push("selected");
      if (has) classes.push("has-feast");
      const dayNum = Number(date.slice(8));
      return `<button type="button" class="${classes.join(" ")}" data-date="${date}" aria-label="${formatRu(date)}">${dayNum}</button>`;
    })
    .join("");

  gridEl.querySelectorAll(".day-cell:not(.empty)").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.selected = btn.dataset.date;
      renderCalendar();
      renderDayPanel();
    });
  });
}

function renderDayPanel() {
  const panel = document.getElementById("day-panel");
  if (!panel) return;
  const date = state.selected;
  const byDate = allFeasts();
  const feasts = (byDate.get(date) || []).filter((f) => !f.service);
  const services = (byDate.get(date) || []).filter((f) => f.service);
  const defaultRule = fastingOn(date);
  const customRule = feasts.find((f) => f.customFast);
  const rule = customRule
    ? {
        allowed: customRule.allowed || defaultRule.allowed,
        forbidden: customRule.forbidden || defaultRule.forbidden,
      }
    : defaultRule;

  let html = `<h3>${formatRu(date, { weekday: true })}</h3>`;

  if (feasts.length === 0 && services.length === 0) {
    html += `<p style="opacity:0.7">На этот день особых записей нет.</p>`;
  }

  for (const f of [...feasts, ...services]) {
    const photoUrl = f.photo ? safeImageUrl(f.photo) : "";
    html += `<div class="feast-item">
      <div class="title">${escapeHtml(f.title)}${f.source === "google" ? ' <span class="source">Google</span>' : ""}${f.service ? ' <span class="source">служба</span>' : ""}</div>
      ${f.summary ? `<div class="meta">${escapeHtml(f.summary)}</div>` : ""}
      ${photoUrl ? `<img class="feast-image" src="${escapeHtml(photoUrl)}" alt="${escapeHtml(f.title)}" loading="lazy">` : ""}
    </div>`;
  }

  html += `<div class="fasting-box">
    <strong>${customRule ? "По календарю на этот день" : "По уставу на этот день"}</strong>
    <div class="fasting-detail"><span>Можно</span><p>${escapeHtml(rule.allowed)}</p></div>
    <div class="fasting-detail"><span>Нельзя</span><p>${escapeHtml(rule.forbidden)}</p></div>
  </div>`;

  panel.innerHTML = html;
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function safeImageUrl(value) {
  try {
    const url = new URL(value);
    if (url.protocol !== "http:" && url.protocol !== "https:") return "";
    if (url.hostname === "drive.google.com") {
      const match = url.pathname.match(/\/file\/d\/([^/]+)/);
      if (match) return `https://lh3.googleusercontent.com/d/${match[1]}`;
    }
    return url.href;
  } catch {
    return "";
  }
}

function updateStatus() {
  const el = document.getElementById("status-line");
  if (!el) return;
  el.className = "status-line " + state.status;
  if (state.status === "live") {
    el.textContent = `Календарь подключён · ${state.google.length} событий`;
  } else if (state.status === "loading") {
    el.textContent = "Загрузка событий из Google…";
  } else if (state.status === "error") {
    el.textContent = state.error || "Ошибка";
  } else {
    el.textContent = state.config.calendarId
      ? "Ожидание данных…"
      : "Google Календарь не подключён — показываются только уставные праздники.";
  }
}

async function loadGoogle() {
  if (!state.config.calendarId || !state.config.apiKey) {
    state.google = [];
    state.status = "idle";
    state.error = "";
    updateStatus();
    renderCalendar();
    renderDayPanel();
    return;
  }
  state.status = "loading";
  updateStatus();
  const range = rangeAround(state.today);
  try {
    const items = await fetchGoogleFeasts(state.config, range.from, range.to);
    state.google = items;
    state.status = "live";
    state.error = "";
  } catch (err) {
    state.google = [];
    state.status = "error";
    state.error = err.message || "Ошибка";
  }
  updateStatus();
  renderCalendar();
  renderDayPanel();
}

function initCalendarPage() {
  const [y, m] = state.today.split("-").map(Number);
  state.cursor = { year: y, month: m };
  state.selected = state.today;

  const range = rangeAround(state.today);
  state.ustav = ustavInRange(range.from, range.to);

  // weekdays header
  const wdEl = document.getElementById("weekdays");
  if (wdEl) {
    wdEl.innerHTML = WEEKDAYS.map((d) => `<div>${d}</div>`).join("");
  }

  document.getElementById("prev-month")?.addEventListener("click", () => {
    state.cursor = shiftMonth(state.cursor.year, state.cursor.month, -1);
    renderCalendar();
  });
  document.getElementById("next-month")?.addEventListener("click", () => {
    state.cursor = shiftMonth(state.cursor.year, state.cursor.month, 1);
    renderCalendar();
  });

  // form
  const form = document.getElementById("connect-form");
  if (form) {
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const id = document.getElementById("cal-id").value.trim();
      const key = document.getElementById("api-key").value.trim();
      state.config = { calendarId: id, apiKey: key };
      saveConfig(state.config);
      loadGoogle();
    });
  }

  // load config
  const stored = loadConfig();
  loadFileConfig().then((file) => {
    state.published = file;
    const hasStored = Boolean(stored.calendarId || stored.apiKey);
    state.config = hasStored ? stored : file;
    const idInput = document.getElementById("cal-id");
    const keyInput = document.getElementById("api-key");
    if (idInput) idInput.value = state.config.calendarId;
    if (keyInput) keyInput.value = state.config.apiKey;
    renderCalendar();
    renderDayPanel();
    loadGoogle();
  });
}

// Mobile menu (shared)
function initMenu() {
  const burger = document.querySelector(".burger");
  const sheet = document.querySelector(".menu-sheet");
  if (!burger || !sheet) return;
  burger.addEventListener("click", () => {
    const open = sheet.classList.toggle("is-open");
    burger.classList.toggle("is-open", open);
    burger.setAttribute("aria-expanded", open ? "true" : "false");
  });
  sheet.querySelectorAll("a").forEach((a) => {
    a.addEventListener("click", () => {
      sheet.classList.remove("is-open");
      burger.classList.remove("is-open");
    });
  });
}

document.addEventListener("DOMContentLoaded", () => {
  initMenu();
  if (document.getElementById("days-grid")) {
    initCalendarPage();
  }
});
