// Page side: sends the learner code to Compiler Explorer (godbolt.org) and shows the result.
// No local sandbox: the code compiles and runs in Compiler Explorer's sandbox, never in this page.
import { API, MAX_CODE, parseResult, request, type ApiResult, type LogLine, type RunResult } from './c-core';
export type { LogLine, RunResult } from './c-core';

export interface RunOpts {
  code: string;
  check?: string;
  input?: string;
  timeoutMs?: number;
  onLog?: (l: LogLine) => void;
}
export type RunnerState = 'loading' | 'ready' | 'busy' | 'failed';

const nonce = () => Array.from(crypto.getRandomValues(new Uint32Array(2)), (n) => n.toString(36)).join('');
const MAX_REPLY = 2_000_000;
const GAP_MS = 1500; // be nice to a free public service: at most one run every 1.5 s

export class Runner {
  private last = 0;
  onState: (s: RunnerState) => void = () => {};
  constructor(private readonly fetcher: typeof fetch = (...a) => fetch(...a)) {}

  async warm(): Promise<void> {
    this.onState('ready');
  }

  async run(opts: RunOpts): Promise<RunResult> {
    if (opts.code.length > MAX_CODE) return { logs: [], error: { name: 'CompileError', message: 'kodeboom: code too long' } };
    const wait = this.last + GAP_MS - Date.now();
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    this.last = Date.now();
    this.onState('busy');
    const n = nonce();
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), opts.timeoutMs ?? 40000);
    let res: RunResult;
    try {
      const resp = await this.fetcher(API, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: request(opts.code, opts.check, n, opts.input ?? ''),
        signal: ctl.signal,
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
      });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const body = await resp.text();
      if (body.length > MAX_REPLY) throw new Error('reply too big');
      res = parseResult(JSON.parse(body) as ApiResult, !!opts.check, n);
    } catch (e) {
      res = { logs: [], error: { name: 'Server', message: (e as Error).message || 'network error' } };
    } finally {
      clearTimeout(timer);
    }
    for (const l of res.logs) opts.onLog?.(l);
    this.onState('ready');
    return res;
  }
}
