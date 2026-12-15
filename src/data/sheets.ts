import { CATEGORIES, PRODUCTS, SAUCES, type CategoryId, type Product } from './menu'
import type { OptionChoice } from './menu'

const SHEET_ID = '1r9IKok6qcBhT5dVnXbnU59tZTm9Sm-mv'
const REFRESH_MS = 30_000

const PRODUCT_SHEETS: { name: string; category: CategoryId }[] = [
  { name: 'Bowls', category: 'bowls' },
  { name: 'Sandwiches', category: 'sandwiches' },
  { name: "Pa' los peques", category: 'peques' },
  { name: 'Complementos', category: 'complementos' },
  { name: 'Bebidas', category: 'bebidas' },
]

type SheetOption = OptionChoice & { available: boolean }

export const DEFAULT_EXTRAS: SheetOption[] = [
  { id: 'extra-perlas-explosivas', name: 'Perlas Explosivas', price: 10, available: true },
]

export type MenuSnapshot = {
  products: Product[]
  sauces: SheetOption[]
  toppings: SheetOption[]
  syrups: SheetOption[]
  extras: SheetOption[]
  loadedProductSheets: number
  loadedSauces: boolean
}

export const normalizeText = (value: string) =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('es-MX')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()

export const isOutOfStock = (value: string) =>
  ['agotado', 'agotada', 'sin stock', 'no disponible'].includes(normalizeText(value))

const parseCsv = (text: string): string[][] => {
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i]
    if (char === '"') {
      if (quoted && text[i + 1] === '"') {
        cell += '"'
        i += 1
      } else {
        quoted = !quoted
      }
    } else if (char === ',' && !quoted) {
      row.push(cell.trim())
      cell = ''
    } else if ((char === '\n' || char === '\r') && !quoted) {
      if (char === '\r' && text[i + 1] === '\n') i += 1
      row.push(cell.trim())
      if (row.some((value) => value !== '')) rows.push(row)
      row = []
      cell = ''
    } else {
      cell += char
    }
  }
  row.push(cell.trim())
  if (row.some((value) => value !== '')) rows.push(row)
  return rows
}

const headerKey = (value: string) => normalizeText(value)
const findColumn = (headers: string[], aliases: string[]) =>
  headers.findIndex((header) => aliases.includes(headerKey(header)))
const parsePrice = (value: string) => {
  const cleaned = value.replace(/[^\d.,-]/g, '').replace(/,(?=\d{3}(?:\D|$))/g, '')
  const price = Number(cleaned.replace(',', '.'))
  return Number.isFinite(price) ? price : null
}

async function readSheet(name: string, signal?: AbortSignal) {
  const query = new URLSearchParams({ sheet: name, tqx: 'out:csv', _: String(Date.now()) })
  const response = await fetch(
    `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?${query.toString()}`,
    { cache: 'no-store', signal },
  )
  if (!response.ok) throw new Error(`No se pudo leer la pestaña ${name}`)
  return parseCsv(await response.text())
}

const existingProduct = (name: string, category: CategoryId) =>
  PRODUCTS.find((product) => product.category === category && normalizeText(product.name) === normalizeText(name))

function parseProductSheet(rows: string[][], category: CategoryId) {
  const headerRow = rows.findIndex((row) =>
    row.some((cell) => ['platillo', 'producto'].includes(headerKey(cell))) &&
    row.some((cell) => headerKey(cell) === 'precio'),
  )
  if (headerRow < 0) return null

  const headers = rows[headerRow]
  const nameColumn = findColumn(headers, ['platillo', 'producto'])
  const priceColumn = findColumn(headers, ['precio'])
  const descColumn = findColumn(headers, ['descripcion'])
  const detailsColumn = findColumn(headers, ['detalles opciones', 'detalles opcion', 'opciones'])
  const statusColumn = findColumn(headers, ['estado'])
  if (nameColumn < 0 || priceColumn < 0) return null

  const categoryMeta = CATEGORIES.find((item) => item.id === category)
  const products: Product[] = []
  for (const row of rows.slice(headerRow + 1)) {
    const name = row[nameColumn]?.trim()
    const price = parsePrice(row[priceColumn] ?? '')
    if (!name || price === null || normalizeText(name) === 'nachos') continue

    const local = existingProduct(name, category)
    const details = detailsColumn >= 0 ? row[detailsColumn] ?? '' : ''
    const tagMatch = details.match(/(?:^|\s)[·•]\s*(Top|Llenador)(?:\s*[·•]|$)/i)
    products.push({
      ...local,
      id: local?.id ?? `${category}-${normalizeText(name).replace(/\s+/g, '-')}`,
      category,
      name,
      desc: (descColumn >= 0 ? row[descColumn]?.trim() : '') || local?.desc || '',
      price,
      emoji: local?.emoji ?? categoryMeta?.emoji ?? '🍽️',
      tag: tagMatch?.[1] ?? local?.tag,
      sauces: /sin\s+salsas/i.test(details) ? false : local?.sauces,
      available: statusColumn < 0 || !isOutOfStock(row[statusColumn] ?? ''),
      groups: local?.groups?.map((group) => ({
        ...group,
        choices: group.choices.map((choice) => ({ ...choice, available: choice.available !== false })),
      })),
    })
  }
  return products
}

function parseSauces(rows: string[][]): SheetOption[] | null {
  const heading = rows.findIndex((row) =>
    row.some((cell) => /salsa/i.test(cell) && !/agotad/i.test(cell)),
  )
  if (heading < 0) return null
  const headerRow = rows.findIndex((row, index) =>
    index > heading && row.some((cell) => headerKey(cell) === 'estado'),
  )
  const statusColumn = headerRow >= 0 ? findColumn(rows[headerRow], ['estado']) : -1
  const start = headerRow >= 0 ? headerRow + 1 : heading + 1
  const list: SheetOption[] = []
  for (const row of rows.slice(start)) {
    const name = row[0]?.trim()
    if (!name || normalizeText(name).includes('salsa')) continue
    list.push({
      id: `sauce-${normalizeText(name).replace(/\s+/g, '-')}`,
      name,
      price: 0,
      available: statusColumn < 0 || !isOutOfStock(row[statusColumn] ?? ''),
    })
  }
  return list.length ? list : null
}

function parseTypedOptions(rows: string[][]) {
  const headerRow = rows.findIndex((row) =>
    row.some((cell) => headerKey(cell) === 'tipo') &&
    row.some((cell) => ['opcion sabor', 'opcion', 'sabor'].includes(headerKey(cell))) &&
    row.some((cell) => headerKey(cell) === 'estado'),
  )
  if (headerRow < 0) return null
  const headers = rows[headerRow]
  const typeColumn = findColumn(headers, ['tipo'])
  const nameColumn = findColumn(headers, ['opcion sabor', 'opcion', 'sabor'])
  const statusColumn = findColumn(headers, ['estado'])
  const toppings: SheetOption[] = []
  const syrups: SheetOption[] = []
  for (const row of rows.slice(headerRow + 1)) {
    const name = row[nameColumn]?.trim()
    if (!name) continue
    const option = {
      id: `option-${normalizeText(name).replace(/\s+/g, '-')}`,
      name,
      price: 0,
      available: statusColumn < 0 || !isOutOfStock(row[statusColumn] ?? ''),
    }
    const type = normalizeText(row[typeColumn] ?? '')
    if (type === 'toppings') toppings.push(option)
    if (type === 'jarabes') syrups.push(option)
  }
  return { toppings, syrups }
}

function parseExtras(rows: string[][]): SheetOption[] | null {
  const headerRow = rows.findIndex((row) =>
    row.some((cell) => ['nombre', 'extra', 'opcion', 'opcion sabor', 'bebida'].includes(headerKey(cell))) &&
    row.some((cell) => headerKey(cell) === 'precio'),
  )
  if (headerRow < 0) return null
  const headers = rows[headerRow]
  const nameColumn = findColumn(headers, ['nombre', 'extra', 'opcion', 'opcion sabor', 'bebida'])
  const priceColumn = findColumn(headers, ['precio'])
  const statusColumn = findColumn(headers, ['estado'])
  const list: SheetOption[] = []
  for (const row of rows.slice(headerRow + 1)) {
    const name = row[nameColumn]?.trim()
    const price = parsePrice(row[priceColumn] ?? '')
    if (!name || price === null) continue
    list.push({
      id: `extra-${normalizeText(name).replace(/\s+/g, '-')}`,
      name,
      price,
      available: statusColumn < 0 || !isOutOfStock(row[statusColumn] ?? ''),
    })
  }
  return list
}

export async function fetchMenuSnapshot(signal?: AbortSignal): Promise<MenuSnapshot> {
  const products = [...PRODUCTS]
  let loadedProductSheets = 0
  const productResults = await Promise.all(
    PRODUCT_SHEETS.map(async ({ name, category }) => {
      try {
        return { category, products: parseProductSheet(await readSheet(name, signal), category) }
      } catch {
        return { category, products: null }
      }
    }),
  )
  for (const result of productResults) {
    if (!result.products) continue
    loadedProductSheets += 1
    const categoryProducts = result.products
    const categoryIds = new Set(categoryProducts.map((product) => product.id))
    const retained = products.filter((product) => product.category !== result.category || categoryIds.has(product.id))
    products.splice(0, products.length, ...retained)
    for (const product of categoryProducts) {
      const index = products.findIndex((current) => current.id === product.id)
      if (index >= 0) products[index] = product
      else products.push(product)
    }
  }

  let sauces: SheetOption[] = SAUCES.map((name) => ({
    id: `sauce-${normalizeText(name).replace(/\s+/g, '-')}`,
    name,
    price: 0,
    available: true,
  }))
  let loadedSauces = false
  try {
    const parsed = parseSauces(await readSheet('Salsas', signal))
    if (parsed) {
      sauces = parsed
      loadedSauces = true
    }
  } catch {
    // Keep the bundled menu when the public sheet is temporarily unavailable.
  }

  let toppings: SheetOption[] = []
  let syrups: SheetOption[] = []
  let extras: SheetOption[] = DEFAULT_EXTRAS
  try {
    const parsed = parseTypedOptions(await readSheet('Toppings y Jarabes', signal))
    if (parsed) ({ toppings, syrups } = parsed)
  } catch {
    // Optional sheet; the existing menu remains usable without it.
  }
  try {
    const parsedExtras = parseExtras(await readSheet('Extras', signal))
    if (parsedExtras) extras = parsedExtras
    else {
      const legacyExtras = parseExtras(await readSheet('Extras con Costo', signal))
      if (legacyExtras) extras = legacyExtras
    }
  } catch {
    // Optional sheet; the existing menu remains usable without it.
  }

  // La soda italiana se configura localmente con sabores; mantenla disponible
  // aunque la pestaña de productos no incluya todavía esa fila.
  const italianSoda = PRODUCTS.find((product) => product.id === 'soda-italiana')
  if (italianSoda && !products.some((product) => product.id === italianSoda.id))
    products.push(italianSoda)

  if (syrups.length) sauces = [...sauces, ...syrups]
  return { products, sauces, toppings, syrups, extras, loadedProductSheets, loadedSauces }
}

export { REFRESH_MS }
