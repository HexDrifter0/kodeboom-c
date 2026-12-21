# Architecture

## Files

- `src/c-core.ts`: `request()` builds the Compiler Explorer request: the learner file (capped at 20 000 chars), GCC 14.2 (`cg142`) with fixed flags `-std=c17 -Wall -O0 -g -fsanitize=address,undefined -fno-sanitize-recover=undefined`, `filters.execute: true` so the program runs, and `allowStoreCodeDebug: false`. With a level check, the learner `int main(void)` is renamed to `kb_user_main` and a hidden `main` (after `#line 9000 "kodeboom-check"`) calls it, then prints the check behind a random nonce (`KBCHECK<nonce>:`). `parseResult()` turns the reply into `{ logs, error, check, checkError }`: GCC errors in `<source>` become `CompileError` with the line; errors in `kodeboom-check` mean the check names something the learner removed (`checkError`); a missing `main` is the linker error; stdout becomes log lines (max 400); `timedOut` / `truncated` become `Timeout` / `Output`; UBSan `runtime error:` lines and AddressSanitizer / LeakSanitizer reports become `Exception` with the learner line.
- `src/runner.ts`: `fetch` POST to `https://godbolt.org/api/compiler/cg142/compile` with `credentials: 'omit'`, `referrerPolicy: 'no-referrer'`, a 40 s abort, replies over 2 MB refused, and at most one run every 1.5 s. Network / HTTP errors become a `Server` error ("not your code's fault"). Nothing runs in the page.
- `src/levels.ts`: the 13 levels (hola … punteros, buffer overflow, malloc/free, leaks, a struct shop). `src/errors.ts`: real GCC / ASan / UBSan message -> friendly text (29 kinds).
- `src/progress.ts`, `src/theme.*`, `public/theme-boot.js`, `src/main.ts`: same as the other Kodeboom courses.

## Why a server, and why sanitizers

A browser C toolchain (clang in wasm) is 30+ MB and would still run memory bugs silently. Compiler Explorer runs a free public API with open CORS and a sandboxed executor (20 s, output cap). Building with AddressSanitizer + UBSan is the teaching point: in plain C, reading `a[3]` of a 3-element array or using freed memory often "works"; here it stops with a clear report and a line number, which the course turns into an explanation.

## Security model

| Layer | What it does |
| --- | --- |
| Execution | Learner code never runs in the page or on our side. It runs in Compiler Explorer's sandbox (20 s, output cap). |
| What is sent | Only the source, fixed flags and stdin. No cookies, no referrer, no IDs, no analytics; `allowStoreCodeDebug: false` asks CE not to keep the code. The UI says under the Run button where the code goes. |
| Page | Output rendered with `textContent` only. Page CSP: `default-src 'none'`, `script-src 'self'`, `connect-src https://godbolt.org` only, no `unsafe-*`, `frame-ancestors 'none'`. |
| Checks | The check line is behind a per-run random nonce, so learner output can't fake a pass. A check that fails to compile is `checkError`, not the learner's crash. |
| Limits | 20k chars (refused before any request), 400 lines shown, 2 MB reply cap, 1 run / 1.5 s, 40 s client timeout. |

`test/headers.test.ts` fails CI if the CSP loosens or gets a second host; `test/errors.test.ts` checks the mapping on real compiler replies, server-down and oversized replies, the nonce, the request shape and the code cap.

## Tests

The tests call the real compiler (the friendly errors must match real messages). CI needs network; the harness retries a `Server` error up to 3 times.

## Simplify pass

2026-12-21, ChatGPT (free tier, different AI from the coder). Accepted: destructure `{ text }` in the two stderr maps in `parseResult`. Rejected: fold `build.map(...).find(Boolean)` into one `find()` (we need the regex match, not the line; the fold would run each regex twice). `runner.ts`: no changes recommended.

## Pre-release security review

2026-12-21, ChatGPT (free tier), 12 points:

| # | Point | Result | Note |
| --- | --- | --- | --- |
| 1 | Secrets | PASS | None in the repo; gitleaks in CI. |
| 2 | Headers/CSP | PASS | Strict production `_headers`, pinned by `headers.test.ts`; the weaker CSP is the Vite dev server only. |
| 3 | CORS | PASS | CSP allows only godbolt.org; no credentials sent. |
| 4 | Rate limits | FAIL → accepted | The 1.5 s gap is per tab. There is no backend of ours to protect, and a global limit would need a paid proxy (zero budget). Compiler Explorer enforces its own limits server side. |
| 5 | Upload limits | FAIL → fixed | stdin was not capped. Now `MAX_STDIN` = 2000 chars (the course never sends stdin today). Code is capped at 20k before any request. |
| 6 | Deps | PASS | Frozen lockfile, `bun audit`, SHA-pinned actions. |
| 7 | Debug off | PASS | No sourcemaps; `allowStoreCodeDebug: false`. |
| 8 | Private files | PASS | Static build only. |
| 9 | Sandbox / input | FAIL → accepted | `check` is interpolated into C, but checks are constants in `src/levels.ts`, never user input; learner code runs in CE's sandbox either way. |
| 10 | XSS | PASS | `textContent` only. |
| 11 | Storage/privacy | PASS | Only the code goes out; progress stays in localStorage; disclosed in the UI. |
| 12 | CI security | FAIL → fixed in part | Added `concurrency` with `cancel-in-progress`. Fork PRs already run with `pull_request` (no secrets, read-only token), so nothing to isolate. |
