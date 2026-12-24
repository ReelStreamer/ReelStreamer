// Waarmee kan een release geopend worden? De categorie van een spot klopt niet altijd (een boek bij
// erotiek of films), dus we kijken naar de extensies en, als die niets zeggen, naar de titel.
export type Speelsoort = 'video' | 'boek' | 'muziek'

const EXTENSIES: [Speelsoort, RegExp][] = [
  ['video', /\.(mkv|mp4|m4v|avi|mov|wmv|mpg|ts|iso)$/i],
  ['boek', /\.(pdf|epub|cbr|cbz|mobi|azw3?)$/i],
  ['muziek', /\.(mp3|flac|m4a|aac|ogg|opus|wav)$/i],
]

const IN_TITEL: [Speelsoort, RegExp][] = [
  ['video', /\b(480p|576p|720p|1080p|2160p|bluray|bdrip|web-?dl|webrip|hdtv|dvdrip|dvdr|x26[45]|hevc|s\d{2}e\d{2})\b/i],
  ['boek', /\b(pdf|epub|cbr|cbz|e-?books?|magazine|tijdschrift|tijdschriften)\b/i],
  ['muziek', /\b(flac|mp3)\b/i],
]

/** Null = niet te zien (bijv. alleen een rar en een titel zonder aanwijzing). */
export function afspeelbaarMet(namen: string[], titel = ''): Speelsoort | null {
  // Een samplefilmpje zegt niets over de rest.
  const bestanden = namen.filter((n) => !/\bsample\b/i.test(n.replace(/[._-]/g, ' ')))
  return EXTENSIES.find(([, ext]) => bestanden.some((n) => ext.test(n)))?.[0]
    ?? IN_TITEL.find(([, woord]) => woord.test(titel.replace(/_/g, ' ')))?.[0]
    ?? null
}
