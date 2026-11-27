/**
 * Configuración del negocio.
 * Cambia solo estos valores para publicar la webapp con tus datos reales.
 */
export const BUSINESS = {
  name: 'Fry Day',
  tagline: 'Papas, boneless y salsas que pegan',
  /** Número de WhatsApp en formato internacional SIN "+" ni espacios. */
  whatsapp: '5217291076238',
  /** Cómo se muestra el teléfono en pantalla. */
  phoneDisplay: '+52 729 107 6238',
  currency: '$',
  location: 'Plaza Zamarrero · Local 5',
  hours: 'Jue a Dom · 6:00 pm – 11:00 pm',
  /** Costo extra por salsas seccionadas (opcional, 0 para no cobrar). */
  splitSauceExtra: 0,
} as const

export const money = (n: number) =>
  `${BUSINESS.currency}${Number.isInteger(n) ? n.toString() : n.toFixed(2)}`
