/* Ahlam Alqamar: interactions and motion.
   Header, drawer, search overlay, the olive slider, quick view, the gallery
   preview (lightbox), the product gallery and the collection filter on the
   products page. Motion (2026-12 redesign): headlines that arrive word by
   word, scroll reveals, a paragraph whose words darken as it crosses the
   screen, the steps' progress line, photo parallax, and the product photo
   that travels from a card to its page. No libraries, no cart or store code. */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const rtl = document.documentElement.dir === "rtl";
  const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const data = window.AHLAM || { products: {}, strings: {} };
  const S = data.strings;

  // The page stays locked while the drawer, the search or any modal is open.
  // iOS Safari ignores overflow: hidden on the body, so the page is pinned in
  // place (position: fixed at its scroll offset) and put back on close.
  let lockedY = null;
  // a cut-out's background tone (from build.py), filling the frame around it
  const edge = (im) => (im.cutout && im.edge ? ` style="--edge:${im.edge}"` : "");

  const lock = () => {
    const open = Boolean($(".modal.is-open, .drawer.is-open, .search-overlay.is-open"));
    const b = document.body.style;
    if (open && lockedY === null) {
      lockedY = window.scrollY;
      Object.assign(b, { position: "fixed", top: `-${lockedY}px`, left: "0", right: "0", overflow: "hidden" });
    } else if (!open && lockedY !== null) {
      Object.assign(b, { position: "", top: "", left: "", right: "", overflow: "" });
      const html = document.documentElement.style;
      html.scrollBehavior = "auto";          // jump back, do not smooth-scroll
      window.scrollTo(0, lockedY);
      html.scrollBehavior = "";
      lockedY = null;
    }
  };

  /* ---------- Header: glass once the page scrolls ---------- */
  const header = $(".site-header");
  const onScroll = () => { if (lockedY === null) header?.classList.toggle("is-scrolled", window.scrollY > 20); };
  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });

  /* ---------- Drawer ---------- */
  const drawer = $(".drawer");
  const toggle = $(".menu-toggle");
  const setDrawer = (open) => {
    if (!drawer) return;
    drawer.classList.toggle("is-open", open);
    drawer.setAttribute("aria-hidden", String(!open));
    drawer.inert = !open;
    toggle?.setAttribute("aria-expanded", String(open));
    lock();
    if (open) setTimeout(() => $(".drawer-close", drawer)?.focus(), 80);
    else toggle?.focus();
  };
  if (drawer) drawer.inert = true;
  toggle?.addEventListener("click", () => setDrawer(true));
  drawer?.addEventListener("click", (e) => {
    if (e.target === drawer || e.target.closest(".drawer-close") || e.target.closest("a")) setDrawer(false);
  });

  /* ---------- Modals ----------
     They stack (the gallery opens over quick view): each remembers the
     element that opened it. */
  const setModal = (modal, open) => {
    if (open) modal._returnFocus = document.activeElement;
    modal.classList.toggle("is-open", open);
    modal.setAttribute("aria-hidden", String(!open));
    lock();
    if (open) setTimeout(() => $(".modal-close", modal)?.focus(), 60);
    else modal._returnFocus?.focus?.();
  };
  $$(".modal").forEach((modal) => modal.addEventListener("click", (e) => {
    if (e.target === modal || e.target.matches("[data-lb-stage], .lb-panel") || e.target.closest(".modal-close")) setModal(modal, false);
  }));

  /* ---------- Search overlay (Arabic-aware matching) ---------- */
  const search = $(".search-overlay");
  const setSearch = (open) => {
    if (!search) return;
    if (open) search._returnFocus = document.activeElement;
    search.classList.toggle("is-open", open);
    search.setAttribute("aria-hidden", String(!open));
    search.inert = !open;
    lock();
    if (open) setTimeout(() => $("#search-input", search)?.focus(), 60);
    else search._returnFocus?.focus?.();
  };
  if (search) {
    search.inert = true;
    const input = $("#search-input", search);
    const results = $("[data-search-results]", search);
    // hamza forms, alef maqsura and taa marbuta match their plain letters;
    // diacritics and tatweel are ignored
    const norm = (s) => String(s || "").toLowerCase().normalize("NFKD")
      .replace(/[ً-ٰٟـ]/g, "")
      .replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/ؤ/g, "و").replace(/ئ/g, "ي");
    const index = Object.entries(data.products).map(([slug, p]) => ({
      slug, p, text: norm([p.name, p.collection, slug.replace(/-/g, " "), ...p.fields.map((f) => f[1])].join(" ")),
    }));
    const render = () => {
      const raw = input.value.trim();
      const q = norm(raw);
      if (!q) { results.innerHTML = ""; return; }
      const words = q.split(/\s+/);
      const hits = index.filter((it) => words.every((w) => it.text.includes(w))).slice(0, 12);
      if (!hits.length) { results.innerHTML = `<p class="search-empty">${esc(S.search_empty)} «${esc(raw)}»</p>`; return; }
      results.innerHTML = `<p class="search-label">${esc(S.search_results)} (${hits.length})</p><div class="search-grid">` +
        hits.map(({ p }) => `<a class="search-item" href="${p.url}">
          <span class="search-thumb"><img src="${p.thumb}" alt="" width="64" height="64" loading="lazy" class="${p.images[0].cutout ? "is-cutout" : "is-photo"}"${edge(p.images[0])}></span>
          <span><strong>${esc(p.name)}</strong><small>${esc(p.collection)}</small></span>
        </a>`).join("") + "</div>";
    };
    input.addEventListener("input", render);
    $$("[data-search-open]").forEach((b) => b.addEventListener("click", () => setSearch(true)));
    $("[data-search-close]", search).addEventListener("click", () => setSearch(false));
    search.addEventListener("click", (e) => { if (e.target === search) setSearch(false); });
    $$("[data-search-term]", search).forEach((b) => b.addEventListener("click", () => {
      input.value = b.dataset.searchTerm; render(); input.focus();
    }));
    document.addEventListener("keydown", (e) => {
      if (e.key === "/" && !search.classList.contains("is-open") && !$(".modal.is-open") &&
          !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) {
        e.preventDefault(); setSearch(true);
      }
    });
  }

  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    // close only the top-most layer (the gallery before quick view)
    const top = $(".lightbox.is-open") || $(".modal.is-open");
    if (top) { setModal(top, false); return; }
    if (search?.classList.contains("is-open")) { setSearch(false); return; }
    if (drawer?.classList.contains("is-open")) setDrawer(false);
  });

  /* ---------- Gallery preview (full-size photos, product page + quick view) ---------- */
  const lb = $('[data-modal="lightbox"]');
  let lbItems = [];
  let lbCur = 0;
  const lbShow = (i) => {
    if (!lb || !lbItems.length) return;
    lbCur = (i + lbItems.length) % lbItems.length;
    const it = lbItems[lbCur];
    $("[data-lb-frame]", lb).innerHTML = `<img src="${it.src}" srcset="${it.srcset}" sizes="100vw" alt="${esc(it.alt)}" class="${it.cutout ? "is-cutout" : "is-photo"}"${edge(it)}>`;
    $("[data-lb-label]", lb).textContent = it.label || "";
    $("[data-lb-count]", lb).textContent = lbItems.length > 1 ? `${lbCur + 1} / ${lbItems.length}` : "";
    $$(".lb-nav", lb).forEach((b) => { b.hidden = lbItems.length < 2; });
  };
  const openGallery = (items, i) => {
    if (!lb || !items.length) return;
    lbItems = items;
    lbShow(i);
    setModal(lb, true);
  };
  if (lb) {
    $("[data-lb-prev]", lb).addEventListener("click", () => lbShow(lbCur - 1));
    $("[data-lb-next]", lb).addEventListener("click", () => lbShow(lbCur + 1));
    document.addEventListener("keydown", (e) => {
      if (!lb.classList.contains("is-open")) return;
      // the "next" photo is to the left in Arabic
      if (e.key === "ArrowRight") lbShow(lbCur + (rtl ? -1 : 1));
      if (e.key === "ArrowLeft") lbShow(lbCur + (rtl ? 1 : -1));
    });
    let lx = null;
    lb.addEventListener("touchstart", (e) => { lx = e.touches[0].clientX; }, { passive: true });
    lb.addEventListener("touchend", (e) => {
      if (lx === null || lbItems.length < 2) return;
      const dx = e.changedTouches[0].clientX - lx;
      if (Math.abs(dx) > 40) lbShow(lbCur + ((dx < 0) !== rtl ? 1 : -1));
      lx = null;
    });
  }

  /* ---------- Product gallery (product page) ---------- */
  $$("[data-gallery]").forEach((g) => {
    const slides = $$("[data-slide]", g);
    const thumbs = $$("[data-thumb]", g);
    let cur = 0;
    const show = (i) => {
      cur = (i + slides.length) % slides.length;
      slides.forEach((s, j) => { s.hidden = j !== cur; s.classList.toggle("is-active", j === cur); });
      thumbs.forEach((t, j) => { t.classList.toggle("is-active", j === cur); t.setAttribute("aria-pressed", String(j === cur)); });
    };
    thumbs.forEach((t, i) => t.addEventListener("click", () => show(i)));
    $("[data-gallery-prev]", g)?.addEventListener("click", () => show(cur - 1));
    $("[data-gallery-next]", g)?.addEventListener("click", () => show(cur + 1));
    let x0 = null;
    const main = $(".pdp-main", g);
    main?.addEventListener("touchstart", (e) => { x0 = e.touches[0].clientX; }, { passive: true });
    main?.addEventListener("touchend", (e) => {
      if (x0 === null || slides.length < 2) return;
      const dx = e.changedTouches[0].clientX - x0;
      if (Math.abs(dx) > 40) show(cur + ((dx < 0) !== rtl ? 1 : -1));
      x0 = null;
    });
    const items = () => $$("[data-slide] img", g).map((img) => ({
      src: img.getAttribute("src"), srcset: img.getAttribute("srcset"), alt: img.alt,
      cutout: img.classList.contains("is-cutout"), edge: img.style.getPropertyValue("--edge"),
      label: img.closest("figure")?.querySelector("figcaption")?.textContent || "",
    }));
    $("[data-lb-open]", g)?.addEventListener("click", () => openGallery(items(), cur));
    $$("[data-slide] img", g).forEach((img) => img.addEventListener("click", () => openGallery(items(), cur)));
  });

  /* ---------- Quick view (product cards) ---------- */
  const icon = (id) => `<svg class="icon" aria-hidden="true"><use href="#${id}"/></svg>`;
  const pic = (im, alt, sizes) => `<img src="${im.src}" srcset="${im.srcset}" sizes="${sizes}" width="${im.w}" height="${im.h}" alt="${esc(alt)}" class="${im.cutout ? "is-cutout" : "is-photo"}"${edge(im)} decoding="async">`;
  const qvModal = $('[data-modal="quick-view"]');
  let qvShow = null; // steps the open quick view's photos; null with one photo
  const quickView = (slug) => {
    const p = data.products[slug];
    const body = $("[data-qv-body]");
    if (!p || !body || !qvModal) return;
    const main = (i) => pic(p.images[i], p.name + (p.images[i].label ? ` (${p.images[i].label})` : ""), "(max-width: 900px) 92vw, 450px");
    const many = p.images.length > 1;
    const nav = many
      ? `<span class="qv-count" data-qv-count aria-live="polite"></span>
          <div class="pdp-nav">
            <button type="button" class="round-btn" data-qv-step="-1" aria-label="${esc(S.prev)}">${icon("i-chev-l")}</button>
            <button type="button" class="round-btn" data-qv-step="1" aria-label="${esc(S.next)}">${icon("i-chev-r")}</button>
          </div>`
      : "";
    const thumbs = many
      ? `<div class="qv-thumbs" role="group" aria-label="${esc(S.images_shown)}">${p.images.map((im, i) =>
          `<button type="button" class="qv-thumb${i ? "" : " is-active"}" data-qv-thumb="${i}" aria-pressed="${!i}" aria-label="${esc(im.label || `${i + 1} / ${p.images.length}`)}">${pic(im, "", "90px")}</button>`).join("")}</div>`
      : "";
    const fields = p.fields.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd><bdi>${esc(v)}</bdi></dd></div>`).join("");
    const ext = p.external ? ' target="_blank" rel="noopener"' : "";
    body.innerHTML = `<div class="qv">
      <div class="qv-media">
        <div class="qv-img${many ? " has-nav" : ""}" data-qv-img>
          <div class="qv-frame" data-qv-main>${main(0)}</div>
          <button type="button" class="icon-btn lb-open" data-qv-zoom aria-label="${esc(S.gallery_open)}">${icon("i-expand")}</button>
          ${nav}
        </div>
        ${thumbs}
        <p class="qv-label" data-qv-label>${esc(p.images[0].label)}</p>
      </div>
      <div class="qv-info">
        <p class="eyebrow">${icon("i-dot")}${esc(p.collection)}</p>
        <h2 class="qv-title">${esc(p.name)}</h2>
        <p class="muted">${esc(p.summary)}</p>
        <dl class="pd-specs">${fields}</dl>
        <div class="qv-actions">
          <a class="btn btn-dark" href="${p.enquire}"${ext}>${esc(S.enquire)} ${icon("i-arrow")}</a>
          <a class="text-link" href="${p.url}">${esc(S.view_details)} ${icon("i-arrow")}</a>
        </div>
      </div>
    </div>`;
    let qvCur = 0;
    const zoom = () => openGallery(p.images.map((im) => ({
      src: im.src, srcset: im.srcset, cutout: im.cutout, edge: im.edge, label: im.label,
      alt: p.name + (im.label ? ` (${im.label})` : ""),
    })), qvCur);
    $("[data-qv-zoom]", body).addEventListener("click", zoom);
    $("[data-qv-main]", body).addEventListener("click", zoom);
    const count = () => { $("[data-qv-count]", body).textContent = `${qvCur + 1} / ${p.images.length}`; };
    const show = (i) => {
      qvCur = (i + p.images.length) % p.images.length;
      $("[data-qv-main]", body).innerHTML = main(qvCur);
      $("[data-qv-label]", body).textContent = p.images[qvCur].label;
      $$("[data-qv-thumb]", body).forEach((o, j) => { o.classList.toggle("is-active", j === qvCur); o.setAttribute("aria-pressed", String(j === qvCur)); });
      count();
    };
    qvShow = many ? (step) => show(qvCur + step) : null;
    if (many) {
      count();
      $$("[data-qv-thumb]", body).forEach((b) => b.addEventListener("click", () => show(Number(b.dataset.qvThumb))));
      $$("[data-qv-step]", body).forEach((b) => b.addEventListener("click", () => qvShow(Number(b.dataset.qvStep))));
      const img = $("[data-qv-img]", body);
      let from = null;
      img.addEventListener("touchstart", (e) => { from = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null; }, { passive: true });
      img.addEventListener("touchend", (e) => {
        if (!from) return;
        const dx = e.changedTouches[0].clientX - from.x;
        const dy = e.changedTouches[0].clientY - from.y;
        from = null;
        // sideways only: the panel itself scrolls up and down on phones
        if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) qvShow((dx < 0) !== rtl ? 1 : -1);
      });
    }
    setModal(qvModal, true);
  };
  document.addEventListener("click", (e) => {
    const qv = e.target.closest("[data-quick-view]");
    if (qv) { e.preventDefault(); quickView(qv.dataset.quickView); }
  });
  document.addEventListener("keydown", (e) => {
    if (!qvShow || !qvModal?.classList.contains("is-open") || lb?.classList.contains("is-open")) return;
    // the "next" photo is to the left in Arabic
    if (e.key === "ArrowRight") qvShow(rtl ? -1 : 1);
    if (e.key === "ArrowLeft") qvShow(rtl ? 1 : -1);
  });

  /* ---------- Motion: word by word ----------
     Each word of a text node goes into its own span, numbered (--i) for the
     stagger. Words, never letters: Arabic letters join. A headline keeps its
     full text for screen readers in aria-label. */
  const splitWords = (root, cls, hide) => {
    let n = 0;
    const walk = (node) => [...node.childNodes].forEach((child) => {
      if (child.nodeType === 1) { walk(child); return; }
      if (child.nodeType !== 3 || !child.textContent.trim()) return;
      const frag = document.createDocumentFragment();
      child.textContent.split(/(\s+)/).forEach((part) => {
        if (!part) return;
        if (!part.trim()) { frag.append(" "); return; }
        const span = document.createElement("span");
        span.className = cls;
        span.textContent = part;
        span.style.setProperty("--i", n++);
        if (hide) span.setAttribute("aria-hidden", "true");
        frag.append(span);
      });
      child.replaceWith(frag);
    });
    walk(root);
  };
  $$("[data-split]").forEach((el) => {
    if (!reduceMotion) {
      const heading = /^H[1-6]$/.test(el.tagName);
      if (heading) el.setAttribute("aria-label", el.textContent.replace(/\s+/g, " ").trim());
      splitWords(el, "w", heading);
    }
    el.classList.add("is-split");
  });

  /* ---------- Motion: reveal on scroll, staggered inside a group ---------- */
  $$("[data-reveal-group]").forEach((group) => {
    $$(":scope > [data-reveal]", group).forEach((el, i) => el.style.setProperty("--d", `${Math.min(i, 8) * 0.08}s`));
  });
  const reveal = (el) => el.classList.add("is-in");
  // a split headline inside a [data-reveal] block starts with that block
  const revealable = $$("[data-reveal], [data-split]").filter((el) => el.matches("[data-reveal]") || !el.closest("[data-reveal]"));
  if ("IntersectionObserver" in window && !reduceMotion) {
    const watch = (threshold) => {
      const io = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) { reveal(entry.target); io.unobserve(entry.target); }
        });
      }, { rootMargin: "0px 0px -6% 0px", threshold });
      return io;
    };
    // A wipe starts clipped to a sliver, and the browser counts only that
    // sliver as visible: any part of it in view starts the wipe (a card
    // half inside the phone's swipe row never reached 8%).
    const io = watch(0.08);
    const ioWipe = watch(0);
    revealable.forEach((el) => (el.dataset.reveal === "wipe" ? ioWipe : io).observe(el));
  } else {
    revealable.forEach(reveal);
  }

  /* ---------- Motion: tied to the scroll position ----------
     One handler, one frame at a time. */
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  // a paragraph whose words darken as it crosses the screen
  const scrollTexts = reduceMotion ? [] : $$("[data-scroll-words]").map((el) => {
    splitWords(el, "sw", false);
    return { el, words: $$(".sw", el), lit: -1 };
  });
  // the line beside the steps fills as they pass
  const progressEls = reduceMotion ? [] : $$("[data-progress]");
  // Photos drift inside their frames. Desktop only: moving a photo during
  // touch scrolling made it look stuck. Cut-outs are shown whole and stay put.
  const SCALE = 1.14;
  const desktop = window.matchMedia("(min-width: 901px) and (hover: hover) and (pointer: fine)");
  const frames = reduceMotion ? [] : $$("[data-parallax]").map((frame) => ({ frame, img: $("img.is-photo", frame) })).filter((f) => f.img);
  // floating photos drift at their own pace (data-drift is the rate)
  const drifters = reduceMotion ? [] : $$("[data-drift]").map((el) => ({ el, rate: Number(el.dataset.drift) || 0.1 }));
  // The deck of featured products. The section is given extra height and its
  // contents stick for that stretch (site.css, .is-pinned); the scroll deals
  // the photos off the pile one by one. Desktop only: on touch screens the
  // products are a row that is swiped.
  const TILT = [-4, 3, -2];
  const decks = reduceMotion ? [] : $$("[data-deck]").map((sec) => ({
    sec, dist: 0, on: -1,
    items: $$("[data-deck-item]", sec).map((el) => ({ el, photo: $(".deck-photo", el) })),
  })).filter((k) => k.items.length > 1);
  const measureDecks = () => decks.forEach((k) => {
    const on = desktop.matches;
    k.sec.classList.toggle("is-pinned", on);
    if (!on) {
      k.dist = 0; k.on = -1; k.sec.style.height = "";
      k.items.forEach((it) => { it.photo.style.transform = ""; it.photo.style.opacity = ""; });
      return;
    }
    $$("img", k.sec).forEach((img) => { img.loading = "eager"; });
    k.dist = (k.items.length - 1) * window.innerHeight * 0.6;
    k.sec.style.height = `${window.innerHeight + k.dist}px`;
  });
  let ticking = false;
  const frame = () => {
    ticking = false;
    const vh = window.innerHeight;
    scrollTexts.forEach((t) => {
      const r = t.el.getBoundingClientRect();
      const lit = Math.round(clamp((vh * 0.88 - r.top) / (vh * 0.5 + r.height * 0.5), 0, 1) * t.words.length);
      if (lit === t.lit) return;
      t.words.forEach((w, i) => w.classList.toggle("is-lit", i < lit));
      t.lit = lit;
    });
    drifters.forEach((d) => {
      if (!desktop.matches) { d.el.style.transform = ""; return; }
      // measured on the parent: the element's own box moves with the drift
      const r = d.el.parentElement.getBoundingClientRect();
      d.el.style.transform = `translate3d(0, ${((r.top + r.height / 2 - vh / 2) * d.rate).toFixed(1)}px, 0)`;
    });
    decks.forEach((k) => {
      if (!k.dist) return;
      const q = clamp(-k.sec.getBoundingClientRect().top / k.dist, 0, 1);
      const pos = q * (k.items.length - 1);
      const side = rtl ? -1 : 1; // dealt towards the end of the line
      k.items.forEach((it, i) => {
        const rel = i - pos;
        let x = 0, y = 0, rot = 0, scale = 1, alpha = 1;
        if (rel < 0) {
          // dealt: off to the side, turning, and gone
          const t = Math.min(1, -rel);
          x = t * it.photo.offsetWidth * 1.25 * side;
          y = -t * 30;
          rot = t * 14 * side;
          alpha = 1 - t * t;
        } else {
          // waiting in the pile: lower, smaller and a little askew
          const d = Math.min(rel, 3);
          y = d * 14;
          scale = 1 - d * 0.05;
          rot = TILT[i % TILT.length] * Math.min(rel, 1);
          alpha = clamp(3.6 - rel, 0, 1);
        }
        it.photo.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotate(${rot.toFixed(2)}deg) scale(${scale.toFixed(3)})`;
        it.photo.style.opacity = alpha.toFixed(3);
      });
      const on = Math.round(pos);
      if (on !== k.on) {
        k.items.forEach((it, i) => it.el.classList.toggle("is-on", i === on));
        k.on = on;
      }
      k.sec.style.setProperty("--p", q.toFixed(3));
    });
    progressEls.forEach((el) => {
      const r = el.getBoundingClientRect();
      el.style.setProperty("--p", clamp((vh * 0.72 - r.top) / r.height, 0, 1).toFixed(3));
    });
    frames.forEach((f) => {
      if (!desktop.matches) { f.img.style.transform = ""; return; }
      const r = f.frame.getBoundingClientRect();
      if (r.bottom < -100 || r.top > vh + 100) return;
      // at most the spare image the scale leaves, so the frame never shows empty
      const room = r.height * (SCALE - 1) / 2;
      const y = clamp(-((r.top + r.height / 2 - vh / 2) / vh) * room * 2, -room, room);
      f.img.style.transform = `translate3d(0, ${y.toFixed(1)}px, 0) scale(${SCALE})`;
    });
  };
  const queue = () => { if (!ticking) { ticking = true; requestAnimationFrame(frame); } };
  if (scrollTexts.length || progressEls.length || frames.length || drifters.length || decks.length) {
    const remeasure = () => { measureDecks(); queue(); };
    window.addEventListener("scroll", queue, { passive: true });
    window.addEventListener("resize", remeasure);
    window.addEventListener("load", remeasure);
    desktop.addEventListener?.("change", remeasure);
    measureDecks();
    frame();
  }

  /* ---------- Motion: the product photo travels to its page ----------
     Pages cross-fade through cross-document view transitions (site.css). The
     clicked card's photo takes the name the product page's main photo has,
     so the browser moves one into the other. On the way back, the card for
     the page just left takes the name. Only one element may hold the name. */
  const VT = "product-photo";
  const cardPhotos = () => $$(".product-card .pc-media img");
  const clearNames = () => cardPhotos().forEach((img) => { img.style.viewTransitionName = ""; });
  if (!reduceMotion) {
    document.addEventListener("click", (e) => {
      const link = e.target.closest(".product-card .pc-media, .product-card .pc-name a");
      if (!link) return;
      clearNames();
      const img = $(".pc-media img", link.closest(".product-card"));
      if (!img) return;
      const main = $(".pdp-main");
      if (main) main.style.viewTransitionName = "none";
      img.style.viewTransitionName = VT;
    });
    window.addEventListener("pagereveal", (e) => {
      clearNames();
      const main = $(".pdp-main");
      if (main) main.style.viewTransitionName = "";
      const from = window.navigation?.activation?.from?.url;
      if (!e.viewTransition || !from || main) return;
      const path = new URL(from).pathname;
      const link = $$(".product-card .pc-media").find((a) => new URL(a.href).pathname === path);
      const img = link && $("img", link);
      if (!img) return;
      img.style.viewTransitionName = VT;
      e.viewTransition.finished.finally(() => { img.style.viewTransitionName = ""; });
    });
  }

  /* ---------- Home: collections as panels that open ----------
     Pointing at a panel, focusing it or tapping it opens it and closes the
     others. A tap on a closed panel only opens it; its link is followed
     once it is open. */
  $$("[data-panels]").forEach((box) => {
    const panels = $$("[data-panel]", box);
    const open = (p) => panels.forEach((x) => x.classList.toggle("is-open", x === p));
    panels.forEach((p) => {
      const tab = $(".panel-tab", p);
      let wasOpen = true; // a keyboard "click" (Enter) has no press before it
      p.addEventListener("pointerdown", () => { wasOpen = p.classList.contains("is-open"); }, true);
      p.addEventListener("mouseenter", () => open(p));
      p.addEventListener("focusin", () => open(p));
      tab?.addEventListener("click", (e) => { if (!wasOpen) e.preventDefault(); wasOpen = true; });
      p.addEventListener("click", () => open(p));
    });
  });

  /* ---------- Home: the collections wheel ----------
     The cards stand along the top of a large circle. `pos` is the card at
     the top, as a fraction while it turns; each card's angle is its distance
     from `pos` times the step between cards, wrapped so the row has no end.
     Left alone it steps on by one card every few seconds; it follows a drag
     with some momentum; either way it settles on a card with a spring.
     Each card also gets --f, how near the top it is (1 at the top, 0 a full
     step away, eased): site.css uses it to bring the top card forward,
     larger, lifted and lit, while the others sit back and dim. A drag never
     counts as a click on a card. */
  $$("[data-wheel]").forEach((wheel) => {
    const items = $$(".wheel-item", wheel);
    const n = items.length;
    if (n < 3) return;
    const side = rtl ? -1 : 1; // the next card is to the left in Arabic
    let pos = -1.4, target = 0, vel = 0, spring = 0, idle = 0, step = 12, perStep = 200;
    let drag = null, dragged = false, hover = false, visible = true, last = 0;
    const measure = () => {
      const cw = items[0].offsetWidth || 200;
      const R = clamp(window.innerWidth * 0.95, 760, 1700);
      wheel.style.setProperty("--R", `${R}px`);
      // Spaced so that neighbours clear each other at their lower edge, where
      // the circle is tighter. Cards that overlapped swapped places front to
      // back in plain sight as the wheel turned.
      perStep = cw * 1.06 * R / (R - items[0].offsetHeight);
      step = 2 * Math.asin(perStep / (2 * R)) * 180 / Math.PI;
    };
    const render = () => items.forEach((el, i) => {
      let d = (((i - pos) % n) + n) % n;
      if (d > n / 2) d -= n;
      const far = Math.abs(d);
      const t = clamp(1 - far, 0, 1);
      el.style.setProperty("--a", `${(d * step * side).toFixed(3)}deg`);
      el.style.setProperty("--f", (t * t * (3 - 2 * t)).toFixed(3));
      el.style.zIndex = String(100 - Math.round(far * 10));
      el.style.visibility = far > n / 2 - 0.6 ? "hidden" : "";
      el.classList.toggle("is-center", far < 0.5);
    });
    const tick = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000 || 0);
      last = now;
      if (!drag) {
        if (target !== null) {
          // a spring: it runs a little past the card and comes back
          spring += ((target - pos) * 46 - spring * 9.5) * dt;
          pos += spring * dt;
          if (Math.abs(target - pos) < 0.001 && Math.abs(spring) < 0.01) { pos = target; target = null; spring = 0; idle = 0; }
        } else if (Math.abs(vel) > 0.6) {
          pos += vel * dt;
          vel *= Math.pow(0.04, dt);
          // slow enough: hand the remaining speed to the spring
          if (Math.abs(vel) <= 0.6) { spring = vel; vel = 0; target = Math.round(pos + spring * 0.15); }
        } else if (!hover && !reduceMotion) {
          idle += dt;
          if (idle > 2.6) { idle = 0; target = Math.round(pos) + 1; }
        }
      }
      render();
      if (visible) requestAnimationFrame(tick);
    };
    const turnTo = (t) => { vel = 0; idle = 0; if (reduceMotion) { pos = t; target = null; render(); } else target = t; };

    $$("[data-wheel-step]", wheel).forEach((btn) => btn.addEventListener("click", () => {
      turnTo(Math.round(target ?? pos) + Number(btn.dataset.wheelStep));
    }));
    // Keyboard: the card that takes focus comes to the top. Not for a mouse
    // press, which also focuses the link: it sent the wheel back to the
    // pressed card and cancelled the drag that followed.
    items.forEach((el, i) => $("a", el)?.addEventListener("focus", (e) => {
      if (!e.target.matches(":focus-visible")) return;
      let d = (((i - pos) % n) + n) % n;
      if (d > n / 2) d -= n;
      turnTo(Math.round(pos + d));
    }));
    wheel.addEventListener("pointerdown", (e) => {
      dragged = false;
      if ((e.pointerType === "mouse" && e.button !== 0) || e.target.closest("button")) return;
      drag = { x: e.clientX, pos, id: e.pointerId, lastX: e.clientX, lastT: performance.now() };
      target = null; vel = 0; spring = 0;
    });
    wheel.addEventListener("pointermove", (e) => {
      if (!drag) return;
      const dx = e.clientX - drag.x;
      if (!dragged && Math.abs(dx) > 6) {
        dragged = true;
        try { wheel.setPointerCapture(drag.id); } catch (err) { /* the pointer is already gone */ }
        wheel.classList.add("is-dragging");
      }
      if (!dragged) return;
      pos = drag.pos - (dx / perStep) * side;
      const now = performance.now();
      const dt = (now - drag.lastT) / 1000;
      if (dt > 0.008) {
        vel = -((e.clientX - drag.lastX) / perStep) * side / dt;
        drag.lastX = e.clientX; drag.lastT = now;
      }
    });
    const release = () => {
      if (!drag) return;
      drag = null;
      wheel.classList.remove("is-dragging");
      idle = 0;
      vel = clamp(vel, -9, 9);
      if (Math.abs(vel) <= 0.6) { spring = vel; vel = 0; target = Math.round(pos); } else target = null;
    };
    wheel.addEventListener("pointerup", release);
    wheel.addEventListener("pointercancel", release);
    // capture phase: runs before the link is followed
    wheel.addEventListener("click", (e) => {
      if (dragged) { e.preventDefault(); e.stopPropagation(); dragged = false; }
    }, true);
    wheel.addEventListener("dragstart", (e) => e.preventDefault());
    wheel.addEventListener("mouseenter", () => { hover = true; });
    wheel.addEventListener("mouseleave", () => { hover = false; });
    window.addEventListener("resize", () => { measure(); render(); });

    // every card can come round at any moment: do not wait for the browser to
    // decide a turned or hidden card is near the screen
    $$("img", wheel).forEach((img) => { img.loading = "eager"; });
    wheel.classList.add("is-live");
    measure();
    if (reduceMotion) { pos = 0; target = null; }
    render();
    // it turns only while it is on screen
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(([entry]) => {
        const was = visible;
        visible = entry.isIntersecting;
        if (visible && !was) { last = performance.now(); requestAnimationFrame(tick); }
      }).observe(wheel);
    }
    last = performance.now();
    requestAnimationFrame(tick);
  });

  /* ---------- A label that follows the pointer ----------
     Over an element with data-cursor (the wheel: "Drag"), on desktop. It
     trails the pointer a little, and hides over buttons. */
  if (!reduceMotion && window.matchMedia("(hover: hover) and (pointer: fine)").matches && $("[data-cursor]")) {
    const tip = document.createElement("div");
    tip.className = "cursor-tip";
    tip.setAttribute("aria-hidden", "true");
    document.body.append(tip);
    let tx = 0, ty = 0, x = 0, y = 0, on = false, running = false;
    const follow = () => {
      x += (tx - x) * 0.2;
      y += (ty - y) * 0.2;
      tip.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
      if (on || Math.abs(tx - x) > 0.5 || Math.abs(ty - y) > 0.5) requestAnimationFrame(follow);
      else running = false;
    };
    document.addEventListener("mousemove", (e) => {
      tx = e.clientX; ty = e.clientY;
      const host = e.target.closest?.("[data-cursor]");
      const show = Boolean(host) && !e.target.closest("button");
      if (show && !on) { x = tx; y = ty; tip.textContent = host.dataset.cursor; }
      on = show;
      tip.classList.toggle("is-on", show);
      if (!running) { running = true; requestAnimationFrame(follow); }
    }, { passive: true });
  }

  /* ---------- Products page: filter by collection, kept in ?c= ---------- */
  const grid = $("[data-filter-grid]");
  if (grid) {
    const chips = $$("[data-filter]");
    const cards = $$(".product-card", grid);
    const links = $("[data-coll-link]");
    const known = new Set(chips.map((c) => c.dataset.filter));
    const apply = (slug, animate) => {
      if (!known.has(slug)) slug = "";
      chips.forEach((c) => {
        const on = c.dataset.filter === slug;
        c.classList.toggle("is-active", on);
        if (on) c.setAttribute("aria-current", "true"); else c.removeAttribute("aria-current");
      });
      cards.forEach((card) => {
        card.hidden = Boolean(slug) && card.dataset.coll !== slug;
        if (!card.hidden) reveal(card);
      });
      if (links) {
        links.hidden = !slug;
        $$("[data-for]", links).forEach((p) => { p.hidden = p.dataset.for !== slug; });
      }
      if (animate && !reduceMotion) { grid.classList.remove("is-refreshing"); void grid.offsetWidth; grid.classList.add("is-refreshing"); }
    };
    const fromUrl = () => new URLSearchParams(location.search).get("c") || "";
    chips.forEach((chip) => chip.addEventListener("click", (e) => {
      e.preventDefault();
      const slug = chip.dataset.filter;
      const url = new URL(location.href);
      if (slug) url.searchParams.set("c", slug); else url.searchParams.delete("c");
      history.pushState({ c: slug }, "", url);
      apply(slug, true);
    }));
    window.addEventListener("popstate", () => apply(fromUrl(), true));
    apply(fromUrl(), false);
    // bring the chosen chip into view on phones
    if (fromUrl()) $(".chip.is-active", $(".shop-cats"))?.scrollIntoView({ block: "nearest", inline: "center" });
  }

  /* ---------- Products page: the chip row scrolls sideways ----------
     Touch screens swipe it natively. With a mouse the hidden scrollbar left
     no way to reach the chips past the edge: arrows step through the row,
     and a drag scrolls it (a drag never counts as a click on a chip). Edge
     fades show which way there is more. */
  const cats = $("[data-cats]");
  if (cats) {
    const row = $(".shop-cats", cats);
    const update = () => {
      const max = row.scrollWidth - row.clientWidth;
      const pos = Math.abs(row.scrollLeft); // RTL scrolls to negative values
      cats.classList.toggle("can-prev", pos > 2);
      cats.classList.toggle("can-next", pos < max - 2);
    };
    $$("[data-cats-step]", cats).forEach((btn) => btn.addEventListener("click", () => {
      const forward = Number(btn.dataset.catsStep) * (rtl ? -1 : 1);
      row.scrollBy({ left: forward * row.clientWidth * 0.6, behavior: reduceMotion ? "auto" : "smooth" });
    }));
    let start = null, dragged = false;
    row.addEventListener("pointerdown", (e) => {
      dragged = false;
      if (e.pointerType !== "mouse" || e.button !== 0) return;
      start = { x: e.clientX, left: row.scrollLeft, id: e.pointerId };
    });
    row.addEventListener("pointermove", (e) => {
      if (!start) return;
      const dx = e.clientX - start.x;
      if (!dragged && Math.abs(dx) > 6) {
        dragged = true;
        row.setPointerCapture(start.id);
        row.classList.add("is-dragging");
      }
      if (dragged) row.scrollLeft = start.left - dx;
    });
    const stop = () => { start = null; row.classList.remove("is-dragging"); };
    row.addEventListener("pointerup", stop);
    row.addEventListener("pointercancel", stop);
    // capture phase: runs before the chip's own click handler
    row.addEventListener("click", (e) => {
      if (dragged) { e.preventDefault(); e.stopPropagation(); dragged = false; }
    }, true);
    row.addEventListener("dragstart", (e) => e.preventDefault());
    row.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    update();
  }

  /* ---------- Misc ---------- */
  $$("[data-year]").forEach((el) => { el.textContent = new Date().getFullYear(); });
})();
