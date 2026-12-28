// Genera los PNG del icono adaptativo Android desde las fuentes en
// base64 de resources/. El icono elegido es arte raster 3D y el canal
// de publicación del repo solo admite texto UTF-8, así que los PNG se
// versionan codificados y se materializan aquí antes de compilar
// (lo invocan cap:sync y android:sync, también en CI).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = join(root, 'android/app/src/main/res/drawable-nodpi');
mkdirSync(outDir, { recursive: true });

for (const [source, target] of [
  ['resources/icon-foreground.png.b64', 'ic_launcher_fg.png'],
  ['resources/icon-background.png.b64', 'ic_launcher_bg.png'],
]) {
  const base64 = readFileSync(join(root, source), 'utf8').replace(/\s/g, '');
  writeFileSync(join(outDir, target), Buffer.from(base64, 'base64'));
  console.log(`icono: ${target} generado desde ${source}`);
}
