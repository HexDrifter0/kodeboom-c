// Friendly "colega" error engine for C: maps real GCC errors and AddressSanitizer / UBSan reports to a friendly line + hint.
// The real error is always shown too (small), so people learn to read it.

export interface RawError {
  name: string;
  message: string;
  line?: number;
}

export interface FriendlyError {
  kind: string;
  title: string;
  hint: string;
  real: string;
  line?: number;
}

type M = RegExpMatchArray | null;
interface Rule {
  kind: string;
  test: (e: RawError) => RegExpMatchArray | boolean | null;
  vars?: (m: M, e: RawError) => Record<string, string>;
}

export interface ErrText {
  title: string;
  hint: string;
  [variant: string]: string;
}
export type ErrPack = Record<string, ErrText>;

// Spanish is the source. Other languages come in through setErrorPack().
export const ES_ERRORS: ErrPack = {
  timeout: { title: 'Tu programa no termina nunca. Lo han cortado a los 20 segundos.', hint: 'Un bucle infinito. Mira la condición del while o del for: ¿cambia algo dentro para que algún día sea falsa?' },
  output: { title: 'Tu programa escupe texto sin parar. Han cortado la manguera.', hint: 'Seguramente un bucle infinito con un printf dentro.' },
  server: { title: 'El compilador (Compiler Explorer) no contesta ahora mismo. No es culpa de tu código.', hint: 'Espera unos segundos y dale otra vez. Si sigue igual, revisa tu conexión.' },
  'too-long': { title: 'Ese código es larguísimo. Aquí el máximo son 20.000 caracteres.', hint: 'Quita lo que no uses. Para aprender, programas cortos.' },
  'missing-main': { title: 'No hay main. Todo programa en C empieza en int main(void).', hint: 'Mira si lo has escrito bien: main, en minúsculas, sin letras cambiadas.' },
  'unclosed-string': { title: 'Te has dejado unas comillas abiertas. Un texto empieza con " y acaba con ".', hint: 'Busca el texto de esa línea y cierra las comillas.' },
  'missing-semicolon': { title: 'Falta un punto y coma. En C casi cada línea acaba en ;', hint: 'Mira el final de la línea de antes de la marcada: el compilador se da cuenta en la siguiente.' },
  'unclosed-brace': { title: 'Queda una llave { sin cerrar.', hint: 'Cada { necesita su }. El compilador llega al final del archivo esperando una.' },
  'unclosed-paren': { title: 'Has abierto un paréntesis y no lo cierras.', hint: 'Cada ( necesita su ). Mira la línea marcada.' },
  syntax: { title: 'El compilador no entiende cómo está escrita esa línea.', hint: 'Suele ser algo que sobra o falta: un paréntesis, una coma, un valor después de un +. El mensaje de abajo dice qué esperaba.' },
  'undefined-var': { title: 'Estás usando {name}, pero no existe (o no lo has escrito igual).', hint: 'En C hay que declarar antes de usar: int {name} = 0; Y las mayúsculas cuentan.' },
  'implicit-function': { title: 'No conozco la función {name}.', hint: 'O falta su #include arriba (printf → stdio.h, strlen y strcpy → string.h, malloc y free → stdlib.h), o está mal escrita.' },
  'undefined-member': { title: '{cls} no tiene ningún campo que se llame {name}.', hint: 'Mira cómo se llama en el struct, letra a letra.{did}' },
  'wrong-args': { title: 'A {fn}() le pasas {what}.', hint: 'Mira cuántos valores pide la función y pásale exactamente esos, en orden.' },
  'already-defined': { title: 'Ya tienes algo que se llama {name}. No puedes declararlo dos veces.', hint: 'Para cambiarlo, quita el tipo de delante: {name} = ...;' },
  'const-assign': { title: '{name} es const: no se puede cambiar después de darle valor.', hint: 'Para eso sirve const. Si de verdad tiene que cambiar, quítale el const.' },
  'array-assign': { title: 'Un array no se puede asignar entero con =.', hint: 'Se cambian sus casillas una a una: a[0] = 5; Para textos, strcpy o snprintf.' },
  incompatible: { title: 'Tipos que no encajan: {what}.', hint: 'Un texto entre comillas no es un número. Mira qué tipo pide ese sitio y qué le estás dando.' },
  'array-index': { title: 'Te has salido del array: {what}.', hint: 'Si tiene N casillas, van de 0 a N-1. En C nadie te avisa de esto: aquí lo ves porque compilamos con detectores de errores.' },
  'null-pointer': { title: 'Has usado un puntero que vale NULL: no apunta a nada.', hint: 'Antes de usar *p, comprueba que p != NULL, o hazlo apuntar a algo: p = &variable;' },
  'div-zero': { title: 'División entre cero. Ni C ni nadie sabe hacer eso.', hint: 'Comprueba que el divisor no sea 0 antes de dividir.' },
  'buffer-overflow': { title: 'Has escrito fuera de un array: {where}. Esto es un buffer overflow.', hint: 'Lo que escribes no cabe. Haz el array más grande o copia con límite: snprintf(destino, sizeof destino, "%s", origen). Así empiezan medio millón de agujeros de seguridad.' },
  'use-after-free': { title: 'Has usado memoria después de liberarla con free().', hint: 'Después de free(p), p apunta a memoria que ya no es tuya. Úsala antes, y luego p = NULL;' },
  'double-free': { title: 'Has liberado la misma memoria dos veces.', hint: 'Cada malloc, un solo free. Después de free(p), pon p = NULL;' },
  leak: { title: 'Fuga de memoria: has pedido memoria con malloc y nunca la devuelves.', hint: 'Cada malloc necesita su free(p) cuando ya no lo uses.' },
  'stack-overflow': { title: 'Stack overflow: una función se llama a sí misma sin parar.', hint: 'Una función recursiva necesita un caso base que pare: if (n == 0) return ...;' },
  overflow: { title: 'El número se ha salido de lo que cabe en un int: {what}.', hint: 'Un int llega hasta 2147483647. Para más, usa long long.' },
  exception: { title: 'Tu programa ha petado en marcha: "{msg}".', hint: 'Lee la línea marcada y la de antes. Suele ser memoria o un puntero.' },
  unknown: { title: 'Algo raro ha pasado y ni yo sé muy bien qué. Pasa hasta en las mejores familias.', hint: 'Deshaz lo último que cambiaste y prueba otra vez.' },
};

let TEXT: ErrPack = ES_ERRORS;
export function setErrorPack(p: ErrPack): void {
  TEXT = p;
}
const fillT = (s: string, v: Record<string, string>) => s.replace(/\{(\w+)\}/g, (x, k: string) => v[k] ?? x);
const g1 = (k: string) => (m: M) => ({ [k]: m?.[1] ?? '' });
const rt = (re: RegExp) => (e: RawError) => (e.name === 'Exception' ? e.message.match(re) : null);
const comp = (re: RegExp) => (e: RawError) => (e.name === 'CompileError' ? e.message.match(re) : null);

export const RULES: Rule[] = [
  { kind: 'timeout', test: (e) => e.name === 'Timeout' },
  { kind: 'output', test: (e) => e.name === 'Output' },
  { kind: 'server', test: (e) => e.name === 'Server' },
  { kind: 'too-long', test: comp(/^kodeboom: code too long/) },
  { kind: 'missing-main', test: comp(/undefined reference to `main'/) },
  { kind: 'unclosed-string', test: comp(/missing terminating " character/) },
  { kind: 'missing-semicolon', test: comp(/expected ';' before|expected ',' or ';' before/) },
  { kind: 'unclosed-brace', test: comp(/expected declaration or statement at end of input|expected '\}' at end of input/) },
  { kind: 'unclosed-paren', test: comp(/expected '\)' before/) },
  { kind: 'undefined-var', test: comp(/'(\w+)' undeclared/), vars: g1('name') },
  { kind: 'implicit-function', test: comp(/implicit declaration of function '(\w+)'/), vars: g1('name') },
  { kind: 'undefined-member', test: comp(/'((?:struct )?\w+)' has no member named '(\w+)'(?:; did you mean '(\w+)'\?)?/), vars: (m) => ({ cls: m?.[1] ?? '', name: m?.[2] ?? '', did: m?.[3] ? ` → ${m[3]}?` : '' }) },
  { kind: 'wrong-args', test: comp(/too (few|many) arguments to function '(\w+)'/), vars: (m) => ({ fn: m?.[2] ?? '', what: m?.[1] === 'few' ? 'menos valores de los que pide' : 'más valores de los que pide' }) },
  { kind: 'already-defined', test: comp(/redefinition of '(\w+)'|redeclaration of '(\w+)'/), vars: (m) => ({ name: m?.[1] ?? m?.[2] ?? '' }) },
  { kind: 'const-assign', test: comp(/assignment of read-only (?:variable|location) '?(\w+)/), vars: g1('name') },
  { kind: 'array-assign', test: comp(/assignment to expression with array type/) },
  { kind: 'incompatible', test: comp(/((?:initialization|assignment) of '[^']+' from '[^']+'.*?|incompatible types .*?)(?: \[-W[\w-]+\])?$/), vars: (m) => ({ what: m?.[1] ?? '' }) },
  { kind: 'syntax', test: (e) => e.name === 'CompileError' && /expected|stray|before/.test(e.message) },
  { kind: 'array-index', test: rt(/runtime error: (index -?\d+ out of bounds for type '[^']+')/), vars: g1('what') },
  { kind: 'null-pointer', test: rt(/null pointer|SEGV on unknown address 0x0{6,}/) },
  { kind: 'div-zero', test: rt(/division by zero|: FPE/) },
  { kind: 'buffer-overflow', test: rt(/AddressSanitizer: (stack|heap|global)-buffer-overflow/), vars: (m) => ({ where: m?.[1] === 'heap' ? 'en memoria de malloc' : m?.[1] === 'global' ? 'en una variable global' : 'en una variable local' }) },
  { kind: 'use-after-free', test: rt(/heap-use-after-free/) },
  { kind: 'double-free', test: rt(/attempting double-free/) },
  { kind: 'leak', test: rt(/LeakSanitizer: detected memory leaks/) },
  { kind: 'stack-overflow', test: rt(/AddressSanitizer: stack-overflow/) },
  { kind: 'overflow', test: rt(/runtime error: (signed integer overflow: .*)$/), vars: g1('what') },
  { kind: 'exception', test: (e) => (e.name === 'Exception' ? e.message.match(/^(.*)$/s) : null), vars: (m) => ({ msg: (m?.[1] ?? '').split('\n')[0] }) },
];

export function friendly(e: RawError): FriendlyError {
  const real = e.name === 'Timeout' ? 'timeout' : e.message || e.name;
  for (const r of RULES) {
    const res = r.test(e);
    if (res) {
      const mm = typeof res === 'object' ? res : null;
      const v = r.vars?.(mm, e) ?? {};
      const t = TEXT[r.kind] ?? ES_ERRORS[r.kind];
      return { kind: r.kind, title: fillT(t.title, v), hint: fillT(t.hint, v), real, line: e.line };
    }
  }
  const u = TEXT.unknown ?? ES_ERRORS.unknown;
  return { kind: 'unknown', title: u.title, hint: u.hint, real, line: e.line };
}
