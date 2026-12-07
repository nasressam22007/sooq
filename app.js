/* سوق - الدوال المشتركة بين كل الصفحات
   الملف ده فيه: التخزين (المفضلة وإعلانات المستخدم)، الفلترة والترتيب،
   شكل الكارت، والهيدر والفوتر اللي بيتحطوا في كل صفحة. */

const FAVORITES_KEY = "sooq:favorites";      // أرقام الإعلانات اللي في المفضلة
const MY_LISTINGS_KEY = "sooq:listings";     // الإعلانات اللي المستخدم نزلها من الفورم

/* ===== التخزين ===== */

function readJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (error) {
    return fallback;
  }
}

function writeJSON(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

/* ===== الإعلانات ===== */

function getMyListings() {
  return readJSON(MY_LISTINGS_KEY, []);
}

function addMyListing(listing) {
  const all = getMyListings();
  all.unshift(listing);
  writeJSON(MY_LISTINGS_KEY, all);
}

// إعلانات المستخدم الأول (الأحدث) وبعدها الإعلانات التجريبية
function getAllListings() {
  return getMyListings().concat(LISTINGS);
}

function getListingById(id) {
  const number = Number(id);
  return getAllListings().find(function (item) {
    return item.id === number;
  }) || null;
}

/* ===== المفضلة ===== */

function getFavorites() {
  return readJSON(FAVORITES_KEY, []).map(Number);
}

function isFavorite(id) {
  return getFavorites().indexOf(Number(id)) !== -1;
}

// بترجع true لو الإعلان بقى في المفضلة، وfalse لو اتشال
function toggleFavorite(id) {
  const number = Number(id);
  const favorites = getFavorites();
  const index = favorites.indexOf(number);

  if (index === -1) {
    favorites.push(number);
  } else {
    favorites.splice(index, 1);
  }

  writeJSON(FAVORITES_KEY, favorites);
  return index === -1;
}

/* ===== تنسيق ===== */

function escapeHTML(value) {
  return String(value == null ? "" : value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatPrice(item) {
  const number = Number(item.price).toLocaleString("en-US");
  const unit = item.unit ? " / " + item.unit : "";
  return number + " ج.م" + unit;
}

// "منذ 3 ساعات" - بنحسبها من postedAt
function timeAgo(iso) {
  const then = new Date(iso).getTime();
  if (isNaN(then)) return "";

  const minutes = Math.max(0, Math.round((Date.now() - then) / 60000));
  if (minutes < 1) return "الآن";
  if (minutes < 60) return "منذ " + arabicCount(minutes, "دقيقة", "دقيقتين", "دقائق");

  const hours = Math.round(minutes / 60);
  if (hours < 24) return "منذ " + arabicCount(hours, "ساعة", "ساعتين", "ساعات");

  const days = Math.round(hours / 24);
  if (days < 30) return "منذ " + arabicCount(days, "يوم", "يومين", "أيام");

  const months = Math.round(days / 30);
  return "منذ " + arabicCount(months, "شهر", "شهرين", "شهور");
}

// 1 = مفرد، 2 = مثنى، 3-10 = جمع، 11+ = مفرد
function arabicCount(number, one, two, many) {
  if (number === 1) return one;
  if (number === 2) return two;
  if (number >= 3 && number <= 10) return number + " " + many;
  return number + " " + one;
}

function whatsappLink(item) {
  const message = "السلام عليكم، أنا مهتم بالإعلان بتاعك: " + item.title;
  return "https://wa.me/" + encodeURIComponent(item.whatsapp) + "?text=" + encodeURIComponent(message);
}

/* ===== الفلترة والترتيب ===== */

function filterListings(list, options) {
  const term = (options.term || "").trim().toLowerCase();
  const category = options.category || "الكل";
  const min = options.min === "" || options.min == null ? null : Number(options.min);
  const max = options.max === "" || options.max == null ? null : Number(options.max);

  return list.filter(function (item) {
    if (category !== "الكل" && item.category !== category) return false;
    if (min !== null && !isNaN(min) && item.price < min) return false;
    if (max !== null && !isNaN(max) && item.price > max) return false;
    if (term === "") return true;

    const text = (item.title + " " + item.city + " " + item.category + " " + (item.description || "")).toLowerCase();
    return text.indexOf(term) !== -1;
  });
}

function sortListings(list, sort) {
  const copy = list.slice();

  if (sort === "price-asc") {
    copy.sort(function (a, b) { return a.price - b.price; });
  } else if (sort === "price-desc") {
    copy.sort(function (a, b) { return b.price - a.price; });
  } else {
    copy.sort(function (a, b) { return new Date(b.postedAt) - new Date(a.postedAt); });
  }

  return copy;
}

/* ===== شكل الكارت ===== */

function listingCardHTML(item) {
  const favorite = isFavorite(item.id);
  let badge = "";

  if (item.featured) {
    badge = '<span class="badge badge-featured">مميز</span>';
  } else if (item.isNew) {
    badge = '<span class="badge badge-new">جديد</span>';
  }

  return `
    <article class="card">
      <a class="card-link" href="ad.html?id=${item.id}">
        <div class="card-img-wrap">
          <img class="card-img" src="${escapeHTML(item.image)}" alt="${escapeHTML(item.title)}" loading="lazy" />
          ${badge}
        </div>
        <div class="card-body">
          <h3 class="card-title">${escapeHTML(item.title)}</h3>
          <p class="card-price">${formatPrice(item)}</p>
          <p class="card-meta">${escapeHTML(item.city)} · ${timeAgo(item.postedAt)}</p>
        </div>
      </a>
      <button type="button" class="fav-btn${favorite ? " is-active" : ""}" data-id="${item.id}"
              aria-pressed="${favorite}" aria-label="أضف للمفضلة" title="أضف للمفضلة">♥</button>
    </article>`;
}

function renderCards(container, list) {
  container.innerHTML = list.map(listingCardHTML).join("");
}

function emptyStateHTML(title, text, linkHref, linkLabel) {
  return `
    <div class="empty-state">
      <p class="empty-icon">⌕</p>
      <h3 class="empty-title">${escapeHTML(title)}</h3>
      <p class="empty-text">${escapeHTML(text)}</p>
      ${linkHref ? `<a class="btn" href="${linkHref}">${escapeHTML(linkLabel)}</a>` : ""}
    </div>`;
}

/* ===== الهيدر والفوتر ===== */

function renderShell() {
  const headerEl = document.getElementById("app-header");
  const footerEl = document.getElementById("app-footer");
  const page = document.body.dataset.page || "";
  const term = new URLSearchParams(window.location.search).get("q") || "";

  if (headerEl) {
    headerEl.innerHTML = `
      <header class="site-header">
        <div class="container">
          <div class="header-top">
            <a class="logo" href="index.html">سوق</a>
            <div class="header-actions">
              <a class="fav-link" href="favorites.html" title="المفضلة">
                <span class="fav-icon">♥</span>
                <span class="fav-count" id="fav-count">0</span>
              </a>
              <a class="post-btn" href="post.html">نشر إعلان</a>
            </div>
          </div>
          <form class="search-form" id="search-form" role="search">
            <input id="header-search" class="search-input" type="search"
                   placeholder="بتدور على إيه؟ مثلاً: آيفون أو شقة"
                   aria-label="بحث" value="${escapeHTML(term)}" />
          </form>
        </div>
      </header>`;
  }

  if (footerEl) {
    footerEl.innerHTML = `
      <footer class="site-footer">
        <div class="container footer-inner">
          <div class="footer-brand">
            <p class="footer-logo">سوق</p>
            <p class="footer-note">نموذج أولي للتعلم. كل الإعلانات هنا وهمية.</p>
          </div>
          <nav class="footer-col">
            <p class="footer-title">الموقع</p>
            <a href="index.html">الرئيسية</a>
            <a href="favorites.html">المفضلة</a>
            <a href="post.html">نشر إعلان</a>
          </nav>
          <nav class="footer-col">
            <p class="footer-title">الأقسام</p>
            ${CATEGORIES.map(function (category) {
              return `<a href="category.html?cat=${encodeURIComponent(category)}">${category}</a>`;
            }).join("")}
          </nav>
        </div>
        <p class="footer-copy container">© 2026 سوق - نموذج أولي للتعلم</p>
      </footer>`;
  }

  wireSearch(page);
  wireFavorites();
  updateFavCount();
}

function wireSearch(page) {
  const form = document.getElementById("search-form");
  const input = document.getElementById("header-search");
  if (!form || !input) return;

  input.addEventListener("input", function () {
    window.dispatchEvent(new CustomEvent("sooq:search", { detail: input.value }));
  });

  form.addEventListener("submit", function (event) {
    event.preventDefault();

    // في الصفحة الرئيسية البحث بيفلتر على طول، وفي باقي الصفحات بنروح للرئيسية
    if (page === "home") {
      window.dispatchEvent(new CustomEvent("sooq:search", { detail: input.value }));
      return;
    }

    const term = input.value.trim();
    window.location.href = "index.html" + (term ? "?q=" + encodeURIComponent(term) : "");
  });
}

function wireFavorites() {
  document.addEventListener("click", function (event) {
    const button = event.target.closest(".fav-btn");
    if (!button) return;

    event.preventDefault();
    event.stopPropagation();

    const nowFavorite = toggleFavorite(button.dataset.id);
    button.classList.toggle("is-active", nowFavorite);
    button.setAttribute("aria-pressed", String(nowFavorite));
    updateFavCount();

    window.dispatchEvent(new CustomEvent("sooq:favorites-changed", { detail: { id: Number(button.dataset.id) } }));
  });
}

function updateFavCount() {
  const counter = document.getElementById("fav-count");
  if (counter) counter.textContent = getFavorites().length;
}

document.addEventListener("DOMContentLoaded", renderShell);
