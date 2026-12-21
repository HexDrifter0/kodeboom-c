import { describe, expect, it } from 'vitest';
import { friendly, RULES, ES_ERRORS } from '../src/errors';
import { parseResult, request, sourceFor } from '../src/c-core';
import { Runner } from '../src/runner';
import { runC } from './harness';

const H = '#include <stdio.h>\n#include <stdlib.h>\n#include <string.h>\n\n';
const M = (b: string, pre = '') => `${H}${pre}int main(void) {\n${b}\n    return 0;\n}\n`;
// Real C snippets -> the friendly kind they must map to (real GCC / ASan / UBSan output from Compiler Explorer).
const SNIPPETS: [string, string][] = [
  [`${H}int mian(void) {\n    return 0;\n}\n`, 'missing-main'],
  [M('    printf("hola);'), 'unclosed-string'],
  [M('    printf("hola\\n")'), 'missing-semicolon'],
  [`${H}int main(void) {\n    if (1) {\n        printf("a");\n    return 0;\n}\n`, 'unclosed-brace'],
  [M('    printf("%d\\n", (1 + 2);'), 'unclosed-paren'],
  [M('    printf("%d\\n", 1 +);'), 'syntax'],
  [M('    printf("%d\\n", vidas);'), 'undefined-var'],
  ['int main(void) {\n    printf("x");\n    return 0;\n}\n', 'implicit-function'],
  [M('    struct H h = {3};\n    printf("%d", h.vidas);', 'struct H { int vida; };\n'), 'undefined-member'],
  [M('    printf("%d", d());', 'int d(int a) { return a; }\n'), 'wrong-args'],
  [M('    printf("%d", d(1, 2));', 'int d(int a) { return a; }\n'), 'wrong-args'],
  [M('    int x = 1;\n    int x = 2;'), 'already-defined'],
  [M('    const int x = 1;\n    x = 2;'), 'const-assign'],
  [M('    int a[3];\n    a = 5;'), 'array-assign'],
  [M('    int x = "hola";'), 'incompatible'],
  [M('    int a[3] = {1, 2, 3};\n    printf("%d\\n", a[5]);'), 'array-index'],
  [M('    int *p = NULL;\n    printf("%d\\n", *p);'), 'null-pointer'],
  [M('    int a = 1, b = 0;\n    printf("%d\\n", a / b);'), 'div-zero'],
  [M('    char s[4];\n    strcpy(s, "hola mundo");\n    printf("%s\\n", s);'), 'buffer-overflow'],
  [M('    int *p = malloc(3 * sizeof(int));\n    p[0] = 1;\n    free(p);\n    printf("%d\\n", p[0]);'), 'use-after-free'],
  [M('    int *p = malloc(4);\n    free(p);\n    free(p);'), 'double-free'],
  [M('    int *p = malloc(3 * sizeof(int));\n    p[0] = 1;\n    printf("%d\\n", p[0]);'), 'leak'],
  [M('    printf("%d\\n", f(1));', 'int f(int n) { return f(n + 1) + 1; }\n'), 'stack-overflow'],
  [M('    int x = 2147483647;\n    x = x + 1;\n    printf("%d\\n", x);'), 'overflow'],
  [M('    while (1) printf("spam spam spam\\n");'), 'output'],
];

describe('friendly errors with the real compiler', () => {
  for (const [code, kind] of SNIPPETS) {
    it(`${kind}: ${code.split('\n').find((l) => l.startsWith('    ') && !l.includes('return 0')) ?? code.split('\n')[0]}`, async () => {
      const r = await runC(code);
      expect(r.error, code).toBeDefined();
      expect(friendly(r.error!).kind, r.error!.message).toBe(kind);
    });
  }
  it('an endless loop is a timeout (Compiler Explorer kills it at 20 s)', async () => {
    const r = await runC(M('    while (1) {}'));
    expect(friendly(r.error!).kind).toBe('timeout');
  });
  it('every rule has Spanish text, and placeholders get filled', async () => {
    for (const r of RULES) expect(ES_ERRORS[r.kind], r.kind).toBeTruthy();
    const f = friendly((await runC(M('    printf("%d\\n", vidas);'))).error!);
    expect(f.title).toContain('vidas');
    expect(f.title).not.toMatch(/\{\w+\}/);
    const g = friendly((await runC(M('    struct H h = {3};\n    printf("%d", h.vidas);', 'struct H { int vida; };\n'))).error!);
    expect(g.hint).toContain('vida?');
  });
  it('compile and runtime errors carry the learner line', async () => {
    expect((await runC(M('    printf("1");\n    printf("%d", y);'))).error!.line).toBe(7);
    expect((await runC(M('    int a[2] = {0};\n    printf("%d", a[2]);'))).error!.line).toBe(7);
    expect((await runC(M('    int *p = malloc(4);\n    free(p);\n    printf("%d", *p);'))).error!.line).toBe(8);
  });
  it('server trouble is its own friendly error, not the learner\'s fault', async () => {
    const down = new Runner((async () => new Response('busy', { status: 503 })) as typeof fetch);
    expect(friendly((await down.run({ code: M('') })).error!).kind).toBe('server');
    const off = new Runner((async () => { throw new TypeError('Failed to fetch'); }) as typeof fetch);
    expect(friendly((await off.run({ code: M('') })).error!).kind).toBe('server');
    const big = new Runner((async () => new Response('x'.repeat(2_000_001))) as typeof fetch);
    expect(friendly((await big.run({ code: M('') })).error!).kind).toBe('server');
  });
});

describe('runner', () => {
  it('checks can call the learner functions, and their output stays out', async () => {
    const r = await runC(M('    printf("una vez\\n");', 'int doble(int n) { return n * 2; }\n'), 'printf("%d", doble(21))');
    expect(r.check).toBe('42');
    expect(r.logs.map((l) => l.text)).toEqual(['una vez']);
  });
  it('a check that names something missing is a checkError, not a learner crash', async () => {
    const r = await runC(M('    printf("1\\n");'), 'printf("%d", doble(21))');
    expect(r.error).toBeUndefined();
    expect(r.checkError).toBeTruthy();
  });
  it('accents and printf without a final newline come through; a check after it still reads', async () => {
    const r = await runC(M('    printf("é ñ\\n");\n    printf("x");', 'int uno(void) { return 1; }\n'), 'printf("%d", uno())');
    expect(r.logs.map((l) => l.text)).toEqual(['é ñ', 'x']);
    expect(r.check).toBe('1');
  });
  it('the check marker cannot be faked from learner output', async () => {
    const r = await runC(M('    printf("KBCHECK:41\\n");', 'int uno(void) { return 1; }\n'), 'printf("%d", uno())');
    expect(r.check).toBe('1');
    expect(parseResult({ didExecute: true, stdout: [{ text: 'KBCHECK:42' }] }, true, 'abc').check).toBeUndefined();
  });
  it('main is renamed only when there is a check, and the request carries just the source and fixed flags', () => {
    expect(sourceFor('int main(void) {}\n')).toBe('int main(void) {}\n');
    expect(sourceFor('int main() {}\n', '1', 'n')).toContain('int kb_user_main(void)');
    const body = JSON.parse(request('int main(void){}', undefined));
    expect(Object.keys(body).sort()).toEqual(['allowStoreCodeDebug', 'lang', 'options', 'source']);
    expect(body.allowStoreCodeDebug).toBe(false);
    expect(body.options.userArguments).toContain('-fsanitize=address,undefined');
  });
  it('too-long code never leaves the page', async () => {
    let called = false;
    const spy = new Runner((async () => { called = true; return new Response('{}'); }) as typeof fetch);
    const r = await spy.run({ code: 'x'.repeat(20001) });
    expect(called).toBe(false);
    expect(r.error).toBeDefined();
  });
});
