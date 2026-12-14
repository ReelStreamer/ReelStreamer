// Neemt voorkeuren over die nog onder de oude naam van de app in de browser staan.
const OUD = 'nzbstreamer'
const NIEUW = 'reelstreamer'

function neemOpslagOver(opslag: Storage) {
  const sleutels = Array.from({ length: opslag.length }, (_, i) => opslag.key(i)!)
  for (const sleutel of sleutels.filter((k) => k.startsWith(OUD))) {
    const doel = NIEUW + sleutel.slice(OUD.length)
    if (opslag.getItem(doel) === null) opslag.setItem(doel, opslag.getItem(sleutel) ?? '')
    opslag.removeItem(sleutel)
  }
}

function neemKoekjesOver() {
  for (const deel of document.cookie.split('; ').filter((d) => d.startsWith(OUD))) {
    const [naam, ...waarde] = deel.split('=')
    // De sessie-cookie is van de server; daarvoor meld je je opnieuw aan.
    if (naam === `${OUD}-sessie`) continue
    document.cookie = `${NIEUW}${naam.slice(OUD.length)}=${waarde.join('=')}; path=/; max-age=31536000; SameSite=Lax`
    document.cookie = `${naam}=; path=/; max-age=0`
  }
}

export function neemOudeNaamOver() {
  neemOpslagOver(localStorage)
  neemOpslagOver(sessionStorage)
  neemKoekjesOver()
}
