// Kleine schermvoorkeuren in een cookie (een jaar geldig). Nooit geheimen: cookies gaan met elk verzoek mee.
export function leesKoekje(naam: string): string {
  const deel = document.cookie.split('; ').find((c) => c.startsWith(`${naam}=`))
  try {
    return deel ? decodeURIComponent(deel.slice(naam.length + 1)) : ''
  } catch {
    return ''
  }
}

export function zetKoekje(naam: string, waarde: string) {
  document.cookie = `${naam}=${encodeURIComponent(waarde)}; Max-Age=31536000; Path=/; SameSite=Lax`
}

/**
 * Voorkeuren in een cookie, met dezelfde vorm als localStorage. Wat eerder in de browseropslag stond blijft gelden
 * tot de eerste wijziging. Past het niet in een cookie (ongeveer 4 kB), dan gaat het toch naar de browseropslag.
 */
export const koekjesOpslag = {
  getItem: (naam: string): string | null => leesKoekje(naam) || localStorage.getItem(naam),
  setItem: (naam: string, waarde: string) => {
    if (encodeURIComponent(waarde).length <= 3800) {
      zetKoekje(naam, waarde)
      opruimen(() => localStorage.removeItem(naam))
    } else {
      document.cookie = `${naam}=; Max-Age=0; Path=/`
      localStorage.setItem(naam, waarde)
    }
  },
}

// Het oude exemplaar weghalen mag mislukken: de cookie gaat toch voor.
function opruimen(actie: () => void) {
  try { actie() } catch { /* browseropslag kan uitstaan */ }
}
