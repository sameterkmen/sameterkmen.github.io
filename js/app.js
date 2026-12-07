(function () {
  "use strict";

  var DATA = window.PORTFOLIO_DATA;
  var CONFIG = window.PROFILE_CONFIG || {};

  var STORAGE_THEME = "samet_portfolio_theme";
  var STORAGE_LANG = "samet_portfolio_lang";

  var DEFAULT_WINDOWS = {
    overview: { open: true, minimized: false, collapsed: false, maximized: false, x: 34, y: 24, w: 770, h: 545, z: 20 },
    projects: { open: false, minimized: false, collapsed: false, maximized: false, x: 74, y: 38, w: 910, h: 575, z: 15 },
    about: { open: false, minimized: false, collapsed: false, maximized: false, x: 110, y: 54, w: 720, h: 500, z: 14 },
    skills: { open: false, minimized: false, collapsed: false, maximized: false, x: 140, y: 72, w: 700, h: 480, z: 13 },
    experience: { open: false, minimized: false, collapsed: false, maximized: false, x: 165, y: 88, w: 710, h: 500, z: 12 },
    contact: { open: false, minimized: false, collapsed: false, maximized: false, x: 205, y: 96, w: 620, h: 440, z: 11 }
  };

  var state = {
    theme: loadPref(STORAGE_THEME, "platinum", ["platinum", "aqua"], "theme"),
    lang: loadPref(STORAGE_LANG, "tr", ["tr", "en"], "lang"),
    viewMode: loadQueryParam("view", "scroll", ["scroll", "desktop"]),
    activeWindowId: "overview",
    selectedIconId: "overview",
    topZ: 30,
    activeCategory: "all",
    activeFilter: "all",
    searchQuery: "",
    projectsLayout: "grid",
    windows: JSON.parse(JSON.stringify(DEFAULT_WINDOWS)),
    lightbox: {
      open: false,
      projectId: null,
      mediaIndex: 0,
      tab: "media",
      zoom: 1
    },
    quickSearchOpen: false,
    quickSearchText: "",
    aboutMacOpen: false
  };

  function loadQueryParam(paramName, fallback, allowed) {
    try {
      if (window.URLSearchParams) {
        var qp = new URLSearchParams(window.location.search).get(paramName);
        if (qp && allowed.indexOf(qp) !== -1) return qp;
      }
    } catch (e) {}
    return fallback;
  }

  function loadPref(key, fallback, allowed, paramName) {
    try {
      if (paramName && window.URLSearchParams) {
        var qp = new URLSearchParams(window.location.search).get(paramName);
        if (qp && allowed.indexOf(qp) !== -1) return qp;
      }
      var val = localStorage.getItem(key);
      if (val && allowed.indexOf(val) !== -1) return val;
    } catch (e) {}
    return fallback;
  }

  function savePref(key, val) {
    try {
      localStorage.setItem(key, val);
    } catch (e) {}
  }

  function t() {
    return DATA.i18n[state.lang];
  }

  function loc(obj) {
    if (!obj) return "";
    if (typeof obj === "string") return obj;
    return obj[state.lang] || obj.tr || obj.en || "";
  }

  function esc(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function cleanStr(v) {
    return typeof v === "string" ? v.trim() : "";
  }

  function isSafeExternalUrl(url) {
    var s = cleanStr(url);
    if (!s) return false;
    try {
      var parsed = new URL(s);
      return parsed.protocol === "https:" || parsed.protocol === "http:";
    } catch (e) {
      return false;
    }
  }

  function isSafeLocalAsset(path) {
    var s = cleanStr(path);
    if (!s) return false;
    if (s.indexOf("..") !== -1 || s.indexOf("\\") !== -1 || s.indexOf("//") !== -1) return false;
    return /^\.\/assets\/[a-zA-Z0-9._\/-]+$/.test(s);
  }

  function resolvePrivateAssetPath(raw) {
    var s = cleanStr(raw);
    if (!s) return "";
    if (s.indexOf("\\") !== -1 || s.indexOf("..") !== -1 || /^[a-zA-Z]:/.test(s)) return "";
    if (/^[a-zA-Z0-9._-]+$/.test(s)) {
      s = "./assets/private/" + s;
    } else if (/^assets\/[a-zA-Z0-9._\/-]+$/.test(s)) {
      s = "./" + s;
    }
    return isSafeLocalAsset(s) ? s : "";
  }

  function isSafeEmail(email) {
    var s = cleanStr(email);
    if (!s || /[\r\n<>"']/.test(s)) return false;
    return /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(s);
  }

  function isSafePhone(phone) {
    var s = cleanStr(phone);
    if (!s) return false;
    return /^[+\d\s()-]{6,25}$/.test(s);
  }

  function getResolvedEmail() {
    var c = CONFIG || {};
    var direct = cleanStr(c.email);
    if (direct) return isSafeEmail(direct) ? direct : "";
    var user = cleanStr(c.emailUser);
    var domain = cleanStr(c.emailDomain);
    if (user && domain) {
      var combined = user + "@" + domain;
      return isSafeEmail(combined) ? combined : "";
    }
    return "";
  }

  function normalizeTextObj(val, fallback) {
    if (typeof val === "string") {
      var s = cleanStr(val) || fallback || "";
      return { tr: s, en: s };
    }
    if (val && typeof val === "object") {
      var trS = cleanStr(val.tr) || cleanStr(val.en) || fallback || "";
      var enS = cleanStr(val.en) || cleanStr(val.tr) || fallback || "";
      return { tr: trS, en: enS };
    }
    return { tr: fallback || "", en: fallback || "" };
  }

  function slugifyId(text, idx) {
    var s = cleanStr(text).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
    return s || ("extra-project-" + idx);
  }

  var runtimeCategories = [];
  var runtimeProjects = [];

  function rebuildCatalog() {
    var baseCats = Array.isArray(DATA.categories) ? DATA.categories : [];
    var extraCats = Array.isArray(window.EXTRA_CATEGORIES) ? window.EXTRA_CATEGORIES : [];
    var catSeen = {};
    runtimeCategories = [];
    baseCats.concat(extraCats).forEach(function (c) {
      if (!c || typeof c !== "object") return;
      var cid = cleanStr(c.id);
      if (!cid || !/^[a-z0-9-]+$/.test(cid) || catSeen[cid]) return;
      catSeen[cid] = true;
      runtimeCategories.push({
        id: cid,
        code: cleanStr(c.code) || "00",
        name: normalizeTextObj(c.name, cid),
        shortName: normalizeTextObj(c.shortName || c.name, cid),
        badge: cleanStr(c.badge) || "CAD",
        description: normalizeTextObj(c.description, "")
      });
    });

    var validCatIds = {};
    runtimeCategories.forEach(function (c) { validCatIds[c.id] = true; });

    var baseProjects = Array.isArray(DATA.projects) ? DATA.projects : [];
    var extraProjects = Array.isArray(window.EXTRA_PROJECTS) ? window.EXTRA_PROJECTS : [];
    var projSeen = {};
    runtimeProjects = [];

    baseProjects.concat(extraProjects).forEach(function (raw, idx) {
      if (!raw || typeof raw !== "object") return;
      var titleObj = normalizeTextObj(raw.title, "CAD Project");
      var pid = slugifyId(raw.id || titleObj.tr, idx + 1);
      if (projSeen[pid]) return;

      var rawMedia = Array.isArray(raw.media) ? raw.media : [];
      var cleanMedia = [];
      rawMedia.forEach(function (m, mIdx) {
        if (!m || typeof m !== "object") return;
        var mtype = m.type === "video" ? "video" : "image";
        if (!isSafeLocalAsset(m.src)) return;
        var item = {
          type: mtype,
          src: cleanStr(m.src),
          label: normalizeTextObj(m.label, titleObj.tr + " #" + (mIdx + 1))
        };
        if (mtype === "video" && isSafeLocalAsset(m.poster)) {
          item.poster = cleanStr(m.poster);
        }
        cleanMedia.push(item);
      });

      if (!cleanMedia.length) return;

      var cleanComparisons = [];
      if (Array.isArray(raw.comparisons)) {
        raw.comparisons.forEach(function (cmp) {
          if (!cmp || typeof cmp !== "object") return;
          if (!isSafeLocalAsset(cmp.leftSrc) || !isSafeLocalAsset(cmp.rightSrc)) return;
          cleanComparisons.push({
            title: normalizeTextObj(cmp.title, "CAD / Real"),
            leftLabel: normalizeTextObj(cmp.leftLabel, "Left"),
            leftSrc: cleanStr(cmp.leftSrc),
            rightLabel: normalizeTextObj(cmp.rightLabel, "Right"),
            rightSrc: cleanStr(cmp.rightSrc)
          });
        });
      }

      var cover = isSafeLocalAsset(raw.cover) ? cleanStr(raw.cover) : "";
      if (!cover) {
        var firstImg = cleanMedia.find(function (m) { return m.type === "image"; });
        cover = firstImg ? firstImg.src : (cleanMedia[0].poster || cleanMedia[0].src);
      }

      var tags = Array.isArray(raw.tags)
        ? raw.tags.filter(function (tg) { return typeof tg === "string"; })
        : [];
      if (cleanMedia.some(function (m) { return m.type === "video"; }) && tags.indexOf("video") === -1) {
        tags.push("video");
      }
      if (cleanComparisons.length && tags.indexOf("compare") === -1) {
        tags.push("compare");
      }

      var catId = cleanStr(raw.category);
      if (!validCatIds[catId]) catId = runtimeCategories[0] ? runtimeCategories[0].id : "part";

      projSeen[pid] = true;
      runtimeProjects.push({
        id: pid,
        category: catId,
        featured: Boolean(raw.featured),
        title: titleObj,
        subtitle: normalizeTextObj(raw.subtitle, ""),
        tools: Array.isArray(raw.tools) ? raw.tools.map(cleanStr).filter(Boolean) : [],
        tags: tags,
        cover: cover,
        media: cleanMedia,
        comparisons: cleanComparisons
      });
    });
  }

  function getPortfolioStats() {
    var imageCount = 0;
    var videoCount = 0;
    var seenFiles = {};
    runtimeProjects.forEach(function (p) {
      p.media.forEach(function (m) {
        if (seenFiles[m.src]) return;
        seenFiles[m.src] = true;
        if (m.type === "video") videoCount += 1;
        else imageCount += 1;
      });
    });
    return {
      projectCount: runtimeProjects.length,
      imageCount: imageCount,
      videoCount: videoCount,
      categoryCount: runtimeCategories.length
    };
  }

  rebuildCatalog();

  // =========================== CLASSIC VECTOR ICONS ===========================
  function iconSvg(kind, size) {
    var s = size || 36;
    if (kind === "overview") {
      return '<svg width="' + s + '" height="' + s + '" viewBox="0 0 48 48" aria-hidden="true">' +
        '<rect x="7" y="4" width="34" height="40" rx="5" fill="#e6e7ec" stroke="#111" stroke-width="2"/>' +
        '<rect x="12" y="9" width="24" height="17" rx="2" fill="#2d3a6e" stroke="#111" stroke-width="1.8"/>' +
        '<path d="M19 15v4m10-4v4M18 22c2.5 2.4 9.5 2.4 12 0" stroke="#9be2ff" stroke-width="2" fill="none" stroke-linecap="round"/>' +
        '<rect x="25" y="34" width="11" height="3" fill="#444"/>' +
        '<circle cx="15" cy="35.5" r="2" fill="#2b9d49"/>' +
        '</svg>';
    }
    if (kind === "projects") {
      return '<svg width="' + s + '" height="' + s + '" viewBox="0 0 48 48" aria-hidden="true">' +
        '<path d="M5 13c0-2 1.5-3 3.5-3H19l4 4h17c2 0 3 1.5 3 3.5V37c0 2-1.5 3-3.5 3h-31C6.5 40 5 38.5 5 36.5V13z" fill="#7ab3ef" stroke="#183d6e" stroke-width="2"/>' +
        '<path d="M5 18h38v18.5c0 2-1.5 3.5-3.5 3.5h-31C6.5 40 5 38.5 5 36.5V18z" fill="#9bc8f7" stroke="#183d6e" stroke-width="2"/>' +
        '</svg>';
    }
    if (kind === "about") {
      return '<svg width="' + s + '" height="' + s + '" viewBox="0 0 48 48" aria-hidden="true">' +
        '<path d="M10 6h20l8 8v28H10V6z" fill="#fff" stroke="#111" stroke-width="2"/>' +
        '<path d="M30 6v8h8" fill="#d4d8e2" stroke="#111" stroke-width="2"/>' +
        '<line x1="15" y1="21" x2="33" y2="21" stroke="#334a85" stroke-width="2.2"/>' +
        '<line x1="15" y1="27" x2="33" y2="27" stroke="#666" stroke-width="2"/>' +
        '<line x1="15" y1="33" x2="26" y2="33" stroke="#666" stroke-width="2"/>' +
        '</svg>';
    }
    if (kind === "skills") {
      return '<svg width="' + s + '" height="' + s + '" viewBox="0 0 48 48" aria-hidden="true">' +
        '<circle cx="24" cy="24" r="15" fill="#d8dde8" stroke="#111" stroke-width="2"/>' +
        '<circle cx="24" cy="24" r="7" fill="#5d79b8" stroke="#111" stroke-width="2"/>' +
        '<path d="M24 4v6M24 38v6M4 24h6M38 24h6M10 10l4 4M34 34l4 4M38 10l-4 4M14 34l-4 4" stroke="#111" stroke-width="2.4" stroke-linecap="round"/>' +
        '</svg>';
    }
    if (kind === "experience") {
      return '<svg width="' + s + '" height="' + s + '" viewBox="0 0 48 48" aria-hidden="true">' +
        '<rect x="7" y="14" width="34" height="26" rx="3" fill="#c79557" stroke="#111" stroke-width="2"/>' +
        '<path d="M17 14V9c0-1.5 1-2.5 2.5-2.5h9c1.5 0 2.5 1 2.5 2.5v5" fill="none" stroke="#111" stroke-width="2.4"/>' +
        '<line x1="7" y1="24" x2="41" y2="24" stroke="#6d471d" stroke-width="2"/>' +
        '<rect x="21" y="21" width="6" height="6" fill="#f3d678" stroke="#111" stroke-width="1.6"/>' +
        '</svg>';
    }
    if (kind === "contact") {
      return '<svg width="' + s + '" height="' + s + '" viewBox="0 0 48 48" aria-hidden="true">' +
        '<rect x="6" y="11" width="36" height="26" rx="3" fill="#fff" stroke="#111" stroke-width="2"/>' +
        '<path d="M7 13l17 13L41 13" fill="none" stroke="#2c59a8" stroke-width="2.4" stroke-linejoin="round"/>' +
        '</svg>';
    }
    return '<svg width="' + s + '" height="' + s + '" viewBox="0 0 48 48" aria-hidden="true"><rect x="8" y="8" width="32" height="32" rx="4" fill="#ccc" stroke="#111" stroke-width="2"/></svg>';
  }

  function appleLogoSvg() {
    return '<svg class="apple-mark" viewBox="0 0 24 24" aria-hidden="true">' +
      '<path fill="currentColor" d="M16.5 12.6c0-2.1 1.7-3.1 1.8-3.2-1-1.4-2.5-1.6-3-1.7-1.3-.1-2.5.8-3.1.8-.6 0-1.6-.8-2.7-.7-1.4 0-2.6.8-3.3 2.1-1.4 2.5-.4 6.1 1 8.1.7 1 1.5 2.1 2.5 2 1 0 1.4-.7 2.6-.7 1.2 0 1.6.7 2.6.6 1.1 0 1.8-1 2.5-2 .8-1.1 1.1-2.2 1.1-2.3-.1 0-2-.8-2-3zm-2.1-6.2c.6-.7 1-1.7.9-2.7-.9 0-1.9.6-2.5 1.3-.5.6-1 1.6-.9 2.6 1 .1 1.9-.5 2.5-1.2z"/>' +
      '</svg>';
  }

  // =========================== THEME, LANGUAGE & VIEW MODE ===========================
  function setTheme(theme) {
    state.theme = theme === "aqua" ? "aqua" : "platinum";
    document.documentElement.setAttribute("data-theme", state.theme);
    savePref(STORAGE_THEME, state.theme);
    renderChrome();
    renderWindows();
    if (state.viewMode === "scroll" || isMobileLayout()) {
      renderScrollView();
    }
  }

  function setLang(lang) {
    state.lang = lang === "en" ? "en" : "tr";
    document.documentElement.setAttribute("lang", state.lang);
    document.title = t().siteTitle;
    savePref(STORAGE_LANG, state.lang);
    renderAll();
  }

  function setViewMode(mode) {
    state.viewMode = mode === "scroll" ? "scroll" : "desktop";
    document.body.classList.toggle("scroll-mode", state.viewMode === "scroll");
    if (state.viewMode === "scroll") {
      renderScrollView();
    } else {
      renderWindows();
    }
    renderChrome();
  }

  // =========================== WINDOW MANAGEMENT ===========================
  function openWindow(id, opts) {
    var w = state.windows[id];
    if (!w) return;
    w.open = true;
    w.minimized = false;
    w.collapsed = false;
    state.topZ += 1;
    w.z = state.topZ;
    state.activeWindowId = id;
    state.selectedIconId = id;
    if (opts && opts.category) {
      state.activeCategory = opts.category;
    }
    if (state.viewMode === "scroll") {
      var target = document.getElementById("scroll-sec-" + id);
      if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
      if (opts && opts.category) renderScrollView();
      return;
    }
    renderWindows();
    renderIcons();
    renderDock();
    renderMenuBar();
  }

  function focusWindow(id) {
    var w = state.windows[id];
    if (!w || !w.open) return;
    state.topZ += 1;
    w.z = state.topZ;
    w.minimized = false;
    state.activeWindowId = id;
    renderWindows();
    renderDock();
  }

  function closeWindow(id) {
    var w = state.windows[id];
    if (!w) return;
    w.open = false;
    w.minimized = false;
    if (state.activeWindowId === id) {
      var next = Object.keys(state.windows)
        .filter(function (k) { return state.windows[k].open && !state.windows[k].minimized; })
        .sort(function (a, b) { return state.windows[b].z - state.windows[a].z; })[0];
      state.activeWindowId = next || null;
    }
    renderWindows();
    renderDock();
    renderMenuBar();
  }

  function minimizeOrCollapseWindow(id) {
    var w = state.windows[id];
    if (!w) return;
    if (state.theme === "platinum") {
      w.collapsed = !w.collapsed;
    } else {
      w.minimized = true;
    }
    renderWindows();
    renderDock();
    renderMenuBar();
  }

  function toggleMaximizeWindow(id) {
    var w = state.windows[id];
    if (!w) return;
    w.maximized = !w.maximized;
    w.collapsed = false;
    focusWindow(id);
  }

  function resetLayout() {
    state.windows = JSON.parse(JSON.stringify(DEFAULT_WINDOWS));
    state.topZ = 30;
    state.activeWindowId = "overview";
    state.viewMode = "desktop";
    document.body.classList.remove("scroll-mode");
    renderAll();
  }

  // =========================== CONTACT & PRIVACY HELPERS ===========================
  function getContactItems() {
    var items = [];
    var c = CONFIG;
    var tr = t();
    var emailVal = getResolvedEmail();
    if (emailVal) {
      items.push({ kind: "email", label: tr.contactLabelEmail, value: emailVal, href: "mailto:" + emailVal });
    }
    if (isSafePhone(c.phone)) {
      var phoneVal = cleanStr(c.phone);
      items.push({ kind: "phone", label: tr.contactLabelPhone, value: phoneVal, href: "tel:" + phoneVal.replace(/\s+/g, "") });
    }
    var locText = loc(c.location);
    if (cleanStr(locText)) {
      items.push({ kind: "location", label: tr.contactLabelLocation, value: cleanStr(locText), href: "" });
    }
    if (isSafeExternalUrl(c.linkedin)) {
      items.push({ kind: "linkedin", label: "LinkedIn", value: cleanStr(c.linkedin), href: cleanStr(c.linkedin), external: true });
    }
    if (isSafeExternalUrl(c.github)) {
      items.push({ kind: "github", label: "GitHub", value: cleanStr(c.github), href: cleanStr(c.github), external: true });
    }
    if (isSafeExternalUrl(c.website)) {
      items.push({ kind: "website", label: tr.openWebsiteBtn, value: cleanStr(c.website), href: cleanStr(c.website), external: true });
    }
    return items;
  }

  // =========================== SECTION CONTENT RENDERERS ===========================
  function renderHeroBannerHtml() {
    var tr = t();
    var about = DATA.about;
    var stats = getPortfolioStats();
    var photoSrc = resolvePrivateAssetPath(CONFIG.profilePhotoPath);
    var cvSrc = resolvePrivateAssetPath(CONFIG.cvPdfPath);
    var hasPhoto = !!photoSrc;
    var showAvail = CONFIG.availability && CONFIG.availability.show && cleanStr(loc(CONFIG.availability));
    var hasCv = !!cvSrc;
    var hasEmail = !!getResolvedEmail();
    var browseLabel = state.lang === "tr"
      ? ("Tüm Projeleri İncele (" + stats.projectCount + ")")
      : ("Browse All Projects (" + stats.projectCount + ")");

    var avatarHtml = hasPhoto
      ? '<img class="hero-avatar" src="' + esc(photoSrc) + '" alt="' + esc(about.name) + '" />'
      : '<div class="hero-monogram" style="background:#2d3a6e;color:#fff;border:1px solid #111;">SE</div>';

    return (
      '<div class="hero-banner">' +
        '<div class="hero-identity">' +
          avatarHtml +
          '<div class="hero-identity-text">' +
            '<h1 class="hero-name">' + esc(about.name) + '</h1>' +
            '<div class="hero-role">' + esc(loc(about.role)) + '</div>' +
            (showAvail
              ? '<span class="availability-pill"><span class="availability-dot"></span>' + esc(loc(CONFIG.availability)) + '</span>'
              : '') +
          '</div>' +
        '</div>' +
        '<div class="hero-actions">' +
          '<button type="button" class="mac-btn is-primary" data-open-win="projects">' + esc(browseLabel) + '</button>' +
          (hasCv ? '<a class="mac-btn" href="' + esc(cvSrc) + '" target="_blank" rel="noopener noreferrer">' + esc(tr.downloadCvBtn) + '</a>' : '') +
          (hasEmail ? '<button type="button" class="mac-btn" data-copy-email="1">' + esc(tr.copyEmailBtn) + '</button>' : '') +
          '<button type="button" class="mac-btn no-print" data-toggle-scroll="1">' +
            esc(state.viewMode === "scroll" ? tr.desktopViewBtn : tr.simpleViewBtn) +
          '</button>' +
        '</div>' +
      '</div>'
    );
  }

  function renderProjectCardHtml(p) {
    var tr = t();
    var catObj = runtimeCategories.find(function (c) { return c.id === p.category; });
    var hasVideo = p.media.some(function (m) { return m.type === "video"; });
    var hasCompare = Array.isArray(p.comparisons) && p.comparisons.length > 0;
    var hasUnfold = p.tags.indexOf("unfold") !== -1;

    return (
      '<article class="project-card" data-project-id="' + esc(p.id) + '">' +
        '<div class="project-thumb-wrap" data-open-project="' + esc(p.id) + '">' +
          '<img class="project-thumb" src="' + esc(p.cover) + '" alt="' + esc(loc(p.title)) + '" loading="lazy" />' +
          '<div class="project-thumb-overlay">' +
            '<div class="thumb-badges-left">' +
              (hasVideo ? '<span class="tag-badge is-video">&#9654; ' + esc(tr.videosBadge) + '</span>' : '') +
              (hasCompare ? '<span class="tag-badge is-compare">' + esc(tr.compareBadge) + '</span>' : '') +
              (hasUnfold ? '<span class="tag-badge is-unfold">' + esc(tr.unfoldBadge) + '</span>' : '') +
            '</div>' +
            '<span class="media-count-pill">' + p.media.length + '</span>' +
          '</div>' +
        '</div>' +
        '<div class="project-card-body">' +
          '<div class="project-cat-label">' + esc(catObj ? loc(catObj.shortName) : p.category) + '</div>' +
          '<h3 class="project-title">' + esc(loc(p.title)) + '</h3>' +
          '<p class="project-subtitle">' + esc(loc(p.subtitle)) + '</p>' +
          '<div class="project-tools">' +
            p.tools.map(function (tool) { return '<span class="tool-chip">' + esc(tool) + '</span>'; }).join("") +
          '</div>' +
          '<div class="project-card-footer">' +
            '<button type="button" class="mac-btn sm is-primary" data-open-project="' + esc(p.id) + '">' + esc(tr.viewProjectBtn) + '</button>' +
            (hasCompare ? '<button type="button" class="mac-btn sm" data-open-project="' + esc(p.id) + '" data-open-tab="compare">' + esc(tr.compareBadge) + '</button>' : '') +
          '</div>' +
        '</div>' +
      '</article>'
    );
  }

  function renderOverviewContent() {
    var tr = t();
    var stats = getPortfolioStats();
    var featured = runtimeProjects.filter(function (p) { return p.featured; });
    var statProjectsLabel = state.lang === "tr"
      ? (stats.projectCount + " Proje / Seri")
      : (stats.projectCount + " Projects / Series");
    var statMediaLabel = state.lang === "tr"
      ? (stats.imageCount + " Görsel & " + stats.videoCount + " Video")
      : (stats.imageCount + " Images & " + stats.videoCount + " Videos");
    return (
      '<div class="pad-box">' +
        renderHeroBannerHtml() +
        '<div class="stats-strip">' +
          '<div class="stat-chip">&#128295; ' + esc(tr.statStack) + '</div>' +
          '<div class="stat-chip">&#128193; ' + esc(statProjectsLabel) + '</div>' +
          '<div class="stat-chip">&#127909; ' + esc(statMediaLabel) + '</div>' +
          '<div class="stat-chip">&#127891; ' + esc(tr.statDegree) + '</div>' +
        '</div>' +
        '<div class="section-header-row">' +
          '<div>' +
            '<h2 class="section-title">' + esc(tr.featuredHeading) + '</h2>' +
            '<p class="section-sub">' + esc(tr.featuredSub) + '</p>' +
          '</div>' +
          '<div style="display:flex;gap:6px;flex-wrap:wrap;">' +
            '<button type="button" class="mac-btn sm" data-open-win="about">' + esc(tr.openAbout) + '</button>' +
            '<button type="button" class="mac-btn sm" data-open-win="skills">' + esc(tr.openSkills) + '</button>' +
            '<button type="button" class="mac-btn sm" data-open-win="experience">' + esc(tr.openExperience) + '</button>' +
          '</div>' +
        '</div>' +
        '<div class="projects-grid">' +
          featured.map(renderProjectCardHtml).join("") +
        '</div>' +
      '</div>'
    );
  }

  function getFilteredProjects() {
    var q = cleanStr(state.searchQuery).toLowerCase();
    return runtimeProjects.filter(function (p) {
      if (state.activeCategory !== "all" && p.category !== state.activeCategory) return false;
      if (state.activeFilter === "video" && !p.media.some(function (m) { return m.type === "video"; })) return false;
      if (state.activeFilter === "compare" && !(p.comparisons && p.comparisons.length)) return false;
      if (state.activeFilter === "unfold" && p.tags.indexOf("unfold") === -1) return false;
      if (q) {
        var hay = [
          loc(p.title),
          loc(p.subtitle),
          p.title.tr,
          p.title.en,
          p.tools.join(" "),
          p.category
        ].join(" ").toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });
  }

  function renderProjectsContent(isScroll) {
    var tr = t();
    var items = getFilteredProjects();
    var activeCat = runtimeCategories.find(function (c) { return c.id === state.activeCategory; });

    var sidebarButtons =
      '<button type="button" class="finder-cat-btn ' + (state.activeCategory === "all" ? "is-active" : "") + '" data-cat="all">' +
        '<span>&#128194; ' + esc(tr.allProjectsLabel) + '</span>' +
        '<span class="finder-cat-count">' + runtimeProjects.length + '</span>' +
      '</button>' +
      runtimeCategories.map(function (c) {
        var count = runtimeProjects.filter(function (p) { return p.category === c.id; }).length;
        return (
          '<button type="button" class="finder-cat-btn ' + (state.activeCategory === c.id ? "is-active" : "") + '" data-cat="' + esc(c.id) + '">' +
            '<span>&#128193; ' + esc(loc(c.shortName)) + '</span>' +
            '<span class="finder-cat-count">' + count + '</span>' +
          '</button>'
        );
      }).join("");

    var introCard = activeCat
      ? '<div class="category-intro-card">' +
          '<div class="category-intro-text" style="flex:1 1 200px;min-width:0;">' +
            '<h3>' + esc(loc(activeCat.name)) + ' <span class="tool-chip">' + esc(activeCat.badge) + '</span></h3>' +
            '<p>' + esc(loc(activeCat.description)) + '</p>' +
          '</div>' +
          '<button type="button" class="mac-btn sm" data-copy-cat-link="' + esc(activeCat.id) + '">' + esc(tr.copyCategoryLink) + '</button>' +
        '</div>'
      : "";

    var gridHtml = items.length
      ? '<div class="projects-grid ' + (state.projectsLayout === "list" ? "is-list" : "") + '">' +
          items.map(renderProjectCardHtml).join("") +
        '</div>'
      : '<div class="panel-card"><p>' + esc(tr.noFilterMatch) + '</p></div>';

    var toolbar =
      '<div class="finder-toolbar">' +
        '<div class="filter-pills">' +
          '<button type="button" class="mac-btn sm ' + (state.activeFilter === "all" ? "is-selected" : "") + '" data-filter="all">' + esc(tr.filterAll) + '</button>' +
          '<button type="button" class="mac-btn sm ' + (state.activeFilter === "video" ? "is-selected" : "") + '" data-filter="video">&#9654; ' + esc(tr.filterVideo) + '</button>' +
          '<button type="button" class="mac-btn sm ' + (state.activeFilter === "compare" ? "is-selected" : "") + '" data-filter="compare">' + esc(tr.filterCompare) + '</button>' +
          '<button type="button" class="mac-btn sm ' + (state.activeFilter === "unfold" ? "is-selected" : "") + '" data-filter="unfold">' + esc(tr.filterUnfold) + '</button>' +
        '</div>' +
        '<div class="finder-search-group">' +
          '<input class="finder-input" type="search" value="' + esc(state.searchQuery) + '" placeholder="' + esc(tr.searchProjectsPlaceholder) + '" data-project-search="1" />' +
          '<button type="button" class="mac-btn sm ' + (state.projectsLayout === "grid" ? "is-selected" : "") + '" data-layout="grid">' + esc(tr.gridLabel) + '</button>' +
          '<button type="button" class="mac-btn sm ' + (state.projectsLayout === "list" ? "is-selected" : "") + '" data-layout="list">' + esc(tr.listLabel) + '</button>' +
        '</div>' +
      '</div>';

    if (isScroll) {
      var tabStrip =
        '<div class="scroll-cat-tabs">' +
          '<button type="button" class="mac-btn sm ' + (state.activeCategory === "all" ? "is-selected" : "") + '" data-cat="all">' + esc(tr.allProjectsLabel) + ' (' + runtimeProjects.length + ')</button>' +
          runtimeCategories.map(function (c) {
            var cnt = runtimeProjects.filter(function (p) { return p.category === c.id; }).length;
            return '<button type="button" class="mac-btn sm ' + (state.activeCategory === c.id ? "is-selected" : "") + '" data-cat="' + esc(c.id) + '">' + esc(loc(c.shortName)) + ' (' + cnt + ')</button>';
          }).join("") +
        '</div>';
      return toolbar + '<div class="pad-box">' + tabStrip + introCard + gridHtml + '</div>';
    }

    return (
      '<div class="finder-shell">' +
        '<aside class="finder-sidebar" aria-label="' + esc(tr.categoriesTitle) + '">' +
          '<div class="finder-sidebar-heading">' + esc(tr.categoriesTitle) + '</div>' +
          sidebarButtons +
        '</aside>' +
        '<div class="finder-main">' +
          toolbar +
          '<div class="finder-content-scroll">' +
            introCard +
            gridHtml +
          '</div>' +
        '</div>' +
      '</div>'
    );
  }

  function renderAboutContent() {
    var tr = t();
    var about = DATA.about;
    return (
      '<div class="pad-box">' +
        '<div class="panel-card" style="margin-bottom:12px;">' +
          '<h3>' + esc(about.name) + ' — ' + esc(loc(about.role)) + '</h3>' +
          '<p style="font-weight:700;color:#2f4273;">&#127891; ' + esc(loc(about.education)) + '</p>' +
          about.paragraphs[state.lang].map(function (para) {
            return '<p>' + esc(para) + '</p>';
          }).join("") +
        '</div>' +
        '<div class="two-col-grid">' +
          '<div class="panel-card">' +
            '<h3>' + esc(tr.careerGoalTitle) + '</h3>' +
            '<p>' + esc(loc(about.careerGoal)) + '</p>' +
          '</div>' +
          '<div class="panel-card">' +
            '<h3>' + esc(tr.coreCompetenciesTitle) + '</h3>' +
            '<div class="pill-list">' +
              about.competencies[state.lang].map(function (c) {
                return '<span class="tool-chip">' + esc(c) + '</span>';
              }).join("") +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>'
    );
  }

  function renderSkillsContent() {
    return (
      '<div class="pad-box">' +
        '<div class="two-col-grid">' +
          DATA.skills.map(function (group) {
            return (
              '<div class="panel-card">' +
                '<h3>' + esc(loc(group.title)) + '</h3>' +
                '<ul class="clean-list">' +
                  group.items[state.lang].map(function (item) {
                    return '<li>' + esc(item) + '</li>';
                  }).join("") +
                '</ul>' +
              '</div>'
            );
          }).join("") +
        '</div>' +
      '</div>'
    );
  }

  function renderExperienceContent() {
    var tr = t();
    var companies = CONFIG.workCompanies || {};
    var rolesHtml = DATA.experience.roles.map(function (r) {
      var compName = cleanStr(companies[r.id]);
      var bullets = r.bullets[state.lang] || [];
      return (
        '<div class="exp-card">' +
          '<div class="exp-header">' +
            '<div>' +
              '<h3 class="exp-title">' + esc(loc(r.title)) + '</h3>' +
              (compName ? '<div class="exp-company">' + esc(compName) + '</div>' : '') +
            '</div>' +
            '<span class="exp-period">' + esc(loc(r.period)) + '</span>' +
          '</div>' +
          '<p style="margin:0 0 6px;font-size:12.5px;">' + esc(loc(r.summary)) + '</p>' +
          (bullets.length
            ? '<ul class="clean-list" style="margin-bottom:6px;">' +
                bullets.map(function (b) { return '<li>' + esc(b) + '</li>'; }).join("") +
              '</ul>'
            : '') +
          (r.note ? '<p style="margin:0;font-size:12px;color:#444;">' + esc(loc(r.note)) + '</p>' : '') +
        '</div>'
      );
    }).join("");

    return (
      '<div class="pad-box">' +
        rolesHtml +
        '<div class="panel-card">' +
          '<h3>' + esc(tr.experienceGainsTitle) + '</h3>' +
          '<div class="pill-list">' +
            DATA.experience.gains[state.lang].map(function (g) {
              return '<span class="tool-chip">' + esc(g) + '</span>';
            }).join("") +
          '</div>' +
        '</div>' +
      '</div>'
    );
  }

  function renderContactContent() {
    var tr = t();
    var items = getContactItems();
    var cvSrc = resolvePrivateAssetPath(CONFIG.cvPdfPath);
    var hasCv = !!cvSrc;

    var itemsHtml = items.length
      ? '<div class="contact-grid">' +
          items.map(function (it) {
            var actionHtml = "";
            if (it.kind === "email") {
              actionHtml =
                '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:4px;">' +
                  '<a class="mac-btn sm is-primary" href="' + esc(it.href) + '">' + esc(tr.sendEmailBtn) + '</a>' +
                  '<button type="button" class="mac-btn sm" data-copy-email="1">' + esc(tr.copyEmailBtn) + '</button>' +
                '</div>';
            } else if (it.href) {
              actionHtml =
                '<div style="margin-top:4px;">' +
                  '<a class="mac-btn sm" href="' + esc(it.href) + '"' + (it.external ? ' target="_blank" rel="noopener noreferrer"' : '') + '>' + esc(it.label) + '</a>' +
                '</div>';
            }
            return (
              '<div class="contact-item-card">' +
                '<div class="contact-item-label">' + esc(it.label) + '</div>' +
                '<div class="contact-item-val">' + esc(it.value) + '</div>' +
                actionHtml +
              '</div>'
            );
          }).join("") +
        '</div>'
      : '<div class="panel-card" style="margin-top:12px;"><p>' + esc(tr.contactEmptyNotice) + '</p></div>';

    var cvBlock = hasCv
      ? '<div style="margin-top:12px;">' +
          '<a class="mac-btn is-primary" href="' + esc(cvSrc) + '" target="_blank" rel="noopener noreferrer">' + esc(tr.downloadCvBtn) + '</a>' +
        '</div>'
      : "";

    return (
      '<div class="pad-box">' +
        '<div class="panel-card">' +
          '<h3>' + esc(tr.contactTitle) + '</h3>' +
          '<p>' + esc(tr.contactIntro) + '</p>' +
          cvBlock +
        '</div>' +
        itemsHtml +
      '</div>'
    );
  }

  function getWindowBodyHtml(id) {
    if (id === "overview") return renderOverviewContent();
    if (id === "projects") return renderProjectsContent(false);
    if (id === "about") return renderAboutContent();
    if (id === "skills") return renderSkillsContent();
    if (id === "experience") return renderExperienceContent();
    if (id === "contact") return renderContactContent();
    return "";
  }

  // =========================== MENU BAR, DOCK, STRIP, ICONS ===========================
  function renderMenuBar() {
    var tr = t();
    var bar = document.getElementById("menubar");
    var winIds = ["overview", "projects", "about", "skills", "experience", "contact"];
    var winMenuItems = winIds.map(function (id) {
      var w = state.windows[id];
      var mark = w.open ? (w.minimized ? "− " : "✓ ") : "  ";
      return '<button type="button" class="menu-action" data-menu-open="' + id + '"><span>' + mark + esc(tr.windows[id]) + '</span></button>';
    }).join("");

    bar.innerHTML =
      '<div class="menubar-left">' +
        '<div class="menu-item-wrap">' +
          '<button type="button" class="menu-trigger is-brand" data-menu-toggle="apple">' + appleLogoSvg() + '<span>' + esc(tr.brandMenu) + '</span></button>' +
          '<div class="menu-dropdown">' +
            '<button type="button" class="menu-action" data-cmd="about-mac"><span>' + esc(tr.aboutThisMac) + '</span></button>' +
            '<div class="menu-divider"></div>' +
            '<button type="button" class="menu-action" data-cmd="theme-platinum"><span>' + (state.theme === "platinum" ? "✓ " : "  ") + esc(tr.themePlatinum) + '</span></button>' +
            '<button type="button" class="menu-action" data-cmd="theme-aqua"><span>' + (state.theme === "aqua" ? "✓ " : "  ") + esc(tr.themeAqua) + '</span></button>' +
            '<div class="menu-divider"></div>' +
            '<button type="button" class="menu-action" data-cmd="toggle-scroll"><span>' + esc(state.viewMode === "scroll" ? tr.toggleDesktopView : tr.toggleScrollView) + '</span></button>' +
          '</div>' +
        '</div>' +
        '<div class="menu-item-wrap">' +
          '<button type="button" class="menu-trigger" data-menu-toggle="file">' + esc(tr.menuFile) + '</button>' +
          '<div class="menu-dropdown">' +
            '<button type="button" class="menu-action" data-menu-open="overview"><span>' + esc(tr.openOverview) + '</span></button>' +
            '<button type="button" class="menu-action" data-menu-open="projects"><span>' + esc(tr.openProjects) + '</span></button>' +
            '<button type="button" class="menu-action" data-menu-open="about"><span>' + esc(tr.openAbout) + '</span></button>' +
            '<button type="button" class="menu-action" data-menu-open="skills"><span>' + esc(tr.openSkills) + '</span></button>' +
            '<button type="button" class="menu-action" data-menu-open="experience"><span>' + esc(tr.openExperience) + '</span></button>' +
            '<button type="button" class="menu-action" data-menu-open="contact"><span>' + esc(tr.openContact) + '</span></button>' +
            '<div class="menu-divider"></div>' +
            '<button type="button" class="menu-action" data-cmd="quick-search"><span>' + esc(tr.quickSearchLabel) + '</span><span class="shortcut">/</span></button>' +
            '<button type="button" class="menu-action" data-cmd="print"><span>' + esc(tr.printResume) + '</span><span class="shortcut">Ctrl+P</span></button>' +
          '</div>' +
        '</div>' +
        '<div class="menu-item-wrap">' +
          '<button type="button" class="menu-trigger" data-menu-toggle="view">' + esc(tr.menuView) + '</button>' +
          '<div class="menu-dropdown">' +
            '<button type="button" class="menu-action" data-cmd="theme-platinum"><span>' + (state.theme === "platinum" ? "✓ " : "  ") + esc(tr.themePlatinum) + '</span></button>' +
            '<button type="button" class="menu-action" data-cmd="theme-aqua"><span>' + (state.theme === "aqua" ? "✓ " : "  ") + esc(tr.themeAqua) + '</span></button>' +
            '<div class="menu-divider"></div>' +
            '<button type="button" class="menu-action" data-cmd="toggle-scroll"><span>' + esc(state.viewMode === "scroll" ? tr.toggleDesktopView : tr.toggleScrollView) + '</span></button>' +
            '<button type="button" class="menu-action" data-cmd="reset-layout"><span>' + esc(tr.resetLayout) + '</span></button>' +
          '</div>' +
        '</div>' +
        '<div class="menu-item-wrap">' +
          '<button type="button" class="menu-trigger" data-menu-toggle="window">' + esc(tr.menuWindow) + '</button>' +
          '<div class="menu-dropdown">' +
            winMenuItems +
            '<div class="menu-divider"></div>' +
            '<button type="button" class="menu-action" data-cmd="open-all"><span>' + esc(tr.openAllWindows) + '</span></button>' +
            '<button type="button" class="menu-action" data-cmd="close-all"><span>' + esc(tr.closeAllWindows) + '</span></button>' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div class="menubar-right">' +
        '<button type="button" class="menubar-pill-btn" data-cmd="quick-search" title="' + esc(tr.quickSearchLabel) + ' (/)">&#128269; ' + esc(tr.quickSearchLabel) + '</button>' +
        '<button type="button" class="menubar-pill-btn ' + (state.viewMode === "scroll" ? "is-active" : "") + '" data-toggle-scroll="1">' +
          esc(state.viewMode === "scroll" ? tr.desktopViewBtn : tr.simpleViewBtn) +
        '</button>' +
        '<button type="button" class="menubar-pill-btn ' + (state.theme === "platinum" ? "is-active" : "") + '" data-cmd="theme-platinum">' + esc(tr.themeBtnShortOS9) + '</button>' +
        '<button type="button" class="menubar-pill-btn ' + (state.theme === "aqua" ? "is-active" : "") + '" data-cmd="theme-aqua">' + esc(tr.themeBtnShortOSX) + '</button>' +
        '<button type="button" class="menubar-pill-btn" data-toggle-lang="1">' + (state.lang === "tr" ? "TR / EN" : "EN / TR") + '</button>' +
        '<span class="menubar-clock" id="menubar-clock"></span>' +
      '</div>';

    updateClock();
  }

  function updateClock() {
    var el = document.getElementById("menubar-clock");
    if (!el) return;
    var now = new Date();
    var hh = String(now.getHours()).padStart(2, "0");
    var mm = String(now.getMinutes()).padStart(2, "0");
    el.textContent = hh + ":" + mm;
  }

  function renderIcons() {
    var tr = t();
    var container = document.getElementById("desktop-icons");
    var ids = ["overview", "projects", "about", "skills", "experience", "contact"];
    container.innerHTML = ids.map(function (id) {
      return (
        '<button type="button" class="desktop-icon ' + (state.selectedIconId === id ? "is-selected" : "") + '" data-icon-open="' + id + '">' +
          '<span class="desktop-icon-art">' + iconSvg(id, 40) + '</span>' +
          '<span class="desktop-icon-label">' + esc(tr.desktopIcons[id]) + '</span>' +
        '</button>'
      );
    }).join("");
  }

  function renderDock() {
    var tr = t();
    var dock = document.getElementById("aqua-dock");
    var ids = ["overview", "projects", "about", "skills", "experience", "contact"];
    dock.innerHTML = ids.map(function (id) {
      var isOpen = state.windows[id] && state.windows[id].open;
      return (
        '<button type="button" class="dock-item ' + (isOpen ? "is-open" : "") + '" data-dock-open="' + id + '" aria-label="' + esc(tr.desktopIcons[id]) + '">' +
          '<span class="dock-item-tooltip">' + esc(tr.desktopIcons[id]) + '</span>' +
          iconSvg(id, 34) +
          '<span class="dock-dot"></span>' +
        '</button>'
      );
    }).join("") +
    '<div class="dock-divider"></div>' +
    '<button type="button" class="dock-item" data-cmd="theme-platinum" aria-label="' + esc(tr.themePlatinum) + '">' +
      '<span class="dock-item-tooltip">' + esc(tr.themePlatinum) + '</span>' +
      '<span style="font-size:12px;font-weight:800;background:#ddd;color:#111;border:1px solid #111;padding:6px 5px;border-radius:4px;">OS 9</span>' +
    '</button>';
  }

  function renderPlatinumStrip() {
    var tr = t();
    var strip = document.getElementById("platinum-strip");
    strip.innerHTML =
      '<span style="font-weight:800;">OS 9</span>' +
      '<button type="button" class="mac-btn sm" data-cmd="theme-aqua">&#8644; ' + esc(tr.themeBtnShortOSX) + '</button>' +
      '<button type="button" class="mac-btn sm" data-toggle-lang="1">' + (state.lang === "tr" ? "EN" : "TR") + '</button>' +
      '<button type="button" class="mac-btn sm" data-toggle-scroll="1">' + esc(tr.simpleViewBtn) + '</button>';
  }

  function renderWindows() {
    var tr = t();
    var layer = document.getElementById("windows-layer");
    var ids = ["overview", "projects", "about", "skills", "experience", "contact"];
    var filteredCount = getFilteredProjects().length;

    layer.innerHTML = ids.map(function (id) {
      var w = state.windows[id];
      var classes = ["mac-window"];
      if (!w.open) classes.push("is-hidden");
      if (w.minimized) classes.push("is-minimized");
      if (w.collapsed) classes.push("is-collapsed");
      if (w.maximized) classes.push("is-maximized");
      if (state.activeWindowId === id) classes.push("is-active");

      var statusLeft = id === "projects"
        ? (filteredCount + " " + tr.itemsCountSuffix)
        : tr.statusReady;

      var controlsLeft = state.theme === "aqua"
        ? '<button type="button" class="win-btn" data-action="close" data-win-action="close" data-win-id="' + id + '" title="' + esc(tr.lightboxClose) + '">&times;</button>' +
          '<button type="button" class="win-btn" data-action="minimize" data-win-action="minimize" data-win-id="' + id + '" title="Minimize">&minus;</button>' +
          '<button type="button" class="win-btn" data-action="zoom" data-win-action="zoom" data-win-id="' + id + '" title="Zoom">+</button>'
        : '<button type="button" class="win-btn" data-action="close" data-win-action="close" data-win-id="' + id + '" title="' + esc(tr.lightboxClose) + '"></button>';

      var controlsRight =
        '<button type="button" class="win-btn" data-action="zoom" data-win-action="zoom" data-win-id="' + id + '" title="Zoom"></button>' +
        '<button type="button" class="win-btn" data-action="minimize" data-win-action="minimize" data-win-id="' + id + '" title="WindowShade"></button>';

      var resizeHandles =
        '<div class="win-resize-handle is-n" data-resize-win="' + id + '" data-resize-dir="n"></div>' +
        '<div class="win-resize-handle is-s" data-resize-win="' + id + '" data-resize-dir="s"></div>' +
        '<div class="win-resize-handle is-e" data-resize-win="' + id + '" data-resize-dir="e"></div>' +
        '<div class="win-resize-handle is-w" data-resize-win="' + id + '" data-resize-dir="w"></div>' +
        '<div class="win-resize-handle is-nw" data-resize-win="' + id + '" data-resize-dir="nw"></div>' +
        '<div class="win-resize-handle is-ne" data-resize-win="' + id + '" data-resize-dir="ne"></div>' +
        '<div class="win-resize-handle is-sw" data-resize-win="' + id + '" data-resize-dir="sw"></div>' +
        '<div class="win-resize-handle is-se" data-resize-win="' + id + '" data-resize-dir="se"></div>';

      return (
        '<section class="' + classes.join(" ") + '" id="win-' + id + '" data-window-id="' + id + '" ' +
          'style="left:' + w.x + 'px;top:' + w.y + 'px;width:' + w.w + 'px;height:' + w.h + 'px;z-index:' + w.z + ';">' +
          '<div class="win-titlebar" data-drag-win="' + id + '">' +
            '<div class="win-controls-left">' + controlsLeft + '</div>' +
            '<span class="win-title-text">' + esc(tr.windows[id]) + '</span>' +
            '<div class="win-controls-right">' + controlsRight + '</div>' +
          '</div>' +
          '<div class="win-body">' +
            (w.open ? getWindowBodyHtml(id) : "") +
          '</div>' +
          '<div class="win-statusbar">' +
            '<span>' + esc(statusLeft) + '</span>' +
            '<span>' + esc(tr.footerNote) + '</span>' +
          '</div>' +
          resizeHandles +
        '</section>'
      );
    }).join("");
  }

  function renderScrollView() {
    var tr = t();
    var container = document.getElementById("scroll-view");
    var sections = [
      { id: "overview", title: tr.windows.overview, html: renderHeroBannerHtml() },
      { id: "projects", title: tr.windows.projects, html: renderProjectsContent(true) },
      { id: "about", title: tr.windows.about, html: renderAboutContent() },
      { id: "skills", title: tr.windows.skills, html: renderSkillsContent() },
      { id: "experience", title: tr.windows.experience, html: renderExperienceContent() },
      { id: "contact", title: tr.windows.contact, html: renderContactContent() }
    ];

    var quickNav =
      '<div class="scroll-quick-nav no-print">' +
        sections.map(function (s) {
          return '<a class="mac-btn sm" href="#scroll-sec-' + s.id + '">' + esc(s.title) + '</a>';
        }).join("") +
        '<button type="button" class="mac-btn sm" data-cmd="print">&#128424; ' + esc(tr.printResume) + '</button>' +
      '</div>';

    container.innerHTML =
      quickNav +
      sections.map(function (s) {
        return (
          '<section id="scroll-sec-' + s.id + '" class="scroll-section-window">' +
            '<div class="win-titlebar">' +
              '<div class="win-controls-left">' +
                (state.theme === "aqua"
                  ? '<span class="win-btn" data-action="close"></span><span class="win-btn" data-action="minimize"></span><span class="win-btn" data-action="zoom"></span>'
                  : '<span class="win-btn"></span>') +
              '</div>' +
              '<span class="win-title-text">' + esc(s.title) + '</span>' +
              '<div class="win-controls-right"></div>' +
            '</div>' +
            '<div class="win-body">' + s.html + '</div>' +
          '</section>'
        );
      }).join("");
  }

  // =========================== LIGHTBOX & COMPARISON VIEWER ===========================
  function openLightbox(projectId, tab, mediaIdx) {
    var p = runtimeProjects.find(function (item) { return item.id === projectId; });
    if (!p) return;
    state.lightbox.open = true;
    state.lightbox.projectId = projectId;
    state.lightbox.mediaIndex = typeof mediaIdx === "number" ? mediaIdx : 0;
    state.lightbox.tab = (tab === "compare" && p.comparisons && p.comparisons.length) ? "compare" : "media";
    state.lightbox.zoom = 1;
    renderLightbox();
  }

  function closeLightbox() {
    var modal = document.getElementById("lightbox-modal");
    var vids = modal.querySelectorAll("video");
    vids.forEach(function (v) { v.pause(); });
    state.lightbox.open = false;
    modal.classList.remove("is-open");
    modal.innerHTML = "";
  }

  function renderLightbox() {
    var modal = document.getElementById("lightbox-modal");
    if (!state.lightbox.open) {
      modal.classList.remove("is-open");
      modal.innerHTML = "";
      return;
    }
    var p = runtimeProjects.find(function (item) { return item.id === state.lightbox.projectId; });
    if (!p) return;

    var tr = t();
    var m = p.media[state.lightbox.mediaIndex] || p.media[0];
    var hasCompare = Array.isArray(p.comparisons) && p.comparisons.length > 0;
    var isCompare = state.lightbox.tab === "compare" && hasCompare;

    var stageHtml = "";
    if (isCompare) {
      stageHtml =
        '<div class="compare-container">' +
          p.comparisons.map(function (cmp) {
            return (
              '<div class="compare-pair">' +
                '<h4 class="compare-pair-title">' + esc(loc(cmp.title)) + '</h4>' +
                '<div class="compare-grid">' +
                  '<div class="compare-side">' +
                    '<div class="compare-side-label">' + esc(loc(cmp.leftLabel)) + '</div>' +
                    '<img src="' + esc(cmp.leftSrc) + '" alt="' + esc(loc(cmp.leftLabel)) + '" data-jump-src="' + esc(cmp.leftSrc) + '" />' +
                  '</div>' +
                  '<div class="compare-side">' +
                    '<div class="compare-side-label">' + esc(loc(cmp.rightLabel)) + '</div>' +
                    '<img src="' + esc(cmp.rightSrc) + '" alt="' + esc(loc(cmp.rightLabel)) + '" data-jump-src="' + esc(cmp.rightSrc) + '" />' +
                  '</div>' +
                '</div>' +
              '</div>'
            );
          }).join("") +
        '</div>';
    } else {
      var zoomStyle = state.lightbox.zoom > 1 ? ' style="width:' + (state.lightbox.zoom * 100) + '%;height:auto;"' : '';
      var mediaEl = m.type === "video"
        ? '<video controls playsinline preload="metadata" poster="' + esc(m.poster || p.cover) + '"><source src="' + esc(m.src) + '" type="video/mp4" /></video>'
        : '<img src="' + esc(m.src) + '" alt="' + esc(loc(m.label)) + '"' + zoomStyle + ' data-toggle-zoom="1" />';

      var navBtns = p.media.length > 1
        ? '<button type="button" class="lightbox-nav-btn prev" data-lb-nav="-1" aria-label="' + esc(tr.lightboxPrev) + '">&#8249;</button>' +
          '<button type="button" class="lightbox-nav-btn next" data-lb-nav="1" aria-label="' + esc(tr.lightboxNext) + '">&#8250;</button>'
        : "";

      var filmstrip = p.media.length > 1
        ? '<div class="lightbox-filmstrip">' +
            p.media.map(function (item, idx) {
              var thumbSrc = item.type === "video" ? (item.poster || p.cover) : item.src;
              return (
                '<button type="button" class="film-thumb ' + (idx === state.lightbox.mediaIndex ? "is-active" : "") + '" data-lb-idx="' + idx + '" title="' + esc(loc(item.label)) + '">' +
                  '<img src="' + esc(thumbSrc) + '" alt="' + esc(loc(item.label)) + '" loading="lazy" />' +
                  (item.type === "video" ? '<span class="film-video-pill">&#9654; MP4</span>' : '') +
                '</button>'
              );
            }).join("") +
          '</div>'
        : "";

      stageHtml =
        '<div class="lightbox-stage ' + (state.lightbox.zoom > 1 ? "is-zoomed" : "") + '">' +
          navBtns +
          mediaEl +
        '</div>' +
        '<div class="lightbox-meta-bar">' +
          '<span><strong>' + (state.lightbox.mediaIndex + 1) + ' / ' + p.media.length + '</strong> — ' + esc(loc(m.label)) + '</span>' +
          '<span style="opacity:0.75;">' + esc(tr.lightboxKeyboardHint) + '</span>' +
        '</div>' +
        filmstrip;
    }

    var zoomControls = (!isCompare && m.type === "image")
      ? '<div style="display:flex;gap:4px;align-items:center;">' +
          '<span style="font-size:11px;font-weight:700;margin-right:4px;">' + esc(tr.lightboxZoomLabel) + ':</span>' +
          '<button type="button" class="mac-btn sm ' + (state.lightbox.zoom === 1 ? "is-selected" : "") + '" data-lb-zoom="1">' + esc(tr.zoomReset) + '</button>' +
          '<button type="button" class="mac-btn sm ' + (state.lightbox.zoom === 1.5 ? "is-selected" : "") + '" data-lb-zoom="1.5">150%</button>' +
          '<button type="button" class="mac-btn sm ' + (state.lightbox.zoom === 2 ? "is-selected" : "") + '" data-lb-zoom="2">200%</button>' +
        '</div>'
      : '<div></div>';

    modal.classList.add("is-open");
    modal.innerHTML =
      '<div class="mac-window is-active lightbox-window" style="position:relative;left:auto;top:auto;">' +
        '<div class="win-titlebar">' +
          '<div class="win-controls-left">' +
            '<button type="button" class="win-btn" data-action="close" data-lb-close="1" title="' + esc(tr.lightboxClose) + '">&times;</button>' +
          '</div>' +
          '<span class="win-title-text" id="lightbox-title">' + esc(loc(p.title)) + '</span>' +
          '<div class="win-controls-right"></div>' +
        '</div>' +
        '<div class="lightbox-toolbar">' +
          '<div class="lightbox-tabs">' +
            '<button type="button" class="mac-btn sm ' + (!isCompare ? "is-selected" : "") + '" data-lb-tab="media">' + esc(tr.lightboxMediaTab) + '</button>' +
            (hasCompare ? '<button type="button" class="mac-btn sm ' + (isCompare ? "is-selected" : "") + '" data-lb-tab="compare">' + esc(tr.lightboxCompareTab) + '</button>' : '') +
          '</div>' +
          zoomControls +
          '<button type="button" class="mac-btn sm" data-lb-close="1">' + esc(tr.lightboxClose) + ' (Esc)</button>' +
        '</div>' +
        stageHtml +
      '</div>';
  }

  // =========================== QUICK SEARCH & ABOUT THIS MAC ===========================
  function renderQuickSearch() {
    var modal = document.getElementById("search-modal");
    if (!state.quickSearchOpen) {
      modal.classList.remove("is-open");
      modal.innerHTML = "";
      return;
    }
    var tr = t();
    var q = cleanStr(state.quickSearchText).toLowerCase();
    var results = runtimeProjects.filter(function (p) {
      if (!q) return p.featured;
      var hay = [loc(p.title), loc(p.subtitle), p.title.tr, p.title.en, p.tools.join(" "), p.category].join(" ").toLowerCase();
      return hay.indexOf(q) !== -1;
    }).slice(0, 10);

    modal.classList.add("is-open");
    modal.innerHTML =
      '<div class="mac-window is-active search-window" style="position:relative;left:auto;top:auto;">' +
        '<div class="win-titlebar">' +
          '<div class="win-controls-left"><button type="button" class="win-btn" data-action="close" data-close-search="1">&times;</button></div>' +
          '<span class="win-title-text" id="search-modal-title">' + esc(tr.quickSearchLabel) + '</span>' +
          '<div class="win-controls-right"></div>' +
        '</div>' +
        '<div class="win-body pad-box">' +
          '<input id="quick-search-input" class="finder-input" style="width:100%;padding:7px 10px;" type="search" value="' + esc(state.quickSearchText) + '" placeholder="' + esc(tr.quickSearchPlaceholder) + '" />' +
          '<div class="search-results-list">' +
            (results.length
              ? results.map(function (p) {
                  var catObj = runtimeCategories.find(function (c) { return c.id === p.category; });
                  return (
                    '<button type="button" class="search-result-btn" data-jump-project="' + esc(p.id) + '">' +
                      '<span><strong>' + esc(loc(p.title)) + '</strong><br><small style="color:#555;">' + esc(loc(p.subtitle)) + '</small></span>' +
                      '<span class="tool-chip">' + esc(catObj ? loc(catObj.shortName) : p.category) + '</span>' +
                    '</button>'
                  );
                }).join("")
              : '<p style="padding:10px 2px;">' + esc(tr.noSearchResults) + '</p>') +
          '</div>' +
        '</div>' +
      '</div>';

    var inp = document.getElementById("quick-search-input");
    if (inp) {
      inp.focus();
      inp.setSelectionRange(inp.value.length, inp.value.length);
    }
  }

  function renderAboutMac() {
    var modal = document.getElementById("about-mac-modal");
    if (!state.aboutMacOpen) {
      modal.classList.remove("is-open");
      modal.innerHTML = "";
      return;
    }
    var tr = t();
    var stats = getPortfolioStats();
    var scopeVal = state.lang === "tr"
      ? (stats.categoryCount + " Kategori · " + stats.projectCount + " Çalışma · " + stats.imageCount + " Görsel · " + stats.videoCount + " Video")
      : (stats.categoryCount + " Categories · " + stats.projectCount + " Entries · " + stats.imageCount + " Images · " + stats.videoCount + " Videos");
    var specs = tr.aboutMacSpecs.map(function (sp, idx) {
      return idx === 2 ? { k: sp.k, v: scopeVal } : sp;
    });
    modal.classList.add("is-open");
    modal.innerHTML =
      '<div class="mac-window is-active about-mac-window" style="position:relative;left:auto;top:auto;">' +
        '<div class="win-titlebar">' +
          '<div class="win-controls-left"><button type="button" class="win-btn" data-action="close" data-close-about-mac="1">&times;</button></div>' +
          '<span class="win-title-text" id="about-mac-title">' + esc(tr.aboutMacTitle) + '</span>' +
          '<div class="win-controls-right"></div>' +
        '</div>' +
        '<div class="win-body pad-box" style="text-align:center;">' +
          '<div style="margin-bottom:8px;">' + iconSvg("overview", 54) + '</div>' +
          '<h3 style="margin:0 0 6px;">Samet Erkmen — CAD/CAM Portfolio</h3>' +
          '<p style="margin:0 0 12px;font-size:12px;color:#444;">' + esc(tr.aboutMacDesc) + '</p>' +
          '<div class="panel-card" style="text-align:left;margin-bottom:12px;">' +
            specs.map(function (sp) {
              return '<div style="display:flex;justify-content:space-between;gap:10px;padding:3px 0;font-size:12px;"><strong>' + esc(sp.k) + '</strong><span>' + esc(sp.v) + '</span></div>';
            }).join("") +
          '</div>' +
          '<button type="button" class="mac-btn is-primary" data-close-about-mac="1">OK</button>' +
        '</div>' +
      '</div>';
  }

  // =========================== DEEP LINK HASH ROUTING ===========================
  function handleHashRoute() {
    var h = (window.location.hash || "").replace(/^#/, "").trim();
    if (!h) return;
    if (h === "scroll") {
      setViewMode("scroll");
      return;
    }
    if (h === "desktop") {
      setViewMode("desktop");
      return;
    }
    if (h.indexOf("projects/") === 0) {
      var cat = h.slice("projects/".length);
      var validCat = cat === "all" || runtimeCategories.some(function (c) { return c.id === cat; });
      openWindow("projects", { category: validCat ? cat : "all" });
      return;
    }
    if (h.indexOf("project/") === 0) {
      var pid = h.slice("project/".length);
      var validProj = runtimeProjects.find(function (p) { return p.id === pid; });
      openWindow("projects");
      if (validProj) openLightbox(validProj.id, "media", 0);
      return;
    }
    if (Object.prototype.hasOwnProperty.call(state.windows, h)) {
      openWindow(h);
    }
  }

  // =========================== RENDER PIPELINE ===========================
  function renderChrome() {
    renderMenuBar();
    renderDock();
    renderPlatinumStrip();
  }

  function isMobileLayout() {
    return window.innerWidth <= 780;
  }

  function renderAll() {
    renderChrome();
    renderIcons();
    renderWindows();
    if (state.viewMode === "scroll" || isMobileLayout()) {
      renderScrollView();
    }
    if (state.lightbox.open) renderLightbox();
    if (state.quickSearchOpen) renderQuickSearch();
    if (state.aboutMacOpen) renderAboutMac();
  }

  // =========================== GLOBAL EVENT HANDLERS ===========================
  var dragState = null;
  var resizeState = null;
  var moveRafId = null;
  var pendingPointerX = 0;
  var pendingPointerY = 0;
  var hasPendingPointer = false;
  var MIN_WIN_W = 340;
  var MIN_WIN_H = 220;
  var MENUBAR_H = 26;

  function clampVal(v, minV, maxV) {
    return Math.min(maxV, Math.max(minV, v));
  }

  function cursorForDir(dir) {
    if (dir === "n" || dir === "s") return "ns-resize";
    if (dir === "e" || dir === "w") return "ew-resize";
    if (dir === "nw" || dir === "se") return "nwse-resize";
    return "nesw-resize";
  }

  function clampDesktopWindows() {
    var vw = window.innerWidth;
    var vh = window.innerHeight;
    Object.keys(state.windows).forEach(function (id) {
      var w = state.windows[id];
      var maxW = Math.max(MIN_WIN_W, vw - 16);
      var maxH = Math.max(MIN_WIN_H, vh - MENUBAR_H - 16);
      w.w = Math.round(clampVal(w.w, MIN_WIN_W, maxW));
      w.h = Math.round(clampVal(w.h, MIN_WIN_H, maxH));
      w.x = Math.round(clampVal(w.x, -w.w + 100, Math.max(8, vw - 100)));
      w.y = Math.round(clampVal(w.y, 4, Math.max(4, vh - MENUBAR_H - 40)));
      var el = document.getElementById("win-" + id);
      if (el && !w.maximized) {
        el.style.left = w.x + "px";
        el.style.top = w.y + "px";
        el.style.width = w.w + "px";
        el.style.height = w.h + "px";
      }
    });
  }

  function applyPointerMove(clientX, clientY) {
    if (resizeState && resizeState.el) {
      var dxR = clientX - resizeState.startX;
      var dyR = clientY - resizeState.startY;
      var dir = resizeState.dir;
      var maxW = Math.max(MIN_WIN_W, window.innerWidth - 16);
      var maxH = Math.max(MIN_WIN_H, window.innerHeight - MENUBAR_H - 16);
      var nxR = resizeState.origX;
      var nyR = resizeState.origY;
      var nw = resizeState.origW;
      var nh = resizeState.origH;

      if (dir.indexOf("e") !== -1) {
        var availE = Math.min(maxW, window.innerWidth - resizeState.origX - 8);
        nw = Math.round(clampVal(resizeState.origW + dxR, MIN_WIN_W, Math.max(MIN_WIN_W, availE)));
      }
      if (dir.indexOf("s") !== -1) {
        var availS = Math.min(maxH, window.innerHeight - MENUBAR_H - resizeState.origY - 8);
        nh = Math.round(clampVal(resizeState.origH + dyR, MIN_WIN_H, Math.max(MIN_WIN_H, availS)));
      }
      if (dir.indexOf("w") !== -1) {
        var rightEdge = resizeState.origX + resizeState.origW;
        var maxLeftW = Math.min(maxW, rightEdge - 8);
        nw = Math.round(clampVal(resizeState.origW - dxR, MIN_WIN_W, Math.max(MIN_WIN_W, maxLeftW)));
        nxR = Math.round(rightEdge - nw);
      }
      if (dir.indexOf("n") !== -1) {
        var bottomEdge = resizeState.origY + resizeState.origH;
        var maxTopH = Math.min(maxH, bottomEdge - 4);
        nh = Math.round(clampVal(resizeState.origH - dyR, MIN_WIN_H, Math.max(MIN_WIN_H, maxTopH)));
        nyR = Math.round(bottomEdge - nh);
      }

      var winObj = state.windows[resizeState.id];
      winObj.x = nxR;
      winObj.y = nyR;
      winObj.w = nw;
      winObj.h = nh;
      resizeState.el.style.left = nxR + "px";
      resizeState.el.style.top = nyR + "px";
      resizeState.el.style.width = nw + "px";
      resizeState.el.style.height = nh + "px";
      return;
    }

    if (!dragState || !dragState.el) return;
    var dx = clientX - dragState.startX;
    var dy = clientY - dragState.startY;
    var maxX = Math.max(20, window.innerWidth - 100);
    var maxY = Math.max(20, window.innerHeight - 60);
    var nx = Math.round(Math.min(maxX, Math.max(-dragState.el.offsetWidth + 100, dragState.origX + dx)));
    var ny = Math.round(Math.min(maxY, Math.max(4, dragState.origY + dy)));
    state.windows[dragState.id].x = nx;
    state.windows[dragState.id].y = ny;
    dragState.el.style.left = nx + "px";
    dragState.el.style.top = ny + "px";
  }

  function flushPointerMove() {
    moveRafId = null;
    if (!hasPendingPointer) return;
    hasPendingPointer = false;
    applyPointerMove(pendingPointerX, pendingPointerY);
  }

  document.addEventListener("pointerdown", function (e) {
    var winEl = e.target.closest(".mac-window[data-window-id]");
    if (winEl) {
      var wid = winEl.getAttribute("data-window-id");
      if (state.activeWindowId !== wid) {
        focusWindow(wid);
      }
    }

    var resizeEl = e.target.closest("[data-resize-win]");
    if (resizeEl) {
      var rid = resizeEl.getAttribute("data-resize-win");
      var dir = resizeEl.getAttribute("data-resize-dir");
      var rw = state.windows[rid];
      if (!rw || rw.maximized || rw.collapsed) return;
      e.preventDefault();
      resizeState = {
        id: rid,
        dir: dir,
        startX: e.clientX,
        startY: e.clientY,
        origX: rw.x,
        origY: rw.y,
        origW: rw.w,
        origH: rw.h,
        el: document.getElementById("win-" + rid)
      };
      document.body.classList.add("is-resizing");
      document.body.style.cursor = cursorForDir(dir);
      return;
    }

    var titlebar = e.target.closest("[data-drag-win]");
    if (titlebar && !e.target.closest("button")) {
      var dragId = titlebar.getAttribute("data-drag-win");
      var w = state.windows[dragId];
      if (!w || w.maximized) return;
      dragState = {
        id: dragId,
        startX: e.clientX,
        startY: e.clientY,
        origX: w.x,
        origY: w.y,
        el: document.getElementById("win-" + dragId)
      };
      document.body.classList.add("is-dragging");
    }
  });

  document.addEventListener("pointermove", function (e) {
    if (!resizeState && !dragState) return;
    pendingPointerX = e.clientX;
    pendingPointerY = e.clientY;
    hasPendingPointer = true;
    if (moveRafId === null) {
      moveRafId = window.requestAnimationFrame(flushPointerMove);
    }
  });

  function stopPointerOps(e) {
    if (moveRafId !== null) {
      window.cancelAnimationFrame(moveRafId);
      moveRafId = null;
    }
    if ((resizeState || dragState) && (hasPendingPointer || (e && typeof e.clientX === "number"))) {
      var fx = (e && typeof e.clientX === "number" && (e.clientX !== 0 || e.clientY !== 0)) ? e.clientX : pendingPointerX;
      var fy = (e && typeof e.clientY === "number" && (e.clientX !== 0 || e.clientY !== 0)) ? e.clientY : pendingPointerY;
      if (hasPendingPointer || (e && e.type === "pointerup" && (fx !== 0 || fy !== 0))) {
        applyPointerMove(fx, fy);
      }
      hasPendingPointer = false;
    }
    if (dragState) {
      dragState = null;
      document.body.classList.remove("is-dragging");
    }
    if (resizeState) {
      resizeState = null;
      document.body.classList.remove("is-resizing");
      document.body.style.cursor = "";
    }
  }

  document.addEventListener("pointerup", stopPointerOps);
  document.addEventListener("pointercancel", stopPointerOps);

  document.addEventListener("dblclick", function (e) {
    var titlebar = e.target.closest("[data-drag-win]");
    if (titlebar && !e.target.closest("button")) {
      var id = titlebar.getAttribute("data-drag-win");
      if (state.theme === "platinum") {
        minimizeOrCollapseWindow(id);
      } else {
        toggleMaximizeWindow(id);
      }
    }
  });

  document.addEventListener("click", function (e) {
    // Menu dropdown toggle
    var menuTrig = e.target.closest("[data-menu-toggle]");
    if (menuTrig) {
      var wrap = menuTrig.closest(".menu-item-wrap");
      var wasOpen = wrap.classList.contains("is-open");
      document.querySelectorAll(".menu-item-wrap.is-open").forEach(function (el) { el.classList.remove("is-open"); });
      if (!wasOpen) wrap.classList.add("is-open");
      return;
    }

    if (!e.target.closest(".menu-item-wrap")) {
      document.querySelectorAll(".menu-item-wrap.is-open").forEach(function (el) { el.classList.remove("is-open"); });
    }

    var menuOpen = e.target.closest("[data-menu-open]");
    if (menuOpen) {
      openWindow(menuOpen.getAttribute("data-menu-open"));
      return;
    }

    var cmdEl = e.target.closest("[data-cmd]");
    if (cmdEl) {
      var cmd = cmdEl.getAttribute("data-cmd");
      if (cmd === "theme-platinum") setTheme("platinum");
      else if (cmd === "theme-aqua") setTheme("aqua");
      else if (cmd === "toggle-scroll") setViewMode(state.viewMode === "scroll" ? "desktop" : "scroll");
      else if (cmd === "reset-layout") resetLayout();
      else if (cmd === "open-all") {
        Object.keys(state.windows).forEach(function (k) {
          state.windows[k].open = true;
          state.windows[k].minimized = false;
          state.windows[k].collapsed = false;
        });
        renderWindows(); renderDock(); renderMenuBar();
      } else if (cmd === "close-all") {
        Object.keys(state.windows).forEach(function (k) { state.windows[k].open = false; });
        state.activeWindowId = null;
        renderWindows(); renderDock(); renderMenuBar();
      } else if (cmd === "quick-search") {
        state.quickSearchOpen = true;
        renderQuickSearch();
      } else if (cmd === "about-mac") {
        state.aboutMacOpen = true;
        renderAboutMac();
      } else if (cmd === "print") {
        window.print();
      }
      return;
    }

    if (e.target.closest("[data-toggle-lang]")) {
      setLang(state.lang === "tr" ? "en" : "tr");
      return;
    }

    if (e.target.closest("[data-toggle-scroll]")) {
      setViewMode(state.viewMode === "scroll" ? "desktop" : "scroll");
      return;
    }

    var iconBtn = e.target.closest("[data-icon-open]");
    if (iconBtn) {
      openWindow(iconBtn.getAttribute("data-icon-open"));
      return;
    }

    var dockBtn = e.target.closest("[data-dock-open]");
    if (dockBtn) {
      openWindow(dockBtn.getAttribute("data-dock-open"));
      return;
    }

    var openWinBtn = e.target.closest("[data-open-win]");
    if (openWinBtn) {
      openWindow(openWinBtn.getAttribute("data-open-win"));
      return;
    }

    var winActionBtn = e.target.closest("[data-win-action]");
    if (winActionBtn) {
      var act = winActionBtn.getAttribute("data-win-action");
      var wid = winActionBtn.getAttribute("data-win-id");
      if (act === "close") closeWindow(wid);
      else if (act === "minimize") minimizeOrCollapseWindow(wid);
      else if (act === "zoom") toggleMaximizeWindow(wid);
      return;
    }

    var catBtn = e.target.closest("[data-cat]");
    if (catBtn) {
      state.activeCategory = catBtn.getAttribute("data-cat");
      if (state.viewMode === "scroll") renderScrollView();
      else renderWindows();
      return;
    }

    var filterBtn = e.target.closest("[data-filter]");
    if (filterBtn) {
      state.activeFilter = filterBtn.getAttribute("data-filter");
      if (state.viewMode === "scroll") renderScrollView();
      else renderWindows();
      return;
    }

    var layoutBtn = e.target.closest("[data-layout]");
    if (layoutBtn) {
      state.projectsLayout = layoutBtn.getAttribute("data-layout");
      if (state.viewMode === "scroll") renderScrollView();
      else renderWindows();
      return;
    }

    var openProjEl = e.target.closest("[data-open-project]");
    if (openProjEl) {
      openLightbox(openProjEl.getAttribute("data-open-project"), openProjEl.getAttribute("data-open-tab") || "media", 0);
      return;
    }

    var copyEmailBtn = e.target.closest("[data-copy-email]");
    if (copyEmailBtn) {
      var resolvedEmail = getResolvedEmail();
      if (resolvedEmail && navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(resolvedEmail);
      }
      copyEmailBtn.textContent = t().copiedNotice;
      setTimeout(function () { copyEmailBtn.textContent = t().copyEmailBtn; }, 1600);
      return;
    }

    var copyCatBtn = e.target.closest("[data-copy-cat-link]");
    if (copyCatBtn) {
      var catId = copyCatBtn.getAttribute("data-copy-cat-link");
      var url = window.location.href.split("#")[0] + "#projects/" + catId;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url);
      }
      copyCatBtn.textContent = t().copiedNotice;
      setTimeout(function () { copyCatBtn.textContent = t().copyCategoryLink; }, 1600);
      return;
    }

    // Lightbox controls
    if (e.target.closest("[data-lb-close]") || e.target.id === "lightbox-modal") {
      closeLightbox();
      return;
    }
    var lbTab = e.target.closest("[data-lb-tab]");
    if (lbTab) {
      state.lightbox.tab = lbTab.getAttribute("data-lb-tab");
      renderLightbox();
      return;
    }
    var lbNav = e.target.closest("[data-lb-nav]");
    if (lbNav) {
      var p = runtimeProjects.find(function (item) { return item.id === state.lightbox.projectId; });
      if (p) {
        var delta = parseInt(lbNav.getAttribute("data-lb-nav"), 10);
        state.lightbox.mediaIndex = (state.lightbox.mediaIndex + delta + p.media.length) % p.media.length;
        state.lightbox.zoom = 1;
        renderLightbox();
      }
      return;
    }
    var lbIdx = e.target.closest("[data-lb-idx]");
    if (lbIdx) {
      state.lightbox.mediaIndex = parseInt(lbIdx.getAttribute("data-lb-idx"), 10);
      state.lightbox.zoom = 1;
      renderLightbox();
      return;
    }
    var lbZoom = e.target.closest("[data-lb-zoom]");
    if (lbZoom) {
      state.lightbox.zoom = parseFloat(lbZoom.getAttribute("data-lb-zoom"));
      renderLightbox();
      return;
    }
    if (e.target.closest("[data-toggle-zoom]")) {
      state.lightbox.zoom = state.lightbox.zoom === 1 ? 1.5 : 1;
      renderLightbox();
      return;
    }
    var jumpSrc = e.target.closest("[data-jump-src]");
    if (jumpSrc) {
      var src = jumpSrc.getAttribute("data-jump-src");
      var proj = runtimeProjects.find(function (item) { return item.id === state.lightbox.projectId; });
      if (proj) {
        var idx = proj.media.findIndex(function (m) { return m.src === src; });
        if (idx !== -1) {
          state.lightbox.tab = "media";
          state.lightbox.mediaIndex = idx;
          state.lightbox.zoom = 1;
          renderLightbox();
        }
      }
      return;
    }

    // Search & About modals
    if (e.target.closest("[data-close-search]") || e.target.id === "search-modal") {
      state.quickSearchOpen = false;
      renderQuickSearch();
      return;
    }
    var jumpProj = e.target.closest("[data-jump-project]");
    if (jumpProj) {
      var jid = jumpProj.getAttribute("data-jump-project");
      state.quickSearchOpen = false;
      renderQuickSearch();
      openWindow("projects");
      openLightbox(jid, "media", 0);
      return;
    }
    if (e.target.closest("[data-close-about-mac]") || e.target.id === "about-mac-modal") {
      state.aboutMacOpen = false;
      renderAboutMac();
    }
  });

  document.addEventListener("input", function (e) {
    if (e.target.matches("[data-project-search]")) {
      state.searchQuery = e.target.value;
      var cursorPos = e.target.selectionStart;
      if (state.viewMode === "scroll") renderScrollView();
      else renderWindows();
      var reInput = document.querySelector("[data-project-search]");
      if (reInput) {
        reInput.focus();
        reInput.setSelectionRange(cursorPos, cursorPos);
      }
      return;
    }
    if (e.target.id === "quick-search-input") {
      state.quickSearchText = e.target.value;
      renderQuickSearch();
    }
  });

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") {
      if (state.lightbox.open) { closeLightbox(); return; }
      if (state.quickSearchOpen) { state.quickSearchOpen = false; renderQuickSearch(); return; }
      if (state.aboutMacOpen) { state.aboutMacOpen = false; renderAboutMac(); return; }
    }
    if (state.lightbox.open && state.lightbox.tab === "media") {
      var p = runtimeProjects.find(function (item) { return item.id === state.lightbox.projectId; });
      if (p && p.media.length > 1) {
        if (e.key === "ArrowRight") {
          state.lightbox.mediaIndex = (state.lightbox.mediaIndex + 1) % p.media.length;
          state.lightbox.zoom = 1;
          renderLightbox();
          return;
        }
        if (e.key === "ArrowLeft") {
          state.lightbox.mediaIndex = (state.lightbox.mediaIndex - 1 + p.media.length) % p.media.length;
          state.lightbox.zoom = 1;
          renderLightbox();
          return;
        }
      }
    }
    var activeTag = document.activeElement ? document.activeElement.tagName : "";
    if (activeTag !== "INPUT" && activeTag !== "TEXTAREA") {
      if (e.key === "/" || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k")) {
        e.preventDefault();
        state.quickSearchOpen = true;
        renderQuickSearch();
      }
    }
  });

  window.addEventListener("hashchange", handleHashRoute);
  window.addEventListener("resize", function () {
    if (isMobileLayout()) {
      if (!document.getElementById("scroll-view").hasChildNodes()) {
        renderScrollView();
      }
    } else {
      clampDesktopWindows();
    }
  });

  window.SAMET_PORTFOLIO_API = {
    refreshCatalog: function () {
      rebuildCatalog();
      renderAll();
    },
    getStats: getPortfolioStats,
    isSafeExternalUrl: isSafeExternalUrl,
    isSafeLocalAsset: isSafeLocalAsset,
    resolvePrivateAssetPath: resolvePrivateAssetPath,
    isSafeEmail: isSafeEmail,
    isSafePhone: isSafePhone
  };

  // =========================== BOOTSTRAP ===========================
  document.documentElement.setAttribute("data-theme", state.theme);
  document.documentElement.setAttribute("lang", state.lang);
  document.body.classList.toggle("scroll-mode", state.viewMode === "scroll");
  document.title = t().siteTitle;
  renderAll();
  handleHashRoute();
  setInterval(updateClock, 30000);
})();
