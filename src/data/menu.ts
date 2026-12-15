export type CategoryId =
  "bowls" | "sandwiches" | "peques" | "complementos" | "bebidas";

export type Category = {
  id: CategoryId;
  name: string;
  emoji: string;
  blurb: string;
};

export type OptionChoice = {
  id: string
  name: string
  price: number
  desc?: string
  available?: boolean
}

export type OptionGroup = {
  id: string;
  title: string;
  note?: string;
  /** Cuántas opciones puede elegir el cliente. */
  max: number;
  required?: boolean;
  choices: OptionChoice[];
};

export type Product = {
  id: string;
  category: CategoryId;
  name: string;
  desc: string;
  price: number;
  /** Emoji decorativo (los platos no tienen foto propia). */
  emoji: string;
  tag?: string;
  /** Por defecto los productos admiten salsas; se puede desactivar. */
  sauces?: boolean
  available?: boolean
  groups?: OptionGroup[]
}

export const CATEGORIES: Category[] = [
  { id: "bowls", name: "Bowls", emoji: "🍟", blurb: "Para compartir… o no" },
  { id: "sandwiches", name: "Sándwiches", emoji: "🥪", blurb: "Bien cargados" },
  {
    id: "peques",
    name: "Pa’ los peques",
    emoji: "🧒",
    blurb: "Tamaño mini, sabor maxi",
  },
  {
    id: "complementos",
    name: "Complementos",
    emoji: "🧆",
    blurb: "El extra que faltaba",
  },
  { id: "bebidas", name: "Bebidas", emoji: "🥤", blurb: "Para bajar la salsa" },
];

export const PRODUCTS: Product[] = [
  // ── BOWLS ────────────────────────────────────────────────
  {
    id: "papas-boneless",
    category: "bowls",
    name: "Papas + Boneless",
    desc: "200 gr papas, 200 gr boneless",
    price: 135,
    emoji: "🍟",
    tag: "Top",
  },
  {
    id: "aros-boneless",
    category: "bowls",
    name: "Aros cebolla + Boneless",
    desc: "100 gr aros, 200 gr boneless",
    price: 120,
    emoji: "🧅",
  },
  {
    id: "papas-aros",
    category: "bowls",
    name: "Papas + Aros cebolla",
    desc: "200 gr papas, 100 gr aros",
    price: 110,
    emoji: "🥔",
  },
  {
    id: "papas-alitas",
    category: "bowls",
    name: "Papas + Alitas",
    desc: "200 gr papas, 6 pzas",
    price: 135,
    emoji: "🍗",
  },

  // ── SÁNDWICHES ───────────────────────────────────────────
  {
    id: "sandwich-sencillo",
    category: "sandwiches",
    name: "Sándwich sencillo",
    desc: "220 gr tenders, lechuga, salsas a elegir",
    price: 105,
    emoji: "🥪",
  },
  {
    id: "sandwich-papas",
    category: "sandwiches",
    name: "Sándwich con papas",
    desc: "220 gr tenders, 200 gr papas, lechuga, salsas a elegir",
    price: 140,
    emoji: "🥪",
    tag: "Llenador",
  },

  // ── PA’ LOS PEQUES ───────────────────────────────────────
  {
    id: "nuggets-papas",
    category: "peques",
    name: "Nuggets + Papas carita",
    desc: "6 pzas nuggets, 6 pzas papas carita",
    price: 70,
    emoji: "🐥",
  },
  {
    id: "nuggets",
    category: "peques",
    name: "Nuggets",
    desc: "6 piezas",
    price: 40,
    emoji: "🐥",
    sauces: false,
  },
  {
    id: "papas-carita",
    category: "peques",
    name: "Papas carita",
    desc: "6 piezas",
    price: 40,
    emoji: "🙂",
  },

  // ── COMPLEMENTOS ─────────────────────────────────────────
  {
    id: "boneless",
    category: "complementos",
    name: "Boneless",
    desc: "Orden de boneless",
    price: 100,
    emoji: "🍗",
  },
  {
    id: "papas-gajo",
    category: "complementos",
    name: "Papas gajo",
    desc: "Papas gajo recién hechas",
    price: 50,
    emoji: "🥔",
  },
  {
    id: "papas-francesa",
    category: "complementos",
    name: "Papas a la francesa",
    desc: "Papas a la francesa",
    price: 50,
    emoji: "🍟",
  },
  {
    id: "aros-cebolla",
    category: "complementos",
    name: "Aros de cebolla",
    desc: "Aros de cebolla",
    price: 45,
    emoji: "🧅",
  },

  // ── BEBIDAS ──────────────────────────────────────────────
  {
    id: "agua-mineral",
    category: "bebidas",
    name: "Agua mineral",
    desc: "Bien fría",
    price: 25,
    emoji: "💧",
    sauces: false,
    groups: [
      {
        id: "sabor-bebida",
        title: "¿Con sabor?",
        max: 1,
        choices: [
          { id: "natural", name: "Natural", price: 0 },
          { id: "limon", name: "Limón", price: 0 },
          { id: "fresa", name: "Fresa", price: 0 },
        ],
      },
    ],
  },
  {
    id: "agua-embotellada",
    category: "bebidas",
    name: "Agua embotellada",
    desc: "Botella individual",
    price: 10,
    emoji: "🧴",
    sauces: false,
  },
  {
    id: "soda-italiana",
    category: "bebidas",
    name: "Soda italiana",
    desc: "Mango, dragon fruit o blueberry",
    price: 45,
    emoji: "🥤",
    sauces: false,
    groups: [
      {
        id: "sabor-soda-italiana",
        title: "Elige tu sabor",
        max: 1,
        required: true,
        choices: [
          { id: "mango", name: "Mango", price: 0 },
          { id: "dragon-fruit", name: "Dragon fruit", price: 0 },
          { id: "blueberry", name: "Blueberry", price: 0 },
        ],
      },
    ],
  },
];

/** Todas las salsas de la casa (hasta 4 por pedido). */
export const SAUCES: string[] = [
  "Buffalo",
  "BBQ",
  "Mango habanero",
  "Ranch habanero",
  "Lemon pepper",
  "Blue cheese",
  "Ranch",
  "Tamarindo habanero",
  "Mezcal",
  "Capsu",
  "Valentina",
  "Botanera",
  "Mayonesa"
];

export const MAX_SAUCES = 4;
