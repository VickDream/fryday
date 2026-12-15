export type DiningMode = "aqui" | "llevar";

export type SauceMode = "mixtas" | "seccionadas" | "aparte";

export type CartItem = {
  /** Identificador único de la línea del carrito. */
  uid: string;
  productId: string;
  name: string;
  emoji: string;
  basePrice: number;
  qty: number;
  mode: DiningMode;
  /** Salsas elegidas (0 a 4). */
  sauces: string[];
  sauceMode: SauceMode;
  /** Texto legible: "Buffalo + BBQ (mixtas)" */
  sauceLabel: string;
  /** Extras de los grupos de opciones, ya formateados. */
  options: string[];
  optionPrices?: Record<string, number>;
  extraPrice: number;
  /** Comentario libre del cliente para este platillo. */
  note: string;
  unitPrice: number;
  total: number;
};

export type Order = {
  customer: string;
  mode: DiningMode | "mixto";
  table: string;
  notes: string;
  items: CartItem[];
  subtotal: number;
  service: number;
  total: number;
  folio: string;
  createdAt: Date;
};
