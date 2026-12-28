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
  respeta las safe areas), icono adaptativo vectorial del avioncito
  (`resources/icon.svg` es la fuente) y splash con el mismo arte.
- Botón atrás: en partida abre la pausa, en pausa reanuda, en mapa/hangar
  vuelve a la pantalla principal, con modal abierto lo cierra y en la
  pantalla principal sale de la app (`src/native.js`). Al pasar a segundo
  plano la partida se pausa sola.
- La franja «AD» de muestra sigue reservando el hueco del banner
  (`--ad-banner-height` en `styles/main.css`) hasta integrar AdMob.

## Compilar

Requisitos: Node 22+, JDK 21 y Android SDK (platform 36, build-tools 36),
o Android Studio.

```bash
npm install
npm run android:sync
cd android
./gradlew bundleRelease   # AAB en app/build/outputs/bundle/release/
./gradlew assembleDebug   # APK de depuración para probar en el móvil
```

Sin firma configurada, el AAB sale sin firmar: no sirve para subir a Play.
La clave de subida se generará cuando se decida dónde guardarla; nunca en
el repositorio (`.gitignore` ya excluye `*.keystore`, `*.jks` y
`key.properties`).

## Pendiente

- Firma y AAB firmado para la pista de prueba.
- AdMob + consentimiento UMP (sustituir la franja «AD» por el banner real).
- Play Games (leaderboard) o quitar el «coming soon» si no sale en la v1.
- Pruebas instalado en móvil real, incluido uno modesto.
