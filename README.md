# Péťa a Mája: Love Story – První a poslední rande

Offline 2D klikací příběhová hra (vizuální novela) pro desktop 16:9. Každý hráč hraje za jednu stranu – **Ona (Mája)** nebo **On (Péťa)** – a druhou postavu řídí hra. Čtyři kapitoly + epilog, šatna s SVG postavami, odznaky, XP, „chemie“ rande a tři konce.

## Jak hrát (bez internetu)
Otevři **`dist/index.html`** dvojklikem v prohlížeči. Je to jediný soubor bez externích závislostí; vše se ukládá do `localStorage` (postup, XP, odznaky, odemčené oblečení, outfity, dohrané linie, ztlumení). Ovládání výhradně myší.

## Vývoj
```bash
npm install
npm run dev        # vývojový server
npm run build      # vytvoří dist/index.html (single-file)
npm run validate   # kontrola scénáře + simulace 8 000 průchodů
```

Stack: React, Tailwind CSS v4, Framer Motion, Lucide, Vite (+ `vite-plugin-singlefile`). Zvuky se generují přes Web Audio API (žádné audio soubory).

## Architektura
- `src/engine/` – čistá herní logika bez textu scénáře: `storyEngine.js` (podmínky, varianty textu, styly), `gameReducer.js` (stav, XP, chemie, odemykání, odznaky), `achievements.js`, `storage.js`, `audio.js`.
- `src/data/` – veškerý obsah v JSON: `story/ch1…ch4.{maja,peta}.json`, `epilogue.*.json`, `wardrobe.json`, `achievements.json`, `reveals.json`, `config.json`.
- `src/components/` – obrazovky (titulka, telefon, šatna, dialogy, epilog, odznaky), SVG postavy a pozadí.

### Formát uzlu scénáře
```json
{ "id": "p3_greet", "type": "thought", "speaker": "peta", "mood": "nervous",
  "text": "…", "variants": [{ "if": { "style": "elegant" }, "text": "…" }],
  "next": "…",            // vynecháno = další uzel v souboru
  "choices": [{ "id": "g_hug", "label": "…", "next": "…", "tag": "bold|safe|funny|secret",
                "xp": 10, "chemistry": 4, "flags": ["hug"], "badge": "id", "reveal": "id",
                "requires": { "flag": "duck" } }] }
```
Typy uzlů: `dialogue`, `narration`, `thought`, `phone` (zprávy + volby), `chapter`, `wardrobe`, `branch` (podmíněné větvení), `epilogue`. Podmínky: `flag`, `notFlag`, `chemMin/chemMax`, `style`, `partnerStyle`, `any`, `all`, `not`.
