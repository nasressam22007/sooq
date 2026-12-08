/* فاضل - المظهر: الوضع (ورق / ليلي)، الخط، ولون الأكسنت

   الاختيار بيتحفظ في المتصفح تحت المفتاح fadel:look، ومش مربوط بالحساب.

   الخط واللون مش حرين: كل خط له لون أو لونين مسموحين بس (شوف LOOK_FONTS)،
   عشان أي تركيبة يقدر المستخدم يعملها تبقى شكلها مظبوط. لو حد حفظ تركيبة قديمة
   مش مسموحة، normalizeLook بترجّعها لأول لون مسموح للخط.

   الملف ده محمّل في <head> عشان يطبق المظهر المحفوظ قبل ما الصفحة ترسم
   (مفيش وميض أبيض). لوحة الاختيار نفسها بتتبني في الهيدر عن طريق mountTheme(). */

const LOOK_KEY = "fadel:look";

const LOOK_FONTS = {
  cairo: { label: "قاهرة", accents: ["brick", "ink", "olive"] },
  almarai: { label: "المراعي", accents: ["brick", "ink"] }
};

const LOOK_ACCENTS = {
  brick: { label: "طوبي", swatch: "sw-brick" },
  ink: { label: "حبر", swatch: "sw-ink" },
  olive: { label: "زيتوني", swatch: "sw-olive" }
};

const LOOK_MODES = {
  paper: "فاتح",
  night: "ليلي"
};

const DEFAULT_LOOK = { mode: "paper", font: "cairo", accent: "brick" };

// بنتأكد إن الاختيار المحفوظ موجود فعلاً ومسموح، وإلا نرجعه للافتراضي
function normalizeLook(look) {
  const saved = look || {};
  const font = LOOK_FONTS[saved.font] ? saved.font : DEFAULT_LOOK.font;
  let accent = LOOK_ACCENTS[saved.accent] ? saved.accent : DEFAULT_LOOK.accent;

  if (LOOK_FONTS[font].accents.indexOf(accent) === -1) {
    accent = LOOK_FONTS[font].accents[0];
  }

  return {
    mode: saved.mode === "night" ? "night" : "paper",
    font: font,
    accent: accent
  };
}

function readLook() {
  try {
    return normalizeLook(JSON.parse(localStorage.getItem(LOOK_KEY) || "{}"));
  } catch (error) {
    return normalizeLook(null);
  }
}

// المظهر بيشتغل عن طريق attributes على <html>، والـ CSS هو اللي بيترجمها لألوان
function applyLook(look) {
  const root = document.documentElement;
  root.setAttribute("data-mode", look.mode);
  root.setAttribute("data-font", look.font);
  root.setAttribute("data-accent", look.accent);
}

function saveLook(look) {
  const clean = normalizeLook(look);

  try {
    localStorage.setItem(LOOK_KEY, JSON.stringify(clean));
  } catch (error) {
    // لو المتصفح مانع التخزين، المظهر بيتطبق للصفحة دي بس
  }

  applyLook(clean);
  paintThemePanel(clean);
  return clean;
}

/* ===== لوحة الاختيار في الهيدر ===== */

function themePanelHTML(look) {
  const fontButtons = Object.keys(LOOK_FONTS).map(function (font) {
    return `<button type="button" class="theme-opt${look.font === font ? " is-active" : ""}"
              data-font="${font}" aria-pressed="${look.font === font}">${LOOK_FONTS[font].label}</button>`;
  }).join("");

  const modeButtons = Object.keys(LOOK_MODES).map(function (mode) {
    return `<button type="button" class="theme-opt${look.mode === mode ? " is-active" : ""}"
              data-mode="${mode}" aria-pressed="${look.mode === mode}">${LOOK_MODES[mode]}</button>`;
  }).join("");

  const accentButtons = Object.keys(LOOK_ACCENTS).map(function (accent) {
    const allowed = LOOK_FONTS[look.font].accents.indexOf(accent) !== -1;
    const active = look.accent === accent;
    const title = allowed ? "" : ` title="اللون ده مش مع الخط ${LOOK_FONTS[look.font].label}"`;

    return `<button type="button" class="theme-swatch${active ? " is-active" : ""}"
              data-accent="${accent}" aria-pressed="${active}"
              ${allowed ? "" : "disabled"}${title}>
              <span class="sw ${LOOK_ACCENTS[accent].swatch}"></span>${LOOK_ACCENTS[accent].label}
            </button>`;
  }).join("");

  return `
    <p class="theme-head">المظهر</p>
    <p class="theme-title">الوضع</p>
    <div class="theme-row">${modeButtons}</div>
    <p class="theme-title">الخط</p>
    <div class="theme-row">${fontButtons}</div>
    <p class="theme-title">اللون</p>
    <div class="theme-row">${accentButtons}</div>
    <p class="theme-note">الاختيار بيتحفظ على المتصفح ده بس، مش على حسابك.</p>`;
}

function paintThemePanel(look) {
  const panel = document.getElementById("theme-panel");
  if (panel) panel.innerHTML = themePanelHTML(look);
}

function mountTheme() {
  const host = document.getElementById("menu");
  const button = document.getElementById("menu-btn");
  const panel = document.getElementById("theme-panel");
  if (!host || !button || !panel || host.dataset.ready === "1") return;

  host.dataset.ready = "1";
  paintThemePanel(readLook());

  function setOpen(open) {
    panel.hidden = !open;
    button.setAttribute("aria-expanded", String(open));
  }

  button.addEventListener("click", function (event) {
    event.stopPropagation();
    setOpen(panel.hidden);
  });

  panel.addEventListener("click", function (event) {
    const option = event.target.closest("button");
    if (!option || option.disabled) return;

    const look = readLook();

    if (option.dataset.mode) look.mode = option.dataset.mode;
    if (option.dataset.font) look.font = option.dataset.font;
    if (option.dataset.accent) look.accent = option.dataset.accent;

    saveLook(look);
  });

  document.addEventListener("click", function (event) {
    if (!panel.hidden && !host.contains(event.target)) setOpen(false);
  });

  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape" && !panel.hidden) setOpen(false);
  });
}

// تطبيق المظهر المحفوظ على طول، قبل ما الصفحة ترسم
applyLook(readLook());
