import { BUSINESS, money } from "../data/config";
import type { CartItem, Order } from "../types";

export const modeLabel = (mode: string) =>
  mode === "aqui"
    ? "Para comer aquí"
    : mode === "llevar"
      ? "Para llevar"
      : "Mixto (ver platillos)";

export function makeFolio() {
  const d = new Date();
  const pad = (n: number) => n.toString().padStart(2, "0");
  const rand = Math.floor(100 + Math.random() * 900);
  return `FD-${pad(d.getDate())}${pad(d.getMonth() + 1)}-${pad(d.getHours())}${pad(d.getMinutes())}${rand}`;
}

function itemLines(item: CartItem) {
  const lines: string[] = [];
  lines.push(`• ${item.qty}× ${item.name} — ${money(item.total)}`);
  lines.push(`   Servicio: ${modeLabel(item.mode)}`);
  if (item.options.length) lines.push(`   Extras: ${item.options.join(", ")}`);
  if (item.sauces.length) {
    const how =
      item.sauceMode === "mixtas"
        ? "revueltas"
        : item.sauceMode === "aparte"
          ? "aparte, en recipiente separado"
          : "seccionadas / por partes";
    lines.push(
      `   Salsas (${item.sauces.length}/4, ${how}): ${item.sauces.join(" + ")}`,
    );
  } else {
    lines.push("   Salsas: sin salsa");
  }
  if (item.note.trim()) lines.push(`   Nota: ${item.note.trim()}`);
  return lines;
}

/** Construye el texto plano del pedido, listo para WhatsApp. */
export function buildOrderMessage(order: Order) {
  const lines: string[] = []
  lines.push(`*NUEVO PEDIDO · ${BUSINESS.name}*`)
  lines.push(`Folio: ${order.folio}`)
  lines.push(`Cliente: ${order.customer}`)
  lines.push(`Servicio general: ${modeLabel(order.mode)}`)
  if (order.table) lines.push(`Mesa: ${order.table}`)
  lines.push('')
  lines.push('*— PEDIDO —*')
  for (const item of order.items) {
    lines.push(...itemLines(item));
    lines.push("");
  }
  lines.push("*— CUENTA —*");
  lines.push(`Subtotal: ${money(order.subtotal)}`);
  if (order.service > 0) lines.push(`Servicio: ${money(order.service)}`);
  lines.push(`*TOTAL: ${money(order.total)}*`);
  lines.push("");
  if (order.notes.trim()) {
    lines.push(`*Notas del pedido:* ${order.notes.trim()}`);
    lines.push("");
  }
  lines.push("_El cobro se realiza en persona al recibir el pedido._");
  return lines.join("\n");
}

export function whatsappUrl(order: Order) {
  return `https://wa.me/${BUSINESS.whatsapp}?text=${encodeURIComponent(buildOrderMessage(order))}`;
}
