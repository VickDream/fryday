import { useEffect, useState } from "react";
import { BUSINESS, money } from "../data/config";
import type { Product } from "../data/menu";
import { modeLabel } from "../lib/order";
import {
  IconClose,
  IconMinus,
  IconPlus,
  IconTrash,
  IconWhatsApp,
} from "./icons";
import type { CartItem } from "../types";
import "./Cart.css";

type CheckoutData = {
  customer: string
  mode: 'aqui' | 'llevar'
  table: string
  notes: string
}

type Props = {
  open: boolean;
  /** Paso del panel: carrito o comprobante final. */
  phase: "cart" | "checkout" | "done";
  confirmation?: { folio: string; waUrl: string; total: number } | null;
  items: CartItem[];
  products: Product[];
  onClose: () => void;
  onPhase: (phase: "cart" | "checkout") => void;
  onQty: (uid: string, delta: number) => void;
  onRemove: (uid: string) => void;
  onEdit: (item: CartItem) => void;
  onClear: () => void;
  onCheckout: (data: CheckoutData) => void;
};

export function Cart({
  open,
  phase,
  confirmation,
  items,
  products,
  onClose,
  onPhase,
  onQty,
  onRemove,
  onEdit,
  onClear,
  onCheckout,
}: Props) {
  const [customer, setCustomer] = useState('')
  const [mode, setMode] = useState<CheckoutData['mode']>('aqui')
  const [table, setTable] = useState('')
  const [notes, setNotes] = useState('')
  const [touched, setTouched] = useState(false)

  const subtotal = items.reduce((s, i) => s + i.total, 0);
  const count = items.reduce((s, i) => s + i.qty, 0);

  useEffect(() => {
    if (!open) {
      const t = window.setTimeout(() => setTouched(false), 320);
      return () => window.clearTimeout(t);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const goCheckout = () => {
    if (!items.length) return;
    onPhase("checkout");
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    setTouched(true)
    if (!customer.trim() || (mode === 'aqui' && !table)) return
    onCheckout({ customer: customer.trim(), mode, table, notes: notes.trim() })
  }

  return (
    <>
      <div
        className={`cart-scrim ${open ? "is-open" : ""}`}
        onClick={onClose}
        aria-hidden={!open}
      />
      <aside
        className={`cart ${open ? "is-open" : ""}`}
        aria-label="Tu pedido"
        aria-hidden={!open}
        inert={!open ? true : undefined}
      >
        <header className="cart__head">
          <div>
            <span className="kicker cart__kicker">
              {phase === "cart"
                ? "Tu pedido"
                : phase === "done"
                  ? "Listo"
                  : "Último paso"}
            </span>
            <h2 className="display cart__title">
              {phase === "cart"
                ? "La cuenta"
                : phase === "done"
                  ? "¡Pedido enviado!"
                  : "Tus datos"}
            </h2>
          </div>
          <button
            className="cart__close"
            onClick={onClose}
            aria-label="Cerrar carrito"
          >
            <IconClose width={18} height={18} />
          </button>
        </header>

        {phase === "done" && confirmation ? (
          <div className="done">
            <div className="done__badge" aria-hidden>
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={2.6}
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M4 12.5l5 5L20 6.5" />
              </svg>
            </div>
            <p className="done__text">
              Tu pedido se envió por WhatsApp. Te confirmamos cuando esté en la
              plancha 🔥
            </p>
            <div className="done__box">
              <div>
                <span className="kicker">Folio</span>
                <strong>{confirmation.folio}</strong>
              </div>
              <div>
                <span className="kicker">Total</span>
                <strong>{money(confirmation.total)}</strong>
              </div>
            </div>
            <p className="cart__paynote">
              El cobro se realiza <strong>en persona</strong> al recibir tu
              pedido.
            </p>
            <a
              className="btn btn--primary cart__cta"
              href={confirmation.waUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              Reabrir WhatsApp
              <IconWhatsApp width={20} height={20} />
            </a>
            <button className="btn btn--ghost" onClick={onClear}>
              Hacer otro pedido
            </button>
          </div>
        ) : phase === "cart" ? (
          <>
            <div className="cart__list">
              {items.length === 0 && (
                <div className="cart__empty">
                  <span className="cart__emptyEmoji" aria-hidden>
                    🍟
                  </span>
                  <p className="cart__emptyTitle display">
                    Tu charola está vacía
                  </p>
                  <p className="cart__emptyText">
                    Agrega un bowl, un sándwich o unos boneless y elige tus
                    salsas favoritas.
                  </p>
                  <button className="btn btn--ghost" onClick={onClose}>
                    Ver el menú
                  </button>
                </div>
              )}

              {items.map((item) => (
                <article className="line" key={item.uid}>
                  <span className="line__emoji" aria-hidden>
                    {item.emoji}
                  </span>
                  <div className="line__body">
                    <div className="line__top">
                      <h3 className="line__name">{item.name}</h3>
                      <span className="line__price">{money(item.total)}</span>
                    </div>
                    <p className="line__meta">
                      <span className={`line__badge line__badge--${item.mode}`}>
                        {modeLabel(item.mode)}
                      </span>
                      {item.options.length > 0 && (
                        <span>{item.options.join(" · ")}</span>
                      )}
                    </p>
                    {item.sauces.length > 0 ? (
                      <p className="line__sauces">
                        <span className="line__sauceLabel">
                          {item.sauceMode === "mixtas"
                            ? "Mezcla"
                            : item.sauceMode === "aparte"
                              ? "Aparte"
                              : "Secciones"}
                        </span>
                        {item.sauces.map((s, i) => (
                          <span className="line__sauce" key={s}>
                            {item.sauceMode === "seccionadas" && <b>{i + 1}</b>}
                            {s}
                          </span>
                        ))}
                      </p>
                    ) : (
                      products.find((p) => p.id === item.productId)?.sauces !==
                        false && (
                        <p className="line__sauces">
                          <span className="line__sauce line__sauce--none">
                            Sin salsa
                          </span>
                        </p>
                      )
                    )}
                    {item.note && <p className="line__note">“{item.note}”</p>}
                  </div>
                  <div className="line__side">
                    <div className="line__stepper">
                      <button
                        onClick={() => onQty(item.uid, -1)}
                        aria-label={`Quitar uno de ${item.name}`}
                      >
                        <IconMinus width={14} height={14} />
                      </button>
                      <span key={item.qty}>{item.qty}</span>
                      <button
                        onClick={() => onQty(item.uid, 1)}
                        aria-label={`Agregar uno de ${item.name}`}
                      >
                        <IconPlus width={14} height={14} />
                      </button>
                    </div>
                    <div className="line__actions">
                      <button
                        className="line__link"
                        onClick={() => onEdit(item)}
                      >
                        Editar
                      </button>
                      <button
                        className="line__del"
                        onClick={() => onRemove(item.uid)}
                        aria-label={`Eliminar ${item.name}`}
                      >
                        <IconTrash width={15} height={15} />
                      </button>
                    </div>
                  </div>
                </article>
              ))}

              {items.length > 0 && (
                <button className="cart__clear" onClick={onClear}>
                  Vaciar pedido
                </button>
              )}
            </div>

            <footer className="cart__foot">
              <div className="cart__row">
                <span>Artículos</span>
                <span>{count}</span>
              </div>
              <div className="cart__row cart__row--total">
                <span>Total a pagar</span>
                <strong>{money(subtotal)}</strong>
              </div>
              <p className="cart__paynote">
                El cobro se realiza <strong>en persona</strong> al recibir tu
                pedido.
              </p>
              <button
                className="btn btn--primary cart__cta"
                onClick={goCheckout}
                disabled={!items.length}
              >
                Enviar pedido por WhatsApp
                <IconWhatsApp width={20} height={20} />
              </button>
            </footer>
          </>
        ) : (
          <form className="checkout" onSubmit={submit}>
            <button
              type="button"
              className="checkout__back"
              onClick={() => onPhase("cart")}
            >
              ← Volver al pedido
            </button>

            <fieldset className="fieldset">
              <legend className="kicker">Servicio del pedido</legend>
              <div className="checkout__modes">
                {(["aqui", "llevar"] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    className={`checkout__mode ${mode === m ? "is-active" : ""}`}
                    onClick={() => {
                      setMode(m)
                      if (m === 'llevar') setTable('')
                    }}
                    aria-pressed={mode === m}
                  >
                    <span aria-hidden>{m === "aqui" ? "🍽️" : "🥡"}</span>
                    {m === "aqui" ? "Comer aquí" : "Para llevar"}
                  </button>
                ))}
              </div>
              <p className="checkout__hint">
                Puedes ajustar cada platillo por separado en el carrito.
              </p>
              {mode === 'aqui' && (
                <fieldset
                  className={`tablePicker ${touched && !table ? "is-error" : ""}`}
                  aria-required="true"
                >
                  <legend>¿En qué mesa estás?</legend>
                  <div className="tablePicker__grid">
                    {Array.from({ length: 11 }, (_, index) => String(index + 1)).map((number) => (
                      <button
                        key={number}
                        type="button"
                        className={`tablePicker__option ${table === number ? "is-active" : ""}`}
                        onClick={() => setTable(number)}
                        aria-pressed={table === number}
                      >
                        {number}
                      </button>
                    ))}
                  </div>
                </fieldset>
              )}
            </fieldset>

            <label
              className={`field ${touched && !customer.trim() ? "is-error" : ""}`}
            >
              <span>Nombre</span>
              <input
                value={customer}
                onChange={(e) => setCustomer(e.target.value)}
                placeholder="¿Cómo te llamas?"
                autoComplete="name"
                maxLength={60}
              />
            </label>

            <label className="field">
              <span>
                Notas del pedido <em>(opcional)</em>
              </span>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Ej. llego en 20 min, tocar la bocina…"
                rows={2}
                maxLength={200}
              />
            </label>

            <div className="checkout__summary">
              {items.map((i) => (
                <div className="checkout__line" key={i.uid}>
                  <span>
                    {i.qty}× {i.name}
                    {i.sauces.length > 0 && (
                      <small>{i.sauces.join(" + ")}</small>
                    )}
                  </span>
                  <span>{money(i.total)}</span>
                </div>
              ))}
              <div className="checkout__line checkout__line--total">
                <span>Total</span>
                <strong>{money(subtotal)}</strong>
              </div>
            </div>

            <button type="submit" className="btn btn--primary cart__cta">
              Abrir WhatsApp y enviar
              <IconWhatsApp width={20} height={20} />
            </button>
            <p className="cart__paynote">
              Se abrirá WhatsApp con tu pedido ya escrito. Pago en efectivo o
              terminal al recibir.
              <br />
              <small>Dudas: {BUSINESS.phoneDisplay}</small>
            </p>
          </form>
        )}
      </aside>
    </>
  );
}
