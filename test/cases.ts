// Broken / fixed / wrong solutions per level (Spanish source), shared by the level and locale tests.
import { LEVELS } from '../src/levels';

const S = (id: string) => LEVELS.find((l) => l.id === id)!.starter;
const sub = (id: string, a: string, b: string) => { const s = S(id); if (!s.includes(a)) throw new Error(`${id}: ${a}`); return s.replace(a, b); };
const above = (id: string, fn: string) => sub(id, 'int main(void)', `${fn}\n\nint main(void)`);

export const CASES: Record<string, { broken: string; fixed: string; wrong?: string }> = {
  hola: { broken: sub('hola', 'mundo\\n"', 'mundo\\n'), fixed: sub('hola', 'Hola, mundo', 'Hola, Kodeboom'), wrong: sub('hola', 'Hola, mundo', 'Hola Kodeboom') },
  variables: {
    broken: sub('variables', 'vidas);', 'vida);'),
    fixed: sub('variables', '    printf("Vidas: %d\\n", vidas);', '    oro = oro + 5;\n    printf("Vidas: %d, oro: %d\\n", vidas, oro);'),
    wrong: sub('variables', '    printf("Vidas: %d\\n", vidas);', '    printf("Vidas: %d, oro: 15\\n", vidas);'),
  },
  tipos: {
    broken: sub('tipos', 'puntos = 15;\n', 'puntos = 15;\n    puntos = 20;\n'),
    fixed: sub('tipos', '    printf("Media: %d\\n", puntos / partidas);', '    float media = (float)puntos / partidas;\n    printf("Media: %.1f\\n", media);'),
    wrong: sub('tipos', '    printf("Media: %d\\n", puntos / partidas);', '    float media = puntos / partidas;\n    printf("Media: %.1f\\n", media);'),
  },
  includes: {
    broken: sub('includes', '#include <string.h>\n', ''),
    fixed: sub('includes', 'printf("%zu\\n", strlen(nombre));', 'printf("%s tiene %zu letras\\n", nombre, strlen(nombre));'),
    wrong: sub('includes', 'printf("%zu\\n", strlen(nombre));', 'printf("Boomy tiene 5 letras\\n");'),
  },
  decisiones: {
    broken: S('decisiones').replace(/\}\n$/, ''),
    fixed: sub('decisiones', '    } else {', '    } else if (vidas == 1) {\n        printf("Ultima vida\\n");\n    } else {'),
    wrong: S('decisiones'),
  },
  bucles: {
    broken: sub('bucles', 'i++) {', 'i++ {'),
    fixed: sub('bucles', '    for (int i = 0; i < 3; i++) {\n        printf("%d\\n", i);\n    }', '    for (int i = 5; i > 0; i--) {\n        printf("%d\\n", i);\n    }\n    printf("BOOM!\\n");'),
    wrong: sub('bucles', '    for (int i = 0; i < 3; i++) {\n        printf("%d\\n", i);\n    }', '    for (int i = 5; i >= 0; i--) {\n        printf("%d\\n", i);\n    }\n    printf("BOOM!\\n");'),
  },
  arrays: {
    broken: sub('arrays', 'i < 3', 'i <= 3'),
    fixed: sub('arrays', '    for (int i = 0; i < 3; i++) {\n        printf("%d\\n", notas[i]);\n    }', '    int total = 0;\n    for (int i = 0; i < 3; i++) {\n        total += notas[i];\n    }\n    printf("Total: %d\\n", total);'),
    wrong: sub('arrays', '    for (int i = 0; i < 3; i++) {\n        printf("%d\\n", notas[i]);\n    }', '    int total = 0;\n    for (int i = 0; i < 2; i++) {\n        total += notas[i];\n    }\n    printf("Total: %d\\n", total);'),
  },
  funciones: {
    broken: sub('funciones', 'doble(21)', 'doble()'),
    fixed: above('funciones', 'int triple(int x) {\n    return x * 3;\n}'),
    wrong: above('funciones', 'int triple(int x) {\n    return x + 3;\n}'),
  },
  punteros: {
    broken: sub('punteros', '&vidas', 'NULL'),
    fixed: above('punteros', 'void curar(int *v) {\n    *v = *v + 1;\n}'),
    wrong: above('punteros', 'void curar(int *v) {\n    int x = *v;\n    x = x + 1;\n}'),
  },
  cadenas: {
    broken: sub('cadenas', '"Boomy"', '"Boomy el Grande"'),
    fixed: sub('cadenas', '    char nombre[6];\n    strcpy(nombre, "Boomy");', '    char nombre[32];\n    snprintf(nombre, sizeof nombre, "%s", "Boomy el Grande");'),
    wrong: sub('cadenas', '    char nombre[6];\n    strcpy(nombre, "Boomy");', '    char nombre[6];\n    snprintf(nombre, sizeof nombre, "%s", "Boomy el Grande");'),
  },
  memoria: {
    broken: sub('memoria', '    printf("%d\\n", mochila[0]);\n    free(mochila);', '    free(mochila);\n    printf("%d\\n", mochila[0]);'),
    fixed: sub('memoria', '    printf("%d\\n", mochila[0]);', '    int total = 0;\n    for (int i = 0; i < 3; i++) {\n        total += mochila[i];\n    }\n    printf("Total: %d\\n", total);'),
    wrong: sub('memoria', '    printf("%d\\n", mochila[0]);', '    int total = 0;\n    for (int i = 1; i < 3; i++) {\n        total += mochila[i];\n    }\n    printf("Total: %d\\n", total);'),
  },
  fugas: {
    broken: sub('fugas', '    free(numeros);\n', ''),
    fixed: sub('fugas', '    numeros[0] = 0;\n    printf("%d\\n", numeros[0]);', '    for (int i = 0; i < 5; i++) {\n        numeros[i] = i;\n        printf("%d ", numeros[i]);\n    }\n    printf("\\n");'),
    wrong: sub('fugas', '    numeros[0] = 0;\n    printf("%d\\n", numeros[0]);', '    for (int i = 0; i < 5; i++) {\n        numeros[i] = i + 1;\n        printf("%d ", numeros[i]);\n    }\n    printf("\\n");'),
  },
  proyecto: {
    broken: sub('proyecto', 'tienda[0].precio)', 'tienda[0].precios)'),
    fixed: above('proyecto', 'int total(struct Objeto *lista, int n) {\n    int suma = 0;\n    for (int i = 0; i < n; i++) {\n        suma += lista[i].precio;\n    }\n    return suma;\n}'),
    wrong: above('proyecto', 'int total(struct Objeto *lista, int n) {\n    int suma = 0;\n    for (int i = 0; i <= n; i++) {\n        suma += lista[i].precio;\n    }\n    return suma;\n}'),
  },
};
