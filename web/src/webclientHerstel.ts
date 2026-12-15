const sleutel = 'reelstreamer:webclient-herladen'

export function herlaadWebclientEenmaal(bundel: string, browser: {
  sessionStorage: Pick<Storage, 'getItem' | 'setItem'>
  location: Pick<Location, 'reload'>
}) {
  try {
    if (browser.sessionStorage.getItem(sleutel) === bundel) return
    browser.sessionStorage.setItem(sleutel, bundel)
  } catch {
    // Zonder sessieopslag kan een automatische herlaadlus niet worden voorkomen.
    return
  }

  browser.location.reload()
}
