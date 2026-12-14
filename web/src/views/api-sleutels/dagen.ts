export type Sleutel = { id: string; naam: string; aangemaakt: string; verloopt?: string | null; einde?: string | null }

export function resterend(s: Sleutel, nu = Date.now()) {
  if (!s.verloopt) return 'Onbeperkt'
  const over = Date.parse(s.verloopt) - nu
  return over <= 0 ? 'Verlopen' : String(Math.ceil(over / 86_400_000))
}
