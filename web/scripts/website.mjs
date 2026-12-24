import { createServer } from 'vite'
import { createElement } from 'react'
import { MemoryRouter } from 'react-router'
import { renderToStaticMarkup } from 'react-dom/server'
import { JSDOM } from 'jsdom'
import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'

const out = path.resolve(process.argv[2])
await mkdir(out, { recursive: true })
const vite = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom', optimizeDeps: { noDiscovery: true } })
try {
  const { onderwerpen } = await vite.ssrLoadModule('/src/views/documentatie/onderwerpen.tsx')
  const ids = new Set(onderwerpen.map((o) => o.id))
  if (ids.size !== onderwerpen.length || !ids.has('start')) throw Error('Ongeldige onderwerpen')
  const dom = new JSDOM()
  const doc = dom.window.document
  const articles = onderwerpen.map(({ id, titel, groep, tekst }) => {
    const el = doc.createElement('article')
    el.innerHTML = renderToStaticMarkup(createElement(MemoryRouter, null, tekst))
    el.querySelectorAll('link').forEach((e) => e.remove())
    for (const a of el.querySelectorAll('a')) {
      const img = a.querySelector('img')
      if (img) {
        const name = path.basename(img.getAttribute('src'))
        if (!/^[a-z0-9-]+\.png$/i.test(name)) throw Error(name)
        a.href = img.src = 'beelden/' + name
        img.setAttribute('loading', 'lazy')
      } else if (a.pathname?.startsWith('/documentatie/') || a.getAttribute('href')?.startsWith('/documentatie/')) {
        const dest = a.getAttribute('href').split('/').pop()
        if (!ids.has(dest)) throw Error(dest)
        a.href = '#' + dest
      } else if (a.classList.contains('d-print-none')) a.remove()
      else a.replaceWith(a.textContent)
    }
    for (const h of el.querySelectorAll('h3,h4')) {
      const t = doc.createElement('h2')
      t.textContent = h.textContent
      h.replaceWith(t)
    }
    return { id, titel, groep, html: el.innerHTML }
  })
  await writeFile(path.join(out, 'gids.json'), JSON.stringify(articles, null, 2) + '\n')
} finally {
  await vite.close()
}
const { readFile } = await import('node:fs/promises')
const docs = JSON.parse(await readFile(path.join(out, 'gids.json'), 'utf8'))
const safe = (s) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
const print = new JSDOM('<!doctype html><html lang="nl"><meta charset="UTF-8"><title>ReelStreamer • Handleiding</title><body></body></html>').window
  .document
print.body.innerHTML =
  `<style>
@page{size:A4;margin:16mm}
body{font:10.5pt/1.45 Arial,sans-serif;color:#17233c;margin:0}
article{break-before:page}
small{font-weight:bold;letter-spacing:1px;color:#4348a7}
h1{font-size:23pt;margin:12pt 0}
h2{font-size:13pt;margin:14pt 0 5pt;break-after:avoid}
p,li{margin:0 0 6pt}
.doc-deel{break-inside:avoid}
img{display:block;max-height:70mm;max-width:100%;margin:10pt 0}
a{color:#373fa2}
nav{columns:2;font-size:10pt}
nav a{display:block;margin-bottom:4pt;text-decoration:none}
nav section{break-inside:avoid}
.d-print-none{display:none}
</style><small>REELSTREAMER</small><h1>Handleiding</h1><nav>` +
  [...new Set(docs.map((o) => o.groep))]
    .map(
      (group) =>
        '<section><h2>' +
        safe(group) +
        '</h2>' +
        docs
          .filter((o) => o.groep === group)
          .map((o) => '<a href="#' + o.id + '">' + safe(o.titel) + '</a>')
          .join('') +
        '</section>',
    )
    .join('') +
  '</nav>' +
  docs
    .map(
      (o) =>
        '<article id="' +
        o.id +
        '"><small>REELSTREAMER &nbsp; / &nbsp; ' +
        safe(o.groep) +
        '</small><h1>' +
        safe(o.titel) +
        '</h1>' +
        o.html +
        '</article>',
    )
    .join('')
for (const img of print.querySelectorAll('img')) {
  img.removeAttribute('loading')
  const src = img.getAttribute('src')
  await readFile(path.join(out, src))
  img.closest('a').replaceWith(img)
}
await writeFile(path.join(out, 'print.html'), '<!doctype html>' + print.documentElement.outerHTML)
