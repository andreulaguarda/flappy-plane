// Descarga gradle-wrapper.jar si falta. El jar es binario y no se
// versiona en este repo (la publicación por el conector de GitHub solo
// admite texto); este script lo recupera de la versión de Gradle que
// fija gradle-wrapper.properties.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const wrapperDir = join(root, 'android', 'gradle', 'wrapper');
const jarPath = join(wrapperDir, 'gradle-wrapper.jar');

if (existsSync(jarPath)) {
  console.log('gradle-wrapper.jar ya existe.');
  process.exit(0);
}

const props = readFileSync(join(wrapperDir, 'gradle-wrapper.properties'), 'utf8');
const version = props.match(/gradle-([\d.]+)-/)?.[1];
if (!version) throw new Error('No se encontró la versión de Gradle.');

const url = `https://raw.githubusercontent.com/gradle/gradle/v${version}/gradle/wrapper/gradle-wrapper.jar`;
console.log(`Descargando ${url}`);
const response = await fetch(url);
if (!response.ok) throw new Error(`Descarga fallida: HTTP ${response.status}`);
writeFileSync(jarPath, Buffer.from(await response.arrayBuffer()));
console.log('gradle-wrapper.jar listo.');
