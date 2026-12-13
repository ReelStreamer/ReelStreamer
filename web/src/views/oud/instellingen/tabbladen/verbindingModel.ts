import { type Verbindingen } from '../../../../api/verbindingen'

export const getalvelden = [
  { naam: 'poort', label: 'Poort', min: 1, max: 65535 },
  { naam: 'maxVerbindingen', label: 'Maximum verbindingen', min: 1 },
  { naam: 'syncVerbindingen', label: 'Verbindingen voor synchroniseren', min: 1, max: 4 },
  { naam: 'retentieJaren', label: 'Retentie in jaren', min: 0 },
] as const

export const nntpPresets = [
  ['5 Euro Usenet', 'reader.5eurousenet.com', 563], ['Agent Usenet Service', 'news.forteinc.com', 563], ['Astraweb EU', 'ssl-eu.astraweb.com', 563], ['Astraweb US', 'ssl-us.astraweb.com', 563],
  ['Blocknews', 'eunews.blocknews.net', 563], ['Bulknews EU', 'news.bulknews.eu', 563], ['Cheapnews block', 'block.cheapnews.eu', 563], ['Cheapnews flat', 'news.cheapnews.eu', 563],
  ['EasyNews', 'secure.news.easynews.com', 563], ['EasyNews EU', 'secure-eu.news.easynews.com', 563], ['EasyNews US', 'secure-us.news.easynews.com', 563], ['EasyUsenet', 'reader.easyusenet.nl', 563], ['Eweka', 'news.eweka.nl', 563], ['Eweka poort 443', 'news.eweka.nl', 443],
  ['Extreme Usenet', 'reader.extremeusenet.nl', 563], ['Giganews EU', 'news-europe.giganews.com', 563], ['Giganews', 'news.giganews.com', 563], ['Hitnews', 'ssl.hitnews.com', 563], ['I-Telligent Usenet', 'news.i-telligent.com', 563],
  ['Newsgroup Ninja NL', 'news-nl.newsgroup.ninja', 563], ['Newsgroup Ninja US', 'news-us.newsgroup.ninja', 563], ['NewsDemon', 'news.newsdemon.com', 563], ['NewsDemon NL', 'nl.newsdemon.com', 563], ['NewsDemon US', 'us.newsdemon.com', 563],
  ['NewsGrabber', 'news.newsgrabber.nl', 563], ['Newshosting', 'news.newshosting.com', 563], ['Newsleecher EU', 'eu.newsleecher.com', 563], ['Newsleecher US', 'us.newsleecher.com', 563], ['NewsXS', 'reader2.newsxs.nl', 563],
  ['Pure Usenet', 'news.pureusenet.nl', 563], ['Supernews', 'news.supernews.com', 563], ['SnelNL EU', 'ssl-news.snelnl.com', 563], ['SnelNL', 'ssl-news2.snelnl.com', 563], ['Sunny Usenet', 'news.sunnyusenet.com', 563],
  ['Tweaknews EU', 'news.tweaknews.eu', 563], ['Tweaknews NL', 'news.tweaknews.nl', 563], ['UsenetBucket', 'reader.usenetbucket.com', 563], ['Usenet Discounter', 'reader.usenetdiscounter.com', 563], ['UsenetFarm EU', 'news.usenetfarm.eu', 563], ['UsenetFarm', 'news.usenet.farm', 563],
  ['Usenet.nl', 'news1.usenet.nl', 563], ['Usenet4u', 'news4.usenet4u.nl', 563], ['UsenetServer', 'secure.usenetserver.com', 563], ['ViperNews', 'news.vipernews.com', 563], ['XLned', 'news.xlned.com', 563], ['XS News', 'reader.xsnews.nl', 563],
].map(([naam, host, poort]) => ({ naam: String(naam), host: String(host), poort: Number(poort) }))

export function beginwaarden(bron: Verbindingen) {
  return {
    host: bron.host,
    poort: String(bron.poort || 563),
    ssl: bron.ssl,
    gebruiker: bron.gebruiker ?? '',
    wachtwoord: null as string | null,
    maxVerbindingen: String(bron.maxVerbindingen),
    syncVerbindingen: String(bron.syncVerbindingen),
    retentieJaren: bron.retentieJaren?.toString() ?? '',
    bijnaam: bron.bijnaam ?? 'Anoniem',
  }
}
