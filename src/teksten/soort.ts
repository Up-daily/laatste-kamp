// De vorm van alle teksten (sinds 0.19.1): wat in nl.ts staat, met gewone tekst in plaats van precies die woorden.
// Zo moet elke taal (en.ts) dezelfde namen hebben, en klaagt de controle als er een tekst ontbreekt.
import type { teksten } from './nl';

type Verbreed<T> = T extends string
  ? string
  : T extends (...args: infer A) => infer R
    ? (...args: A) => Verbreed<R>
    : { readonly [K in keyof T]: Verbreed<T[K]> };

export type Teksten = Verbreed<typeof teksten>;
