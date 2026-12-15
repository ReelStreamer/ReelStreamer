# Talen

`nl.json` is the source language file for visible text in the React web app. Translate the blank values in `en.json` while keeping the keys and `{placeholders}` unchanged. The language appears in **Voorkeuren**; missing or empty translations fall back to Dutch.

When adding new fixed JSX text or accessibility labels, run `npm run extract:strings` from `web/`. The extractor adds keys to `nl.json` and keeps existing translations.
