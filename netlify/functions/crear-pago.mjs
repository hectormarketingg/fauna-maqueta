// POST /api/crear-pago: valida el pedido y devuelve la página de pago de Mercado Pago.
import { Invalido, json, leerComprador, leerItems, mp, nuevoPedido, preferencia } from "../lib/pagos.mjs";

export default async (req) => {
  if (req.method !== "POST") return json(405, { error: "metodo" });
  const token = process.env.MP_ACCESS_TOKEN;
  if (!token) return json(503, { error: "pagos_inactivos" });
  try {
    const raw = await req.text();
    if (raw.length > 20000) throw new Invalido("El pedido es demasiado grande.");
    let d; try { d = JSON.parse(raw); } catch { throw new Invalido("No pudimos leer el pedido."); }
    const items = leerItems(d?.items), comprador = leerComprador(d?.comprador);
    if (d.acepto !== true) throw new Invalido("Acepta los términos para continuar.");
    const sitio = (process.env.URL || new URL(req.url).origin).replace(/\/$/, ""), pedido = nuevoPedido();
    const p = await mp("/checkout/preferences", token, { method: "POST", headers: { "X-Idempotency-Key": pedido }, body: JSON.stringify(preferencia({ items, comprador, pedido, sitio })) });
    return json(200, { url: p.init_point, pedido });
  } catch (e) {
    if (e instanceof Invalido) return json(e.status, { mensaje: e.message });
    console.error("crear-pago", e.message); // nunca datos del comprador
    return json(502, { error: "mercado_pago" });
  }
};

export const config = { path: "/api/crear-pago" };
