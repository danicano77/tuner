// Copia el metrònom autònom a `public/` perquè Vite el publiqui amb l'afinador.
// Si el repositori s'ha clonat sol (sense la carpeta germana `metronom`), es
// conserva la còpia que ja hi ha a `public/metronom/`.
import { copyFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
// Al repositori, `metronom/` és a l'arrel; en local també pot ser una carpeta germana.
const source = [
  resolve(root, 'metronom/index.html'),
  resolve(root, '../metronom/index.html'),
].find((candidate) => existsSync(candidate));
const target = resolve(root, 'public/metronom/index.html');

if (!source) {
  console.log('sync-metronom: carpeta `metronom` no disponible; es manté la còpia existent.');
  process.exit(0);
}

mkdirSync(dirname(target), { recursive: true });
copyFileSync(source, target);
console.log('sync-metronom: metrònom actualitzat a public/metronom/index.html');
