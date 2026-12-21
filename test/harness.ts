// Compiles and runs on the real Compiler Explorer (network).
import { Runner, type RunResult } from '../src/runner';
import type { Level } from '../src/levels';

const runner = new Runner();

export async function runC(code: string, check?: string): Promise<RunResult> {
  for (let i = 0; i < 3; i++) {
    const r = await runner.run({ code, check });
    if (r.error?.name !== 'Server') return r;
    await new Promise((res) => setTimeout(res, 3000));
  }
  return runner.run({ code, check });
}

export async function runLevel(level: Level, code: string, stage: 'break' | 'fix'): Promise<RunResult> {
  const st = stage === 'break' ? level.breakIt : level.fixIt;
  return runC(code, st.check);
}
