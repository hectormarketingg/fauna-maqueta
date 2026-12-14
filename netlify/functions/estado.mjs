// GET /api/estado?pago=&pedido=: estado real del pago para la página de gracias. Exige que ambos números coincidan.
import { json, mp } from "../lib/pagos.mjs";

export default async (req) => {
  const token = process.env.MP_ACCESS_TOKEN, q = new URL(req.url).searchParams, id = q.get("pago"), pedido = q.get("pedido");
  if (!token) return json(503, {});
  if (!/^\d{1,20}$/.test(id || "") || !/^FAU-\d{6}-[A-Z0-9]{6}$/.test(pedido || "")) return json(400, {});
  try {
    const p = await mp(`/v1/payments/${id}`, token);
    if (p.external_reference !== pedido) return json(404, {});
    return json(200, { estado: p.status, pedido, total: p.transaction_details?.total_paid_amount ?? p.transaction_amount });
  } catch (e) {
    return json(e.status === 404 ? 404 : 502, {});
  }
};

export const config = { path: "/api/estado" };
