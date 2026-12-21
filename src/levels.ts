// The C course. Each level: working code -> break it on purpose -> fix it / build something.
import type { RunResult } from './c-core';
import { friendly } from './errors';

export interface Stage {
  goal: string;
  check?: string; // C statement that prints, run after the learner's main(); its output lands in result.check
  pass: (r: RunResult, code: string) => boolean;
  win: string;
  nudge?: (r: RunResult, code: string) => Nudge;
  nudges?: string[]; // hint texts (Spanish source; translated in locales/)
}
export type Nudge = { i: number; v?: Record<string, string | number> } | null;
const N = (i: number, v?: Record<string, string | number>): Nudge => ({ i, v });

// ---- code words per language (see the JS course for the idea) ----
// tok() translates Spanish words in code, inputs and expected outputs with the
// current language's map. Checks use the same map, so levels stay solvable.
let CODE: Record<string, string> = {};
let CODE_RE: RegExp | null = null;
export function setCodeMap(map: Record<string, string>): void {
  CODE = map;
  const keys = Object.keys(map).sort((a, b) => b.length - a.length).map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  CODE_RE = keys.length ? new RegExp(`(?<![\\p{L}\\p{N}_])(?:${keys.join('|')})(?![\\p{L}\\p{N}_])`, 'gu') : null;
}
export const tok = (s: string): string => (CODE_RE ? s.replace(CODE_RE, (m) => CODE[m] ?? m) : s);

export interface Level {
  id: string;
  n: number;
  title: string;
  tag: string;
  learn: string[];
  starter: string;
  breakIt: Stage;
  fixIt: Stage;
  final?: boolean;
}

const kind = (r: RunResult) => (r.error ? friendly(r.error).kind : null);
const ok = (r: RunResult) => !r.error;
const outs = (r: RunResult) => r.logs.filter((l) => l.level === 'log').map((l) => l.text.trim());
const has = (r: RunResult, t: string) => outs(r).includes(t);
const last = (r: RunResult) => outs(r).at(-1);
export const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const noComments = (c: string) => c.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');

const L = (o: Omit<Level, 'n'>) => o;

export const LEVELS: Level[] = [
  L({
    id: 'hola', title: 'Hola, C', tag: 'printf',
    learn: ['Un programa en C arranca en `int main(void) { ... }`. Lo de dentro se ejecuta de arriba abajo y `return 0;` dice "todo ha ido bien".', '`printf("hola\\n");` escribe texto. `\\n` es el salto de línea. Y `#include <stdio.h>` arriba trae printf: sin él, C no sabe ni escribir.'],
    starter: '#include <stdio.h>\n\nint main(void) {\n    printf("Hola, mundo\\n");\n    return 0;\n}\n',
    breakIt: {
      goal: 'Rómpelo: borra las comillas del final de "Hola, mundo\\n" y dale a Ejecutar.',
      pass: (r) => kind(r) === 'unclosed-string',
      win: '¡Primer crash! Ni ha llegado a ejecutarse: el compilador de C te para antes.',
    },
    fixIt: {
      goal: 'Arréglalo y haz que diga exactamente: Hola, Kodeboom',
      pass: (r) => ok(r) && has(r, tok('Hola, Kodeboom')),
      win: 'Tu primer programa en C. El lenguaje con el que están hechos Linux, Windows y casi todo lo demás.',
      nudge: (r) => (ok(r) ? N(0) : null),
      nudges: ['Casi. Tiene que salir justo: Hola, Kodeboom'],
    },
  }),
  L({
    id: 'variables', title: 'Variables y printf', tag: 'int %d',
    learn: ['En C dices el tipo antes del nombre: `int vidas = 3;`. Y hay que declarar antes de usar, siempre.', 'Para meter un número en un texto, printf usa huecos: `printf("Vidas: %d\\n", vidas);`. `%d` es "aquí va un int".'],
    starter: '#include <stdio.h>\n\nint main(void) {\n    int vidas = 3;\n    int oro = 10;\n    printf("Vidas: %d\\n", vidas);\n    return 0;\n}\n',
    breakIt: {
      goal: 'Rómpelo: en el printf, cambia vidas por vida',
      pass: (r) => kind(r) === 'undefined-var',
      win: 'Para C, vida y vidas son dos cosas distintas, y vida no existe. Una letra y adiós.',
    },
    fixIt: {
      goal: 'Arréglalo, súmale 5 al oro con oro = oro + 5; (o oro += 5;) y haz que diga: Vidas: 3, oro: 15',
      pass: (r, c) => ok(r) && has(r, tok('Vidas: 3, oro: 15')) && new RegExp(`\\b${tok('oro')}\\s*(=\\s*${tok('oro')}\\s*\\+|\\+=)`).test(noComments(c)),
      win: 'Dos huecos, dos variables, en orden. Así se usa printf.',
      nudge: (r, c) => (!ok(r) ? null : !new RegExp(`\\b${tok('oro')}\\s*(=\\s*${tok('oro')}\\s*\\+|\\+=)`).test(noComments(c)) ? N(1) : N(0, { got: last(r) ?? '' })),
      nudges: ['Sale "{got}". Tiene que salir: Vidas: 3, oro: 15 (printf("Vidas: %d, oro: %d\\n", vidas, oro);)', 'Suma el oro en el código: oro = oro + 5;'],
    },
  }),
  L({
    id: 'tipos', title: 'Enteros, decimales y const', tag: 'int float const',
    learn: ['`int` es entero y `float` lleva decimales (`%f` en printf; `%.1f` con un decimal). Ojo: `15 / 2` entre enteros da 7.', '`const int` es un valor que no cambia nunca. Si alguien lo intenta, el compilador salta.'],
    starter: '#include <stdio.h>\n\nint main(void) {\n    const int puntos = 15;\n    int partidas = 2;\n    printf("Media: %d\\n", puntos / partidas);\n    return 0;\n}\n',
    breakIt: {
      goal: 'Rómpelo: debajo de const int puntos = 15; añade puntos = 20;',
      pass: (r) => kind(r) === 'const-assign',
      win: 'const es una promesa, y el compilador no te deja romperla.',
    },
    fixIt: {
      goal: 'Arréglalo y guarda la media en una variable float media para que diga: Media: 7.5',
      pass: (r, c) => ok(r) && has(r, tok('Media: 7.5')) && new RegExp(`(float|double)\\s+${tok('media')}\\b`).test(noComments(c)),
      win: 'Ya sabes por qué tu media salía 7: entero entre entero, entero.',
      nudge: (r, c) => (!ok(r) ? null : has(r, tok('Media: 7')) || has(r, tok('Media: 7.0')) ? N(0) : !new RegExp(`(float|double)\\s+${tok('media')}\\b`).test(noComments(c)) ? N(1) : N(2)),
      nudges: ['Sale 7: la división se hace entre enteros. Divide entre 2.0f, o convierte: (float)puntos / partidas', 'Guárdalo en una variable: float media = ...; y imprímelo con %.1f', 'Tiene que salir: Media: 7.5'],
    },
  }),
  L({
    id: 'includes', title: 'Textos e #include', tag: 'strlen string.h',
    learn: ['Un texto en C es un array de `char` que acaba en un 0 invisible: `char nombre[] = "Boomy";`. Se imprime con `%s`.', 'Las funciones de textos viven en `<string.h>`: `strlen(nombre)` cuenta las letras. Devuelve un `size_t`, que se imprime con `%zu`.'],
    starter: '#include <stdio.h>\n#include <string.h>\n\nint main(void) {\n    char nombre[] = "Boomy";\n    printf("%zu\\n", strlen(nombre));\n    return 0;\n}\n',
    breakIt: {
      goal: 'Rómpelo: borra la línea #include <string.h>',
      pass: (r) => kind(r) === 'implicit-function',
      win: 'Sin el #include, C no sabe qué es strlen. Cada función tiene su cabecera.',
    },
    fixIt: {
      goal: 'Arréglalo y haz que diga exactamente: Boomy tiene 5 letras (con %s y strlen, sin escribir el 5 a mano)',
      pass: (r, c) => ok(r) && has(r, tok('Boomy tiene 5 letras')) && /strlen\s*\(/.test(noComments(c)) && /%s/.test(c),
      win: 'printf con %s y %zu. Ya sabes de dónde salen los textos en C.',
      nudge: (r, c) => (!ok(r) ? null : !/strlen\s*\(/.test(noComments(c)) || !/%s/.test(c) ? N(0) : N(1, { got: last(r) ?? '' })),
      nudges: ['Usa los huecos: printf("%s tiene %zu letras\\n", nombre, strlen(nombre));', 'Sale "{got}". Tiene que salir: Boomy tiene 5 letras'],
    },
  }),
  L({
    id: 'decisiones', title: 'if, else if, else', tag: 'if else ==',
    learn: ['`if (vidas == 0) { ... } else if (vidas == 1) { ... } else { ... }`. Comparar es `==`; con un solo `=` asignas (y C te deja, por desgracia).', 'Cada `{` necesita su `}`. Si falta una, el compilador llega al final del archivo esperando.'],
    starter: '#include <stdio.h>\n\nint main(void) {\n    int vidas = 1;\n    if (vidas == 0) {\n        printf("Game over\\n");\n    } else {\n        printf("Sigue jugando\\n");\n    }\n    return 0;\n}\n',
    breakIt: {
      goal: 'Rómpelo: borra la última } del todo (la que cierra main)',
      pass: (r) => kind(r) === 'unclosed-brace',
      win: 'El compilador ha llegado al final y main seguía abierta.',
    },
    fixIt: {
      goal: 'Arréglalo y añade un else if para que, con 1 vida, diga: Ultima vida',
      pass: (r, c) => ok(r) && has(r, tok('Ultima vida')) && /else\s+if/.test(noComments(c)),
      win: 'Tres caminos. Tu programa ya decide solo.',
      nudge: (r, c) => (!ok(r) ? null : !/else\s+if/.test(noComments(c)) ? N(0) : N(1)),
      nudges: ['Añade un else if (vidas == 1) { ... } entre el if y el else.', 'Con vidas = 1 tiene que salir: Ultima vida'],
    },
  }),
  L({
    id: 'bucles', title: 'Bucles for', tag: 'for i--',
    learn: ['`for (int i = 0; i < 3; i++) { ... }` repite 3 veces: empieza en 0, sigue mientras i < 3, suma 1 cada vuelta.', 'Para contar hacia atrás: `for (int i = 5; i > 0; i--)`.'],
    starter: '#include <stdio.h>\n\nint main(void) {\n    for (int i = 0; i < 3; i++) {\n        printf("%d\\n", i);\n    }\n    return 0;\n}\n',
    breakIt: {
      goal: 'Rómpelo: borra el ) del final del for (deja i++ {)',
      pass: (r) => kind(r) === 'unclosed-paren',
      win: 'Paréntesis abierto, compilador perdido. Cuenta los que abres y los que cierras.',
    },
    fixIt: {
      goal: 'Arréglalo y haz una cuenta atrás: 5, 4, 3, 2, 1 (uno por línea) y después BOOM!',
      pass: (r, c) => ok(r) && same(outs(r), ['5', '4', '3', '2', '1', 'BOOM!']) && /\bfor\s*\(/.test(noComments(c)),
      win: '5, 4, 3, 2, 1, BOOM. El bucle favorito de esta casa.',
      nudge: (r) => (!ok(r) ? null : N(0, { got: outs(r).join(', ') })),
      nudges: ['Sale: {got}. Tiene que salir 5, 4, 3, 2, 1 y BOOM! Prueba for (int i = 5; i > 0; i--)'],
    },
  }),
  L({
    id: 'arrays', title: 'Arrays sin red', tag: 'int a[3]',
    learn: ['Un array: `int notas[3] = {7, 5, 9};`. Las casillas van de `notas[0]` a `notas[2]`.', 'C no comprueba si te sales. Lee lo que haya ahí al lado, sea lo que sea. Aquí compilamos con un detector (UBSan) que lo pilla y te lo enseña.'],
    starter: '#include <stdio.h>\n\nint main(void) {\n    int notas[3] = {7, 5, 9};\n    for (int i = 0; i < 3; i++) {\n        printf("%d\\n", notas[i]);\n    }\n    return 0;\n}\n',
    breakIt: {
      goal: 'Rómpelo: cambia i < 3 por i <= 3',
      pass: (r) => kind(r) === 'array-index',
      win: 'notas[3] no existe. En un programa normal esto ni avisa: sigue con basura. Por eso C da tanto miedo.',
    },
    fixIt: {
      goal: 'Arréglalo y, con el bucle, suma las notas para que diga: Total: 21',
      pass: (r, c) => ok(r) && has(r, tok('Total: 21')) && /\bfor\s*\(/.test(noComments(c)) && !/21/.test(noComments(c).replace(/printf\([^)]*\)/g, '')),
      win: 'Recorrer y sumar. La mitad de los programas del mundo son esto.',
      nudge: (r) => (!ok(r) ? null : N(0, { got: last(r) ?? '' })),
      nudges: ['Sale "{got}". Crea int total = 0; antes del for, suma total += notas[i]; dentro, e imprime al final.'],
    },
  }),
  L({
    id: 'funciones', title: 'Funciones', tag: 'int f(int x)',
    learn: ['Una función: `int doble(int x) { return x * 2; }`. Tipo que devuelve, nombre y lo que recibe. Si no devuelve nada, `void`.', 'En C se escribe antes de usarla (encima de main), o el compilador no la conoce.'],
    starter: '#include <stdio.h>\n\nint doble(int x) {\n    return x * 2;\n}\n\nint main(void) {\n    printf("%d\\n", doble(21));\n    return 0;\n}\n',
    breakIt: {
      goal: 'Rómpelo: llama a doble() sin nada dentro de los paréntesis',
      pass: (r) => kind(r) === 'wrong-args',
      win: 'doble pide un número y no le das ninguno. El compilador lleva la cuenta.',
    },
    fixIt: {
      goal: 'Arréglalo y escribe otra función int triple(int x) que devuelva x por 3. La comprobaré yo con triple(7).',
      check: 'printf("%d", triple(7))',
      pass: (r) => ok(r) && r.check === '21',
      win: 'Funciones propias. Adiós a copiar y pegar.',
      nudge: (r) => (r.checkError ? N(0) : ok(r) ? N(1, { got: String(r.check) }) : null),
      nudges: ['No encuentro triple. Escríbela encima de main: int triple(int x) { return x * 3; }', 'triple(7) da {got}. Tiene que dar 21.'],
    },
  }),
  L({
    id: 'punteros', title: 'Punteros', tag: 'int *p &x',
    learn: ['Un puntero guarda una dirección de memoria. `int *p = &vidas;` hace que p apunte a vidas, y `*p` es "lo que hay donde apunta p".', '`NULL` es un puntero que no apunta a nada. Usar `*p` con un NULL es el crash más famoso de C.'],
    starter: '#include <stdio.h>\n\nint main(void) {\n    int vidas = 3;\n    int *p = &vidas;\n    *p = 2;\n    printf("%d\\n", vidas);\n    return 0;\n}\n',
    breakIt: {
      goal: 'Rómpelo: cambia int *p = &vidas; por int *p = NULL;',
      pass: (r) => kind(r) === 'null-pointer',
      win: 'Has escrito en la dirección 0. El sistema mata el programa (segmentation fault). Bienvenido a C.',
    },
    fixIt: {
      goal: 'Arréglalo y escribe void curar(int *v) que sume 1 a lo que apunta v. La comprobaré yo con un 4.',
      check: 'int kb_v = 4; curar(&kb_v); printf("%d", kb_v)',
      pass: (r) => ok(r) && r.check === '5',
      win: 'Una función que cambia una variable de fuera. Para eso existen los punteros.',
      nudge: (r) => (r.checkError ? N(0) : ok(r) ? N(1, { got: String(r.check) }) : null),
      nudges: ['No encuentro curar. Escríbela encima de main: void curar(int *v) { *v = *v + 1; }', 'Después de curar, el 4 vale {got}. Tiene que valer 5: suma a *v, no a v.'],
    },
  }),
  L({
    id: 'cadenas', title: 'Buffer overflow', tag: 'strcpy snprintf',
    learn: ['`char nombre[6];` tiene sitio para 5 letras y el 0 del final. `strcpy` copia sin mirar si cabe.', 'Si no cabe, escribe encima de lo que haya al lado: un buffer overflow. Así empiezan muchísimos ataques. `snprintf(nombre, sizeof nombre, "%s", texto)` nunca se pasa.'],
    starter: '#include <stdio.h>\n#include <string.h>\n\nint main(void) {\n    char nombre[6];\n    strcpy(nombre, "Boomy");\n    printf("%s\\n", nombre);\n    return 0;\n}\n',
    breakIt: {
      goal: 'Rómpelo: cambia "Boomy" por "Boomy el Grande" en el strcpy',
      pass: (r) => kind(r) === 'buffer-overflow',
      win: '16 bytes en un sitio de 6. Lo ha pillado AddressSanitizer; sin él, a veces ni crashea. Eso es lo peligroso.',
    },
    fixIt: {
      goal: 'Arréglalo: haz el array lo bastante grande para "Boomy el Grande" y cópialo con snprintf en vez de strcpy. Tiene que salir: Boomy el Grande',
      pass: (r, c) => ok(r) && has(r, tok('Boomy el Grande')) && /snprintf\s*\(/.test(noComments(c)) && !/strcpy\s*\(/.test(noComments(c)),
      win: 'Copias con límite. Acabas de esquivar el bug de seguridad más viejo del mundo.',
      nudge: (r, c) => (!ok(r) ? null : !/snprintf\s*\(/.test(noComments(c)) || /strcpy\s*\(/.test(noComments(c)) ? N(0) : N(1)),
      nudges: ['Cambia el strcpy por snprintf(nombre, sizeof nombre, "%s", "Boomy el Grande"); y agranda el array (por ejemplo char nombre[32];).', 'Tiene que salir el nombre entero: Boomy el Grande. ¿Es el array lo bastante grande?'],
    },
  }),
  L({
    id: 'memoria', title: 'malloc y free', tag: 'malloc free',
    learn: ['`malloc` pide memoria en marcha: `int *mochila = malloc(3 * sizeof(int));`. Está en `<stdlib.h>`.', 'Cuando acabas, la devuelves con `free(mochila);`. Después de eso, esa memoria ya no es tuya: no la toques.'],
    starter: '#include <stdio.h>\n#include <stdlib.h>\n\nint main(void) {\n    int *mochila = malloc(3 * sizeof(int));\n    mochila[0] = 1;\n    mochila[1] = 2;\n    mochila[2] = 3;\n    printf("%d\\n", mochila[0]);\n    free(mochila);\n    return 0;\n}\n',
    breakIt: {
      goal: 'Rómpelo: sube el free(mochila); justo encima del printf',
      pass: (r) => kind(r) === 'use-after-free',
      win: 'Use-after-free: leer memoria que ya devolviste. Otro clásico de los agujeros de seguridad.',
    },
    fixIt: {
      goal: 'Arréglalo (free al final) y, con un for, suma lo que hay en la mochila para que diga: Total: 6',
      pass: (r, c) => ok(r) && has(r, tok('Total: 6')) && /\bfor\s*\(/.test(noComments(c)) && /free\s*\(/.test(noComments(c)),
      win: 'Pides, usas, devuelves. En ese orden. Así se lleva la memoria en C.',
      nudge: (r) => (!ok(r) ? null : N(0, { got: last(r) ?? '' })),
      nudges: ['Sale "{got}". Suma con un for: int total = 0; for (...) total += mochila[i]; e imprime Total: %d antes del free.'],
    },
  }),
  L({
    id: 'fugas', title: 'Fugas de memoria', tag: 'leaks',
    learn: ['Si pides memoria con malloc y nunca haces free, se queda "perdida" hasta que el programa acaba. Es una fuga (memory leak).', 'En un programa que corre días (un servidor, un juego), las fugas se comen la RAM poco a poco. Aquí LeakSanitizer las caza al terminar.'],
    starter: '#include <stdio.h>\n#include <stdlib.h>\n\nint main(void) {\n    int *numeros = malloc(5 * sizeof(int));\n    numeros[0] = 0;\n    printf("%d\\n", numeros[0]);\n    free(numeros);\n    return 0;\n}\n',
    breakIt: {
      goal: 'Rómpelo: borra la línea free(numeros);',
      pass: (r) => kind(r) === 'leak',
      win: 'El programa funciona, pero ha perdido 20 bytes. Ahora imagina eso 1000 veces por segundo.',
    },
    fixIt: {
      goal: 'Arréglalo y, con un for, llena los 5 números con 0, 1, 2, 3, 4 y saca en una línea: 0 1 2 3 4 (sin fugas)',
      pass: (r, c) => ok(r) && outs(r).includes('0 1 2 3 4') && /\bfor\s*\(/.test(noComments(c)),
      win: 'Memoria pedida, usada y devuelta. Cero fugas. Valgrind estaría orgulloso.',
      nudge: (r) => (!ok(r) ? null : N(0, { got: last(r) ?? '' })),
      nudges: ['Sale "{got}". Llena con numeros[i] = i; y saca cada uno con printf("%d ", numeros[i]); Al final vale un espacio de más.'],
    },
  }),
  L({
    id: 'proyecto', title: 'Proyecto: la tienda del héroe', tag: 'todo junto', final: true,
    learn: ['Proyecto final: un `struct` agrupa datos: `struct Objeto { char nombre[16]; int precio; };`. Se leen con punto: `o.precio`.', 'Tu trabajo: `int total(struct Objeto *lista, int n)` que sume los precios de los n objetos. Con n = 0 tiene que dar 0.'],
    starter: '#include <stdio.h>\n\nstruct Objeto {\n    char nombre[16];\n    int precio;\n};\n\nint main(void) {\n    struct Objeto tienda[3] = {{"Espada", 50}, {"Escudo", 30}, {"Pocion", 5}};\n    printf("%s: %d\\n", tienda[0].nombre, tienda[0].precio);\n    return 0;\n}\n',
    breakIt: {
      goal: 'Rómpelo: en el printf, cambia .precio por .precios',
      pass: (r) => kind(r) === 'undefined-member',
      win: 'El struct no tiene precios. Fíjate que el compilador te sugiere el nombre bueno.',
    },
    fixIt: {
      goal: 'Arréglalo y escribe int total(struct Objeto *lista, int n) encima de main. La comprobaré yo con varias listas.',
      check: 'struct Objeto kb_l[3] = {{"a", 5}, {"b", 7}, {"c", 9}}; printf("%d %d %d", total(kb_l, 3), total(kb_l, 1), total(kb_l, 0))',
      pass: (r) => ok(r) && r.check === '21 5 0',
      win: 'Structs, arrays, punteros y funciones, juntos. Ya sabes C de verdad, del que da miedo.',
      nudge: (r) => (r.checkError ? N(0) : ok(r) ? N(1, { got: String(r.check) }) : null),
      nudges: ['No encuentro total. Escríbela encima de main: int total(struct Objeto *lista, int n) { ... }', 'Para (5, 7, 9) con n = 3, 1 y 0 da "{got}". Tiene que dar "21 5 0". Suma lista[i].precio para i de 0 a n-1.'],
    },
  }),
].map((l, i) => ({ ...l, n: i + 1 }));

export interface LevelText {
  title: string;
  tag: string;
  learn: string[];
  breakGoal: string;
  breakWin: string;
  fixGoal: string;
  fixWin: string;
  breakNudges?: string[];
  fixNudges?: string[];
}
export type LevelsPack = Record<string, LevelText>;

export function textOf(l: Level): LevelText {
  return {
    title: l.title, tag: l.tag, learn: l.learn,
    breakGoal: l.breakIt.goal, breakWin: l.breakIt.win, fixGoal: l.fixIt.goal, fixWin: l.fixIt.win,
    ...(l.breakIt.nudges ? { breakNudges: l.breakIt.nudges } : {}),
    ...(l.fixIt.nudges ? { fixNudges: l.fixIt.nudges } : {}),
  };
}

export function localizeLevels(pack: LevelsPack | null, code: Record<string, string>): Level[] {
  setCodeMap(code);
  return LEVELS.map((l) => {
    const t = pack?.[l.id] ?? textOf(l);
    const st = (s: Stage, goal: string, win: string, nudges?: string[]): Stage => ({
      ...s, goal, win, check: s.check && tok(s.check), nudges: nudges ?? s.nudges,
    });
    return {
      ...l, title: t.title, tag: t.tag, learn: t.learn, starter: tok(l.starter),
      breakIt: st(l.breakIt, t.breakGoal, t.breakWin, t.breakNudges),
      fixIt: st(l.fixIt, t.fixGoal, t.fixWin, t.fixNudges),
    };
  });
}

export function nudgeText(st: Stage, n: Nudge): string | null {
  if (!n) return null;
  const s = st.nudges?.[n.i];
  return s ? s.replace(/\{(\w+)\}/g, (m, k: string) => (n.v && k in n.v ? String(n.v[k]) : m)) : null;
}
