// Lógica compartida del cobro con Mercado Pago (Checkout Pro). Sin dependencias.
import { createHmac, timingSafeEqual, randomInt } from "node:crypto";
import { PRODUCTOS, ENVIO, PAGOS, DEPARTAMENTOS } from "./catalogo.mjs";

export const MP = "https://api.mercadopago.com";
export const json = (status, body) => new Response(JSON.stringify(body), {
  status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
});

export class Invalido extends Error { constructor(msg, status = 422) { super(msg); this.status = status; } }

const texto = (v, max) => String(v ?? "").replace(/[\u0000-\u001f\u007f]+/g, " ").trim().slice(0, max);

/** Valida la bolsa contra el catálogo del servidor. Ignora cualquier precio que mande el navegador. */
export function leerItems(items) {
  if (!Array.isArray(items) || !items.length || items.length > 30) throw new Invalido("Tu bolsa está vacía.");
  return items.map((i) => {
    const p = Object.hasOwn(PRODUCTOS, String(i?.sku)) ? PRODUCTOS[i.sku] : null;
    if (!p) throw new Invalido("Uno de los bolsos ya no está en la tienda.", 409);
    if (p.agotado) throw new Invalido(`${p.nombre} se agotó.`, 409);
    if (!p.straps.includes(i.strap)) throw new Invalido(`Ese strap no está disponible para ${p.nombre}.`, 409);
    if (!Number.isInteger(i.qty) || i.qty < 1 || i.qty > 5) throw new Invalido("Revisa las cantidades de tu bolsa.");
    return { sku: i.sku, strap: i.strap, qty: i.qty, nombre: p.nombre, precio: p.precio, foto: p.fotos[i.strap] || p.foto };
  });
}

export function leerComprador(c = {}) {
  const r = {
    nombre: texto(c.nombre, 80), email: texto(c.email, 120).toLowerCase(), telefono: texto(c.telefono, 20).replace(/\D/g, ""),
    departamento: texto(c.departamento, 60), ciudad: texto(c.ciudad, 60), direccion: texto(c.direccion, 140), indicaciones: texto(c.indicaciones, 200),
  };
  if (r.nombre.split(/\s+/).length < 2) throw new Invalido("Escribe tu nombre y tu apellido.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(r.email)) throw new Invalido("Revisa el correo electrónico.");
  if (!/^3\d{9}$/.test(r.telefono)) throw new Invalido("Revisa el número de celular.");
  if (!DEPARTAMENTOS.includes(r.departamento)) throw new Invalido("Elige el departamento.");
  if (r.ciudad.length < 3) throw new Invalido("Escribe la ciudad.");
  if (r.direccion.length < 8) throw new Invalido("Escribe la dirección completa.");
  return r;
}

export const subtotal = (items) => items.reduce((a, i) => a + i.precio * i.qty, 0);
export const costoEnvio = (total, z = ENVIO) => (z.modo !== "fijo" ? 0 : z.gratis_desde && total >= z.gratis_desde ? 0 : z.valor);

export function nuevoPedido(d = new Date()) {
  const f = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota", year: "2-digit", month: "2-digit", day: "2-digit" }).format(d).replace(/\D/g, "");
  const abc = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  return `FAU-${f}-${Array.from({ length: 6 }, () => abc[randomInt(abc.length)]).join("")}`;
}

export function preferencia({ items, comprador: c, pedido, sitio }) {
  const total = subtotal(items), envio = costoEnvio(total);
  const [name, ...resto] = c.nombre.split(/\s+/);
  const regreso = `${sitio}/gracias/`;
  return {
    items: items.map((i) => ({
      id: i.sku, title: `${i.nombre}, strap ${i.strap.toLowerCase()}`, description: "Bolso de cuero vegano hecho a mano", category_id: "fashion",
      picture_url: `${sitio}/${i.foto}`, quantity: i.qty, currency_id: "COP", unit_price: i.precio,
    })),
    payer: { name, surname: resto.join(" "), email: c.email, phone: { area_code: "57", number: c.telefono }, address: { street_name: `${c.direccion}, ${c.ciudad}, ${c.departamento}` } },
    ...(envio ? { shipments: { cost: envio, mode: "not_specified" } } : {}),
    back_urls: { success: regreso, failure: regreso, pending: regreso },
    ...(sitio.startsWith("https://") ? { auto_return: "approved", notification_url: `${sitio}/api/notificacion?source_news=webhooks` } : {}),
    payment_methods: { excluded_payment_types: PAGOS.excluir_tipos.map((id) => ({ id })) },
    statement_descriptor: PAGOS.descriptor,
    external_reference: pedido,
    // Viaja con el pago: así el aviso de Mercado Pago trae todo lo necesario para despachar.
    metadata: {
      pedido, total: total + envio, envio, nombre: c.nombre, email: c.email, telefono: c.telefono, departamento: c.departamento, ciudad: c.ciudad,
      direccion: c.direccion, indicaciones: c.indicaciones, productos: items.map((i) => `${i.qty} x ${i.nombre} (strap ${i.strap.toLowerCase()}) [${i.sku}]`).join(" | "),
    },
  };
}

export async function mp(ruta, token, init = {}) {
  const r = await fetch(MP + ruta, { ...init, signal: AbortSignal.timeout(9000), headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", ...init.headers } });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(`Mercado Pago ${r.status}: ${d.message || d.error || "sin detalle"}`); e.status = r.status; throw e; }
  return d;
}

/** Firma x-signature de los webhooks: HMAC-SHA256 de "id:..;request-id:..;ts:..;" con la clave secreta. */
export function firmaValida({ firma, requestId, dataId, secreto }) {
  const p = Object.fromEntries(String(firma || "").split(",").map((x) => x.split("=").map((y) => y.trim())));
  if (!p.ts || !/^[0-9a-f]{64}$/i.test(p.v1 || "")) return false;
  const m = [dataId && `id:${String(dataId).toLowerCase()};`, requestId && `request-id:${requestId};`, `ts:${p.ts};`].filter(Boolean).join("");
  return timingSafeEqual(createHmac("sha256", secreto).update(m).digest(), Buffer.from(p.v1, "hex"));
}
