import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import path from 'node:path'
import ts from 'typescript'

const root = path.resolve(import.meta.dirname, '..')
const sourceRoot = path.join(root, 'src')
const languageFile = path.join(sourceRoot, 'talen', 'nl.json')
const translatedAttributes = new Set(['alt', 'aria-description', 'aria-label', 'label', 'placeholder', 'title'])
const existing = JSON.parse(await readFile(languageFile, 'utf8').catch(() => '{}'))
const changes = new Map()
const collected = new Map()

function decodeEntities(value) {
  return value
    .replaceAll('&amp;', '&')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll('&apos;', "'")
    .replaceAll('&copy;', '©')
    .replaceAll('&nbsp;', ' ')
    .replaceAll('&mdash;', '—')
    .replaceAll('&ndash;', '–')
    .replaceAll('&hellip;', '…')
}

function normalize(value) {
  return decodeEntities(value).trim().replace(/\s+/gu, ' ')
}

function keyFor(value) {
  let hash = 2166136261
  for (const character of value) {
    hash ^= character.codePointAt(0)
    hash = Math.imul(hash, 16777619)
  }
  const slug = value.normalize('NFD').replace(/[\u0300-\u036f]/gu, '').toLowerCase()
    .replace(/[^a-z0-9]+/gu, '_').replace(/^_+|_+$/gu, '').slice(0, 52)
  return `auto.${slug || 'tekst'}_${(hash >>> 0).toString(16).padStart(8, '0')}`
}

function register(value) {
  const text = normalize(value)
  if (!/[\p{L}]/u.test(text)) return null
  const key = keyFor(text)
  collected.set(key, text)
  return key
}

function templateInfo(node, sourceFile) {
  if (!ts.isTemplateExpression(node)) return null
  let text = decodeEntities(node.head.text)
  const parameters = []
  for (const [index, span] of node.templateSpans.entries()) {
    let expression = span.expression.getText(sourceFile)
    if (ts.isConditionalExpression(span.expression) && ts.isStringLiteral(span.expression.whenTrue) && ts.isStringLiteral(span.expression.whenFalse)) {
      const whenTrue = register(span.expression.whenTrue.text)
      const whenFalse = register(span.expression.whenFalse.text)
      if (whenTrue && whenFalse) expression = `${span.expression.condition.getText(sourceFile)} ? vertaalTaal('${whenTrue}') : vertaalTaal('${whenFalse}')`
    }
    const kandidaat = expression.match(/[A-Za-z_$][\w$]*$/u)?.[0] ?? `waarde${index + 1}`
    const naam = parameters.some((parameter) => parameter.name === kandidaat) ? `waarde${index + 1}` : kandidaat
    parameters.push({ name: naam, expression })
    text += `{${naam}}${decodeEntities(span.literal.text)}`
  }
  return { text, parameters }
}

function isUiMessageCall(call) {
  const callee = call.expression.getText()
  const naam = callee.split('.').at(-1)
  return /^(?:set|zet)(?:Melding|Bericht|Fout|Fouten|Waarschuwing|Error)$|^(?:confirm|alert|toast|notify)$/iu.test(naam ?? '') || callee === 'window.confirm' || callee === 'window.alert'
}

function isDisplayedChoice(node, sourceFile) {
  const conditional = node.parent
  if (!ts.isConditionalExpression(conditional) || (conditional.whenTrue !== node && conditional.whenFalse !== node)) return false
  let current = conditional.parent
  while (current && !ts.isSourceFile(current)) {
    if (ts.isTemplateExpression(current)) return false
    if (ts.isJsxExpression(current)) {
      const parent = current.parent
      if (ts.isJsxAttribute(parent)) return translatedAttributes.has(parent.name.getText(sourceFile))
      return ts.isJsxElement(parent) || ts.isJsxFragment(parent)
    }
    current = current.parent
  }
  return false
}

function isDisplayedString(node, sourceFile) {
  if (ts.isConditionalExpression(node.parent)) return isDisplayedChoice(node, sourceFile)
  const expression = node.parent
  if (!ts.isJsxExpression(expression) || expression.expression !== node) return false
  const parent = expression.parent
  return ts.isJsxElement(parent) || ts.isJsxFragment(parent)
}

function messageCallFor(node) {
  const call = node.parent
  return ts.isCallExpression(call) && call.arguments.includes(node) && isUiMessageCall(call) ? call : null
}

function isTranslatedAttributeExpression(node, sourceFile) {
  const expression = node.parent
  const attribute = ts.isJsxExpression(expression) ? expression.parent : undefined
  return Boolean(attribute && ts.isJsxAttribute(attribute) && translatedAttributes.has(attribute.name.getText(sourceFile)))
}

function translationForTemplate(node, sourceFile) {
  const info = templateInfo(node, sourceFile)
  if (!info) return null
  const key = register(info.text)
  if (!key) return null
  const waarden = info.parameters.map(({ name, expression }) => `${name}: ${expression}`).join(', ')
  return { key, replacement: `vertaalTaal('${key}', { ${waarden} })` }
}

function repairNontextAttributes(source, file, original) {
  const parsed = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  const originalParsed = ts.createSourceFile(file, original, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  const edits = []
  const originalValues = new Map()

  function collectOriginalValues(node) {
    let value
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) value = node.text
    else if (ts.isJsxText(node)) value = node.text
    if (value) {
      const text = normalize(value)
      originalValues.set(keyFor(text), text)
    }
    ts.forEachChild(node, collectOriginalValues)
  }
  collectOriginalValues(originalParsed)

  function visit(node, attribute) {
    const activeAttribute = ts.isJsxAttribute(node) ? node : attribute
    if (ts.isCallExpression(node) && /^(?:set|zet)Status$/u.test(node.expression.getText(parsed))) {
      for (const argument of node.arguments) {
        if (!ts.isCallExpression(argument) || argument.expression.getText(parsed) !== 'vertaalTaal' || argument.arguments.length !== 1 || !ts.isStringLiteral(argument.arguments[0])) continue
        const key = argument.arguments[0].text
        const value = existing[key] ?? collected.get(key) ?? originalValues.get(key)
        if (value) edits.push({ start: argument.getStart(parsed), end: argument.end, replacement: `'${value.replaceAll('\\', '\\\\').replaceAll("'", "\\'")}'` })
      }
    }
    if (ts.isCallExpression(node) && node.expression.getText(parsed) === 'vertaalTaal' && node.arguments.length === 1 && ts.isStringLiteral(node.arguments[0]) && activeAttribute && !translatedAttributes.has(activeAttribute.name.getText(parsed))) {
      const key = node.arguments[0].text
      const value = existing[key] ?? collected.get(key) ?? originalValues.get(key)
      if (value) edits.push({ start: node.getStart(parsed), end: node.end, replacement: `'${value.replaceAll('\\', '\\\\').replaceAll("'", "\\'")}'` })
    }
    const childAttribute = ts.isFunctionLike(node) || ts.isJsxElement(node) || ts.isJsxFragment(node) || ts.isJsxOpeningElement(node) ? undefined : activeAttribute
    ts.forEachChild(node, (child) => visit(child, childAttribute))
  }

  visit(parsed)
  let repaired = source
  for (const edit of edits.sort((a, b) => b.start - a.start)) {
    repaired = `${repaired.slice(0, edit.start)}${edit.replacement}${repaired.slice(edit.end)}`
  }
  return repaired
}

async function sourceFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true })
  const files = await Promise.all(entries.map(async (entry) => {
    const fullPath = path.join(directory, entry.name)
    if (entry.isDirectory()) {
      if (['assets', 'talen', 'test'].includes(entry.name)) return []
      return sourceFiles(fullPath)
    }
    if (!/\.tsx$/u.test(entry.name) || /\.test\.tsx$/u.test(entry.name)) return []
    return [fullPath]
  }))
  return files.flat()
}

for (const file of await sourceFiles(sourceRoot)) {
  const source = await readFile(file, 'utf8')
  const sourceFile = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  const relativePath = `web/${path.relative(root, file).split(path.sep).join('/')}`
  let original
  try {
    original = execFileSync('git', ['show', `HEAD:${relativePath}`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
  } catch {
    original = source
  }
  const originalFile = ts.createSourceFile(file, original, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  const edits = []
  let foundText = false

  function collectOriginal(node) {
    if (ts.isJsxText(node)) register(node.text)
    else if (ts.isJsxAttribute(node) && translatedAttributes.has(node.name.getText(originalFile)) && node.initializer && ts.isStringLiteral(node.initializer)) register(node.initializer.text)
    else if (ts.isStringLiteral(node) && (messageCallFor(node) || isDisplayedString(node, originalFile))) register(node.text)
    else if (ts.isTemplateExpression(node) && (messageCallFor(node) || isDisplayedString(node, originalFile) || isTranslatedAttributeExpression(node, originalFile))) {
      const info = templateInfo(node, originalFile)
      if (info) register(info.text)
    }
    ts.forEachChild(node, collectOriginal)
  }
  collectOriginal(originalFile)

  function visit(node) {
    if (ts.isJsxText(node)) {
      const key = register(node.text)
      if (key) {
        const raw = node.getText(sourceFile)
        const leading = raw.match(/^\s*/u)?.[0] ?? ''
        const trailing = raw.match(/\s*$/u)?.[0] ?? ''
        const expression = `{vertaalTaal('${key}')}`
        const replacement = `${leading}${expression}${raw.slice(raw.length - trailing.length)}`
        edits.push({ start: node.getStart(sourceFile), end: node.end, replacement })
        foundText = true
      }
    } else if (ts.isJsxAttribute(node) && translatedAttributes.has(node.name.getText(sourceFile)) && node.initializer && (ts.isStringLiteral(node.initializer) || ts.isNoSubstitutionTemplateLiteral(node.initializer))) {
      const key = register(node.initializer.text)
      if (key) {
        edits.push({ start: node.initializer.getStart(sourceFile), end: node.initializer.end, replacement: `{vertaalTaal('${key}')}` })
        foundText = true
      }
    } else if (ts.isStringLiteral(node) && (messageCallFor(node) || isDisplayedString(node, sourceFile))) {
      const key = register(node.text)
      if (key) {
        edits.push({ start: node.getStart(sourceFile), end: node.end, replacement: `vertaalTaal('${key}')` })
        foundText = true
      }
    } else if (ts.isTemplateExpression(node) && (messageCallFor(node) || isDisplayedString(node, sourceFile) || isTranslatedAttributeExpression(node, sourceFile))) {
      const translation = translationForTemplate(node, sourceFile)
      if (translation) {
        edits.push({ start: node.getStart(sourceFile), end: node.end, replacement: translation.replacement })
        foundText = true
      }
    }
    ts.forEachChild(node, visit)
  }

  visit(sourceFile)
  const needsFormat = /vertaalTaal\("auto\.[^"]+"\)/u.test(source)
  const needsRepair = repairNontextAttributes(source, file, original) !== source
  if (!foundText && !needsFormat && !needsRepair) continue
  if (foundText && !source.includes("import { vertaalTaal } from '@/taal'")) {
    const firstImport = sourceFile.statements.find(ts.isImportDeclaration)
    const importPosition = firstImport?.getStart(sourceFile) ?? 0
    edits.push({ start: importPosition, end: importPosition, replacement: "import { vertaalTaal } from '@/taal'\n" })
  }
  let updated = source
  for (const edit of edits.sort((a, b) => b.start - a.start)) {
    updated = `${updated.slice(0, edit.start)}${edit.replacement}${updated.slice(edit.end)}`
  }
  updated = updated.replace(/vertaalTaal\("(auto\.[^"]+)"\)/gu, "vertaalTaal('$1')")
  updated = repairNontextAttributes(updated, file, original)
  changes.set(file, updated)
}

await Promise.all([...changes].map(([file, updated]) => writeFile(file, updated)))
for (const [key, value] of collected) existing[key] ??= value
const referencedKeys = new Set()
for (const file of await sourceFiles(sourceRoot)) {
  const source = changes.get(file) ?? await readFile(file, 'utf8')
  for (const match of source.matchAll(/vertaalTaal\('([^']+)'/gu)) referencedKeys.add(match[1])
}
for (const key of Object.keys(existing)) {
  if (!referencedKeys.has(key)) delete existing[key]
}
for (const key of referencedKeys) existing[key] ??= collected.get(key) ?? key
await mkdir(path.dirname(languageFile), { recursive: true })
await writeFile(languageFile, `${JSON.stringify(existing, null, 2)}\n`)
for (const name of await readdir(path.dirname(languageFile))) {
  if (!name.endsWith('.json') || name === 'nl.json') continue
  const file = path.join(path.dirname(languageFile), name)
  const translations = JSON.parse(await readFile(file, 'utf8').catch(() => '{}'))
  const aligned = Object.fromEntries(Object.keys(existing).map((key) => [key, translations[key] ?? '']))
  await writeFile(file, `${JSON.stringify(aligned, null, 2)}\n`)
}
console.log(`Strings uit ${changes.size} TSX-bestanden gehaald; ${collected.size} unieke vertalingen staan in ${path.relative(root, languageFile)}.`)
