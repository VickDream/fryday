import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Cart } from "./components/Cart";
import { Configurator } from "./components/Configurator";
import { ProductCard } from "./components/ProductCard";
import {
  Checker,
  IconArrow,
  IconBag,
  IconCart,
  IconPlate,
  IconSparkle,
  IconWhatsApp,
} from "./components/icons";
import { BUSINESS, money } from "./data/config";
import {
  CATEGORIES,
  MAX_SAUCES,
  PRODUCTS,
  SAUCES,
  type CategoryId,
  type Product,
} from "./data/menu";
import {
  DEFAULT_EXTRAS,
  fetchMenuSnapshot,
  REFRESH_MS,
  normalizeText,
  type MenuSnapshot,
} from "./data/sheets";
import { useCountUp, useLocalStorage } from "./hooks";
import { makeFolio, whatsappUrl } from "./lib/order";
import type { CartItem, DiningMode, Order } from "./types";
import "./App.css";

type Phase = "cart" | "checkout" | "done";

export default function App() {
  const [items, setItems] = useLocalStorage<CartItem[]>("fryday.cart.v1", []);
  const [catalog, setCatalog] = useState<MenuSnapshot>({
    products: PRODUCTS,
    sauces: SAUCES.map((name, index) => ({
      id: `sauce-${index}`,
      name,
      price: 0,
      available: true,
    })),
    toppings: [],
    syrups: [],
    extras: DEFAULT_EXTRAS,
    loadedProductSheets: 0,
    loadedSauces: false,
  });
  const [catalogReady, setCatalogReady] = useState(false);
  const [availabilityNotice, setAvailabilityNotice] = useState("");
  const [cartOpen, setCartOpen] = useState(false);
  const [phase, setPhase] = useState<Phase>("cart");
  const [confirmation, setConfirmation] = useState<{
    folio: string;
    waUrl: string;
    total: number;
  } | null>(null);
  const [picked, setPicked] = useState<Product | null>(null);
  const [editing, setEditing] = useState<CartItem | null>(null);
  const [defaultMode, setDefaultMode] = useState<DiningMode>("aqui");
  const [activeCat, setActiveCat] = useState<CategoryId>("bowls");
  const [pulse, setPulse] = useState(false);
  const menuRef = useRef<HTMLElement | null>(null);

  const count = items.reduce((s, i) => s + i.qty, 0);
  const total = items.reduce((s, i) => s + i.total, 0);
  const animatedTotal = useCountUp(total);
  const animatedCount = useCountUp(count, 260);

  useEffect(() => {
    let active = true;
    let controller: AbortController | null = null;
    const sync = async () => {
      controller?.abort();
      controller = new AbortController();
      try {
        const snapshot = await fetchMenuSnapshot(controller.signal);
        if (!active) return;
        setCatalog(snapshot);
        if (snapshot.loadedProductSheets || snapshot.loadedSauces)
          setCatalogReady(true);
      } catch {
        /* Keep the latest usable menu while offline. */
      }
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") void sync();
    };
    void sync();
    const timer = window.setInterval(() => void sync(), REFRESH_MS);
    window.addEventListener("online", sync);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      active = false;
      controller?.abort();
      window.clearInterval(timer);
      window.removeEventListener("online", sync);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  useEffect(() => {
    if (!catalogReady) return;
    const productsById = new Map(
      catalog.products.map((product) => [product.id, product]),
    );
    const optionsByName = new Map<
      string,
      { available: boolean; price: number }
    >();
    for (const option of [
      ...catalog.sauces,
      ...catalog.toppings,
      ...catalog.extras,
    ])
      optionsByName.set(normalizeText(option.name), {
        available: option.available !== false,
        price: option.price,
      });
    for (const product of catalog.products)
      for (const group of product.groups ?? [])
        for (const option of group.choices)
          optionsByName.set(normalizeText(option.name), {
            available: option.available !== false,
            price: option.price,
          });
    const next = items.flatMap((item) => {
      const product = productsById.get(item.productId);
      if (!product || product.available === false) return [];
      const sauces = item.sauces.filter(
        (name) => optionsByName.get(normalizeText(name))?.available !== false,
      );
      const options = item.options.filter(
        (name) => optionsByName.get(normalizeText(name))?.available !== false,
      );
      const optionPrices = Object.fromEntries(
        options.map((name) => [
          name,
          optionsByName.get(normalizeText(name))?.price ??
            item.optionPrices?.[name] ??
            0,
        ]),
      );
      const split =
        sauces.length && item.sauceMode === "seccionadas"
          ? BUSINESS.splitSauceExtra
          : 0;
      const extraPrice =
        Object.values(optionPrices).reduce((sum, price) => sum + price, 0) +
        split;
      const unitPrice = product.price + extraPrice;
      return [
        {
          ...item,
          name: product.name,
          basePrice: product.price,
          sauces,
          sauceLabel: sauces.length
            ? `${sauces.join(" + ")} (${item.sauceMode === "mixtas" ? "revueltas" : item.sauceMode === "aparte" ? "aparte, en recipiente separado" : "por secciones"})`
            : "",
          options,
          optionPrices,
          extraPrice,
          unitPrice,
          total: unitPrice * item.qty,
        },
      ];
    });
    if (JSON.stringify(next) !== JSON.stringify(items)) {
      window.setTimeout(() => {
        setItems(next);
        setAvailabilityNotice(
          "Se actualizó tu pedido por cambios de disponibilidad o precio.",
        );
        window.setTimeout(() => setAvailabilityNotice(""), 5000);
        if (items.length && !next.length) {
          setCartOpen(false);
          setPhase("cart");
        }
      }, 0);
    }
  }, [catalog, catalogReady, items, setItems]);

  useEffect(() => {
    if (count === 0) return;
    const start = window.setTimeout(() => setPulse(true), 0);
    const end = window.setTimeout(() => setPulse(false), 460);
    return () => {
      window.clearTimeout(start);
      window.clearTimeout(end);
    };
  }, [count]);

  // Bloquea el scroll del body mientras el carrito está abierto
  useEffect(() => {
    if (!cartOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [cartOpen]);

  // Resalta la categoría visible al hacer scroll
  useEffect(() => {
    const sections = CATEGORIES.map((c) =>
      document.getElementById(`cat-${c.id}`),
    ).filter(Boolean) as HTMLElement[];
    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (visible)
          setActiveCat(visible.target.id.replace("cat-", "") as CategoryId);
      },
      { rootMargin: "-40% 0px -50% 0px" },
    );
    sections.forEach((s) => io.observe(s));
    return () => io.disconnect();
  }, []);

  const openPicker = useCallback((p: Product) => {
    if (p.available === false) return;
    setEditing(null);
    setPicked(p);
  }, []);

  const openEdit = useCallback(
    (item: CartItem) => {
      const p = catalog.products.find((pr) => pr.id === item.productId);
      if (!p) return;
      setEditing(item);
      setPicked(p);
      setCartOpen(false);
    },
    [catalog.products],
  );

  const closePicker = useCallback(() => {
    setPicked(null);
    setEditing(null);
  }, []);

  const confirmItem = useCallback(
    (item: CartItem) => {
      setItems((prev) => {
        if (editing) {
          return prev.map((i) => (i.uid === item.uid ? item : i));
        }
        const same = prev.find(
          (i) =>
            i.productId === item.productId &&
            i.mode === item.mode &&
            i.sauceMode === item.sauceMode &&
            i.note === item.note &&
            i.sauceLabel === item.sauceLabel &&
            i.options.join("|") === item.options.join("|"),
        );
        if (same) {
          return prev.map((i) =>
            i.uid === same.uid
              ? {
                  ...i,
                  qty: i.qty + item.qty,
                  total: i.unitPrice * (i.qty + item.qty),
                }
              : i,
          );
        }
        return [...prev, item];
      });
      setPicked(null);
      setEditing(null);
    },
    [editing, setItems],
  );

  const changeQty = (uid: string, delta: number) => {
    setItems((prev) =>
      prev
        .map((i) =>
          i.uid === uid
            ? { ...i, qty: i.qty + delta, total: i.unitPrice * (i.qty + delta) }
            : i,
        )
        .filter((i) => i.qty > 0),
    );
  };

  const removeItem = (uid: string) =>
    setItems((prev) => prev.filter((i) => i.uid !== uid));

  const clearItems = () => {
    setItems([]);
    setConfirmation(null);
    setPhase("cart");
    setCartOpen(false);
  };

  const handleCheckout = (data: {
    customer: string;
    mode: DiningMode;
    table: string;
    notes: string;
  }) => {
    const modes = new Set(items.map((i) => i.mode));
    const order: Order = {
      customer: data.customer,
      mode: modes.size === 1 ? data.mode : "mixto",
      table: data.mode === "aqui" ? data.table : "",
      notes: data.notes,
      items,
      subtotal: total,
      service: 0,
      total,
      folio: makeFolio(),
      createdAt: new Date(),
    };
    const url = whatsappUrl(order);
    setConfirmation({ folio: order.folio, waUrl: url, total });
    setPhase("done");
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const openCart = (mode?: DiningMode) => {
    if (mode) setDefaultMode(mode);
    setPhase("cart");
    setCartOpen(true);
  };

  const scrollToMenu = () => {
    menuRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const grouped = useMemo(
    () =>
      CATEGORIES.map((c) => ({
        ...c,
        products: catalog.products.filter((p) => p.category === c.id),
      })),
    [catalog.products],
  );

  return (
    <>
      {/* ── Barra superior ─────────────────────────────── */}
      <header className="topbar">
        <div className="topbar__inner">
          <a href="#top" className="brand" aria-label="Fry Day, inicio">
            <img src="/frydaylogo.svg" alt="Fry Day" className="brand__mark" />
            {/* <span className="brand__text">
              <small>Plaza Zamarrero</small>
            </span> */}
          </a>
          <nav className="topbar__nav" aria-label="Secciones">
            <button onClick={scrollToMenu}>Menú</button>
            <a href="#salsas">Salsas</a>
            <a href="#como-pedir">Cómo pedir</a>
          </nav>
          <button
            className={`cartBtn ${pulse ? "is-pulsing" : ""}`}
            onClick={() => openCart()}
            aria-label={`Abrir pedido, ${count} artículos`}
          >
            <span className="cartBtn__icon">
              <IconCart width={20} height={20} />
              {count > 0 && (
                <span key={count} className="cartBtn__badge">
                  {animatedCount}
                </span>
              )}
            </span>
            <span className="cartBtn__total">{money(animatedTotal)}</span>
          </button>
        </div>
      </header>

      <main id="top">
        {/* ── Hero ─────────────────────────────────────── */}
        <section className="hero">
          <div className="hero__stripes" aria-hidden />
          <div className="hero__inner">
            <div className="hero__copy">
              <span className="hero__badge">
                <IconSparkle width={14} height={14} />
                Pedidos en línea por WhatsApp
              </span>
              <h1 className="hero__title display">
                <span>Papas,</span>
                <span>boneless</span>
                <span className="hero__titleAccent">y salsa.</span>
              </h1>
              <p className="hero__sub">
                Arma tu pedido desde la web: elige tu platillo y de 1 a{" "}
                <strong>{MAX_SAUCES} salsas</strong>, revueltas, por secciones o
                aparte, y mándalo directo a nuestra cocina.
              </p>
              <div className="hero__actions">
                <button
                  className="btn btn--primary hero__cta"
                  onClick={scrollToMenu}
                >
                  Ver el menú
                  <IconArrow width={18} height={18} />
                </button>
                <button
                  className="btn btn--ghost hero__ghost"
                  onClick={() => openCart("llevar")}
                >
                  <IconBag width={18} height={18} />
                  Pedir para llevar
                </button>
              </div>
              <ul className="hero__meta">
                <li>
                  <IconPlate width={16} height={16} /> Comer aquí o para llevar
                </li>
                <li>
                  <IconWhatsApp width={16} height={16} /> Confirmación por
                  WhatsApp
                </li>
              </ul>
            </div>

            <div className="hero__art" aria-hidden>
              <div className="hero__blob" />
              <div className="hero__plate">
                <span className="hero__fries">🍟</span>
                <span className="hero__wing">🍗</span>
                <span className="hero__dip hero__dip--1" />
                <span className="hero__dip hero__dip--2" />
                <span className="hero__dip hero__dip--3" />
              </div>
              <div className="hero__sticker hero__sticker--1">
                <strong>{catalog.sauces.length}</strong>
                <span>salsas</span>
              </div>
              <div className="hero__sticker hero__sticker--2">
                <strong>Hasta {MAX_SAUCES}</strong>
                <span>por platillo</span>
              </div>
            </div>
          </div>
          <Checker className="hero__checker" />
        </section>

        {/* ── Marquee de salsas ────────────────────────── */}
        <div className="marquee" aria-hidden>
          <div className="marquee__track">
            {[...catalog.sauces, ...catalog.sauces].map((s, i) => (
              <span key={`${s.id}-${i}`} className="marquee__item">
                <span
                  className="marquee__dot"
                  style={
                    { "--hue": `${(i * 29) % 360}` } as React.CSSProperties
                  }
                />
                {s.name}
              </span>
            ))}
          </div>
        </div>

        {/* ── Menú ─────────────────────────────────────── */}
        <section className="menu" ref={menuRef} id="menu">
          <header className="menu__head">
            <span className="kicker menu__kicker">El menú</span>
            <h2 className="menu__title display">Elige y arma tu pedido</h2>
            <p className="menu__sub">
              Todos los precios en pesos. Toca un platillo para elegir servicio,
              extras y salsas.
            </p>
          </header>

          <nav className="catTabs" aria-label="Categorías">
            {grouped.map((c) => (
              <a
                key={c.id}
                href={`#cat-${c.id}`}
                className={`catTab ${activeCat === c.id ? "is-active" : ""}`}
              >
                <span aria-hidden>{c.emoji}</span>
                {c.name}
              </a>
            ))}
          </nav>

          {grouped.map((cat) => (
            <div className="catBlock" id={`cat-${cat.id}`} key={cat.id}>
              <div className="catBlock__head">
                <h3 className="catBlock__title display">
                  <span aria-hidden>{cat.emoji}</span>
                  {cat.name}
                </h3>
                <span className="catBlock__blurb">{cat.blurb}</span>
                <span className="catBlock__rule" aria-hidden />
              </div>
              <div className="grid">
                {cat.products.map((p, i) => (
                  <ProductCard
                    key={p.id}
                    product={p}
                    index={i}
                    onPick={openPicker}
                  />
                ))}
              </div>
            </div>
          ))}
        </section>

        {/* ── Salsas ───────────────────────────────────── */}
        <section className="saucesSection" id="salsas">
          <div className="saucesSection__head">
            <span className="kicker saucesSection__kicker">
              La barra de salsas
            </span>
            <h2 className="display">Hasta {MAX_SAUCES} · como tú quieras</h2>
            <p>
              Elige de 1 a <strong>{MAX_SAUCES} salsas</strong>: revueltas,
              <strong> por secciones</strong> o en un recipiente aparte.
            </p>
          </div>
          <div className="sauceCloud">
            {catalog.sauces.map((s, i) => (
              <span
                key={s.id}
                className={`saucePill ${s.available === false ? "is-unavailable" : ""}`}
                style={
                  {
                    "--hue": `${(i * 31) % 360}`,
                    "--i": i,
                  } as React.CSSProperties
                }
              >
                <span className="saucePill__dot" />
                {s.name}
                {s.available === false && <small> · Agotado</small>}
              </span>
            ))}
          </div>
          <div className="sauceModes">
            <div className="sauceMode">
              <span className="sauceMode__glyph" aria-hidden>
                <IconSparkle width={22} height={22} />
              </span>
              <h3>Revueltas</h3>
              <p>Todas tus salsas mezcladas en una sola explosión de sabor.</p>
            </div>
            <div className="sauceMode">
              <span
                className="sauceMode__glyph sauceMode__glyph--split"
                aria-hidden
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2}
                >
                  <circle cx="12" cy="12" r="8" />
                  <path d="M12 4v16M4 12h16" />
                </svg>
              </span>
              <h3>Por secciones</h3>
              <p>
                Cada salsa en su espacio del plato, numeradas para no fallar.
              </p>
            </div>
            <div className="sauceMode">
              <span className="sauceMode__glyph" aria-hidden>
                <IconBag width={22} height={22} />
              </span>
              <h3>Aparte</h3>
              <p>Servidas en un recipiente separado.</p>
            </div>
          </div>
        </section>

        {/* ── Cómo pedir ───────────────────────────────── */}
        <section className="how" id="como-pedir">
          <header className="how__head">
            <span className="kicker how__kicker">Súper fácil</span>
            <h2 className="display">Pedir en 3 pasos</h2>
          </header>
          <ol className="how__steps">
            {[
              {
                n: "01",
                t: "Arma tu pedido",
                d: "Elige tus bowls, si es para aquí o para llevar y personaliza con extras.",
                Icon: IconPlate,
              },
              {
                n: "02",
                t: "Escoge tus salsas",
                d: `Hasta ${MAX_SAUCES} salsas: revueltas, por secciones o aparte, tú mandas.`,
                Icon: IconSparkle,
              },
              {
                n: "03",
                t: "Envía por WhatsApp",
                d: "Tu cuenta se arma aquí mismo. Confirmas por WhatsApp y pagas al recibir.",
                Icon: IconWhatsApp,
              },
            ].map(({ n, t, d, Icon }) => (
              <li className="howStep" key={n}>
                <span className="howStep__n display">{n}</span>
                <span className="howStep__icon">
                  <Icon width={24} height={24} />
                </span>
                <h3>{t}</h3>
                <p>{d}</p>
              </li>
            ))}
          </ol>
          <div className="how__cta">
            <button className="btn btn--primary" onClick={scrollToMenu}>
              Empezar mi pedido
              <IconArrow width={18} height={18} />
            </button>
            <span className="how__paynote">
              <IconBag width={16} height={16} /> El cobro se hace en persona.
            </span>
          </div>
        </section>

        {/* ── Info ─────────────────────────────────────── */}
        <section className="info">
          <div className="info__card">
            <span className="info__label">Horario</span>
            <strong>{BUSINESS.hours}</strong>
          </div>
          <div className="info__card">
            <span className="info__label">Dónde estamos</span>
            <strong>{BUSINESS.location}</strong>
          </div>
          <div className="info__card info__card--accent">
            <span className="info__label">¿Dudas del pedido?</span>
            <a
              href={`https://wa.me/${BUSINESS.whatsapp}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              <IconWhatsApp width={18} height={18} /> {BUSINESS.phoneDisplay}
            </a>
          </div>
        </section>
      </main>

      <footer className="footer">
        <Checker className="footer__checker" />
        <div className="footer__inner">
          <span className="footer__logo">
            <img
              src="/frydaylogo.svg"
              alt=""
              aria-hidden
              className="brand__mark brand__mark--sm"
            />
          </span>
          <p className="display footer__name">Fry Day</p>
          <p className="footer__tag">{BUSINESS.tagline}</p>
          <p className="footer__copy">
            © {new Date().getFullYear()} Fry Day · Hecho con papas y buena salsa
          </p>
        </div>
      </footer>

      {/* ── Barra flotante móvil ───────────────────────── */}
      <button
        className={`mobileBar ${count > 0 && !cartOpen ? "is-visible" : ""} ${pulse ? "is-pulsing" : ""}`}
        onClick={() => openCart()}
        aria-hidden={count === 0}
        tabIndex={count === 0 ? -1 : 0}
      >
        <span className="mobileBar__count">{count}</span>
        <span className="mobileBar__label">Ver mi pedido</span>
        <span className="mobileBar__total">{money(animatedTotal)}</span>
      </button>

      {picked && (
        <Configurator
          product={picked}
          defaultMode={defaultMode}
          initial={editing ?? undefined}
          sauces={catalog.sauces}
          toppings={catalog.toppings}
          extras={catalog.extras.filter(
            (extra) =>
              normalizeText(extra.name) !== "perlas explosivas" ||
              picked.id === "soda-italiana",
          )}
          onClose={closePicker}
          onConfirm={confirmItem}
        />
      )}

      {availabilityNotice && (
        <div className="availability-toast" role="status">
          {availabilityNotice}
        </div>
      )}

      <Cart
        open={cartOpen}
        phase={phase}
        confirmation={confirmation}
        items={items}
        products={catalog.products}
        onClose={() => setCartOpen(false)}
        onPhase={setPhase}
        onQty={changeQty}
        onRemove={removeItem}
        onEdit={openEdit}
        onClear={clearItems}
        onCheckout={handleCheckout}
      />
    </>
  );
}
