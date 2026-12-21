// Compiles and runs on the real Compiler Explorer (network).
import { Runner, type RunResult } from '../src/runner';
import type { Level } from '../src/levels';

const runner = new Runner();

export async function runC(code: string, check?: string): Promise<RunResult> {
  // Compiler Explorer answers HTTP 429 when CI runs too fast: back off and retry.
  for (let i = 1; i <= 6; i++) {
    const r = await runner.run({ code, check });
    if (r.error?.name !== 'Server') return r;
    await new Promise((res) => setTimeout(res, 8000 * i));
  }
  return runner.run({ code, check });
}

export async function runLevel(level: Level, code: string, stage: 'break' | 'fix'): Promise<RunResult> {
  const st = stage === 'break' ? level.breakIt : level.fixIt;
  return runC(code, st.check);
}
