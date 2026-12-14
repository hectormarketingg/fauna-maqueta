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
  const body = document.body;

  /* ---------- Bolsa ---------- */
  const bag = {
    read() {
      try {
        const r = JSON.parse(localStorage.getItem(KEY) || "[]");
        return Array.isArray(r) ? r.filter((l) => CAT[l.sku] && !CAT[l.sku].a && l.sku in CAT && (l.strap in CAT[l.sku].s || !Object.keys(CAT[l.sku].s).length)) : [];
      } catch { return []; }
    },
    write(l) { try { localStorage.setItem(KEY, JSON.stringify(l)); } catch { /* navegación privada */ } draw(); },
    add(sku, strap) {
      const l = this.read(), hit = l.find((x) => x.sku === sku && x.strap === strap);
      if (hit) hit.qty = Math.min(MAX, hit.qty + 1); else l.push({ sku, strap, qty: 1 });
      this.write(l);
    },
    total(l = this.read()) { return l.reduce((a, x) => a + CAT[x.sku].p * x.qty, 0); },
  };
  const photo = (l) => CAT[l.sku].s[l.strap] || CAT[l.sku].i;
  const line = (l, i, edit) => {
    const p = CAT[l.sku];
    return `<div class="ln"><a href="${p.u}" tabindex="-1" aria-hidden="true"><img src="${photo(l)}" alt="" width="96" height="120"></a><div>
      <p class="ln__t"><a href="${p.u}">${esc(p.n)}</a><span>${cop(p.p * l.qty)}</span></p><small>Strap ${esc(l.strap.toLowerCase())}${edit ? "" : ` · Cantidad ${l.qty}`}</small>
      ${edit ? `<div class="ln__c"><div class="qty"><button type="button" data-q="${i},-1" aria-label="Quitar uno" ${l.qty < 2 ? "disabled" : ""}>−</button><output>${l.qty}</output><button type="button" data-q="${i},1" aria-label="Agregar uno" ${l.qty >= MAX ? "disabled" : ""}>+</button></div><button type="button" class="ln__x" data-rm="${i}">Eliminar</button></div>` : ""}</div></div>`;
  };
  const Z = window.FAUNA_ENVIO || {};
  const ship = (t) => (Z.modo !== "fijo" ? null : Z.gratis_desde && t >= Z.gratis_desde ? 0 : Z.valor);
  const sum = (l, go) => { const t = bag.total(l), z = ship(t); return `<dl class="sum"><div><dt>Envío</dt><dd>${z === null ? "Se paga aparte" : z ? cop(z) : "Gratis"}</dd></div><div class="tot"><dt>Total</dt><dd>${cop(t + (z || 0))}</dd></div></dl>${go ? `<a class="btn" href="${ROOT}checkout/">Finalizar compra</a>` : ""}`; };

  function draw() {
    const l = bag.read(), n = l.reduce((a, x) => a + x.qty, 0);
    $$("[data-cart-count]").forEach((x) => { x.textContent = n; });
    $$("[data-cart-open]").forEach((x) => x.setAttribute("aria-label", `Bolsa, ${n} ${n === 1 ? "artículo" : "artículos"}`));
    $$("[data-cart-lines]").forEach((x) => { x.innerHTML = l.length ? l.map((y, i) => line(y, i, true)).join("") : `<div class="mt"><p>Aún no has elegido ninguno.</p><a class="btn" href="${ROOT}tienda/">Ver los bolsos</a></div>`; });
    $$("[data-cart-foot]").forEach((x) => { x.hidden = !l.length; x.innerHTML = l.length ? sum(l, true) : ""; });
    const co = $("[data-co-lines]");
    if (co) {
      co.innerHTML = l.length ? l.map((y, i) => line(y, i, false)).join("") + sum(l, false) : `<div class="mt"><p>Tu bolsa está vacía.</p><a class="lnk" href="${ROOT}tienda/">Ver los bolsos</a></div>`;
      $("[data-pay]").disabled = !l.length;
    }
  }
  addEventListener("storage", (e) => { if (e.key === KEY) draw(); });

  /* ---------- Capas ---------- */
  const scrim = $("[data-scrim]");
  let layer = null, back = null;
  const tabbable = (r) => $$("a[href],button:not([disabled]),input:not([disabled]),select", r).filter((x) => x.offsetParent && x.tabIndex >= 0);
  const open = (el) => {
    if (layer) close(false);
    back = document.activeElement; layer = el; el.hidden = false; scrim.hidden = el.id !== "drawer"; body.style.overflow = "hidden";
    $("[data-menu-open]").setAttribute("aria-expanded", String(el.id === "menu"));
    requestAnimationFrame(() => tabbable(el)[0]?.focus());
  };
  const close = (f = true) => {
    if (!layer) return;
    layer.hidden = true; scrim.hidden = true; body.style.overflow = ""; layer = null; $("[data-menu-open]").setAttribute("aria-expanded", "false");
    if (f) back?.focus();
  };
  addEventListener("keydown", (e) => {
    if (!layer) return;
    if (e.key === "Escape") close();
    if (e.key === "Tab") {
      const t = tabbable(layer), a = t[0], z = t[t.length - 1];
      if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
    }
  });
  document.addEventListener("click", (e) => {
    const t = e.target, on = (s) => t.closest(s);
    if (on("[data-menu-open]")) open($("#menu"));
    else if (on("[data-menu-close],[data-cart-close]") || t === scrim) close();
    else if (on("[data-cart-open]") && !body.matches(".pg-cart,.pg-co")) { e.preventDefault(); open($("#drawer")); }
    else if (on("[data-q]")) { const [i, d] = on("[data-q]").dataset.q.split(",").map(Number), l = bag.read(); if (l[i]) { l[i].qty = Math.max(1, Math.min(MAX, l[i].qty + d)); bag.write(l); $(`[data-q="${i},${d}"]:not([disabled])`, layer || document)?.focus(); } }
    else if (on("[data-rm]")) { const l = bag.read(); l.splice(+on("[data-rm]").dataset.rm, 1); bag.write(l); if (layer) tabbable(layer)[0]?.focus(); }
    const vt = on("[data-vt]");
    if (vt) { const im = $("img", vt); if (im) im.style.viewTransitionName = "bolso"; }
  });
  addEventListener("pageshow", () => $$("[data-vt] img").forEach((i) => { i.style.viewTransitionName = ""; }));

  /* ---------- Encabezado sobre la portada ---------- */
  const hdr = $("[data-hdr]"), hero = $(".hero");
  if (hdr.matches(".hdr--over") && hero) new IntersectionObserver(([x]) => hdr.classList.toggle("is-on", !x.isIntersecting), { rootMargin: "-50% 0px 0px" }).observe(hero);

  /* ---------- Arma la tuya ---------- */
  const at = $("[data-atelier]");
  if (at) {
    const D = JSON.parse($("[data-atelier-data]", at).textContent), f = $("[data-atelier-form]", at), view = $("[data-atelier-view]", at), box = $("[data-atelier-straps]", at);
    const bead = { Café: "ccccc", Blanco: "bbbbb", Combinado: "cbcbc" };
    const beads = (s) => `<span class="beads" aria-hidden="true">${[...bead[s]].map((c) => `<i class="b${c}"></i>`).join("")}</span>`;
    const sizes = $("img", view).sizes; let turn = 0;
    const show = (sku, strap) => {
      const p = D[sku].s[strap], im = new Image(), me = ++turn;
      im.sizes = sizes; im.srcset = /\.avif/.test($("img", view)?.currentSrc || "") ? p.avif : p.webp; im.src = p.src; im.alt = p.alt;
      (im.decode ? im.decode().catch(() => {}) : Promise.resolve()).then(() => {
        if (me !== turn) return;
        view.append(im); setTimeout(() => [...view.children].slice(0, -1).forEach((o) => o.remove()), 750);
      });
    };
    f.addEventListener("change", (e) => {
      const sku = f.tono.value, d = D[sku], opts = Object.keys(d.s);
      if (e.target.name === "tono") {
        const keep = opts.includes(f.strap.value) ? f.strap.value : opts[0];
        box.innerHTML = opts.map((s) => `<label class="strap"><input type="radio" name="strap" value="${s}"${s === keep ? " checked" : ""}><span>${beads(s)}<em>${s}</em></span></label>`).join("");
        $("[data-atelier-name]", at).textContent = `Fauna Mini ${d.c}`; $("[data-atelier-link]", at).href = d.u;
      }
      show(sku, f.strap.value);
    });
    f.addEventListener("submit", (e) => { e.preventDefault(); bag.add(f.tono.value, f.strap.value); open($("#drawer")); });
  }

  /* ---------- Ficha ---------- */
  const pdp = $("[data-pdp]");
  if (pdp) {
    const f = $("[data-add-form]", pdp), track = $("[data-track]", pdp), slides = $$(".g__s", track), pos = $("[data-pos]", pdp);
    const vis = () => slides.filter((s) => !s.hidden);
    const count = () => { const v = vis(); pos.textContent = v.length > 1 ? `${Math.min(v.length, Math.round(track.scrollLeft / track.clientWidth) + 1)} / ${v.length}` : ""; };
    const first = () => { slides.forEach((s) => s.classList.remove("is-first")); vis()[0]?.classList.add("is-first"); };
    $("img", vis()[0]).style.viewTransitionName = "bolso";
    const pick = (s, anim) => {
      slides.forEach((x) => { if (!x.dataset.strap) return; const on = x.dataset.strap === s; x.classList.toggle("is-new", on && x.hidden && anim); x.hidden = !on; });
      first(); track.scrollTo({ left: 0 }); count();
    };
    f.addEventListener("change", () => pick(f.strap.value, true));
    const want = new URLSearchParams(location.search).get("strap"), r = want && $$("input[name=strap]", f).find((x) => x.value === want);
    if (r) { r.checked = true; pick(want, false); }
    first(); count(); track.addEventListener("scroll", count, { passive: true });
    const add = () => { bag.add(pdp.dataset.sku, f.strap.value); open($("#drawer")); };
    f.addEventListener("submit", (e) => { e.preventDefault(); add(); });
    const bb = $("[data-buybar]"), main = $("[data-add]", f);
    if (bb && main) { new IntersectionObserver(([x]) => bb.classList.toggle("is-on", !x.isIntersecting && x.boundingClientRect.top < 0)).observe(main); $("[data-buybar-add]").addEventListener("click", add); }

    const lb = $("[data-lb]"), G = JSON.parse($("[data-gallery]", pdp).dataset.images), st = $("[data-lb-s]", lb), im = $("[data-lb-i]", lb); let i = 0;
    const go = (k) => { i = k; st.classList.remove("is-z"); im.src = G[i].src; im.alt = G[i].alt; };
    const step = (d) => { const v = vis().map((s) => +s.dataset.zoom); go(v[(v.indexOf(i) + d + v.length) % v.length]); };
    slides.forEach((s) => s.addEventListener("click", () => { go(+s.dataset.zoom); lb.showModal(); body.style.overflow = "hidden"; }));
    lb.addEventListener("close", () => { body.style.overflow = ""; });
    $("[data-lb-x]").addEventListener("click", () => lb.close()); $("[data-lb-p]").addEventListener("click", () => step(-1)); $("[data-lb-n]").addEventListener("click", () => step(1));
    lb.addEventListener("keydown", (e) => { if (e.key === "ArrowRight") step(1); if (e.key === "ArrowLeft") step(-1); });
    const aim = (e) => { const b = st.getBoundingClientRect(); im.style.transformOrigin = `${((e.clientX - b.left) / b.width) * 100}% ${((e.clientY - b.top) / b.height) * 100}%`; };
    st.addEventListener("click", (e) => { aim(e); st.classList.toggle("is-z"); }); st.addEventListener("pointermove", (e) => { if (st.classList.contains("is-z")) aim(e); });
  }

  /* ---------- Tienda ---------- */
  const plp = $("[data-plp]");
  if (plp) {
    const f = $("[data-filters]", plp), grid = $("[data-grid]", plp), cards = $$(".card", grid), tile = $(".grid__tile", grid);
    const q = new URLSearchParams(location.search);
    (q.get("tono") || "").split(",").forEach((c) => $$("input[name=color]", f).forEach((x) => { if (x.value === c) x.checked = true; }));
    if (q.get("disponibles")) f.disponibles.checked = true;
    if (q.get("orden")) f.orden.value = q.get("orden");
    let last = "", first = true;
    const apply = () => {
      const c = $$("input[name=color]:checked", f).map((x) => x.value), d = f.disponibles.checked, o = f.orden.value; let n = 0;
      const pure = !c.length && !o && !d;
      if (o !== last) [...cards].sort((a, b) => (o ? (o === "asc" ? 1 : -1) * (a.dataset.price - b.dataset.price) : 0) || cards.indexOf(a) - cards.indexOf(b)).forEach((x) => grid.append(x));
      if (tile) { tile.hidden = !pure; if (pure && !first) cards[4] ? grid.insertBefore(tile, cards[4]) : grid.append(tile); }
      cards.forEach((x) => { const ok = (!c.length || c.includes(x.dataset.color)) && (!d || x.dataset.out === "0"); x.hidden = !ok; n += ok; });
      $("[data-count]", plp).textContent = `${n} ${n === 1 ? "bolso" : "bolsos"}`; $("[data-none]", plp).hidden = n > 0;
      last = o; first = false;
      const p = new URLSearchParams(); if (c.length) p.set("tono", c.join(",")); if (d) p.set("disponibles", "1"); if (o) p.set("orden", o);
      history.replaceState(null, "", p.size ? `?${p}` : location.pathname);
    };
    f.addEventListener("change", apply); $("[data-reset]", plp).addEventListener("click", () => { f.reset(); apply(); });
    if (q.get("tono")) $(".flt", f).open = true;
    apply();
  }

  /* ---------- Pago con Mercado Pago ---------- */
  const co = $("[data-co]");
  if (co) {
    const R = {
      nombre: [(v) => v.trim().split(/\s+/).length > 1 && v.trim().length > 4, "Escribe tu nombre y tu apellido."],
      email: [(v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()), "Revisa el correo: ahí llega la confirmación."],
      telefono: [(v) => /^3\d{9}$/.test(v), "Escribe un celular de 10 dígitos que empiece por 3."],
      departamento: [(v) => !!v, "Elige el departamento."], ciudad: [(v) => v.trim().length > 2, "Escribe la ciudad o el municipio."],
      direccion: [(v) => v.trim().length > 7, "Escribe la dirección completa y el barrio."],
    };
    const mark = (el, msg) => { $(`#${el.id}-e`).textContent = msg; el.setAttribute("aria-invalid", String(!!msg)); return !msg; };
    const check = (n) => mark(co[n], R[n][0](co[n].value) ? "" : R[n][1]);
    Object.keys(R).forEach((n) => co[n].addEventListener("blur", () => { if (co[n].value) check(n); }));
    co.telefono.addEventListener("input", (e) => { e.target.value = e.target.value.replace(/\D/g, "").replace(/^57(?=3\d{9})/, "").slice(0, 10); });
    const err = $("[data-co-err]"), btn = $("[data-pay]"), label = btn.textContent;
    const busy = (b) => { btn.disabled = b; btn.textContent = b ? "Abriendo Mercado Pago…" : label; };
    const fail = (h) => { err.innerHTML = h; err.hidden = false; err.scrollIntoView({ block: "center" }); busy(false); };
    const dm = "https://ig.me/m/fauna.col";
    co.addEventListener("submit", async (e) => {
      e.preventDefault(); err.hidden = true;
      const bad = Object.keys(R).filter((n) => !check(n)), terms = mark(co.acepto, co.acepto.checked ? "" : "Para continuar, acepta los términos y la política de datos.");
      if (bad.length || !terms) { (bad.length ? co[bad[0]] : co.acepto).focus(); return; }
      const l = bag.read(); if (!l.length) return;
      busy(true);
      try {
        const r = await fetch("/api/crear-pago", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({
          items: l, comprador: Object.fromEntries([...Object.keys(R), "indicaciones"].map((n) => [n, co[n].value.trim()])), acepto: true }) });
        const d = await r.json().catch(() => ({}));
        if (r.ok && /^https:\/\/([\w-]+\.)*mercadopago\.com(\.co)?\//.test(d.url || "")) { location.href = d.url; return; }
        if (r.status === 409) fail(`<p><strong>${esc(d.mensaje)}</strong></p><p><a href="${ROOT}bolsa/">Revisar mi bolsa</a></p>`);
        else if (r.status === 422) fail(`<p><strong>${esc(d.mensaje)}</strong></p>`);
        else if (r.status === 502) fail("<p><strong>Mercado Pago no respondió.</strong></p><p>No se hizo ningún cobro. Intenta de nuevo en un momento.</p>");
        else fail(`<p><strong>Los pagos en línea todavía no están activos.</strong></p><p>No se hizo ningún cobro. Puedes pedir tu bolso por <a href="${dm}" target="_blank" rel="noopener">mensaje en Instagram</a>.</p>`);
      } catch { fail("<p><strong>Parece que no hay conexión.</strong></p><p>No se hizo ningún cobro. Revisa tu internet e intenta de nuevo.</p>"); }
    });
    addEventListener("pageshow", () => { busy(false); draw(); });
  }

  /* ---------- Regreso de Mercado Pago: el estado lo confirma el servidor, no la URL ---------- */
  const ok = $("[data-ok]");
  if (ok) {
    const q = new URLSearchParams(location.search), id = q.get("payment_id") || q.get("collection_id"), ref = q.get("external_reference");
    const say = (t, p, d) => {
      $("[data-ok-t]", ok).textContent = t; $("[data-ok-p]", ok).textContent = p;
      if (d) { const dl = $("[data-ok-d]", ok); dl.hidden = false; dl.innerHTML = d.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join(""); }
    };
    const retry = () => { const a = $("[data-ok-a]", ok); a.textContent = "Volver a intentar"; a.href = `${ROOT}checkout/`; };
    (async () => {
      if (!id || id === "null" || !ref) { say("El pago no se completó", "No se hizo ningún cobro y tu bolsa sigue guardada."); retry(); return; }
      for (let k = 0; k < 4; k++) {
        try {
          const r = await fetch(`/api/estado?pago=${encodeURIComponent(id)}&pedido=${encodeURIComponent(ref)}`);
          if (r.ok) {
            const d = await r.json(), det = [["Pedido", d.pedido], ["Total pagado", `${cop(d.total)} COP`]];
            if (d.estado === "approved") { bag.write([]); say("Ya es tuyo", "Mercado Pago aprobó tu pago y recibimos tu pedido. Guarda el número por si necesitas escribirnos.", det); return; }
            if (d.estado === "rejected" || d.estado === "cancelled") { say("El pago no fue aprobado", "No se hizo ningún cobro. Prueba con otra tarjeta o consulta con tu banco."); retry(); return; }
            if (k === 3) { say("Tu pago está en revisión", "Mercado Pago lo está validando y te avisará por correo. No tienes que pagar de nuevo.", [["Pedido", d.pedido]]); return; }
          }
        } catch { /* reintenta */ }
        await new Promise((z) => setTimeout(z, 2500));
      }
      say("No pudimos confirmar el estado", "Si te llegó el correo de aprobación de Mercado Pago, recibimos tu pago. Escríbenos con este número.", [["Pedido", ref]]);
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
