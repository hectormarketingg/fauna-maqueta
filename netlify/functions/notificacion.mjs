// POST /api/notificacion: aviso de Mercado Pago. Solo registra el pedido si el pago está aprobado de verdad.
import { firmaValida, json, mp } from "../lib/pagos.mjs";

export async function registrar(pago, sitio) {
  const m = pago.metadata || {}, cuadra = pago.currency_id === "COP" && Number(pago.transaction_amount) + Number(pago.shipping_amount || 0) >= Number(m.total);
  const campos = {
    "form-name": "pedidos", pedido: m.pedido, pago: String(pago.id), estado: cuadra ? (pago.live_mode === false ? "PRUEBA, no despachar" : "PAGADO") : "REVISAR: el valor pagado no coincide",
    nombre: m.nombre, email: m.email, telefono: m.telefono, departamento: m.departamento, ciudad: m.ciudad, direccion: m.direccion, indicaciones: m.indicaciones,
    productos: m.productos, total: String(pago.transaction_amount), envio: m.envio ? String(m.envio) : "No cobrado en la web",
    clave: process.env.PEDIDOS_CLAVE || "SIN CLAVE: confirma el pago en Mercado Pago antes de despachar",
  };
  const r = await fetch(`${sitio}/`, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(Object.entries(campos).map(([k, v]) => [k, v ?? ""])) });
  if (!r.ok) throw new Error(`no se pudo registrar el pedido (${r.status})`);
  console.log("pedido registrado", m.pedido, pago.id); // sin datos personales
}

export default async (req) => {
  if (req.method !== "POST") return json(405, {});
  const token = process.env.MP_ACCESS_TOKEN, secreto = process.env.MP_WEBHOOK_SECRET;
  if (!token) return json(503, {});
  const u = new URL(req.url), b = await req.json().catch(() => ({}));
  const tipo = u.searchParams.get("type") || u.searchParams.get("topic") || b.type, id = u.searchParams.get("data.id") || b?.data?.id || u.searchParams.get("id");
  if (secreto && !firmaValida({ firma: req.headers.get("x-signature"), requestId: req.headers.get("x-request-id"), dataId: u.searchParams.get("data.id"), secreto })) return json(401, {});
  if (tipo !== "payment" || !/^\d{1,20}$/.test(String(id))) return json(200, { ignorado: true });
  try {
    const pago = await mp(`/v1/payments/${id}`, token); // la verdad la tiene Mercado Pago, no el aviso
    if (pago.status === "approved" && String(pago.external_reference || "").startsWith("FAU-")) await registrar(pago, (process.env.URL || u.origin).replace(/\/$/, ""));
    return json(200, { ok: true });
  } catch (e) {
    console.error("notificacion", id, e.message);
    return json(e.status === 404 ? 200 : 500, {}); // con 500 Mercado Pago reintenta
  }
};

export const config = { path: "/api/notificacion" };
