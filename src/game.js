import * as THREE from 'three';
import {
  CONFIG,
  STATE,
  LEVELS,
  UNLOCK_ALL_LEVELS,
  getLevel,
  getStageForProgress,
  speedForProgress,
  isLastLevel
} from './config.js';
import { gapCollisionSide, hitsFloor, hitsCeiling, passedObstacle } from './collision.js';
import { bindInput } from './input.js';
import { getMedalInfo } from './ui.js';
import {
  formatDistance,
  landingDistanceFraction,
  landingScrollUnits,
  levelDistanceKm,
  routeKmPerScrollUnit,
  takeoffScrollUnits
} from './distance.js';
import { getPlaneStats } from './planes.js';
import {
  loadProgress,
  saveProgress,
  loadBests,
  saveBests,
  loadCoins,
  saveCoins,
  loadHangar,
  saveHangar,
  selectPlane,
  unlockPlane,
  unlockNextLevel,
  updateBests,
  deriveProgress,
  resetGameProgress
} from './progress.js';
import { t } from './strings.js';
import { campaignScore, submitCampaignScore } from './leaderboard.js';
import { resolveBackAction } from './native.js';
import {
  menuFlightAmplitude,
  menuFlightPose,
  menuFlightScale
} from './menuFlight.js';

export class Game {
  constructor({
    world,
    plane,
    propeller,
    environment,
    obstacles,
    coins,
    particles,
    ui,
    sound
  }) {
    this.world = world;
    this.plane = plane;
    this.propeller = propeller;
    this.environment = environment;
    this.obstacles = obstacles;
    this.coins = coins;
    this.particles = particles;
    this.ui = ui;
    this.sound = sound;

    this.state = STATE.MENU;
    this.level = LEVELS[0];
    this.activeStage = getStageForProgress(this.level, 0);
    this.distanceKm = 0;
    this.obstaclesPassed = 0;
    this.lastDisplayedKm = -1;
    this.bests = loadBests();
    // Desbloqueo progresivo definitivo, migrando el progreso de la
    // época en que todos los niveles estaban abiertos.
    this.progress = deriveProgress(LEVELS, loadProgress(LEVELS.length), this.bests);
    saveProgress(this.progress);
    this.bestScore = this.bests[this.level.id] || 0;
    this.wallet = loadCoins();
    this.hangar = loadHangar();
    this.planeStats = this.computeActivePlaneStats(this.hangar.selectedPlane);
    this.hangarViewActive = false;
    this.pausedFrom = null;
    this.runCoins = 0;

    this.runwayPlaneY = CONFIG.floorY + 0.88;
    this.planeY = this.runwayPlaneY;
    this.planeVelY = 0;
    this.scrollSpeed = 0;
    this.distSinceLastSpawn = 0;
    this.obstaclesSpawned = 0;
    this.smokeTimer = 0;
    this.takeoffTimer = 0;
    this.shieldTimer = 0;
    this.shieldUsedInRun = false;
    this.crashStopDuration = 0.7;
    this.crashStartSpeed = 0;
    this.crashScrollSpeed = 0;
    this.crashStopTimer = 0;
    this.landingTimer = 0;
    this.landingDuration = CONFIG.landingDuration;
    this.landingStartY = this.runwayPlaneY;
    this.landingStartSpeed = 0;
    this.landingApproachDistance = 0;
    this.landingStartKm = 0;
    this.runwaySpawned = false;
    this.kmPerScrollUnit = 0;
    this.elapsedTime = 0;
    this.clock = new THREE.Clock();

    // Vuelo decorativo del menú principal (avión equipado entre el
    // título y los botones). Vectores reutilizados, sin crear objetos
    // por frame.
    this.menuFlightTime = 0;
    this.menuSmokeTimer = 0;
    this.menuGapCache = null;
    this.menuGapCacheKey = '';
    this.menuGapCacheAt = -10;
    this._flightVec = new THREE.Vector3();
    this._flightDir = new THREE.Vector3();
    const motionQuery = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    this.reducedMotion = Boolean(motionQuery?.matches);
    motionQuery?.addEventListener?.('change', (event) => {
      this.reducedMotion = Boolean(event.matches);
    });

    this.ui.bind({
      onResume: () => this.togglePause(),
      onRestart: () => {
        this.sound.playClick();
        this.startLevel(this.level.id);
      },
      onRetry: () => {
        this.sound.playClick();
        this.startLevel(this.level.id);
      },
      onPauseToggle: () => this.togglePause(),
      onSoundToggle: () => this.toggleSound(),
      onToggleMusic: () => this.toggleMusic(),
      onToggleSfx: () => this.toggleSfx(),
      onResetProgress: () => this.resetProgress(),
      onSelectLevel: (id) => {
        this.sound.playClick();
        this.startLevel(id);
      },
      onNextLevel: () => {
        this.sound.playClick();
        this.startLevel(this.level.id + 1);
      },
      onMenu: () => {
        this.sound.playClick();
        this.showMenu();
      },
      onPreviewPlane: (planeId) => {
        this.sound.playClick();
        this.applyPlaneVisuals(planeId);
      },
      onMenuNavigate: () => {
        this.sound.playClick();
      },
      onHangarViewChange: (isHangar, previewPlaneId) => {
        this.setHangarViewMode(isHangar, previewPlaneId);
      },
      onEquipOrBuyPlane: (planeId) => {
        this.handleEquipOrBuyPlane(planeId);
      }
    });

    bindInput(this);

    // El audio solo puede arrancar tras un gesto: al primero, música.
    const unlockAudio = () => this.sound.unlock();
    window.addEventListener('pointerdown', unlockAudio);
    window.addEventListener('keydown', unlockAudio);

    window.addEventListener('resize', () => {
      if (this.hangarViewActive) {
        this.world.setHangarView?.(true, this.ui.getHangarStageCenterY());
      }
    });

    this.ui.setSoundMuted(this.sound.muted);
    this.ui.setSoundSettings(this.sound.getSettings());
    this.showMenu();
  }

  computeActivePlaneStats(planeId = this.hangar.selectedPlane) {
    return getPlaneStats(planeId);
  }

  applyPlaneVisuals(planeId = this.hangar.selectedPlane) {
    const stats = this.computeActivePlaneStats(planeId);
    this.plane.userData.setModel?.(planeId);
    // El escaparate absorbe el alto disponible sobre el banner: en
    // pantallas bajas el avión se encoge para que no lo tape la placa
    // y en móviles altos crece un poco para aprovechar el aire extra.
    const hangarFit = Math.max(0.68, Math.min(1.12, window.innerHeight / 844));
    this.plane.scale.setScalar(
      this.hangarViewActive ? stats.displayScale * hangarFit : stats.sizeMultiplier
    );
    this.plane.userData.setShieldActive?.(false, this.elapsedTime);
    return stats;
  }

  setHangarViewMode(isHangar, previewPlaneId = this.hangar.selectedPlane) {
    this.hangarViewActive = Boolean(isHangar);
    this.world.setHangarView?.(
      this.hangarViewActive,
      this.hangarViewActive ? this.ui.getHangarStageCenterY() : undefined
    );
    this.environment.setHangarMode?.(this.hangarViewActive, this.world.planeAnchorX);
    this.applyPlaneVisuals(previewPlaneId);

    if (this.hangarViewActive) {
      this.planeY = this.runwayPlaneY + 0.34;
      this.plane.position.set(this.world.planeAnchorX, this.planeY, 0);
      this.plane.rotation.set(0.06, -0.45, 0.05);
    } else {
      this.planeY = this.runwayPlaneY;
      this.plane.position.set(this.world.planeAnchorX, this.planeY, 0);
      this.plane.rotation.set(0, 0, 0.06);
    }
  }

  handleEquipOrBuyPlane(planeId) {
    if (this.hangar.unlockedPlanes.includes(planeId)) {
      this.hangar = selectPlane(this.hangar, planeId);
      this.sound.playSelect();
    } else {
      const res = unlockPlane(this.hangar, this.wallet, planeId);
      if (!res.success) return;
      this.hangar = res.hangar;
      this.wallet = res.wallet;
      this.sound.playBuy();
    }

    this.planeStats = this.applyPlaneVisuals(this.hangar.selectedPlane);
    saveHangar(this.hangar);
    saveCoins(this.wallet);
    this.ui.setCoins(this.wallet);
    this.ui.showMenu({
      levels: LEVELS,
      progress: this.progress,
      bests: this.bests,
      coins: this.wallet,
      hangar: this.hangar
    }, 'hangar');
  }

  start() {
    const animate = () => {
      requestAnimationFrame(animate);
      this.update();
    };
    animate();
  }

  // Km por unidad de scroll, calibrado para que el contador corra desde
  // que el avión rueda en pista hasta que para al aterrizar y llegue
  // justo a los km del nivel al parar del todo.
  calibrateKmRate() {
    this.kmPerScrollUnit = routeKmPerScrollUnit(this.level, {
      planeAnchorX: this.world.planeAnchorX,
      takeoffUnits: takeoffScrollUnits({
        speedStart: this.level.speedStart,
        duration: CONFIG.takeoffDuration,
        speedStartFactor: CONFIG.takeoffSpeedStart,
        speedRamp: CONFIG.takeoffSpeedRamp
      }),
      landingUnits: landingScrollUnits({
        startSpeed: this.level.speedEnd,
        duration: CONFIG.landingDuration,
        touchdownAt: CONFIG.landingTouchdownAt,
        speedAtTouchdown: CONFIG.landingSpeedAtTouchdown
      }),
      approachUnits: CONFIG.landingApproachDistance
    });
  }

  resetRun() {
    this.obstacles.clear();
    this.coins.clear();
    this.particles.clear();

    this.hangarViewActive = false;
    this.pausedFrom = null;
    this.world.setHangarView?.(false);
    this.environment.setHangarMode?.(false, this.world.planeAnchorX);
    this.planeStats = this.applyPlaneVisuals(this.hangar.selectedPlane);

    this.distanceKm = 0;
    this.obstaclesPassed = 0;
    this.lastDisplayedKm = -1;
    this.runCoins = 0;
    this.runwayPlaneY = CONFIG.floorY + 0.88;
    this.planeY = this.runwayPlaneY;
    this.planeVelY = 0;
    this.scrollSpeed = 0;
    this.distSinceLastSpawn = 0;
    this.obstaclesSpawned = 0;
    this.smokeTimer = 0;
    this.takeoffTimer = 0;
    this.shieldTimer = 0;
    this.shieldUsedInRun = false;
    this.crashStartSpeed = 0;
    this.crashScrollSpeed = 0;
    this.crashStopTimer = 0;
    this.landingTimer = 0;
    this.landingDuration = CONFIG.landingDuration;
    this.landingStartY = this.runwayPlaneY;
    this.landingStartSpeed = 0;
    this.landingApproachDistance = 0;
    this.landingStartKm = 0;
    this.runwaySpawned = false;
    this.calibrateKmRate();

    this.activeStage = getStageForProgress(this.level, 0);
    this.environment.setLevel(this.level, this.world.planeAnchorX);
    this.world.setPhase(this.activeStage || this.level, true);
    this.particles.setAmbientMode(this.activeStage?.ambientParticles || null);

    this.plane.position.set(this.world.planeAnchorX, this.planeY, 0);
    this.plane.rotation.set(0, 0, 0.06);
    this.world.resetShake();
  }

  // Preparado para Play Games en Android: en web no envía nada.
  submitLeaderboardScore() {
    submitCampaignScore(campaignScore(this.bests, LEVELS).km);
  }

  showMenu() {
    this.sound.stopEngine();
    this.sound.duckMusic(false);
    this.level = getLevel(Math.min(this.progress.unlocked, LEVELS.length));
    this.sound.playMusicForLevel(this.level.id);
    this.resetRun();
    this.state = STATE.MENU;
    this.bestScore = this.bests[this.level.id] || 0;

    this.ui.setDistance(0);
    this.ui.setBest(this.bestScore);
    this.ui.setCoins(this.wallet);
    this.ui.hideBanner();
    this.ui.hidePause();
    this.ui.hideGameOver();
    this.ui.hideComplete();
    this.ui.hideHud();
    saveBests(this.bests);
    saveCoins(this.wallet);
    saveHangar(this.hangar);
    this.ui.showMenu({
      levels: LEVELS,
      progress: this.progress,
      bests: this.bests,
      coins: this.wallet,
      hangar: this.hangar
    }, 'home');
  }

  isMenuHome() {
    return (
      this.state === STATE.MENU &&
      !this.hangarViewActive &&
      this.ui.activeView === 'home'
    );
  }

  // El avión equipado vuela en el hueco entre el título y los botones,
  // con el mundo pasando por debajo (scroll del entorno). La posición se
  // proyecta desde el hueco medido en el DOM para que encaje en
  // cualquier tamaño sin tapar título ni botones.
  updateMenuFlight(dt) {
    this.menuFlightTime += dt;

    const sizeKey = `${window.innerWidth}x${window.innerHeight}`;
    if (
      sizeKey !== this.menuGapCacheKey ||
      this.elapsedTime - this.menuGapCacheAt > 2
    ) {
      this.menuGapCache = this.ui.getHomeFlightGap();
      this.menuGapCacheKey = sizeKey;
      this.menuGapCacheAt = this.elapsedTime;
    }
    const gap = this.menuGapCache;
    if (!gap) return;

    const camera = this.world.camera;
    const centerFraction = (gap.top + gap.bottom) / 2;
    this._flightVec.set(0, 1 - 2 * centerFraction, 0.5).unproject(camera);
    this._flightDir.copy(this._flightVec).sub(camera.position).normalize();
    const distToPlane = -camera.position.z / this._flightDir.z;
    const centerX = camera.position.x + this._flightDir.x * distToPlane;
    const centerY = camera.position.y + this._flightDir.y * distToPlane;

    const gapPx = (gap.bottom - gap.top) * window.innerHeight;
    const pxPerUnit =
      window.innerHeight /
      (2 * camera.position.z * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
    const pose = menuFlightPose(
      this.menuFlightTime,
      menuFlightAmplitude(gapPx, pxPerUnit),
      this.reducedMotion
    );

    // Amortiguación: al entrar en el menú el avión sube desde la pista
    // (o desde el escaparate del hangar) hasta su zona de vuelo.
    const k = 1 - Math.exp(-dt * 3.2);
    this.plane.position.x += (centerX + pose.x - this.plane.position.x) * k;
    this.plane.position.y += (centerY + pose.y - this.plane.position.y) * k;
    this.plane.position.z = 0;
    this.planeY = this.plane.position.y;

    const kr = 1 - Math.exp(-dt * 5);
    this.plane.rotation.x += (pose.roll - this.plane.rotation.x) * kr;
    this.plane.rotation.y += (pose.yaw - this.plane.rotation.y) * kr;
    this.plane.rotation.z += (pose.pitch - this.plane.rotation.z) * kr;

    const targetScale = menuFlightScale(
      gapPx,
      pxPerUnit,
      this.planeStats.displayScale
    );
    const scale = this.plane.scale.x + (targetScale - this.plane.scale.x) * k;
    this.plane.scale.setScalar(scale);

    if (!this.reducedMotion) {
      this.menuSmokeTimer += dt;
      if (this.menuSmokeTimer > 0.1) {
        this.menuSmokeTimer = 0;
        this.particles.spawnSmoke(
          this.plane.position.x - 1.35 * scale,
          this.plane.position.y - 0.05,
          0
        );
      }
    }
  }

  startLevel(id) {
    if (id < 1 || id > LEVELS.length) return;
    if (!UNLOCK_ALL_LEVELS && id > this.progress.unlocked) return;
    const level = getLevel(id);
    if (!level) return;

    this.level = level;
    this.bestScore = this.bests[level.id] || 0;

    this.resetRun();

    this.ui.hideMenu();
    this.ui.showHud();
    this.ui.setDistance(0);
    this.ui.setBest(this.bestScore);
    this.ui.setCoins(this.wallet);
    this.ui.hidePause();
    this.ui.hideGameOver();
    this.ui.hideComplete();
    this.ui.showBanner({
      sub: t('levelBannerSub', {
        level: level.id,
        distance: formatDistance(level.distanceKm)
      }),
      title: t(level.nameKey)
    });

    this.beginTakeoff();
  }

  beginTakeoff() {
    this.state = STATE.TAKEOFF;
    this.takeoffTimer = 0;
    this.sound.duckMusic(false);
    this.sound.playMusicForLevel(this.level.id);
    this.sound.playTakeoff();
    this.sound.startEngine();
  }

  flap() {
    if (this.state !== STATE.PLAYING) return;
    // Físicas de vuelo unificadas e idénticas para todas las avionetas
    this.planeVelY = CONFIG.jumpImpulse;
    this.sound.playFlap();
    this.particles.spawnSmoke(this.plane.position.x - 1.2, this.plane.position.y - 0.1, 0);
  }

  // Pausa desde cualquier fase activa de la partida (despegue, vuelo o
  // aterrizaje), recordando de dónde venía para reanudar igual.
  pauseGame({ click = true } = {}) {
    if (
      this.state !== STATE.TAKEOFF &&
      this.state !== STATE.PLAYING &&
      this.state !== STATE.LANDING
    ) {
      return false;
    }
    this.pausedFrom = this.state;
    this.state = STATE.PAUSED;
    this.ui.showPause();
    this.sound.stopEngine();
    this.sound.duckMusic(true);
    if (click) this.sound.playClick();
    return true;
  }

  resumeGame() {
    if (this.state !== STATE.PAUSED) return false;
    this.state = this.pausedFrom || STATE.PLAYING;
    this.pausedFrom = null;
    this.ui.hidePause();
    this.sound.duckMusic(false);
    this.sound.startEngine();
    this.sound.playClick();
    return true;
  }

  togglePause() {
    if (this.state === STATE.PAUSED) {
      this.resumeGame();
    } else {
      this.pauseGame();
    }
  }

  // La app pasa a segundo plano: pausa automática sin sonido de clic.
  pauseForBackground() {
    this.pauseGame({ click: false });
  }

  // Botón atrás de Android. Devuelve la acción realizada; 'exit' lo
  // ejecuta la capa nativa (native.js).
  handleBackButton() {
    const action = resolveBackAction({
      state: this.state,
      view: this.ui.activeView,
      modalOpen: this.ui.isSettingsOpen() || this.ui.isLeaderboardOpen()
    });
    if (action === 'close-modal') {
      this.ui.closeTopModal();
      this.sound.playClick();
    } else if (action === 'pause') {
      this.pauseGame();
    } else if (action === 'resume') {
      this.resumeGame();
    } else if (action === 'menu') {
      this.sound.playClick();
      this.showMenu();
    } else if (action === 'home') {
      this.sound.playClick();
      this.ui.setView('home');
    }
    return action;
  }

  toggleSound() {
    const muted = this.sound.toggleMute();
    this.ui.setSoundMuted(muted);
    this.ui.setSoundSettings(this.sound.getSettings());
  }

  toggleMusic() {
    this.sound.setMusicEnabled(!this.sound.musicEnabled);
    this.sound.playClick();
    this.ui.setSoundMuted(this.sound.muted);
    this.ui.setSoundSettings(this.sound.getSettings());
  }

  toggleSfx() {
    this.sound.setSfxEnabled(!this.sound.sfxEnabled);
    this.sound.playClick();
    this.ui.setSoundMuted(this.sound.muted);
    this.ui.setSoundSettings(this.sound.getSettings());
  }

  // Reseteo total desde SETTINGS: como recién instalado, sin monedas
  // ni aviones, para probar la experiencia de un usuario nuevo.
  resetProgress() {
    const fresh = resetGameProgress();
    this.progress = fresh.progress;
    this.bests = fresh.bests;
    this.wallet = fresh.coins;
    this.hangar = fresh.hangar;
    this.runCoins = 0;
    this.bestScore = 0;
    this.ui.resetMenuSelection();
    this.showMenu();
    this.sound.playClick();
  }

  tryActivateEmergencyShield(targetSafeY, safeVelY = 4.5, teleport = true) {
    if (this.shieldTimer > 0) return true;
    if (this.shieldUsedInRun) return false;

    const chance = this.planeStats?.shieldChance || 0;
    if (chance <= 0 || Math.random() >= chance) return false;

    this.shieldUsedInRun = true;
    this.shieldTimer = 1.35;
    if (teleport) this.planeY = targetSafeY;
    this.planeVelY = safeVelY;
    this.plane.position.y = this.planeY;
    this.plane.userData.setShieldActive?.(true, this.elapsedTime);

    this.sound.playShield();
    this.world.shake(0.18);
    this.particles.spawnBurst(
      this.plane.position.x,
      this.plane.position.y,
      0,
      [0x38bdf8, 0x22d3ee, 0xfef08a, 0xffffff],
      22
    );
    this.ui.showBanner({
      sub: t('shieldSubBanner'),
      title: t('shieldActivatedBanner')
    });
    return true;
  }

  triggerGameOver() {
    if (this.state === STATE.GAMEOVER) return;
    this.state = STATE.GAMEOVER;
    this.plane.userData.setShieldActive?.(false, this.elapsedTime);

    this.crashStartSpeed = this.scrollSpeed;
    this.crashScrollSpeed = this.scrollSpeed;
    this.crashStopTimer = 0;

    this.sound.stopEngine();
    this.sound.duckMusic(true);
    this.sound.playCrash();
    this.world.shake(0.42);
    this.particles.spawnBurst(
      this.plane.position.x,
      this.plane.position.y,
      0,
      [0xff5733, 0xfacc15, 0xffffff, 0xef4444],
      28
    );

    this.bests = updateBests(this.bests, this.level.id, this.distanceKm);
    this.bestScore = this.bests[this.level.id] || 0;
    saveBests(this.bests);
    this.submitLeaderboardScore();
    saveCoins(this.wallet);
    this.ui.setBest(this.bestScore);

    this.ui.prepareGameOver({
      level: this.level,
      distance: this.distanceKm,
      best: this.bestScore,
      coins: this.runCoins,
      medal: getMedalInfo(this.distanceKm, levelDistanceKm(this.level))
    });
  }

  completeLevel() {
    this.state = STATE.LEVEL_COMPLETE;
    this.plane.userData.setShieldActive?.(false, this.elapsedTime);
    this.distanceKm = levelDistanceKm(this.level);
    this.ui.setDistance(this.distanceKm);

    this.bests = updateBests(this.bests, this.level.id, this.distanceKm);
    this.bestScore = this.bests[this.level.id] || 0;
    this.progress = unlockNextLevel(this.progress, this.level.id, LEVELS.length);
    saveBests(this.bests);
    this.submitLeaderboardScore();
    saveProgress(this.progress);
    saveCoins(this.wallet);

    this.ui.setBest(this.bestScore);
    this.sound.stopEngine();
    this.sound.duckMusic(true);
    this.sound.playLevelComplete();
    this.ui.prepareLevelComplete({
      level: this.level,
      distance: this.distanceKm,
      best: this.bestScore,
      coins: this.runCoins,
      medal: getMedalInfo(this.distanceKm, levelDistanceKm(this.level)),
      hasNext: !isLastLevel(this.level.id)
    });
  }

  update() {
    const dt = Math.min(this.clock.getDelta(), 0.05);
    this.elapsedTime += dt;

    this.world.updateColors(dt);

    if (this.state === STATE.PLAYING) {
      this.propeller.rotation.x += 36 * dt;
    } else if (this.state === STATE.TAKEOFF) {
      const pSpeed = 12 + 26 * Math.min(1, this.takeoffTimer / 1.0);
      this.propeller.rotation.x += pSpeed * dt;
    } else if (this.state === STATE.LANDING) {
      this.propeller.rotation.x += 22 * dt;
    } else if (this.state === STATE.GAMEOVER) {
      this.propeller.rotation.x += 8 * dt;
    } else if (this.state === STATE.MENU) {
      const menuHome = this.isMenuHome();
      this.propeller.rotation.x +=
        (menuHome ? (this.reducedMotion ? 14 : 30) : 9) * dt;
      if (this.hangarViewActive) {
        this.plane.rotation.y = -0.45 + Math.sin(this.elapsedTime * 0.65) * 0.38;
        this.plane.position.y =
          this.runwayPlaneY + 0.34 + Math.sin(this.elapsedTime * 2.2) * 0.04;
      } else if (menuHome) {
        this.updateMenuFlight(dt);
      }
    }

    let activeScroll = 0;
    if (
      this.state === STATE.PLAYING ||
      this.state === STATE.TAKEOFF ||
      this.state === STATE.LANDING
    ) {
      activeScroll = this.scrollSpeed;
    } else if (this.state === STATE.GAMEOVER) {
      activeScroll = this.crashScrollSpeed;
    } else if (this.isMenuHome()) {
      // En el menú el mundo pasa por debajo del avión: nubes, montañas
      // y árboles en parallax, sin obstáculos.
      activeScroll = this.reducedMotion ? 0.5 : 3.1;
    }

    this.environment.update(dt, activeScroll);

    if (this.state === STATE.TAKEOFF) {
      this.updateTakeoff(dt);
    } else if (this.state === STATE.PLAYING) {
      this.updatePlaying(dt);
    } else if (this.state === STATE.LANDING) {
      this.updateLanding(dt);
    } else if (this.state === STATE.GAMEOVER) {
      this.updateGameOver(dt);
    }

    if (this.state === STATE.PLAYING || this.state === STATE.GAMEOVER) {
      this.coins.move(
        dt,
        this.elapsedTime,
        this.plane.position.x,
        this.planeY,
        this.state === STATE.PLAYING ? this.planeStats.magnetRadius : 0
      );
      this.coins.cleanup();
      if (this.state === STATE.PLAYING) {
        this.collectCoins();
      }
    }

    // Los km corren mientras haya movimiento: rodando en pista al
    // despegar y en vuelo, al ritmo de la velocidad real de scroll. En el
    // aterrizaje los reparte updateLanding según el perfil de frenado.
    if (this.state === STATE.TAKEOFF || this.state === STATE.PLAYING) {
      this.addDistance(this.scrollSpeed * dt * this.kmPerScrollUnit);
    }

    if (
      this.state !== STATE.PAUSED &&
      (this.state !== STATE.MENU || this.isMenuHome())
    ) {
      this.particles.update(dt, activeScroll);
    }

    this.world.updateCamera(dt, this.planeY);
    this.world.renderer.render(this.world.scene, this.world.camera);
  }

  addDistance(deltaKm) {
    this.setDistanceKm(this.distanceKm + deltaKm);
  }

  setDistanceKm(valueKm) {
    const targetKm = levelDistanceKm(this.level);
    this.distanceKm = Math.min(targetKm, Math.max(0, valueKm));

    const progressRatio = targetKm > 0 ? this.distanceKm / targetKm : 0;
    const nextStage = getStageForProgress(this.level, progressRatio);
    if (nextStage && (!this.activeStage || nextStage.id !== this.activeStage.id)) {
      this.activeStage = nextStage;
      this.world.setPhase(nextStage, false);
      this.environment.setStage(nextStage, false);
      this.particles.setAmbientMode(nextStage.ambientParticles || null);
    }

    this.world.setTimeOfDay?.(progressRatio);
    this.environment.setTimeOfDay?.(progressRatio);

    const displayedKm = Math.floor(this.distanceKm);
    if (displayedKm === this.lastDisplayedKm) return;

    this.lastDisplayedKm = displayedKm;
    this.ui.setDistance(this.distanceKm);

    if (this.distanceKm > this.bestScore) {
      this.bestScore = this.distanceKm;
      this.bests = updateBests(this.bests, this.level.id, this.bestScore);
      this.ui.setBest(this.bestScore);
    }
  }

  isRouteDistanceCompleted() {
    return this.distanceKm >= levelDistanceKm(this.level);
  }

  updateTakeoff(dt) {
    this.takeoffTimer += dt;
    const t = Math.min(1, this.takeoffTimer / CONFIG.takeoffDuration);
    const easeOut = (x) => 1 - (1 - x) * (1 - x);

    const rampT = Math.min(1, t / CONFIG.takeoffSpeedRamp);
    const speedFactor =
      CONFIG.takeoffSpeedStart + (1 - CONFIG.takeoffSpeedStart) * easeOut(rampT);
    this.scrollSpeed = this.level.speedStart * speedFactor;

    const rotT = THREE.MathUtils.clamp(
      (t - CONFIG.takeoffRotateAt) / CONFIG.takeoffRotateBlend,
      0,
      1
    );
    const rotSmooth = rotT * rotT * (3 - 2 * rotT);
    const liftT = Math.max(0, (t - CONFIG.takeoffLiftAt) / (1 - CONFIG.takeoffLiftAt));
    const liftSmooth = liftT * liftT * (3 - 2 * liftT);

    this.planeY = THREE.MathUtils.lerp(this.runwayPlaneY, CONFIG.takeoffExitY, liftSmooth);

    const groundRumble = (1 - liftSmooth) * Math.min(1, t / 0.35);
    const rumble = Math.sin(this.elapsedTime * 47) * 0.022 * groundRumble;
    this.plane.position.set(this.world.planeAnchorX, this.planeY + rumble, 0);

    const noseUp = THREE.MathUtils.lerp(0.06, 0.22, rotSmooth);
    this.plane.rotation.z = THREE.MathUtils.lerp(noseUp, 0.18, liftSmooth);
    this.plane.rotation.x = Math.sin(this.elapsedTime * 9) * 0.04 * (0.3 + groundRumble);

    this.smokeTimer += dt;
    const airborne = liftT > 0;
    const smokeInterval = airborne ? 0.055 : 0.09 - 0.04 * rotT;
    if (this.smokeTimer > smokeInterval) {
      this.smokeTimer = 0;
      const smokeY = airborne ? this.planeY - 0.1 : this.runwayPlaneY - 0.72;
      this.particles.spawnSmoke(this.plane.position.x - 1.25, smokeY, 0);
    }

    if (t >= 1) {
      const intervalDist = this.level.spawnIntervalDist || CONFIG.spawnIntervalDist;
      this.scrollSpeed = this.level.speedStart;
      this.planeVelY = CONFIG.takeoffExitVelY;
      this.distSinceLastSpawn = 0;
      const firstObstacle = this.obstacles.spawn(16, this.level, 0);
      const secondObstacle = this.obstacles.spawn(
        16 + intervalDist,
        this.level,
        1
      );
      this.obstaclesSpawned = 2;
      this.coins.spawn(firstObstacle);
      this.coins.spawn(secondObstacle);
      this.state = STATE.PLAYING;
    }
  }

  updatePlaying(dt) {
    const planeRadius = this.planeStats.hitRadius;

    if (this.shieldTimer > 0) {
      this.shieldTimer = Math.max(0, this.shieldTimer - dt);
      this.plane.userData.setShieldActive?.(this.shieldTimer > 0, this.elapsedTime);
    }

    // Físicas de vuelo unificadas: misma gravedad y caída máxima para todas las avionetas
    this.planeVelY += CONFIG.gravity * dt;
    this.planeVelY = THREE.MathUtils.clamp(
      this.planeVelY,
      CONFIG.maxFallSpeed,
      CONFIG.maxRiseSpeed
    );
    this.planeY += this.planeVelY * dt;

    if (hitsCeiling(this.planeY, planeRadius, CONFIG.ceilingY)) {
      this.planeY = CONFIG.ceilingY - planeRadius;
      this.planeVelY = Math.min(0, this.planeVelY);
    }

    this.plane.position.set(this.world.planeAnchorX, this.planeY, 0);

    const targetPitch = THREE.MathUtils.clamp(this.planeVelY * 0.065, -0.75, 0.58);
    this.plane.rotation.z = THREE.MathUtils.lerp(this.plane.rotation.z, targetPitch, dt * 12);
    this.plane.rotation.x = Math.sin(this.elapsedTime * 5) * 0.05;

    this.smokeTimer += dt;
    if (this.smokeTimer > 0.065) {
      this.smokeTimer = 0;
      this.particles.spawnSmoke(this.plane.position.x - 1.25, this.plane.position.y - 0.1, 0);
    }

    const targetKm = levelDistanceKm(this.level);

    if (hitsFloor(this.planeY, planeRadius, CONFIG.floorY)) {
      this.planeY = CONFIG.floorY + planeRadius;
      this.plane.position.y = this.planeY;

      if (this.obstaclesPassed < this.level.obstacleCount) {
        if (!this.tryActivateEmergencyShield(CONFIG.floorY + planeRadius + 1.8, 7.5)) {
          this.triggerGameOver();
          return;
        }
      } else {
        this.planeVelY = Math.max(0, this.planeVelY);
      }
    }

    const intervalDist = this.level.spawnIntervalDist || CONFIG.spawnIntervalDist;
    this.distSinceLastSpawn += this.scrollSpeed * dt;
    if (
      this.obstaclesSpawned < this.level.obstacleCount &&
      this.distSinceLastSpawn >= intervalDist
    ) {
      this.distSinceLastSpawn = 0;
      const newObstacle = this.obstacles.spawn(
        CONFIG.obstacleSpawnX,
        this.level,
        this.obstaclesSpawned
      );
      this.coins.spawn(newObstacle);
      this.obstaclesSpawned++;
    }

    this.obstacles.move(dt, this.scrollSpeed, this.elapsedTime);

    const planeX = this.plane.position.x;
    for (let i = 0; i < this.obstacles.obstacles.length; i++) {
      const obs = this.obstacles.obstacles[i];

      const hitSide = gapCollisionSide(
        planeX,
        this.planeY,
        planeRadius,
        obs.mesh.position.x,
        obs.halfWidth,
        obs.gapY,
        obs.gapHeight,
        { top: obs.brokenTop, bottom: obs.brokenBottom }
      );
      if (hitSide) {
        if (this.tryActivateEmergencyShield(obs.gapY, 3.8, false)) {
          this.obstacles.breakObstacle(obs, hitSide);
          this.sound.playShieldBreak();
          this.world.shake(0.3);
        } else {
          this.triggerGameOver();
          break;
        }
      }

      if (!obs.passed && passedObstacle(planeX, obs.mesh.position.x, obs.halfWidth)) {
        obs.passed = true;
        this.obstaclesPassed++;

        const progressRatio = targetKm > 0 ? this.distanceKm / targetKm : 0;
        this.scrollSpeed = speedForProgress(this.level, progressRatio);
      }
    }

    this.obstacles.cleanup();

    this.updateLandingApproach(dt);
  }

  collectCoins() {
    const picked = this.coins.collect(
      this.plane.position.x,
      this.planeY,
      this.planeStats.hitRadius
    );
    if (picked.length === 0) return;

    const gained = picked.length * (this.planeStats.coinMultiplier || 1);
    this.wallet += gained;
    this.runCoins += gained;
    saveCoins(this.wallet);
    this.ui.setCoins(this.wallet, true);
    this.sound.playCoin();

    for (const coin of picked) {
      this.particles.spawnBurst(coin.x, coin.y, 0, [0xf97316, 0xfde047, 0xffffff], 10);
    }
  }

  updateLandingApproach(dt) {
    if (this.state !== STATE.PLAYING) return;
    const planeX = this.plane.position.x;

    if (
      !this.runwaySpawned &&
      this.obstaclesPassed >= this.level.obstacleCount
    ) {
      const lastObstacle = this.obstacles.obstacles[this.obstacles.obstacles.length - 1];
      const obstacleClear = !lastObstacle || lastObstacle.mesh.position.x < planeX - 8;
      if (obstacleClear) {
        this.runwaySpawned = true;
        this.landingApproachDistance = 0;
        this.environment.resetRunway(
          this.world.planeAnchorX + 38,
          this.level.destinationLandmark
        );
        this.ui.showBanner({
          sub: t('levelBannerSub', {
            level: this.level.id,
            distance: formatDistance(this.level.distanceKm)
          }),
          title: t('finalApproach', { city: (this.level.toCity || '').toUpperCase() })
        });
      }
    }

    if (!this.runwaySpawned) return;

    this.landingApproachDistance += this.scrollSpeed * dt;
    if (this.landingApproachDistance >= CONFIG.landingApproachDistance) {
      this.beginLanding();
    }
  }

  beginLanding() {
    this.state = STATE.LANDING;
    this.plane.userData.setShieldActive?.(false, this.elapsedTime);
    this.landingTimer = 0;
    this.landingStartY = this.planeY;
    this.landingStartSpeed = this.scrollSpeed;
    this.landingStartKm = this.distanceKm;
    this.landingDuration = THREE.MathUtils.clamp(
      CONFIG.landingDuration + Math.max(0, this.planeY - 0.8) * 0.06,
      CONFIG.landingDuration,
      3.0
    );
    this.planeVelY = 0;
    this.smokeTimer = 0;
  }

  updateLanding(dt) {
    this.landingTimer += dt;
    const t = Math.min(1, this.landingTimer / this.landingDuration);
    const ease = (x) => x * x * (3 - 2 * x);

    const touchdownAt = CONFIG.landingTouchdownAt;
    const touchdown = Math.min(1, t / touchdownAt);
    const touchSmooth = ease(touchdown);
    const rollT = t <= touchdownAt ? 0 : (t - touchdownAt) / (1 - touchdownAt);
    const groundBlend = ease(rollT);

    const previousY = this.planeY;

    this.planeY = THREE.MathUtils.lerp(this.landingStartY, this.runwayPlaneY, touchSmooth);

    if (t < touchdownAt) {
      this.scrollSpeed = THREE.MathUtils.lerp(
        this.landingStartSpeed,
        this.landingStartSpeed * CONFIG.landingSpeedAtTouchdown,
        touchSmooth
      );
    } else {
      this.scrollSpeed =
        this.landingStartSpeed * CONFIG.landingSpeedAtTouchdown * (1 - groundBlend);
    }

    // Los km que quedan se recorren al ritmo del frenado y llegan justo
    // al total del nivel cuando el avión para por completo.
    const targetKm = levelDistanceKm(this.level);
    this.setDistanceKm(
      this.landingStartKm +
        (targetKm - this.landingStartKm) *
          landingDistanceFraction(t, {
            touchdownAt,
            speedAtTouchdown: CONFIG.landingSpeedAtTouchdown
          })
    );

    const rumble = Math.sin(this.elapsedTime * 47) * 0.022 * groundRumbleSafe(groundBlend);
    this.plane.position.set(this.world.planeAnchorX, this.planeY + rumble, 0);

    const velY = (this.planeY - previousY) / Math.max(dt, 1 / 240);
    const flare = THREE.MathUtils.clamp((touchdown - 0.72) / 0.28, 0, 1);
    const airPitch = THREE.MathUtils.clamp(velY * 0.07, -0.32, 0.16) + 0.16 * flare;
    const targetPitch = THREE.MathUtils.lerp(airPitch, 0.06, groundBlend);
    this.plane.rotation.z = THREE.MathUtils.lerp(this.plane.rotation.z, targetPitch, dt * 10);
    this.plane.rotation.x = Math.sin(this.elapsedTime * 9) * 0.04 * (0.3 + groundBlend);

    this.smokeTimer += dt;
    const onGround = t >= touchdownAt;
    const smokeInterval = onGround ? 0.09 : 0.055;
    if (this.smokeTimer > smokeInterval) {
      this.smokeTimer = 0;
      const smokeY = onGround ? this.runwayPlaneY - 0.72 : this.planeY - 0.1;
      this.particles.spawnSmoke(this.plane.position.x - 1.25, smokeY, 0);
    }

    if (t >= 1) {
      this.scrollSpeed = 0;
      this.planeY = this.runwayPlaneY;
      this.plane.position.set(this.world.planeAnchorX, this.planeY, 0);
      this.plane.rotation.set(0, 0, 0.06);
      this.completeLevel();
    }
  }

  updateGameOver(dt) {
    if (this.crashStopTimer < this.crashStopDuration) {
      this.crashStopTimer = Math.min(this.crashStopDuration, this.crashStopTimer + dt);
      const k = 1 - this.crashStopTimer / this.crashStopDuration;
      this.crashScrollSpeed = this.crashStartSpeed * k * k;
      this.obstacles.move(dt, this.crashScrollSpeed, this.elapsedTime);
    }

    const r = this.planeStats.hitRadius;
    if (this.planeY - r > CONFIG.floorY) {
      this.planeVelY += CONFIG.gravity * dt;
      this.planeY += this.planeVelY * dt;
      this.plane.position.y = Math.max(CONFIG.floorY + r, this.planeY);
      this.plane.rotation.z -= 5.5 * dt;
      this.plane.rotation.x += 7.0 * dt;
    }
  }
}

function groundRumbleSafe(val) {
  return Number.isFinite(val) ? val : 0;
}
