// C runs on Compiler Explorer (godbolt.org), whose public REST API compiles with real GCC and can
// run the program in its sandbox. We build with AddressSanitizer + UBSan so memory bugs (buffer
// overflows, use-after-free, leaks, NULL) become clear runtime errors with a line number.
import type { RawError } from './errors';

export interface LogLine {
  level: 'log' | 'error';
  text: string;
}
export interface RunResult {
  logs: LogLine[];
  error?: RawError;
  check?: unknown;
  checkError?: string;
}
type Line = { text?: string };
export interface ApiResult {
  code?: number;
  timedOut?: boolean;
  didExecute?: boolean;
  truncated?: boolean;
  stdout?: Line[];
  stderr?: Line[];
  buildResult?: { code?: number; stderr?: Line[] };
}

export const COMPILER = 'cg142'; // GCC 14.2
export const API = `https://godbolt.org/api/compiler/${COMPILER}/compile`;
export const FLAGS = '-std=c17 -Wall -O0 -g -fsanitize=address,undefined -fno-sanitize-recover=undefined -fno-omit-frame-pointer -fdiagnostics-color=never';
export const MAX_LINES = 400;
export const MAX_CODE = 20000;
export const MAX_STDIN = 2000;
const CHECK_FILE = 'kodeboom-check';

const ansi = (s: string) => s.replace(/\x1b\[[0-9;]*m/g, '');

/** Learner `main` is renamed; a hidden main calls it, then runs the check (a C statement that prints) behind a nonce. */
export function sourceFor(code: string, check?: string, nonce = ''): string {
  const src = code.slice(0, MAX_CODE);
  if (!check) return src;
  const renamed = src.replace(/\bint\s+main\s*\(\s*(void)?\s*\)/, 'int kb_user_main(void)');
  return `${renamed}\n#line 9000 "${CHECK_FILE}"\nint main(void) {\n  int kb_r = kb_user_main();\n  fflush(stdout);\n  printf("\\nKBCHECK${nonce}:");\n  ${check};\n  printf("\\n");\n  return kb_r;\n}\n`;
}

export function request(code: string, check?: string, nonce = '', stdin = ''): string {
  return JSON.stringify({
    source: sourceFor(code, check, nonce),
    options: {
      userArguments: FLAGS,
      executeParameters: { args: [], stdin: stdin.slice(0, MAX_STDIN) },
      compilerOptions: { executorRequest: true },
      filters: { execute: true },
      tools: [],
      libraries: [],
    },
    lang: 'c',
    allowStoreCodeDebug: false,
  });
}

export function parseResult(r: ApiResult, hasCheck: boolean, nonce = ''): RunResult {
  const CHK = `KBCHECK${nonce}:`;
  const res: RunResult = { logs: [] };
  const emit = (l: LogLine) => {
    if (res.logs.length < MAX_LINES) res.logs.push(l);
    else if (res.logs.length === MAX_LINES) res.logs.push({ level: 'error', text: '… (too many lines, stopping here)' });
  };
  const build = (r.buildResult?.stderr ?? []).map(({ text }) => ansi(text ?? ''));
  if (!r.didExecute && (r.buildResult?.code ?? 0) !== 0) {
    const mine = build.map((l) => l.match(/^<source>:(\d+):\d+: (?:fatal )?error: (.*)$/)).find(Boolean);
    const chk = build.map((l) => l.match(new RegExp(`^${CHECK_FILE}:\\d+:\\d+: (?:fatal )?error: (.*)$`))).find(Boolean);
    if (mine) {
      res.error = { name: 'CompileError', message: mine[2], line: Number(mine[1]) };
      emit({ level: 'error', text: `main.c:${mine[1]}: error: ${mine[2]}` });
    } else if (chk && hasCheck) res.checkError = chk[1];
    else if (build.some((l) => /undefined reference to `main'/.test(l))) {
      res.error = { name: 'CompileError', message: "undefined reference to `main'" };
      emit({ level: 'error', text: "ld: undefined reference to `main'" });
    } else {
      // e.g. "missing terminating \" character" is a warning plus a follow-up error elsewhere
      const any = build.find((l) => /error|warning: missing terminating/.test(l)) ?? 'build failed';
      const m = any.match(/^<source>:(\d+):\d+: (?:\w+ )?(?:error|warning): (.*)$/);
      res.error = { name: 'CompileError', message: m ? m[2] : any, line: m ? Number(m[1]) : undefined };
      emit({ level: 'error', text: m ? `main.c:${m[1]}: error: ${m[2]}` : any });
    }
    return res;
  }
  const lines = (r.stdout ?? []).map((l) => l.text ?? '');
  for (const raw of lines) {
    const c = raw.indexOf(CHK);
    if (c >= 0) {
      if (hasCheck) res.check = raw.slice(c + CHK.length);
      if (c > 0) emit({ level: 'log', text: raw.slice(0, c) });
    } else emit({ level: 'log', text: raw });
  }
  // the hidden main prints one "\n" before the check line
  if (hasCheck && 'check' in res && res.logs.at(-1)?.text === '') res.logs.pop();
  const err = (r.stderr ?? []).map(({ text }) => ansi(text ?? ''));
  if (r.timedOut) res.error = { name: 'Timeout', message: 'Code took too long (infinite loop?)' };
  else if (r.truncated) res.error = { name: 'Output', message: 'too much output' };
  else {
    const ub = err.map((l) => l.match(/^\/app\/example\.c:(\d+):\d+: runtime error: (.*)$/)).find(Boolean);
    const asan = err.find((l) => /ERROR: (AddressSanitizer|LeakSanitizer)/.test(l));
    const at = err.map((l) => l.match(/^\s+#\d+ 0x[0-9a-f]+ in \w+ \/app\/example\.c:(\d+)/)).find(Boolean);
    if (ub) res.error = { name: 'Exception', message: `runtime error: ${ub[2]}`, line: Number(ub[1]) };
    else if (asan) res.error = { name: 'Exception', message: asan.replace(/^==\d+==/, '').replace(/ at pc .*$/, '').replace(/ \(pc .*$/, ''), line: at ? Number(at[1]) : undefined };
    else if ((r.code ?? 0) !== 0 && err.length) res.error = { name: 'Exception', message: err.filter(Boolean).at(-1) ?? `exit code ${r.code}` };
    if (res.error) for (const t of err.filter(Boolean).slice(0, 6)) emit({ level: 'error', text: t });
  }
  return res;
}
