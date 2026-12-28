# Flappy Plane en Android (Capacitor)

Ficha en Google Play Console: **Flappy Plane: Around the World**,
paquete `com.wantaes.flappyplane`, juego gratuito con banner de AdMob
(previsto; aún no integrado).

## Cómo está montado

- Capacitor 8 (`@capacitor/core`, `@capacitor/android`, `@capacitor/app`),
  proyecto nativo en `android/`, `appId` `com.wantaes.flappyplane`,
  nombre «Flappy Plane», `minSdk 26`, `targetSdk 36`.
- La build de Android es un modo de Vite aparte (`npm run build:android`):
  base `./` y salida `dist-android/`, con los assets dentro del paquete
  para jugar sin conexión. La build web de GitHub Pages no cambia
  (`npm run build`, base `/flappy-plane/`).
- `npm run android:sync` recupera `gradle-wrapper.jar` si falta (es
  binario y no se versiona; lo descarga `scripts/fetch-gradle-wrapper.mjs`
  de la versión de Gradle fijada en `gradle-wrapper.properties`) y hace
  `cap sync android`.
- Orientación vertical fija, edge-to-edge con barras transparentes (el CSS
  respeta las safe areas) e icono adaptativo con el arte 3D del biplano
  elegido por Andreu. Los PNG del icono se versionan en base64
  (`resources/icon-foreground.png.b64` y `resources/icon-background.png.b64`,
  porque el canal de publicación solo admite texto) y
  `scripts/generate-android-icons.mjs` los materializa en
  `drawable-nodpi/` durante `cap:sync`/`android:sync`, también en CI.
  El splash usa el mismo arte sobre el azul cielo del icono.
- Botón atrás: en partida abre la pausa, en pausa reanuda, en mapa/hangar
  vuelve a la pantalla principal, con modal abierto lo cierra y en la
  pantalla principal sale de la app (`src/native.js`). Al pasar a segundo
  plano la partida se pausa sola.
- La franja «AD» de muestra sigue reservando el hueco del banner
  (`--ad-banner-height` en `styles/main.css`) hasta integrar AdMob.

## Compilar

### Con GitHub Actions (vía principal)

El workflow `.github/workflows/android.yml` compila en los servidores de
GitHub: se dispara a mano (pestaña Actions → «Android (AAB y APK)» →
Run workflow) y también al subir a `main` cambios en `android/`, `src/`,
`styles/` y demás rutas del juego. Ejecuta tests, `npm run android:sync`,
`./gradlew bundleRelease assembleDebug` y sube dos artefactos
(descargables desde la página del run, retención 30 días):

- `flappy-plane-aab`: el AAB de release.
- `flappy-plane-apk-debug`: APK de depuración para instalar y probar en
  el móvil.

### En local

Requisitos: Node 22+, JDK 21 y Android SDK (platform 36, build-tools 36),
o Android Studio.

```bash
npm install
npm run android:sync
cd android
./gradlew bundleRelease   # AAB en app/build/outputs/bundle/release/
./gradlew assembleDebug   # APK de depuración para probar en el móvil
```

### Firma

Sin firma configurada, el AAB sale sin firmar: no sirve para subir a Play.
La clave de subida se generará cuando se decida dónde guardarla; nunca en
el repositorio (`.gitignore` ya excluye `*.keystore`, `*.jks` y
`key.properties`).

El workflow ya está preparado para firmar cuando existan estos secrets
en GitHub (Settings → Secrets and variables → Actions):

- `ANDROID_KEYSTORE_BASE64`: el keystore de subida codificado en base64.
- `ANDROID_KEYSTORE_PASSWORD`: contraseña del keystore.
- `ANDROID_KEY_ALIAS`: alias de la clave.
- `ANDROID_KEY_PASSWORD`: contraseña de la clave.

Si faltan, compila sin firmar y lo avisa en el resumen del job. En local,
la misma firma se activa exportando `ANDROID_KEYSTORE_PATH` (ruta al
keystore) y las tres variables de contraseña/alias anteriores antes de
`./gradlew bundleRelease`.

## Pendiente

- Firma y AAB firmado para la pista de prueba.
- AdMob + consentimiento UMP (sustituir la franja «AD» por el banner real).
- Play Games (leaderboard) o quitar el «coming soon» si no sale en la v1.
- Pruebas instalado en móvil real, incluido uno modesto.
