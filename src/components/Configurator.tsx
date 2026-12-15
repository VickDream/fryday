import { useEffect, useMemo, useRef, useState } from "react";
import { BUSINESS, money } from "../data/config";
import { MAX_SAUCES, type OptionChoice, type Product } from "../data/menu";
import type { CartItem, DiningMode, SauceMode } from "../types";
import {
  IconBag,
  IconCheck,
  IconMinus,
  IconPlate,
  IconPlus,
  IconSparkle,
} from "./icons";
import "./Configurator.css";

type Props = {
  product: Product;
  /** Servicio elegido previamente para el pedido (secreto: agiliza el flujo). */
  defaultMode: DiningMode;
  initial?: CartItem;
  sauces: OptionChoice[];
  toppings: OptionChoice[];
  extras: OptionChoice[];
  onClose: () => void;
  onConfirm: (item: CartItem) => void;
};

const modes: {
  id: DiningMode;
  label: string;
  sub: string;
  Icon: typeof IconBag;
}[] = [
  {
    id: "aqui",
    label: "Comer aquí",
    sub: "Te lo servimos calientito",
    Icon: IconPlate,
  },
  {
    id: "llevar",
    label: "Para llevar",
    sub: "Empacado para el camino",
    Icon: IconBag,
  },
];

export function Configurator({
  product,
  defaultMode,
  initial,
  sauces: sauceOptions,
  toppings,
  extras,
  onClose,
  onConfirm,
}: Props) {
  const [mode, setMode] = useState<DiningMode>(initial?.mode ?? defaultMode);
  const [qty, setQty] = useState(initial?.qty ?? 1);
  const [sauces, setSauces] = useState<string[]>(initial?.sauces ?? []);
  const [sauceMode, setSauceMode] = useState<SauceMode>(
    initial?.sauceMode ?? "mixtas",
  );
  const [note, setNote] = useState(initial?.note ?? "");
  const [choices, setChoices] = useState<Record<string, string[]>>(() => {
    const map: Record<string, string[]> = {};
    const chosenNames = initial?.options ?? [];
    for (const g of product.groups ?? []) {
      map[g.id] = g.choices
        .filter((c) => chosenNames.includes(c.name))
        .map((c) => c.id);
    }
    map.toppings = toppings
      .filter((c) => chosenNames.includes(c.name))
      .map((c) => c.id);
    map.extras = extras
      .filter((c) => chosenNames.includes(c.name))
      .map((c) => c.id);
    return map;
  });
  const [bump, setBump] = useState(false);
  const [shake, setShake] = useState(false);
  const [attemptedConfirm, setAttemptedConfirm] = useState(false);
  const dialogRef = useRef<HTMLDivElement | null>(null);

  const allowSauces = product.sauces !== false;
  const selectedSauces = sauces.filter((name) =>
    sauceOptions.some(
      (option) => option.name === name && option.available !== false,
    ),
  );

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    requestAnimationFrame(() => dialogRef.current?.focus());
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  const optionsList = useMemo(() => {
    const out: { name: string; price: number }[] = [];
    for (const g of product.groups ?? []) {
      for (const c of g.choices) {
        if (c.available !== false && choices[g.id]?.includes(c.id))
          out.push({ name: c.name, price: c.price });
      }
    }
    for (const c of toppings)
      if (c.available !== false && choices.toppings?.includes(c.id))
        out.push({ name: c.name, price: c.price });
    for (const c of extras)
      if (c.available !== false && choices.extras?.includes(c.id))
        out.push({ name: c.name, price: c.price });
    return out;
  }, [choices, extras, product.groups, toppings]);

  const extraPrice = optionsList.reduce((s, o) => s + o.price, 0);
  const splitExtra =
    allowSauces && selectedSauces.length > 0 && sauceMode === "seccionadas"
      ? BUSINESS.splitSauceExtra
      : 0;
  const unitPrice = product.price + extraPrice + splitExtra;
  const total = unitPrice * qty;

  const sauceLabel = useMemo(() => {
    if (!allowSauces || selectedSauces.length === 0) return "";
    const how =
      sauceMode === "mixtas"
        ? "revueltas"
        : sauceMode === "aparte"
          ? "aparte, en recipiente separado"
          : "por secciones";
    return `${selectedSauces.join(" + ")} (${how})`;
  }, [allowSauces, selectedSauces, sauceMode]);

  const toggleSauce = (name: string) => {
    setSauces((prev) => {
      if (prev.includes(name)) return prev.filter((s) => s !== name);
      if (prev.length >= MAX_SAUCES) {
        setShake(true);
        window.setTimeout(() => setShake(false), 420);
        return prev;
      }
      setBump(true);
      window.setTimeout(() => setBump(false), 380);
      return [...prev, name];
    });
  };

  const toggleChoice = (groupId: string, choiceId: string, max: number) => {
    setChoices((prev) => {
      const cur = prev[groupId] ?? [];
      if (cur.includes(choiceId)) {
        return { ...prev, [groupId]: cur.filter((c) => c !== choiceId) };
      }
      if (cur.length >= max) {
        return max === 1 ? { ...prev, [groupId]: [choiceId] } : prev;
      }
      return { ...prev, [groupId]: [...cur, choiceId] };
    });
  };

  const missingRequired = (product.groups ?? []).some(
    (g) =>
      g.required &&
      !(choices[g.id] ?? []).some((id) =>
        g.choices.some(
          (choice) => choice.id === id && choice.available !== false,
        ),
      ),
  );

  const handleConfirm = () => {
    setAttemptedConfirm(true);
    if (missingRequired) {
      setShake(true);
      window.setTimeout(() => setShake(false), 420);
      return;
    }
    const item: CartItem = {
      uid: initial?.uid ?? `${product.id}-${Date.now()}`,
      productId: product.id,
      name: product.name,
      emoji: product.emoji,
      basePrice: product.price,
      qty,
      mode,
      sauces: selectedSauces,
      sauceMode,
      sauceLabel,
      options: optionsList.map((o) => o.name),
      optionPrices: Object.fromEntries(
        optionsList.map((o) => [o.name, o.price]),
      ),
      extraPrice: extraPrice + splitExtra,
      note: note.trim(),
      unitPrice,
      total,
    };
    onConfirm(item);
  };

  return (
    <div
      className="cfg-backdrop"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        className="cfg"
        role="dialog"
        aria-modal="true"
        aria-labelledby="cfg-title"
        ref={dialogRef}
        tabIndex={-1}
      >
        <header className="cfg__hero">
          <span className="cfg__emoji" aria-hidden>
            {product.emoji}
          </span>
          <div className="cfg__heroText">
            <span className="kicker cfg__kicker">
              {product.tag ?? "Elige cómo lo quieres"}
            </span>
            <h2 id="cfg-title" className="cfg__title display">
              {product.name}
            </h2>
            <p className="cfg__desc">{product.desc}</p>
          </div>
          <span className="cfg__price">{money(product.price)}</span>
          <button type="button" className="cfg__close" onClick={(event) => { event.preventDefault(); event.stopPropagation(); onClose(); }} aria-label="Cerrar">
            <IconPencilClose />
          </button>
        </header>

        <div className="cfg__body">
          {/* 1 · ¿Aquí o para llevar? */}
          <section className="cfg__section" style={{ animationDelay: "40ms" }}>
            <div className="cfg__sectionHead">
              <span className="cfg__step">1</span>
              <h3>¿Cómo lo vas a disfrutar?</h3>
            </div>
            <div className="modePicker">
              {modes.map(({ id, label, sub, Icon }) => (
                <button
                  key={id}
                  type="button"
                  className={`modePicker__opt ${mode === id ? "is-active" : ""}`}
                  onClick={() => setMode(id)}
                  aria-pressed={mode === id}
                >
                  <span className="modePicker__icon">
                    <Icon width={22} height={22} />
                  </span>
                  <span className="modePicker__text">
                    <strong>{label}</strong>
                    <small>{sub}</small>
                  </span>
                  <span className="modePicker__check">
                    <IconCheck width={14} height={14} />
                  </span>
                </button>
              ))}
            </div>
          </section>

          {/* Grupos de opciones del producto */}
          {(product.groups ?? []).map((g) => (
            <section
              className={`cfg__section ${attemptedConfirm && g.required && !(choices[g.id] ?? []).some((id) => g.choices.some((choice) => choice.id === id && choice.available !== false)) ? "is-required-missing" : ""}`}
              key={g.id}
              style={{ animationDelay: "60ms" }}
            >
              <div className="cfg__sectionHead">
                <h3>{g.title}</h3>
                <span className="cfg__hint">
                  {g.required ? "Obligatorio · " : ""}{g.max === 1 ? "Elige 1" : `Hasta ${g.max}`}
                </span>
              </div>
              <div className="chips">
                {g.choices.map((c) => {
                  const active = choices[g.id]?.includes(c.id);
                  return (
                    <button
                      key={c.id}
                      type="button"
                      className={`chip ${active ? "is-active" : ""}`}
                      onClick={() => toggleChoice(g.id, c.id, g.max)}
                      aria-pressed={active}
                    >
                      {c.name}
                      {c.price > 0 && <em>+{money(c.price)}</em>}
                    </button>
                  );
                })}
              </div>
              {attemptedConfirm && g.required && !(choices[g.id] ?? []).some((id) => g.choices.some((choice) => choice.id === id && choice.available !== false)) && (
                <p className="cfg__requiredError">Elige una opción para agregar este producto.</p>
              )}
            </section>
          ))}

          {toppings.length > 0 && (
            <section className="cfg__section">
              <div className="cfg__sectionHead">
                <h3>Toppings</h3>
              </div>
              <div className="chips">
                {toppings.map((choice) => (
                  <button
                    key={choice.id}
                    type="button"
                    className={`chip ${choice.available !== false && choices.toppings?.includes(choice.id) ? "is-active" : ""}`}
                    onClick={() =>
                      toggleChoice("toppings", choice.id, toppings.length)
                    }
                    disabled={choice.available === false}
                    aria-pressed={
                      choice.available !== false &&
                      (choices.toppings?.includes(choice.id) ?? false)
                    }
                  >
                    {choice.name}
                    {choice.price > 0 && <em>+{money(choice.price)}</em>}
                    {choice.available === false && (
                      <small className="option-stock">Agotado</small>
                    )}
                  </button>
                ))}
              </div>
            </section>
          )}
          {extras.length > 0 && (
            <section className="cfg__section">
              <div className="cfg__sectionHead">
                <h3>¿Agregar perlas explosivas?</h3>
              </div>
              <div className="chips">
                {extras.map((choice) => (
                  <button
                    key={choice.id}
                    type="button"
                    className={`chip ${choice.available !== false && choices.extras?.includes(choice.id) ? "is-active" : ""}`}
                    onClick={() =>
                      toggleChoice("extras", choice.id, extras.length)
                    }
                    disabled={choice.available === false}
                    aria-pressed={
                      choice.available !== false &&
                      (choices.extras?.includes(choice.id) ?? false)
                    }
                  >
                    {choice.name}
                    {choice.price > 0 && <em>+{money(choice.price)}</em>}
                    {choice.available === false && (
                      <small className="option-stock">Agotado</small>
                    )}
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* Salsas */}
          {allowSauces && (
            <section
              className="cfg__section"
              style={{ animationDelay: "80ms" }}
            >
              <div className="cfg__sectionHead">
                <span className="cfg__step">2</span>
                <h3>Salsas</h3>
                <span className={`cfg__hint ${sauces.length ? "is-on" : ""}`}>
                  {sauces.length}/{MAX_SAUCES}
                </span>
              </div>
              <p className="cfg__note">
                Elige de 1 a <strong>4 salsas</strong>: revueltas, por secciones
                o en un recipiente aparte.
              </p>

              <div
                className="sauceSplit"
                role="tablist"
                aria-label="Forma de servir las salsas"
              >
                <button
                  role="tab"
                  aria-selected={sauceMode === "mixtas"}
                  className={`sauceSplit__btn ${sauceMode === "mixtas" ? "is-active" : ""}`}
                  onClick={() => setSauceMode("mixtas")}
                >
                  <IconSparkle width={16} height={16} />
                  Revueltas
                  <small>Todas mezcladas</small>
                </button>
                <button
                  role="tab"
                  aria-selected={sauceMode === "seccionadas"}
                  className={`sauceSplit__btn ${sauceMode === "seccionadas" ? "is-active" : ""}`}
                  onClick={() => setSauceMode("seccionadas")}
                >
                  <SegmentedGlyph />
                  Por secciones
                  <small>Divididas por partes</small>
                </button>
                <button
                  role="tab"
                  aria-selected={sauceMode === "aparte"}
                  className={`sauceSplit__btn ${sauceMode === "aparte" ? "is-active" : ""}`}
                  onClick={() => setSauceMode("aparte")}
                >
                  <IconBag width={16} height={16} />
                  Aparte
                  <small>En recipiente separado</small>
                </button>
              </div>

              <div className={`sauces ${shake ? "is-shaking" : ""}`}>
                {sauceOptions.map((s, i) => {
                  const active =
                    s.available !== false && selectedSauces.includes(s.name);
                  const numbered = sauceMode === "seccionadas" && active;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      className={`sauce ${active ? "is-active" : ""}`}
                      onClick={() => toggleSauce(s.name)}
                      aria-pressed={active}
                      disabled={s.available === false}
                      style={{ animationDelay: `${i * 14}ms` }}
                    >
                      <span
                        className="sauce__dot"
                        style={
                          {
                            "--hue": `${(i * 31) % 360}`,
                          } as React.CSSProperties
                        }
                      >
                        {numbered ? sauces.indexOf(s.name) + 1 : ""}
                      </span>
                      {s.name}
                      {s.available === false && (
                        <small className="option-stock">Agotado</small>
                      )}
                    </button>
                  );
                })}
              </div>

              <div
                className={`sauceSummary ${bump ? "is-bumping" : ""}`}
                aria-live="polite"
              >
                {sauces.length ? (
                  <>
                    <span className="sauceSummary__label">
                      {sauceMode === "seccionadas"
                        ? "Secciones"
                        : sauceMode === "aparte"
                          ? "Aparte"
                          : "Mezcla"}
                    </span>
                    <span className="sauceSummary__list">
                      {sauces.join(" + ")}
                    </span>
                  </>
                ) : (
                  <span className="sauceSummary__empty">
                    Sin salsa por ahora · elige hasta 4
                  </span>
                )}
              </div>
            </section>
          )}

          {/* Nota */}
          <section className="cfg__section" style={{ animationDelay: "100ms" }}>
            <div className="cfg__sectionHead">
              <h3>¿Algún detalle?</h3>
            </div>
            <textarea
              className="cfg__textarea"
              placeholder="Ej. sin cebolla, extra salsa aparte, término bien dorado…"
              value={note}
              maxLength={180}
              onChange={(e) => setNote(e.target.value)}
              rows={2}
            />
          </section>
        </div>

        <footer className="cfg__footer">
          <div className="stepper" aria-label="Cantidad">
            <button
              type="button"
              onClick={() => setQty((q) => Math.max(1, q - 1))}
              disabled={qty <= 1}
              aria-label="Quitar uno"
            >
              <IconMinus width={18} height={18} />
            </button>
            <span key={qty} className="stepper__value">
              {qty}
            </span>
            <button
              type="button"
              onClick={() => setQty((q) => Math.min(20, q + 1))}
              aria-label="Agregar uno"
            >
              <IconPlus width={18} height={18} />
            </button>
          </div>
          <button
            type="button"
            className="btn btn--primary cfg__add"
            onClick={handleConfirm}
          >
            <span>Añadir al pedido</span>
            <strong key={total}>{money(total)}</strong>
          </button>
        </footer>
      </div>
    </div>
  );
}

const IconPencilClose = () => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={2.4}
    strokeLinecap="round"
    aria-hidden
  >
    <path d="M6 6l12 12M18 6L6 18" />
  </svg>
);

const SegmentedGlyph = () => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={2}
    aria-hidden
  >
    <circle cx="12" cy="12" r="8" />
    <path d="M12 4v16M4 12h16" />
  </svg>
);
