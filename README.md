# Kodeboom C

**Aprende C rompiéndolo.** 13 niveles + una tienda como proyecto final. C de verdad (GCC, con detectores de errores de memoria) sin instalar nada, con los errores explicados de colega a colega. Gratis, sin cuentas.

Live: https://kodeboom-c.pages.dev · Roadmap: https://kodeboom.pages.dev

Every level has two steps:

1. **Rómpelo 💥:** you get working code and a challenge to break it in a specific way. The real C error (a GCC error, or a memory bug like a buffer overflow or use-after-free caught by AddressSanitizer/UBSan) is caught and explained "de colega a colega", with the raw message next to it.
2. **Arréglalo 🔧:** you fix it and hit a goal that is checked automatically (a hidden C statement runs after your `main` and can call your functions).

Levels: `printf`, `int` and `%d`, `float` vs integer division and `const`, strings and `#include`, `if`/`else if`, `for` loops, arrays (out of bounds caught by UBSan), functions, pointers and `NULL`, buffer overflow (`strcpy` vs `snprintf`), `malloc`/`free` and use-after-free, memory leaks, and a final project: a hero's shop with a `struct` and a total function.

## How it works

There is no small C compiler for the browser, so the code goes to **Compiler Explorer** (`godbolt.org`, its public API), GCC 14.2 with AddressSanitizer and UBSan on. It compiles and runs it in Compiler Explorer's sandbox and sends back the output, compiler errors or the sanitizer report. The page sends only the code (yours, plus a hidden `main` that calls yours and then the level check), no cookies, no referrer, nothing about you. The UI says so under the Run button. Runs are throttled to one every 1.5 s to be nice to a free service. Details in [ARCHITECTURE.md](ARCHITECTURE.md).

## Run it

```bash
bun install
bun run dev
bun run check            # typecheck + tests (real C compiler, needs internet) + build
```

## UI polish checklist (also the prompt for any AI touching the UI)

Keep every change inside these rules:

- No layout shift: reserve space for async content (console, status, fonts).
- Touch targets at least 44×44 px.
- Tabular numbers for counters, XP and line numbers.
- Line length around 65ch for reading text.
- No widows: `text-wrap: balance` on headings, `pretty` on paragraphs.
- Motion: ease-out, small stagger, interruptible (CSS transitions, no JS-locked animations), and off with `prefers-reduced-motion`.
- Clear affordance: buttons look pressable, visible focus ring.
- Skeleton/loading states instead of blank areas while the engine loads.
- Good empty and completed states (empty console, level done, course done).
- Progressive disclosure: hints and raw errors after the friendly line, not before.
- Safe area insets on notched phones.
- Tinted neutrals (no pure grey), themes written in OKLCH.
- Colour 60-30-10: 60% neutral paper, 30% ink/surfaces, 10% accent.
- One accent per language site (C: steel blue, `--accent`), used in at most 3 places: the main CTA (Run), progress, and the active level. Neutrals are tinted toward it.
- Blur test: blur the screenshot; the CTA and the active level must still be the first things you see.

AI helpers: answer tersely, send minimal diffs, and don't change behaviour you weren't asked to change.

## Languages

Español, English, Português (BR), Français, Deutsch, Italiano. Add `?lang=en` (or pt, fr, de, it) to force one.

## License

MIT. Not affiliated with Compiler Explorer or the GCC project. Part of Kodeboom by HexDrifter.
