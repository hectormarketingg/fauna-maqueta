/* FAUNA: interacción de la tienda. Sin dependencias. */
(() => {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const ROOT = window.FAUNA_ROOT || "./";
  const CAT = JSON.parse($("#catalog").textContent);
  const KEY = "fauna.bolsa.v1", MAX = 5;
  const cop = (n) => "$" + new Intl.NumberFormat("es-CO").format(n);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const body = document.body, calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const CLAVE = { Blanco: "blanco", Café: "cafe", Combinado: "combinado" };

  /* ---------- Fotos ---------- */
  const raiz = (p, strap) => (p.m === "mini" ? p.b + CLAVE[strap] : p.b);
  const vista = (p, strap) => (p.v || p.b) + CLAVE[strap]; /* el strap, visto en la Mini de ese tono */
  const set = (n, f, ws) => ws.map((w) => `${ROOT}img/${n}-${w}.${f} ${w}w`).join(", ");
  const pic = (n, tipo, sizes, alt = "") => {
    const f = `${n}-${tipo}`, a = tipo === "sel" ? [160, 320, 640] : [480, 800, 1200, 1600], w = tipo === "sel" ? [320, 640] : [480, 800, 1600];
    return `<picture><source type="image/avif" srcset="${set(f, "avif", a)}" sizes="${sizes}"><img src="${ROOT}img/${f}-${w[0]}.webp" srcset="${set(f, "webp", w)}" sizes="${sizes}" width="${w[w.length - 1]}" height="${tipo === "sel" ? 640 : 2000}" alt="${esc(alt)}"></picture>`;
  };
  const altDe = (p, s) => `${p.n} ${p.c} con strap de cuentas ${s === "Combinado" ? "combinado, café y blanco" : s.toLowerCase()}`;
  /* Cambia una foto por otra: espera a que esté lista, entra encima y después sale la anterior. Gana el último toque. */
  const cambiar = (caja, html, espera = 0) => {
    const turno = (caja._t = (caja._t || 0) + 1), t = document.createElement("template");
    t.innerHTML = html; const nueva = t.content.firstElementChild, im = $("img", nueva);
    im.style.opacity = 0; caja.append(nueva);
    const listo = im.decode ? im.decode().catch(() => {}) : Promise.resolve();
    listo.then(() => new Promise((z) => setTimeout(z, espera))).then(() => {
      if (turno !== caja._t) { nueva.remove(); return; }
      im.style.opacity = ""; im.classList.add("entra");
      setTimeout(() => { if (nueva.isConnected) [...caja.children].forEach((x) => { if (x !== nueva && x.matches("picture") && !(x.compareDocumentPosition(nueva) & 2)) x.remove(); }); }, calm ? 0 : 280);
    });
  };

  /* ---------- Bolsa ---------- */
  let abierto = -1;
  const bag = {
    read() {
      try {
        const r = JSON.parse(localStorage.getItem(KEY) || "[]");
        return Array.isArray(r) ? r.filter((l) => l && Object.hasOwn(CAT, l.sku) && !CAT[l.sku].a && CAT[l.sku].s.includes(l.strap) && l.qty > 0) : [];
      } catch { return []; }
    },
    write(l) { let ok = true; try { localStorage.setItem(KEY, JSON.stringify(l)); } catch { ok = false; } draw(); return ok; },
    add(sku, strap) {
      const l = this.read(), i = l.findIndex((x) => x.sku === sku && x.strap === strap);
      const x = i < 0 ? { sku, strap, qty: 0 } : l.splice(i, 1)[0];
      x.qty = Math.min(MAX, x.qty + 1); l.unshift(x); abierto = -1; return this.write(l);
    },
    strap(i, s) {
      const l = this.read(), x = l[i]; if (!x) return;
      x.strap = s; this.write(l);
    },
    /* Dos renglones del mismo bolso con el mismo strap se unen al cerrar el selector, nunca mientras se elige. */
    junta() {
      const l = this.read(), r = [];
      l.forEach((x) => { const y = r.find((k) => k.sku === x.sku && k.strap === x.strap && k.qty + x.qty <= MAX); if (y) y.qty += x.qty; else r.push(x); });
      if (r.length !== l.length) this.write(r);
    },
    total(l = this.read()) { return l.reduce((a, x) => a + CAT[x.sku].p * x.qty, 0); },
  };
  const ficha = (p, s) => p.u + `?strap=${encodeURIComponent(s)}`;
  const line = (l, i, edit) => {
    const p = CAT[l.sku], u = ficha(p, l.strap), otro = p.f && p.f !== l.strap;
    const cambia = edit && p.s.length > 1;
    return `<div class="ln"><a class="ln__f" href="${u}" tabindex="-1" aria-hidden="true">${pic(raiz(p, l.strap), "sel", "(min-width:1000px) 200px, 132px")}</a><div>
      <p class="ln__t"><a href="${u}">${esc(p.n)} ${esc(p.c)}</a><span>${cop(p.p * l.qty)}</span></p>
      <p class="ln__s">Strap ${esc(l.strap.toLowerCase())}${edit ? "" : `, cantidad ${l.qty}`}${cambia ? ` <button type="button" data-ch="${i}" aria-expanded="${abierto === i}">Cambiar</button>` : ""}</p>
      ${edit && l.qty > 1 ? `<p class="fine">${cop(p.p)} cada uno${l.qty >= MAX ? ". Cinco es el máximo por bolso" : ""}</p>` : ""}${otro ? `<p class="fine">En la foto, con strap ${esc(p.f.toLowerCase())}.</p>` : ""}
      ${cambia && abierto === i ? `<div class="ops ops--strap" role="radiogroup" aria-label="Strap de cuentas">${p.s.map((s) => `<label class="op"><input type="radio" name="ln${i}" value="${s}" data-ls="${i}"${s === l.strap ? " checked" : ""}><span class="op__f">${pic(vista(p, s), "sel", "80px")}</span><span class="op__n">${s}</span></label>`).join("")}</div>` : ""}
      ${edit ? `<div class="ln__c"><div class="qty"><button type="button" data-q="${i},-1" aria-label="Quitar uno" ${l.qty < 2 ? "disabled" : ""}>−</button><output aria-label="Cantidad">${l.qty}</output><button type="button" data-q="${i},1" aria-label="Agregar uno" ${l.qty >= MAX ? "disabled" : ""}>+</button></div><button type="button" class="ln__x" data-rm="${i}" aria-label="Quitar ${esc(p.n)} ${esc(p.c)}">Quitar</button></div>` : ""}</div></div>`;
  };
  const Z = window.FAUNA_ENVIO || {}, DM = "https://ig.me/m/fauna.col";
  const ship = (t) => (Z.modo !== "fijo" ? null : Z.gratis_desde && t >= Z.gratis_desde ? 0 : Z.valor);
  const sum = (l) => {
    const t = bag.total(l), z = ship(t);
    return z === null
      ? `<dl class="sum"><div class="tot"><dt>Total sin envío</dt><dd>${cop(t)}</dd></div></dl><p class="fine">El envío se paga aparte, según tu ciudad. <a class="sub" href="${DM}" target="_blank" rel="noopener">Pregunta el valor por Instagram</a>.</p>`
      : `<dl class="sum"><div><dt>Envío</dt><dd>${z ? cop(z) : "Gratis"}</dd></div><div class="tot"><dt>Total</dt><dd>${cop(t + z)}</dd></div></dl>`;
  };
  const cuantos = (n) => `${n} ${n === 1 ? "bolso" : "bolsos"}`;

  function draw() {
    const l = bag.read(), n = l.reduce((a, x) => a + x.qty, 0), t = bag.total(l) + (ship(bag.total(l)) || 0);
    $$("[data-cart-count]").forEach((x) => { x.textContent = n ? `(${n})` : ""; });
    $$("[data-cart-open]").forEach((x) => x.setAttribute("aria-label", n ? `Bolsa, ${cuantos(n)}` : "Bolsa, vacía"));
    $$("[data-cart-lines]").forEach((x) => { x.innerHTML = l.length ? l.map((y, i) => line(y, i, true)).join("") : `<div class="mt"><p>Todavía no has elegido un bolso.</p><a class="btn btn--line" href="${ROOT}tienda/">Ver todos los bolsos</a></div>`; });
    $$("[data-cart-foot]").forEach((x) => { x.hidden = !l.length; x.innerHTML = l.length ? sum(l) + `<a class="btn" href="${ROOT}checkout/">Finalizar compra</a>${x.closest(".drawer") ? `<a class="lnk" href="${ROOT}bolsa/">Ver la bolsa</a>` : ""}` : ""; });
    const dt = $("[data-drawer-t]"), h1 = $(".pg-cart h1"), vacia = "Tu bolsa está vacía";
    if (dt && (!l.length || dt.textContent === vacia)) dt.textContent = l.length ? "Tu bolsa" : vacia;
    if (h1) h1.textContent = l.length ? "Tu bolsa" : vacia;
    const co = $("[data-co]");
    if (co) {
      $$("[data-co-lines]").forEach((x) => { x.innerHTML = l.map((y, i) => line(y, i, false)).join("") + sum(l); });
      $("[data-co-sum]").innerHTML = sum(l); $("[data-co-n]").textContent = `Tu pedido, ${cuantos(n)}`; $("[data-co-tot]").textContent = cop(t);
      $("[data-co-vacia]").hidden = n > 0; co.hidden = !n; $$("[data-co-lleno]").forEach((x) => { x.hidden = !n; });
      const b = $("[data-pay]"); b.dataset.label = `Pagar ${cop(t)}`; if (!b.classList.contains("is-busy")) b.textContent = b.dataset.label;
    }
  }
  addEventListener("storage", (e) => { if (e.key === KEY) draw(); });

  /* ---------- Capas ---------- */
  const scrim = $("[data-scrim]"), hamb = $("[data-menu-open]"), cajon = $("#drawer"), menu = $("#menu"), hdr = $("[data-hdr]");
  let layer = null, back = null;
  const tabbable = (r) => $$("a[href],button:not([disabled]),input:not([disabled]),select", r).filter((x) => x.offsetParent && x.tabIndex >= 0);
  const quieto = (si) => { const w = innerWidth - document.documentElement.clientWidth; body.style.overflow = si ? "hidden" : ""; body.style.paddingRight = si && w ? `${w}px` : ""; };
  const salir = (el) => { if (calm) { el.hidden = true; return; } el.classList.add("sale"); setTimeout(() => { if (el.classList.contains("sale")) { el.hidden = true; el.classList.remove("sale"); } }, 280); };
  const open = (el, titulo) => {
    if (layer && layer !== el) close(false);
    back = layer ? back : document.activeElement; layer = el; el.classList.remove("sale"); scrim.classList.remove("sale"); el.hidden = false; scrim.hidden = el !== cajon; quieto(true);
    if (el === cajon) { draw(); if (bag.read().length) $("[data-drawer-t]").textContent = titulo || "Tu bolsa"; $(".drawer__body").scrollTop = 0; }
    hamb.setAttribute("aria-expanded", String(el === menu)); [$("#main"), $(".ftr")].forEach((x) => { if (x) x.inert = true; });
    requestAnimationFrame(() => (el === menu ? hamb : el).focus({ preventScroll: true }));
  };
  const close = (f = true) => {
    if (!layer) return;
    salir(layer); if (!scrim.hidden) salir(scrim); quieto(false); layer = null; abierto = -1; bag.junta(); [$("#main"), $(".ftr")].forEach((x) => { if (x) x.inert = false; }); hamb.setAttribute("aria-expanded", "false");
    if (f) back?.focus({ preventScroll: true });
  };
  matchMedia("(min-width:1000px)").addEventListener("change", (e) => { if (e.matches && layer === menu) close(false); });
  const agregar = (sku, strap) => {
    const lleno = bag.read().some((x) => x.sku === sku && x.strap === strap && x.qty >= MAX), ok = bag.add(sku, strap);
    open(cajon, lleno ? "Ya tienes cinco, el máximo" : "Ya está en tu bolsa");
    if (!ok) $("[data-cart-lines]", cajon).innerHTML = `<div class="mt"><p>Tu navegador no deja guardar la bolsa. Activa las cookies o abre la tienda en otro navegador.</p></div>`;
  };
  addEventListener("keydown", (e) => {
    body.classList.remove("raton"); if (!layer) return;
    if (e.key === "Escape") close();
    if (e.key === "Tab") {
      const t = layer === menu ? [hamb, ...tabbable(layer)] : tabbable(layer), a = t[0], z = t[t.length - 1];
      if (e.shiftKey && (document.activeElement === a || document.activeElement === layer)) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } else if (layer === menu && !e.shiftKey && document.activeElement === hamb) { e.preventDefault(); t[1]?.focus(); }
    }
  });
  document.addEventListener("click", (e) => {
    const t = e.target, on = (s) => t.closest(s); if (e.detail) body.classList.add("raton");
    if (on("[data-menu-open]")) { if (layer === menu) close(); else open(menu); }
    else if (on("[data-cart-close]") || t === scrim) close();
    else if (on("[data-cart-open]") && !body.matches(".pg-cart,.pg-co") && !e.metaKey && !e.ctrlKey) { e.preventDefault(); open(cajon); }
    else if (on("[data-ch]")) { const b = on("[data-ch]"), i = +b.dataset.ch, r = b.closest("[data-cart-lines]"); abierto = abierto === i ? -1 : i; if (abierto < 0) bag.junta(); draw(); $(`[data-ch="${i}"]`, r)?.focus(); }
    else if (on("[data-q]")) { const b = on("[data-q]"), r = b.closest("[data-cart-lines]"), [i, d] = b.dataset.q.split(",").map(Number), l = bag.read(); if (l[i]) { l[i].qty = Math.max(1, Math.min(MAX, l[i].qty + d)); bag.write(l); ($(`[data-q="${i},${d}"]:not([disabled])`, r) || $(`[data-q="${i},${-d}"]`, r))?.focus(); } }
    else if (on("[data-rm]")) { const b = on("[data-rm]"), r = b.closest("[data-cart-lines]"), l = bag.read(); l.splice(+b.dataset.rm, 1); abierto = -1; bag.write(l); tabbable(r)[0]?.focus(); }
    const vt = on("[data-vt]");
    if (vt) { const im = $("img", vt); if (im) im.style.viewTransitionName = "bolso"; }
  });
  document.addEventListener("change", (e) => { const x = e.target; if (x.dataset.ls !== undefined) { const r = x.closest("[data-cart-lines]"), i = +x.dataset.ls; bag.strap(i, x.value); ($(`[data-ls="${i}"]:checked`, r) || tabbable(r)[0])?.focus(); } });
  addEventListener("pageshow", (e) => {
    if (e.persisted) { if (layer) close(false); [menu, cajon, scrim, $("[data-mega]")].forEach((x) => { if (x) { x.hidden = true; x.classList.remove("sale"); } }); }
    $$("[data-vt] img").forEach((i) => { i.style.viewTransitionName = ""; }); draw();
  });

  /* ---------- Encabezado ---------- */
  if (hdr) { const linea = () => hdr.classList.toggle("is-on", scrollY > 24); addEventListener("scroll", linea, { passive: true }); linea(); }
  const mega = $("[data-mega]"), puerta = $("[data-mega-on]");
  if (mega && matchMedia("(hover:hover) and (min-width:1000px)").matches) {
    let t = 0, listo = false; /* al llegar con el cursor ya encima no se abre solo */
    document.addEventListener("mousemove", (e) => { if (!puerta.contains(e.target)) listo = true; }, { passive: true });
    const abre = () => { clearTimeout(t); if (!listo) return; t = setTimeout(() => {
      const g = $("[data-mega-g]", mega);
      if (!g.children.length) g.innerHTML = Object.values(CAT).filter((p) => p.m === "mini").map((p) => `<a href="${p.u}"><span>${pic(raiz(p, "Blanco"), "sel", "10vw", "")}</span>${p.c}</a>`).join("");
      mega.classList.remove("sale"); mega.hidden = false;
    }, 120); };
    const cierra = () => { clearTimeout(t); t = setTimeout(() => { if (!mega.hidden) salir(mega); }, 200); };
    [puerta, mega].forEach((x) => { x.addEventListener("mouseenter", abre); x.addEventListener("mouseleave", cierra); });
    addEventListener("keydown", (e) => { if (e.key === "Escape") cierra(); });
  }

  /* ---------- Inicio: la Mini, comprable ---------- */
  const buy = $("[data-buy]");
  if (buy) {
    const f = $("[data-buy-form]", buy), vista = $("[data-buy-view]", buy), caja = $("[data-buy-straps]", buy);
    let strap = f.strap.value;
    const ver = () => {
      const p = CAT[f.tono.value];
      $("[data-buy-tono]", buy).textContent = p.c; $("[data-buy-strap]", buy).textContent = p.s.length > 1 ? strap : "Blanco, el único en este tono"; $("[data-buy-link]", buy).href = ficha(p, strap);
      cambiar(vista, pic(raiz(p, strap), "estudio", "(min-width:1000px) 58vw, 100vw", altDe(p, strap)));
    };
    let deseado = strap;
    f.addEventListener("change", (e) => {
      const p = CAT[f.tono.value];
      if (e.target.name === "tono") {
        strap = p.s.includes(deseado) ? deseado : p.s[0];
        caja.innerHTML = p.s.map((s) => `<label class="op"><input type="radio" name="strap" value="${s}"${s === strap ? " checked" : ""}><span class="op__f">${pic(raiz(p, s), "sel", "(min-width:1000px) 150px, 30vw")}</span><span class="op__n">${s}</span></label>`).join("");
      } else { strap = deseado = e.target.value; }
      ver();
    });
    f.addEventListener("submit", (e) => { e.preventDefault(); agregar(f.tono.value, strap); });
    /* Al recargar o volver, el navegador recuerda lo elegido: la foto tiene que coincidir. */
    addEventListener("pageshow", () => { if ($$("input", f).some((x) => x.checked !== x.defaultChecked) && strap === "Combinado") { deseado = f.strap.value || strap; $("[name=tono]:checked", f).dispatchEvent(new Event("change", { bubbles: true })); } });
  }

  /* ---------- Tienda: ver la cuadrícula con otro strap ---------- */
  const verf = $("[data-ver]");
  if (verf) addEventListener("pageshow", (e) => { if (!e.persisted && verf.ver.value !== "Blanco") verf.dispatchEvent(new Event("change")); });
  if (verf) verf.addEventListener("change", () => {
    const s = verf.ver.value;
    $$(".card[data-sku]", $("[data-grid]")).forEach((c, i) => {
      const p = CAT[c.dataset.sku];
      cambiar($(".card__a", c), pic(raiz(p, s), "estudio", "(min-width:1000px) 23vw, 46vw", altDe(p, s)), i * 30);
      $("a", c).href = ficha(p, s); const b = $(".card__b", c); if (b) b.style.display = s === "Blanco" ? "" : "none";
    });
  });

  /* ---------- Ficha ---------- */
  const pdp = $("[data-pdp]");
  if (pdp) {
    const sku = pdp.dataset.sku, P = CAT[sku], f = $("[data-add-form]", pdp), track = $("[data-track]", pdp), slides = $$(".g__s", track), raya = $("[data-raya] i", pdp);
    const vis = () => slides.filter((s) => !s.hidden);
    const avance = () => {
      const v = vis(), n = v.length, max = track.scrollWidth - track.clientWidth;
      raya.style.width = `${100 / n}%`; raya.style.transform = `translateX(${(max > 0 ? Math.min(1, Math.max(0, track.scrollLeft / max)) : 0) * (n - 1) * 100}%)`;
      v.forEach((x) => { const r = x.getBoundingClientRect(); x.classList.toggle("is-ve", r.left < innerWidth / 2 && r.right > innerWidth / 3); });
    };
    const strap = () => f.strap?.value;
    $("img", vis()[0]).style.viewTransitionName = "bolso";
    const tonos = () => $$("[data-tono]", pdp).forEach((a) => { const u = new URL(a.href), s = new URLSearchParams(location.search).get("strap"); u.search = s && a.dataset.tono.split(",").includes(s) ? `?strap=${encodeURIComponent(s)}` : ""; a.href = u.href; });
    const pick = (s, anim) => {
      let toca = false;
      slides.forEach((x) => { if (!x.dataset.strap) return; const on = x.dataset.strap === s; if (on !== !x.hidden) toca = true; x.hidden = !on; $("img", x).classList.toggle("entra", on && anim); });
      const v = vis(); slides.forEach((x) => { x.classList.toggle("is-first", x === v[0]); x.classList.toggle("is-wide", v.length % 2 === 0 && x === v[v.length - 1]); });
      if (toca) track.scrollTo({ left: 0, behavior: "instant" });
      const n = $("[data-strap-n]", pdp), bs = $("[data-buybar-s]"), bf = $("[data-buybar-f]");
      if (n) n.textContent = s; if (bs) bs.textContent = `Strap ${s.toLowerCase()}`; if (bf && P.m === "mini") bf.innerHTML = pic(raiz(P, s), "sel", "64px");
      tonos(); avance();
    };
    f.addEventListener("change", (e) => {
      if (e.target.name !== "strap") return;
      const s = strap(), im = $(`.g__s[data-strap="${s}"] img`, track);
      const u = new URL(location); u.searchParams.set("strap", s); history.replaceState(null, "", u);
      const n = $("[data-strap-n]", pdp); if (n) n.textContent = s;
      if (im) im.loading = "eager"; /* estaba oculta: hay que pedirla, y no esperar más de un segundo */
      Promise.race([im?.decode ? im.decode().catch(() => {}) : Promise.resolve(), new Promise((z) => setTimeout(z, 1000))]).then(() => { if (strap() === s) pick(s, true); });
    });
    const want = new URLSearchParams(location.search).get("strap"), r = want && $$("input[type=radio][name=strap]", f).find((x) => x.value === want);
    if (r) { r.checked = true; pick(want, false); } else { tonos(); avance(); }
    track.addEventListener("scroll", avance, { passive: true }); addEventListener("resize", avance);
    /* Cambiar de tono conserva la posición: se siente como la misma página. */
    $$("[data-tono]", pdp).forEach((a) => a.addEventListener("click", (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || a.getAttribute("aria-current")) return;
      e.preventDefault(); try { sessionStorage.setItem("fauna.y", String(scrollY)); if (!e.detail) sessionStorage.setItem("fauna.foco", "1"); } catch { /* sin almacenamiento */ } location.replace(a.href);
    }));
    try { const y = sessionStorage.getItem("fauna.y"); if (y !== null) { sessionStorage.removeItem("fauna.y"); scrollTo({ top: +y, behavior: "instant" }); } if (sessionStorage.getItem("fauna.foco")) { sessionStorage.removeItem("fauna.foco"); $("[data-tono][aria-current]", pdp)?.focus({ preventScroll: true }); } } catch { /* sin almacenamiento */ }
    f.addEventListener("submit", (e) => { e.preventDefault(); agregar(sku, strap()); });
    const bb = $("[data-buybar]"), main = $("[data-add]", f), fin = $(".ftr");
    if (bb && main) {
      const pon = () => bb.classList.toggle("is-on", main.getBoundingClientRect().bottom < 64 && fin.getBoundingClientRect().top > innerHeight);
      ["scroll", "resize"].forEach((x) => addEventListener(x, pon, { passive: true })); pon();
      $("[data-buybar-add]").addEventListener("click", () => agregar(sku, strap()));
    }

    const lb = $("[data-lb]"), G = JSON.parse($("[data-gallery]", pdp).dataset.images), st = $("[data-lb-s]", lb), im = $("[data-lb-i]", lb); let i = 0;
    /* Muestra primero la foto que ya está en la galería y la cambia por la grande cuando llega. */
    const go = (k) => {
      i = k; st.classList.remove("is-z"); im.alt = G[k].alt; $("[data-lb-c]", lb).textContent = G[k].pie;
      im.src = $(`[data-zoom="${k}"] img`, track)?.currentSrc || G[k].src;
      const n = new Image(); n.onload = () => { if (i === k) im.src = G[k].src; }; n.src = G[k].src;
    };
    const step = (d) => { const v = vis().map((s) => +$("[data-zoom]", s).dataset.zoom); go(v[(v.indexOf(i) + d + v.length) % v.length]); };
    $$("[data-zoom]", track).forEach((b) => b.addEventListener("click", () => { go(+b.dataset.zoom); lb.showModal(); quieto(true); }));
    lb.addEventListener("close", () => {
      quieto(false); const s = $(`[data-zoom="${i}"]`, track).closest(".g__s");
      if (innerWidth < 1000) track.scrollTo({ left: s.offsetLeft - vis()[0].offsetLeft, behavior: "instant" }); avance();
    });
    $("[data-lb-x]").addEventListener("click", () => lb.close()); $("[data-lb-p]").addEventListener("click", () => step(-1)); $("[data-lb-n]").addEventListener("click", () => step(1));
    lb.addEventListener("keydown", (e) => { if (e.key === "ArrowRight") step(1); if (e.key === "ArrowLeft") step(-1); });
    let o = [50, 50], g = null, arrastre = false;
    const pon2 = () => { im.style.transformOrigin = `${o[0]}% ${o[1]}%`; };
    const aim = (e) => { const r = st.getBoundingClientRect(); o = [((e.clientX - r.left) / r.width) * 100, ((e.clientY - r.top) / r.height) * 100]; pon2(); };
    st.addEventListener("click", (e) => { if (arrastre) { arrastre = false; return; } if (!st.classList.contains("is-z") && im.naturalWidth < 1200) return; aim(e); st.classList.toggle("is-z"); });
    st.addEventListener("pointerdown", (e) => { arrastre = false; g = e.pointerType !== "mouse" && e.isPrimary ? { x: e.clientX, y: e.clientY, o: [...o] } : null; });
    st.addEventListener("pointermove", (e) => {
      if (!st.classList.contains("is-z")) return; if (e.pointerType === "mouse") { aim(e); return; } if (!g || !e.isPrimary) return;
      const dx = e.clientX - g.x, dy = e.clientY - g.y; if (Math.abs(dx) + Math.abs(dy) > 8) arrastre = true;
      o = [g.o[0] - (dx / innerWidth) * 100, g.o[1] - (dy / innerHeight) * 100].map((v) => Math.min(100, Math.max(0, v))); pon2();
    });
    st.addEventListener("pointerup", (e) => { if (!g || st.classList.contains("is-z")) return; const d = e.clientX - g.x; if (Math.abs(d) > 40 && Math.abs(d) > Math.abs(e.clientY - g.y)) { arrastre = true; step(d < 0 ? 1 : -1); } });
  }

  /* ---------- Pago con Mercado Pago ---------- */
  const PED = "fauna.pedido"; /* qué bolsos iban en el último pago */
  const co = $("[data-co]");
  if (co) {
    const cel = (v) => v.replace(/\D/g, "").replace(/^(0{0,2}57)(?=3\d{9}$)/, "");
    const R = {
      nombre: [(v) => v.trim().split(/\s+/).length > 1 && v.trim().length > 4, "Escribe tu nombre y tu apellido."],
      email: [(v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()), "Escribe un correo válido, como nombre@correo.com."],
      telefono: [(v) => /^3\d{9}$/.test(cel(v)), "Escribe un celular de 10 dígitos que empiece por\u00a03."],
      departamento: [(v) => !!v, "Elige el departamento."], ciudad: [(v) => v.trim().length > 2, "Escribe la ciudad o el municipio."],
      direccion: [(v) => v.trim().length > 7, "Escribe la dirección completa y el barrio."],
    };
    const mark = (el, msg) => { $(`#${el.id}-e`).textContent = msg; el.setAttribute("aria-invalid", String(!!msg)); return !msg; };
    const check = (n) => mark(co[n], R[n][0](co[n].value) ? "" : R[n][1]);
    Object.keys(R).forEach((n) => co[n].addEventListener("blur", () => { if (co[n].value) check(n); }));
    Object.keys(R).forEach((n) => co[n].addEventListener("input", () => { if (co[n].getAttribute("aria-invalid") === "true" && R[n][0](co[n].value)) mark(co[n], ""); }));
    co.acepto.addEventListener("change", () => { if (co.acepto.checked) mark(co.acepto, ""); });
    co.telefono.addEventListener("blur", (e) => { const v = cel(e.target.value); if (/^3\d{9}$/.test(v)) e.target.value = v.replace(/(\d{3})(\d{3})(\d{4})/, "$1 $2 $3"); });
    /* Si el banco rechaza la tarjeta, al volver no hay que escribir todo otra vez. */
    const G = "fauna.datos", campos = [...Object.keys(R), "indicaciones"];
    try { const d = JSON.parse(sessionStorage.getItem(G) || "{}"); campos.forEach((n) => { if (d[n] && !co[n].value) co[n].value = d[n]; }); } catch { /* sin almacenamiento */ }
    const guardar = () => { try { sessionStorage.setItem(G, JSON.stringify(Object.fromEntries(campos.map((n) => [n, co[n].value])))); } catch { /* sin almacenamiento */ } };
    co.addEventListener("change", guardar);
    co.addEventListener("keydown", (e) => { if (e.key !== "Enter" || !e.target.matches("input:not([type=checkbox])")) return; e.preventDefault(); const c = $$("input,select,button", co); c[c.indexOf(e.target) + 1]?.focus(); });
    const err = $("[data-co-err]"), btn = $("[data-pay]");
    const busy = (b) => { btn.classList.toggle("is-busy", b); btn.setAttribute("aria-busy", String(b)); btn.textContent = b ? "Abriendo Mercado Pago…" : btn.dataset.label; };
    const fail = (h) => { err.innerHTML = h; err.hidden = false; err.scrollIntoView({ block: "center" }); busy(false); };
    co.addEventListener("submit", async (e) => {
      e.preventDefault(); if (btn.classList.contains("is-busy")) return; err.hidden = true;
      const bad = Object.keys(R).filter((n) => !check(n)), terms = mark(co.acepto, co.acepto.checked ? "" : "Para continuar, acepta los términos y la política de datos.");
      if (bad.length || !terms) { (bad.length ? co[bad[0]] : co.acepto).focus(); return; }
      const l = bag.read(); if (!l.length) return;
      busy(true); guardar();
      try {
        const r = await fetch("/api/crear-pago", { method: "POST", headers: { "Content-Type": "application/json" }, signal: AbortSignal.timeout(20000), body: JSON.stringify({
          total: bag.total(l) + (ship(bag.total(l)) || 0), items: l, comprador: Object.fromEntries([...Object.keys(R), "indicaciones"].map((n) => [n, n === "telefono" ? cel(co[n].value) : co[n].value.trim()])), acepto: true }) });
        const d = await r.json().catch(() => ({}));
        if (r.ok && /^https:\/\/([\w-]+\.)*mercadopago\.com(\.co)?\//.test(d.url || "")) {
          try { localStorage.setItem(PED, JSON.stringify({ ref: d.pedido, l })); } catch { /* sin almacenamiento */ }
          location.href = d.url; return;
        }
        if (r.status === 409) fail(`<p><strong>${esc(d.mensaje)}</strong></p><p><a href="${ROOT}bolsa/">Revisar mi bolsa</a></p>`);
        else if (r.status === 422) fail(`<p><strong>${esc(d.mensaje)}</strong></p>`);
        else if (r.status === 502) fail("<p><strong>Mercado Pago no respondió.</strong></p><p>No se hizo ningún cobro. Intenta de nuevo en un momento.</p>");
        else if ([404, 405, 503].includes(r.status)) fail(`<p><strong>Los pagos en línea todavía no están activos.</strong></p><p>No se hizo ningún cobro. Puedes pedir tu bolso por <a href="${DM}" target="_blank" rel="noopener">mensaje en Instagram</a>.</p>`);
        else fail("<p><strong>No pudimos abrir el pago.</strong></p><p>No se hizo ningún cobro. Intenta de nuevo en un momento.</p>");
      } catch { fail("<p><strong>Parece que no hay conexión.</strong></p><p>No se hizo ningún cobro. Revisa tu internet e intenta de nuevo.</p>"); }
    });
    addEventListener("pageshow", () => { busy(false); draw(); });
  }

  /* ---------- Regreso de Mercado Pago: el estado lo confirma el servidor, no la URL ---------- */
  const ok = $("[data-ok]");
  if (ok) {
    const q = new URLSearchParams(location.search), id = q.get("payment_id") || q.get("collection_id"), ref = q.get("external_reference");
    const say = (t, p, d) => {
      $("[data-ok-t]", ok).textContent = t; $("[data-ok-p]", ok).textContent = p; $("[data-ok-b]", ok).hidden = false;
      if (d) { const dl = $("[data-ok-d]", ok); dl.hidden = false; dl.innerHTML = d.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join(""); }
    };
    const retry = () => { const a = $("[data-ok-a]", ok); a.textContent = "Volver a intentar"; a.href = `${ROOT}checkout/`; a.classList.remove("btn--line"); };
    let ped = {}; try { ped = JSON.parse(localStorage.getItem(PED) || "{}") || {}; } catch { /* sin almacenamiento */ }
    /* La bolsa se vacía una sola vez y solo por el pedido que se pagó. */
    const cerrar = (muestra) => {
      if (ped.ref !== ref) return;
      if (!ped.listo) { bag.write([]); try { localStorage.setItem(PED, JSON.stringify({ ...ped, listo: 1 })); sessionStorage.removeItem("fauna.datos"); } catch { /* sin almacenamiento */ } }
      if (muestra) $("[data-ok-l]", ok).innerHTML = ped.l.filter((x) => Object.hasOwn(CAT, x.sku)).map((x, i) => line(x, i, false)).join("");
    };
    const guardada = () => (bag.read().length ? " Tu bolsa sigue guardada." : "");
    (async () => {
      if (!ref) { say("No encontramos un pedido en este enlace", "Si acabas de pagar, revisa el correo de Mercado Pago antes de intentarlo otra vez."); return; }
      if (!id || id === "null") { say("El pago no se completó", `Volviste a la tienda antes de terminar el pago.${guardada()}`); if (bag.read().length) retry(); return; }
      for (let k = 0; k < 4; k++) {
        try {
          const r = await fetch(`/api/estado?pago=${encodeURIComponent(id)}&pedido=${encodeURIComponent(ref)}`, { signal: AbortSignal.timeout(6000) });
          if (r.ok) {
            const d = await r.json(), det = [["Pedido", d.pedido], ["Total pagado", `${cop(d.total)} COP`]];
            if (Z.modo !== "fijo") det.push(["Envío", "Se paga aparte"]);
            if (d.estado === "approved") { cerrar(true); say("Ya es tuyo", `Mercado Pago aprobó tu pago y recibimos tu pedido.${Z.modo !== "fijo" ? " El envío depende de tu ciudad y lo coordinamos contigo." : ""} Guarda el número por si necesitas escribirnos.`, det); return; }
            if (d.estado === "rejected" || d.estado === "cancelled") { say("El pago no fue aprobado", `No se hizo ningún cobro. Prueba con otra tarjeta o consulta con tu banco.${guardada()}`); retry(); return; }
            if (d.estado === "refunded" || d.estado === "charged_back") { say("Este pago fue devuelto", "Mercado Pago registra la devolución de este pedido. Si tienes dudas, escríbenos con este número.", [["Pedido", d.pedido]]); return; }
            if (k === 3) { cerrar(true); say("Tu pago está en revisión", "Mercado Pago lo está validando y te avisará por correo. No tienes que pagar de nuevo.", [["Pedido", d.pedido]]); return; }
          }
        } catch { /* reintenta */ }
        await new Promise((z) => setTimeout(z, 2500));
      }
      say("No pudimos confirmar tu pago", "No pagues de nuevo todavía. Revisa si te llegó el correo de Mercado Pago y escríbenos con este número.", [["Pedido", ref]]);
    })();
  }

  /* ---------- Novedades (Netlify Forms) ---------- */
  $$("[data-news]").forEach((f) => f.addEventListener("submit", async (e) => {
    e.preventDefault(); const m = $("[data-news-msg]", f);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(f.email.value.trim())) { m.textContent = "Revisa el correo."; f.email.focus(); return; }
    if (!f.autorizacion.checked) { m.textContent = "Falta tu autorización para escribirte."; return; }
    try {
      const r = await fetch("/", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(new FormData(f)) });
      if (!r.ok) throw 0; m.textContent = "Listo. Te escribimos cuando haya tonos nuevos."; f.reset();
    } catch { m.textContent = "La suscripción aún no está activa y tu correo no se guardó. Síguenos en Instagram mientras tanto."; }
  }));

  draw();
})();
