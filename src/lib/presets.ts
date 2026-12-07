export interface BusinessPreset {
  id: string
  label: string
  emoji: string
  incomeCats: string[]
  expenseCats: string[]
}

export const BUSINESS_TYPES: BusinessPreset[] = [
  {
    id: 'abarrotes',
    label: 'Tienda / abarrotes',
    emoji: '🏪',
    incomeCats: ['Ventas mostrador', 'Ventas mayoreo', 'Recargas', 'Otros ingresos'],
    expenseCats: ['Mercancía', 'Insumos', 'Renta', 'Luz y agua', 'Sueldos', 'Transporte', 'Otros gastos'],
  },
  {
    id: 'fonda',
    label: 'Fonda / comida',
    emoji: '🍲',
    incomeCats: ['Ventas del día', 'Pedidos a domicilio', 'Eventos', 'Otros ingresos'],
    expenseCats: ['Insumos', 'Mercancía', 'Gas', 'Renta', 'Sueldos', 'Servicios', 'Otros gastos'],
  },
  {
    id: 'cafeteria',
    label: 'Cafetería',
    emoji: '☕',
    incomeCats: ['Ventas mostrador', 'Para llevar', 'Postres', 'Otros ingresos'],
    expenseCats: ['Café e insumos', 'Leche y pan', 'Renta', 'Servicios', 'Sueldos', 'Otros gastos'],
  },
  {
    id: 'barberia',
    label: 'Barbería / estética',
    emoji: '💈',
    incomeCats: ['Servicios', 'Productos', 'Propinas', 'Otros ingresos'],
    expenseCats: ['Productos', 'Renta', 'Luz y agua', 'Sueldos', 'Publicidad', 'Otros gastos'],
  },
  {
    id: 'ferreteria',
    label: 'Ferretería',
    emoji: '🔧',
    incomeCats: ['Ventas mostrador', 'Ventas mayoreo', 'Servicios', 'Otros ingresos'],
    expenseCats: ['Mercancía', 'Herramienta', 'Renta', 'Transporte', 'Sueldos', 'Otros gastos'],
  },
  {
    id: 'papeleria',
    label: 'Papelería',
    emoji: '✏️',
    incomeCats: ['Ventas mostrador', 'Copias e impresiones', 'Engargolados', 'Otros ingresos'],
    expenseCats: ['Mercancía', 'Papel y tinta', 'Renta', 'Servicios', 'Sueldos', 'Otros gastos'],
  },
  {
    id: 'ropa',
    label: 'Ropa / boutiques',
    emoji: '👕',
    incomeCats: ['Ventas', 'Apartados', 'Cambios', 'Otros ingresos'],
    expenseCats: ['Mercancía', 'Empaques', 'Renta', 'Publicidad', 'Sueldos', 'Otros gastos'],
  },
  {
    id: 'servicios',
    label: 'Servicios generales',
    emoji: '🧰',
    incomeCats: ['Servicios', 'Anticipos', 'Materiales', 'Otros ingresos'],
    expenseCats: ['Materiales', 'Herramienta', 'Transporte', 'Renta', 'Sueldos', 'Otros gastos'],
  },
  {
    id: 'otro',
    label: 'Otro negocio',
    emoji: '🧾',
    incomeCats: ['Ventas', 'Servicios', 'Otros ingresos'],
    expenseCats: ['Mercancía', 'Insumos', 'Renta', 'Servicios', 'Sueldos', 'Otros gastos'],
  },
]

export function presetById(id: string): BusinessPreset {
  return BUSINESS_TYPES.find((p) => p.id === id) ?? BUSINESS_TYPES[BUSINESS_TYPES.length - 1]
}

export const METHODS: { id: 'cash' | 'card' | 'transfer'; label: string; short: string }[] = [
  { id: 'cash', label: 'Efectivo', short: 'Efectivo' },
  { id: 'card', label: 'Tarjeta', short: 'Tarjeta' },
  { id: 'transfer', label: 'Transferencia', short: 'Transf.' },
]

export const DENOMINATIONS = [
  { value: 1000, label: '$1,000', kind: 'billete' as const },
  { value: 500, label: '$500', kind: 'billete' as const },
  { value: 200, label: '$200', kind: 'billete' as const },
  { value: 100, label: '$100', kind: 'billete' as const },
  { value: 50, label: '$50', kind: 'billete' as const },
  { value: 20, label: '$20', kind: 'billete' as const },
  { value: 10, label: '$10', kind: 'moneda' as const },
  { value: 5, label: '$5', kind: 'moneda' as const },
  { value: 2, label: '$2', kind: 'moneda' as const },
  { value: 1, label: '$1', kind: 'moneda' as const },
  { value: 0.5, label: '50¢', kind: 'moneda' as const },
]
