import { t } from './strings.js';
import { formatDistance, levelDistanceKm } from './distance.js';
import { campaignScore, formatKm } from './leaderboard.js';
import { firstUnbeatenLevelId } from './progress.js';
import { UNLOCK_ALL_LEVELS } from './config.js';
import {
  PLANES,
  getPlaneConfig,
  getPlaneStats
} from './planes.js';
import {
  STAGE_MAP_POINTS,
  STAGE_MAP_START,
  WORLD_MAP_DEFAULT_ZOOM,
  WORLD_MAP_HEIGHT,
  WORLD_MAP_LABELS,
  WORLD_MAP_LANDMASSES,
  WORLD_MAP_LAT_LINES,
  WORLD_MAP_LON_LINES,
  WORLD_MAP_WIDTH,
  WORLD_MAP_ZOOM_WIDTHS,
  getStageMapPoint
} from './worldMap.js';

export function getMedalInfo(points, total) {
  const ratio = total > 0 ? points / total : 0;
  if (ratio >= 1) return { icon: '💎', text: t('medalLegend') };
  if (ratio >= 0.75) return { icon: '🥇', text: t('medalGold') };
  if (ratio >= 0.5) return { icon: '🥈', text: t('medalSilver') };
  if (ratio >= 0.25) return { icon: '🥉', text: t('medalBronze') };
  return { icon: '🛩️', text: t('medalCadet') };
}

export class UI {
  constructor() {
    this.uiLayer = document.getElementById('ui-layer');
    this.scoreDisplay = document.getElementById('score-display');
    this.hudBest = document.getElementById('hud-best');
    this.hudCoins = document.getElementById('hud-coins');
    this.menuCoins = document.getElementById('menu-coins');
    this.phaseBannerEl = document.getElementById('phase-banner');
    this.bannerSubEl = document.getElementById('banner-sub');
    this.bannerTitleEl = document.getElementById('banner-title');

    this.menuScreen = document.getElementById('menu-screen');
    this.menuCard = this.menuScreen?.querySelector('.menu-card');
    this.mainMenu = document.getElementById('main-menu');
    this.gameLogoBadge = this.menuScreen?.querySelector('.game-logo-badge');
    this.menuSubheader = document.getElementById('menu-subheader');
    this.menuViewTitle = document.getElementById('menu-view-title');
    this.btnMenuBack = document.getElementById('btn-menu-back');
    this.stagePanel = document.getElementById('stage-panel');
    this.worldMapViewport = document.getElementById('world-map-viewport');
    this.worldMap = document.getElementById('world-map');
    this.stageDetail = document.getElementById('stage-detail');
    this.stageProgressSummary = document.getElementById('stage-progress-summary');
    this.stageOffscreenIndicator = document.getElementById('stage-offscreen-indicator');
    this.stageRoutePlane = document.getElementById('stage-route-plane');
    this.hangarPanel = document.getElementById('hangar-panel');

    this.leaderboardScreen = document.getElementById('leaderboard-screen');
    this.leaderboardKmEl = document.getElementById('leaderboard-km');
    this.leaderboardPercentEl = document.getElementById('leaderboard-percent');
    this.leaderboardFillEl = document.getElementById('leaderboard-fill');
    this.leaderboardTotalEl = document.getElementById('leaderboard-total');
    this.btnLeaderboard = document.getElementById('btn-leaderboard');
    this.btnLeaderboardClose = document.getElementById('btn-leaderboard-close');

    this.settingsScreen = document.getElementById('settings-screen');
    this.btnSettings = document.getElementById('btn-settings');
    this.btnSettingsClose = document.getElementById('btn-settings-close');
    this.toggleMusic = document.getElementById('toggle-music');
    this.toggleMusicState = document.getElementById('toggle-music-state');
    this.toggleSfx = document.getElementById('toggle-sfx');
    this.toggleSfxState = document.getElementById('toggle-sfx-state');
    this.settingsMain = document.getElementById('settings-main');
    this.settingsResetConfirm = document.getElementById('settings-reset-confirm');
    this.btnResetProgress = document.getElementById('btn-reset-progress');
    this.btnResetConfirm = document.getElementById('btn-reset-confirm');
    this.btnResetCancel = document.getElementById('btn-reset-cancel');

    this.pauseScreen = document.getElementById('pause-screen');
    this.gameoverScreen = document.getElementById('gameover-screen');
    this.completeScreen = document.getElementById('complete-screen');

    this.btnResume = document.getElementById('btn-resume');
    this.btnRestartPause = document.getElementById('btn-restart-pause');
    this.btnMenuPause = document.getElementById('btn-menu-pause');
    this.btnRetry = document.getElementById('btn-retry');
    this.btnMenuGameOver = document.getElementById('btn-menu-gameover');
    this.btnNextLevel = document.getElementById('btn-next-level');
    this.btnRetryComplete = document.getElementById('btn-retry-complete');
    this.btnMenuComplete = document.getElementById('btn-menu-complete');
    this.btnPause = document.getElementById('btn-pause');
    this.btnSound = document.getElementById('btn-sound');

    this.soundIcons = [
      {
        on: document.getElementById('icon-sound-on'),
        off: document.getElementById('icon-sound-off')
      }
    ];

    this.goLevelEl = document.getElementById('go-level');
    this.goDistanceEl = document.getElementById('go-distance');
    this.goBestEl = document.getElementById('go-best');
    this.goCoinsEl = document.getElementById('go-coins');
    this.goMedalIconEl = document.getElementById('go-medal-icon');
    this.goMedalTextEl = document.getElementById('go-medal-text');

    this.completeBadgeEl = document.getElementById('complete-badge');
    this.completeTitleEl = document.getElementById('complete-title');
    this.completeSubtitleEl = document.getElementById('complete-subtitle');
    this.completeDistanceEl = document.getElementById('complete-distance');
    this.completeBestEl = document.getElementById('complete-best');
    this.completeCoinsEl = document.getElementById('complete-coins');
    this.completeMedalIconEl = document.getElementById('complete-medal-icon');
    this.completeMedalTextEl = document.getElementById('complete-medal-text');

    this.activeView = 'home';
    this.selectedLevelId = null;
    this.mapZoomIndex = WORLD_MAP_DEFAULT_ZOOM;
    this.mapZoomWidth = WORLD_MAP_ZOOM_WIDTHS[WORLD_MAP_DEFAULT_ZOOM];
    this.suppressMapClickUntil = 0;
    this.programmaticMapScrollUntil = 0;
    this.lastMarkerTap = { levelId: null, time: 0 };
    this.previewPlaneId = PLANES[0].id;
    this.lastMenuData = null;
    this.handlers = null;

    this.bannerTimeout = null;
    this.gameOverTimeout = null;
    this.completeTimeout = null;
  }

  bind(handlers) {
    this.handlers = handlers;
    const wrap = (fn) => (event) => {
      event.stopPropagation();
      fn?.();
    };

    this.btnResume.addEventListener('click', wrap(handlers.onResume));
    this.btnRestartPause.addEventListener('click', wrap(handlers.onRestart));
    this.btnMenuPause.addEventListener('click', wrap(handlers.onMenu));
    this.btnRetry.addEventListener('click', wrap(handlers.onRetry));
    this.btnMenuGameOver.addEventListener('click', wrap(handlers.onMenu));
    this.btnNextLevel.addEventListener('click', wrap(handlers.onNextLevel));
    this.btnRetryComplete.addEventListener('click', wrap(handlers.onRetry));
    this.btnMenuComplete.addEventListener('click', wrap(handlers.onMenu));
    this.btnSound.addEventListener('click', wrap(handlers.onSoundToggle));

    this.mainMenu?.addEventListener('click', (event) => {
      const button = event.target.closest('[data-menu-view]');
      if (!button) return;
      event.stopPropagation();
      if (button.dataset.menuView === 'stages' && this.lastMenuData) {
        // PLAY abre el mapa en el primer nivel disponible sin superar.
        const { levels, progress, bests } = this.lastMenuData;
        this.selectedLevelId = firstUnbeatenLevelId(
          levels,
          progress,
          bests,
          UNLOCK_ALL_LEVELS
        );
        this.renderStageMap(this.lastMenuData);
      }
      this.setView(button.dataset.menuView);
    });

    this.btnMenuBack?.addEventListener('click', (event) => {
      event.stopPropagation();
      this.setView('home');
    });

    this.btnLeaderboard?.addEventListener('click', (event) => {
      event.stopPropagation();
      handlers.onMenuNavigate?.('leaderboard');
      this.openLeaderboard();
    });

    this.btnLeaderboardClose?.addEventListener('click', (event) => {
      event.stopPropagation();
      handlers.onMenuNavigate?.('home');
      this.closeLeaderboard();
    });

    this.leaderboardScreen?.addEventListener('click', (event) => {
      if (event.target === this.leaderboardScreen) {
        this.closeLeaderboard();
      }
    });

    this.btnSettings?.addEventListener('click', (event) => {
      event.stopPropagation();
      handlers.onMenuNavigate?.('settings');
      this.openSettings();
    });

    this.btnSettingsClose?.addEventListener('click', (event) => {
      event.stopPropagation();
      handlers.onMenuNavigate?.('home');
      this.closeSettings();
    });

    this.settingsScreen?.addEventListener('click', (event) => {
      if (event.target === this.settingsScreen) {
        this.closeSettings();
      }
    });

    this.toggleMusic?.addEventListener('click', (event) => {
      event.stopPropagation();
      handlers.onToggleMusic?.();
    });

    this.toggleSfx?.addEventListener('click', (event) => {
      event.stopPropagation();
      handlers.onToggleSfx?.();
    });

    this.btnResetProgress?.addEventListener('click', (event) => {
      event.stopPropagation();
      handlers.onMenuNavigate?.('settings-reset');
      this.showResetConfirm(true);
    });

    this.btnResetCancel?.addEventListener('click', (event) => {
      event.stopPropagation();
      handlers.onMenuNavigate?.('settings');
      this.showResetConfirm(false);
    });

    this.btnResetConfirm?.addEventListener('click', (event) => {
      event.stopPropagation();
      this.closeSettings();
      handlers.onResetProgress?.();
    });

    window.addEventListener('keydown', (event) => {
      if (this.menuScreen?.classList.contains('hidden')) return;
      if (event.key === 'Escape' && this.isSettingsOpen()) {
        this.closeSettings();
      } else if (event.key === 'Escape' && this.isLeaderboardOpen()) {
        this.closeLeaderboard();
      } else if (event.key === 'Escape' && this.activeView !== 'home') {
        this.setView('home');
      } else if (this.activeView === 'stages' && event.key === 'ArrowLeft') {
        this.selectStage((this.selectedLevelId || 1) - 1);
      } else if (this.activeView === 'stages' && event.key === 'ArrowRight') {
        this.selectStage((this.selectedLevelId || 1) + 1);
      } else if (this.activeView === 'hangar' && event.key === 'ArrowLeft') {
        this.stepPreviewPlane(-1);
      } else if (this.activeView === 'hangar' && event.key === 'ArrowRight') {
        this.stepPreviewPlane(1);
      }
    });

    this.stagePanel?.addEventListener('click', (event) => {
      if (Date.now() < this.suppressMapClickUntil) return;
      const action = event.target.closest('[data-stage-action]');
      if (action) {
        event.stopPropagation();
        const selected = this.selectedLevelId || 1;
        if (action.dataset.stageAction === 'start' && !action.disabled) {
          handlers.onSelectLevel?.(selected);
        } else if (action.dataset.stageAction === 'prev') {
          this.selectStage(selected - 1);
        } else if (action.dataset.stageAction === 'next') {
          this.selectStage(selected + 1);
        }
        return;
      }

      const marker = event.target.closest('[data-level]');
      if (marker) {
        event.stopPropagation();
        const levelId = Number(marker.dataset.level);
        const now = Date.now();
        const isDoubleTap =
          this.lastMarkerTap.levelId === levelId && now - this.lastMarkerTap.time < 380;
        this.lastMarkerTap = { levelId, time: now };
        this.selectStage(levelId);
        if (isDoubleTap && this.lastMenuData) {
          const level = this.lastMenuData.levels.find((item) => item.id === levelId);
          const state = level
            ? this.getStageState(level, this.lastMenuData.progress, this.lastMenuData.bests)
            : null;
          if (state?.unlocked) handlers.onSelectLevel?.(levelId);
        }
      }
    });

    this.bindWorldMapGestures();
    this.bindStageDetailSwipe();
    this.stageOffscreenIndicator?.addEventListener('click', (event) => {
      event.stopPropagation();
      this.scrollSelectedStageIntoView(true);
    });

    this.hangarPanel?.addEventListener('click', (event) => {
      const navBtn = event.target.closest('[data-hangar-nav]');
      if (navBtn) {
        const dir = navBtn.dataset.hangarNav === 'next' ? 1 : -1;
        this.stepPreviewPlane(dir);
        return;
      }

      const dotBtn = event.target.closest('[data-hangar-plane]');
      if (dotBtn) {
        this.selectPreviewPlane(dotBtn.dataset.hangarPlane);
        return;
      }

      const actionBtn = event.target.closest('[data-plane-action]');
      if (actionBtn && !actionBtn.disabled) {
        handlers.onEquipOrBuyPlane?.(actionBtn.dataset.planeAction);
      }
    });

    this.bindHangarSwipe();
  }

  bindHangarSwipe() {
    if (!this.hangarPanel) return;
    let start = null;
    this.hangarPanel.addEventListener('pointerdown', (event) => {
      if (event.target.closest('button')) return;
      start = { x: event.clientX, y: event.clientY, pointerId: event.pointerId };
    });
    this.hangarPanel.addEventListener('pointerup', (event) => {
      if (!start || start.pointerId !== event.pointerId) return;
      const dx = event.clientX - start.x;
      const dy = event.clientY - start.y;
      start = null;
      if (Math.abs(dx) < 46 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
      this.stepPreviewPlane(dx < 0 ? 1 : -1);
    });
    this.hangarPanel.addEventListener('pointercancel', () => {
      start = null;
    });
  }

  stepPreviewPlane(direction = 1) {
    const currentIndex = Math.max(
      0,
      PLANES.findIndex((p) => p.id === this.previewPlaneId)
    );
    const nextIndex = (currentIndex + direction + PLANES.length) % PLANES.length;
    this.selectPreviewPlane(PLANES[nextIndex].id);
  }

  selectPreviewPlane(planeId) {
    const plane = getPlaneConfig(planeId);
    this.previewPlaneId = plane.id;
    this.handlers?.onPreviewPlane?.(plane.id);
    if (this.lastMenuData) {
      this.renderHangar(this.lastMenuData);
    }
  }

  setView(view, { notify = true } = {}) {
    const previousView = this.activeView;
    this.activeView = ['stages', 'hangar'].includes(view) ? view : 'home';
    const isHome = this.activeView === 'home';
    const isStages = this.activeView === 'stages';
    const isHangar = this.activeView === 'hangar';

    this.mainMenu?.classList.toggle('hidden-panel', !isHome);
    this.menuSubheader?.classList.toggle('hidden-panel', isHome);
    this.stagePanel?.classList.toggle('hidden-panel', !isStages);
    this.hangarPanel?.classList.toggle('hidden-panel', !isHangar);
    this.menuScreen?.classList.toggle('hangar-mode', isHangar);
    this.menuScreen?.classList.toggle('stages-mode', isStages);
    this.menuScreen?.classList.toggle('home-mode', isHome);
    this.menuCard?.classList.toggle('hangar-active', isHangar);
    this.menuCard?.classList.toggle('menu-home-active', isHome);
    this.menuCard?.classList.toggle('stages-active', isStages);

    if (this.menuViewTitle) {
      this.menuViewTitle.textContent = t(isHangar ? 'hangarTitle' : 'stagesTitle');
    }

    if (!isHangar && this.lastMenuData?.hangar) {
      this.previewPlaneId = this.lastMenuData.hangar.selectedPlane;
    }
    if (isHangar && this.lastMenuData) {
      this.renderHangar(this.lastMenuData);
    }
    if (isStages) {
      requestAnimationFrame(() => {
        this.scrollSelectedStageIntoView(false);
        this.animateRoutePlane(this.selectedLevelId || 1);
      });
    }

    if (notify && previousView !== this.activeView) {
      this.handlers?.onMenuNavigate?.(this.activeView);
      if ((previousView === 'hangar') !== isHangar) {
        this.handlers?.onHangarViewChange?.(isHangar, this.previewPlaneId);
      }
    }
  }

  // Hueco libre del menú principal entre la cinta del título y los
  // botones, como fracciones del alto de pantalla. Ahí vuela el avión
  // equipado; medirlo del DOM hace que encaje en cualquier tamaño.
  getHomeFlightGap() {
    if (this.activeView !== 'home' || !this.gameLogoBadge || !this.mainMenu) {
      return null;
    }
    const h = window.innerHeight;
    if (!(h > 0)) return null;
    const top = this.gameLogoBadge.getBoundingClientRect().bottom / h;
    const bottom = this.mainMenu.getBoundingClientRect().top / h;
    if (!(bottom > top)) return null;
    return { top, bottom };
  }

  setBest(km) {
    this.hudBest.textContent = formatDistance(km);
  }

  setDistance(km) {
    const value = Math.floor(Math.max(0, Number.isFinite(km) ? km : 0));
    this.scoreDisplay.innerHTML =
      `<span class="score-num">${value}<span class="score-unit">km</span></span>`;
  }

  setCoins(value, pop = false) {
    this.hudCoins.textContent = value;
    if (pop) {
      this.hudCoins.classList.add('pop');
      setTimeout(() => this.hudCoins.classList.remove('pop'), 160);
    }
  }

  showBanner({ sub, title }) {
    this.bannerSubEl.textContent = sub;
    this.bannerTitleEl.textContent = title;
    this.phaseBannerEl.classList.add('visible');
    if (this.bannerTimeout) clearTimeout(this.bannerTimeout);
    this.bannerTimeout = setTimeout(() => {
      this.phaseBannerEl.classList.remove('visible');
    }, 2600);
  }

  hideBanner() {
    if (this.bannerTimeout) clearTimeout(this.bannerTimeout);
    this.phaseBannerEl.classList.remove('visible');
  }

  showHud() {
    this.uiLayer.classList.remove('ui-hidden');
  }

  hideHud() {
    this.uiLayer.classList.add('ui-hidden');
  }

  renderHangar({ hangar, coins }) {
    if (!this.hangarPanel || !hangar) return;
    if (!this.previewPlaneId || !PLANES.some((p) => p.id === this.previewPlaneId)) {
      this.previewPlaneId = hangar.selectedPlane;
    }

    const planeIndex = Math.max(
      0,
      PLANES.findIndex((p) => p.id === this.previewPlaneId)
    );
    const plane = PLANES[planeIndex];
    const isUnlocked = hangar.unlockedPlanes.includes(plane.id);
    const isEquipped = hangar.selectedPlane === plane.id;
    const stats = getPlaneStats(plane.id);

    let actionBtnHtml = '';
    let priceHtml = '<div class="plane-price" aria-hidden="true"></div>';
    if (isEquipped) {
      actionBtnHtml = `<button type="button" class="plane-action-btn equipped" disabled>${t('selectedPlaneBtn')}</button>`;
    } else if (isUnlocked) {
      actionBtnHtml = `<button type="button" class="plane-action-btn" data-plane-action="${plane.id}">${t('selectPlaneBtn')}</button>`;
    } else if (coins >= plane.unlockCost) {
      actionBtnHtml = `<button type="button" class="plane-action-btn" data-plane-action="${plane.id}">${t('buyPlaneBtn', { cost: plane.unlockCost })}</button>`;
    } else {
      priceHtml = `<div class="plane-price">${t('planePrice', { cost: plane.unlockCost })}</div>`;
      actionBtnHtml = `<button type="button" class="plane-action-btn" disabled>${t('needMoreCoins', { missing: plane.unlockCost - coins })}</button>`;
    }

    const sizeLabel = stats.sizeMultiplier >= 0.98
      ? t('sizeLarge')
      : stats.sizeMultiplier >= 0.9
        ? t('sizeMedium')
        : stats.sizeMultiplier >= 0.82
          ? t('sizeSmall')
          : t('sizeTiny');
    const clampPct = (value) => Math.min(100, Math.max(4, Math.round(value)));
    const attrs = [
      {
        icon: '🪶',
        label: t('statSize'),
        value: sizeLabel,
        hint: t('agilityHint'),
        pct: clampPct(((1.02 - stats.sizeMultiplier) / 0.3) * 100)
      },
      {
        icon: '🧲',
        label: t('statMagnet'),
        value: stats.magnetRadius > 0 ? `${stats.magnetRadius.toFixed(1)} m` : t('statNone'),
        pct: clampPct((stats.magnetRadius / 6.2) * 100)
      },
      {
        iconHtml: '<span class="hangar-attr-icon hangar-attr-icon-coin" aria-hidden="true"><span class="coin-icon"></span></span>',
        label: t('statMultiplier'),
        value: `${stats.coinMultiplier}x`,
        pct: clampPct(((stats.coinMultiplier - 1) / 3) * 100)
      },
      {
        icon: '🛡️',
        label: t('statShield'),
        value: stats.shieldChance > 0 ? `${Math.round(stats.shieldChance * 100)}%` : t('statNone'),
        pct: clampPct((stats.shieldChance / 0.5) * 100)
      }
    ];

    const attrsHtml = attrs
      .map(
        (a) => `
        <div class="hangar-attr-card" ${a.hint ? `title="${a.hint}"` : ''}>
          <div class="hangar-attr-header">
            <span class="hangar-attr-name">${a.iconHtml || `<span class="hangar-attr-icon" aria-hidden="true">${a.icon}</span>`}${a.label}</span>
            <span class="hangar-attr-val">${a.value}</span>
          </div>
          <div class="hangar-attr-track" aria-hidden="true">
            <div class="hangar-attr-fill" style="width: ${a.pct}%;"></div>
          </div>
        </div>
      `
      )
      .join('');

    this.hangarPanel.innerHTML = `
      <div class="hangar-showcase-stage">
        <div class="hangar-stage-top">
          <span class="hangar-counter-pill">${planeIndex + 1} / ${PLANES.length}</span>
        </div>
        <button type="button" class="hangar-arrow-btn prev" data-hangar-nav="prev" aria-label="${t('prevPlaneAria')}">◀</button>
        <button type="button" class="hangar-arrow-btn next" data-hangar-nav="next" aria-label="${t('nextPlaneAria')}">▶</button>
        <div class="hangar-stage-bottom">
          <div class="plane-detail-title">${t(plane.nameKey)}</div>
        </div>
      </div>
      <div class="hangar-dots" role="tablist" aria-label="Planes">
        ${PLANES.map((item, index) => `
          <button
            type="button"
            class="hangar-dot ${item.id === plane.id ? 'active' : ''} ${hangar.unlockedPlanes.includes(item.id) ? '' : 'locked'}"
            data-hangar-plane="${item.id}"
            aria-label="${t(item.nameKey)}"
            aria-selected="${item.id === plane.id}"
            style="--dot-color:${item.badgeColor}"
          >${index + 1}</button>`).join('')}
      </div>

      <div class="plane-detail-card">
        <div class="plane-detail-desc">${t(plane.descKey)}</div>
        <div class="hangar-attrs-grid">${attrsHtml}</div>
        ${priceHtml}
        ${actionBtnHtml}
      </div>
    `;
  }

  getHangarStageCenterY() {
    const stage = this.hangarPanel?.querySelector('.hangar-showcase-stage');
    if (!stage) return 0.4;
    const rect = stage.getBoundingClientRect();
    return (rect.top + rect.height * 0.5) / Math.max(1, window.innerHeight);
  }

  bindStageDetailSwipe() {
    if (!this.stageDetail) return;
    let start = null;
    this.stageDetail.addEventListener('pointerdown', (event) => {
      if (event.target.closest('button')) return;
      start = { x: event.clientX, y: event.clientY, pointerId: event.pointerId };
    });
    this.stageDetail.addEventListener('pointerup', (event) => {
      if (!start || start.pointerId !== event.pointerId) return;
      const dx = event.clientX - start.x;
      const dy = event.clientY - start.y;
      start = null;
      if (Math.abs(dx) < 42 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
      this.selectStage((this.selectedLevelId || 1) + (dx < 0 ? 1 : -1));
    });
    this.stageDetail.addEventListener('pointercancel', () => {
      start = null;
    });
  }

  bindWorldMapGestures() {
    const viewport = this.worldMapViewport;
    if (!viewport) return;

    const pointers = new Map();
    let pan = null;
    let pinch = null;

    viewport.addEventListener('pointerdown', (event) => {
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (pointers.size === 1) {
        pan = {
          pointerId: event.pointerId,
          startX: event.clientX,
          startY: event.clientY,
          scrollLeft: viewport.scrollLeft,
          scrollTop: viewport.scrollTop,
          moved: false
        };
      } else if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        pinch = {
          distance: Math.hypot(a.x - b.x, a.y - b.y),
          width: this.mapZoomWidth
        };
        pan = null;
        this.suppressMapClickUntil = Date.now() + 350;
      }
    });

    viewport.addEventListener('pointermove', (event) => {
      if (!pointers.has(event.pointerId)) return;
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });

      if (pointers.size === 2 && pinch) {
        const [a, b] = [...pointers.values()];
        const distance = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinch.distance > 0) {
          this.setMapZoomWidth(
            pinch.width * (distance / pinch.distance),
            (a.x + b.x) / 2,
            (a.y + b.y) / 2
          );
        }
        event.preventDefault();
        return;
      }

      if (!pan || pan.pointerId !== event.pointerId) return;
      const dx = event.clientX - pan.startX;
      const dy = event.clientY - pan.startY;
      if (!pan.moved && Math.hypot(dx, dy) > 7) {
        pan.moved = true;
        viewport.classList.add('dragging');
        viewport.setPointerCapture?.(event.pointerId);
        this.suppressMapClickUntil = Date.now() + 350;
      }
      if (pan.moved) {
        viewport.scrollLeft = pan.scrollLeft - dx;
        viewport.scrollTop = pan.scrollTop - dy;
        event.preventDefault();
      }
    });

    const endPointer = (event) => {
      pointers.delete(event.pointerId);
      if (pointers.size < 2) pinch = null;
      if (pan?.pointerId === event.pointerId) {
        if (pan.moved) this.suppressMapClickUntil = Date.now() + 350;
        pan = null;
        viewport.classList.remove('dragging');
      }
    };
    viewport.addEventListener('pointerup', endPointer);
    viewport.addEventListener('pointercancel', endPointer);

    viewport.addEventListener('wheel', (event) => {
      event.preventDefault();
      this.hideRoutePlane();
      const factor = Math.exp(-event.deltaY * 0.0016);
      this.setMapZoomWidth(this.mapZoomWidth * factor, event.clientX, event.clientY);
    }, { passive: false });

    viewport.addEventListener('scroll', () => {
      this.recenterWorldMapIfNeeded();
      this.updateOffscreenIndicator();
    }, { passive: true });
    window.addEventListener('resize', () => this.updateOffscreenIndicator());
  }

  setMapZoomWidth(width, clientX, clientY) {
    const viewport = this.worldMapViewport;
    if (!viewport || !this.worldMap) return;
    const min = WORLD_MAP_ZOOM_WIDTHS[0];
    const max = WORLD_MAP_ZOOM_WIDTHS[WORLD_MAP_ZOOM_WIDTHS.length - 1];
    const nextWidth = Math.min(max, Math.max(min, width));
    if (Math.abs(nextWidth - this.mapZoomWidth) < 1) return;
    this.hideRoutePlane();

    const rect = viewport.getBoundingClientRect();
    const anchorX = clientX ?? rect.left + rect.width / 2;
    const anchorY = clientY ?? rect.top + rect.height / 2;
    const oldTotalWidth = this.mapZoomWidth * 3;
    const oldHeight = (this.mapZoomWidth * WORLD_MAP_HEIGHT) / WORLD_MAP_WIDTH;
    const ratioX = (viewport.scrollLeft + anchorX - rect.left) / oldTotalWidth;
    const ratioY = (viewport.scrollTop + anchorY - rect.top) / oldHeight;

    this.mapZoomWidth = nextWidth;
    this.applyMapZoom();

    const nextHeight = (nextWidth * WORLD_MAP_HEIGHT) / WORLD_MAP_WIDTH;
    viewport.scrollLeft = ratioX * nextWidth * 3 - (anchorX - rect.left);
    viewport.scrollTop = ratioY * nextHeight - (anchorY - rect.top);
    this.updateOffscreenIndicator();
  }

  applyMapZoom() {
    if (!this.worldMap) return;
    const width = this.mapZoomWidth;
    this.worldMap.style.width = `${width * 3}px`;
    this.worldMap.style.height = `${Math.round((width * WORLD_MAP_HEIGHT) / WORLD_MAP_WIDTH)}px`;
  }

  recenterWorldMapIfNeeded() {
    const viewport = this.worldMapViewport;
    if (!viewport || Date.now() < this.programmaticMapScrollUntil) return;
    const copyWidth = this.mapZoomWidth;
    if (viewport.scrollLeft < copyWidth * 0.3) {
      viewport.scrollLeft += copyWidth;
    } else if (viewport.scrollLeft > copyWidth * 1.7) {
      viewport.scrollLeft -= copyWidth;
    }
  }

  getStageOriginPoint(levelId) {
    // Ciudad de salida: destino del nivel anterior (Londres en el nivel 1)
    return levelId === 1
      ? { ...STAGE_MAP_START, offsetX: 0, offsetY: -34 }
      : getStageMapPoint(levelId - 1);
  }

  updateOffscreenIndicator() {
    const indicator = this.stageOffscreenIndicator;
    const viewport = this.worldMapViewport;
    if (!indicator || !viewport || this.activeView !== 'stages') return;
    const marker = this.worldMap?.querySelector(
      `[data-map-copy="1"] [data-level="${this.selectedLevelId || 1}"]`
    );
    if (!marker) return;

    const viewRect = viewport.getBoundingClientRect();
    const markerRect = marker.getBoundingClientRect();
    const x = markerRect.left + markerRect.width / 2 - viewRect.left;
    const y = markerRect.top + markerRect.height / 2 - viewRect.top;
    const detailHeight = this.stageDetail?.offsetHeight || 0;
    const minY = 92;
    const maxY = viewRect.height - detailHeight - 34;
    const offscreen = x < 28 || x > viewRect.width - 28 || y < minY || y > maxY;
    indicator.classList.toggle('hidden-panel', !offscreen);
    if (!offscreen) return;

    const clampedX = Math.min(viewRect.width - 34, Math.max(34, x));
    const clampedY = Math.min(maxY, Math.max(minY, y));
    const angle = Math.atan2(y - clampedY, x - clampedX);
    indicator.style.left = `${clampedX}px`;
    indicator.style.top = `${clampedY}px`;
    indicator.style.transform = `translate(-50%, -50%) rotate(${angle}rad)`;
  }

  hideRoutePlane() {
    const plane = this.stageRoutePlane;
    if (!plane) return;
    plane.getAnimations?.().forEach((animation) => animation.cancel());
    plane.style.opacity = '0';
  }

  animateRoutePlane(levelId, previousLevelId = levelId) {
    const plane = this.stageRoutePlane;
    if (!plane || !this.worldMap || !levelId) return;
    const destination = getStageMapPoint(levelId);
    const origin = this.getStageOriginPoint(levelId);
    const previousOrigin = this.getStageOriginPoint(previousLevelId);
    if (!destination || !origin || !previousOrigin) return;

    // Anclado al mapa (copia central): se desplaza con él, sin rebote.
    // Descansa en la ciudad de salida, apuntando al destino.
    const mapHeight = (this.mapZoomWidth * WORLD_MAP_HEIGHT) / WORLD_MAP_WIDTH;
    const toX = this.mapZoomWidth +
      (origin.x / WORLD_MAP_WIDTH) * this.mapZoomWidth + (origin.offsetX || 0);
    const toY = (origin.y / WORLD_MAP_HEIGHT) * mapHeight + (origin.offsetY || 0);
    let previousX = previousOrigin.x;
    while (previousX - origin.x > WORLD_MAP_WIDTH / 2) previousX -= WORLD_MAP_WIDTH;
    while (origin.x - previousX > WORLD_MAP_WIDTH / 2) previousX += WORLD_MAP_WIDTH;
    const fromX = toX +
      ((previousX - origin.x) / WORLD_MAP_WIDTH) * this.mapZoomWidth +
      ((previousOrigin.offsetX || 0) - (origin.offsetX || 0));
    const fromY = toY +
      ((previousOrigin.y - origin.y) / WORLD_MAP_HEIGHT) * mapHeight +
      ((previousOrigin.offsetY || 0) - (origin.offsetY || 0));
    const distance = Math.hypot(toX - fromX, toY - fromY);

    let destX = destination.x;
    while (destX - origin.x > WORLD_MAP_WIDTH / 2) destX -= WORLD_MAP_WIDTH;
    while (origin.x - destX > WORLD_MAP_WIDTH / 2) destX += WORLD_MAP_WIDTH;
    const restAngle = Math.atan2(
      ((destination.y - origin.y) / WORLD_MAP_HEIGHT) * mapHeight,
      ((destX - origin.x) / WORLD_MAP_WIDTH) * this.mapZoomWidth
    ) * (180 / Math.PI);
    const flightAngle = Math.atan2(toY - fromY, toX - fromX) * (180 / Math.PI);
    // El SVG del avioncito apunta al este: rotate es la dirección exacta
    const resting = `translate(-50%, calc(-50% - 36px)) rotate(${restAngle}deg)`;

    this.worldMap.appendChild(plane);
    plane.getAnimations?.().forEach((animation) => animation.cancel());
    plane.style.left = `${toX}px`;
    plane.style.top = `${toY}px`;
    plane.style.opacity = '1';
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches || distance < 4) {
      plane.style.transform = resting;
      return;
    }
    plane.animate(
      [
        {
          transform: `translate(${fromX - toX}px, ${fromY - toY}px) translate(-50%, calc(-50% - 36px)) rotate(${flightAngle}deg) scale(0.85)`,
          opacity: 0
        },
        { opacity: 1, offset: 0.12 },
        { transform: `${resting} scale(1)`, opacity: 1 }
      ],
      {
        duration: Math.min(1100, Math.max(500, distance * 2.2)),
        easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
        fill: 'forwards'
      }
    );
  }

  getStageState(level, progress, bests) {
    const unlocked = UNLOCK_ALL_LEVELS || level.id <= progress.unlocked;
    const best = bests[level.id] || 0;
    const targetKm = levelDistanceKm(level);
    return {
      unlocked,
      best,
      targetKm,
      completed: best >= targetKm,
      progressRatio: targetKm > 0 ? Math.min(1, best / targetKm) : 0
    };
  }

  selectStage(levelId, { scroll = true, notify = true } = {}) {
    if (!this.lastMenuData) return;
    const maxLevel = this.lastMenuData.levels.length;
    const nextLevelId = ((levelId - 1) % maxLevel + maxLevel) % maxLevel + 1;
    const changed = nextLevelId !== this.selectedLevelId;
    const previousLevelId = this.selectedLevelId || nextLevelId;
    this.selectedLevelId = nextLevelId;
    this.renderStageMap(this.lastMenuData);
    if (scroll) this.scrollSelectedStageIntoView(true);
    if (changed) this.animateRoutePlane(nextLevelId, previousLevelId);
    if (notify && changed) this.handlers?.onMenuNavigate?.('stages');
  }

  scrollSelectedStageIntoView(smooth = true) {
    const viewport = this.worldMapViewport;
    const point = this.getStageOriginPoint(this.selectedLevelId || 1);
    if (!viewport || !point || !this.worldMap) return;

    const left =
      this.mapZoomWidth +
      (point.x / WORLD_MAP_WIDTH) * this.mapZoomWidth -
      viewport.clientWidth / 2;
    const detailHeight = this.stageDetail?.offsetHeight || 0;
    const visibleHeight = Math.max(220, viewport.clientHeight - detailHeight - 28);
    const top =
      (point.y / WORLD_MAP_HEIGHT) * this.worldMap.offsetHeight - visibleHeight / 2;
    this.programmaticMapScrollUntil = Date.now() + (smooth ? 900 : 80);
    viewport.scrollTo({
      left: Math.max(0, left),
      top: Math.max(0, top),
      behavior: smooth ? 'smooth' : 'auto'
    });
    window.setTimeout(() => this.updateOffscreenIndicator(), smooth ? 720 : 40);
  }

  renderStageMap({ levels, progress, bests }) {
    if (!this.worldMap || !this.stageDetail) return;
    if (!this.selectedLevelId) {
      this.selectedLevelId = firstUnbeatenLevelId(levels, progress, bests, UNLOCK_ALL_LEVELS);
    }

    const gridLines = [
      ...WORLD_MAP_LON_LINES.map(
        (x) => `<line x1="${x}" y1="0" x2="${x}" y2="${WORLD_MAP_HEIGHT}" />`
      ),
      ...WORLD_MAP_LAT_LINES.map(
        (y) => `<line x1="0" y1="${y}" x2="${WORLD_MAP_WIDTH}" y2="${y}" />`
      )
    ];
    const mapLabels = WORLD_MAP_LABELS.map(
      (label) =>
        `<text class="world-map-label ${label.kind}" x="${label.x}" y="${label.y}">${label.text}</text>`
    ).join('');

    let previous = STAGE_MAP_START;
    const routeSegments = levels.map((level) => {
      const point = getStageMapPoint(level.id);
      const state = this.getStageState(level, progress, bests);
      const className = state.completed
        ? 'route-segment completed'
        : state.unlocked
          ? 'route-segment available'
          : 'route-segment locked';
      let path;
      if (point.wrapsMap) {
        // Recta que cruza el Pacífico: la altura en el borde se interpola
        // para que los dos trozos queden alineados entre copias del mapa.
        const t = (WORLD_MAP_WIDTH - previous.x) /
          ((WORLD_MAP_WIDTH - previous.x) + point.x);
        const edgeY = previous.y + (point.y - previous.y) * t;
        path = `
          <path class="${className}" d="M ${previous.x} ${previous.y} L ${WORLD_MAP_WIDTH} ${edgeY}" />
          <path class="${className}" d="M 0 ${edgeY} L ${point.x} ${point.y}" />`;
      } else {
        path = `<path class="${className}" d="M ${previous.x} ${previous.y} L ${point.x} ${point.y}" />`;
      }
      previous = point;
      return path;
    }).join('');

    const markersForCopy = (copyIndex) => levels.map((level) => {
      // Cada punto es la ciudad de salida del nivel: Londres 1, París 2...
      const point = this.getStageOriginPoint(level.id);
      const state = this.getStageState(level, progress, bests);
      const selected = level.id === this.selectedLevelId;
      const current = level.id === Math.min(levels.length, progress.unlocked || 1);
      const classes = [
        'stage-marker',
        state.completed ? 'completed' : '',
        state.unlocked ? 'unlocked' : 'locked',
        selected ? 'selected' : '',
        current ? 'current' : ''
      ].filter(Boolean).join(' ');
      // Candado macizo: una sola silueta sólida naranja con contorno marrón
      // (arco grueso y cuerpo rellenos, sin líneas sueltas) sobre marcador
      // índigo oscuro, para que se lea bloqueado de un vistazo.
      const lockIcon = '<svg class="stage-marker-lock" viewBox="0 0 24 24" aria-hidden="true">'
        + '<path fill-rule="evenodd" fill="#fb923c" stroke="#7c2d12" stroke-width="1.5" stroke-linejoin="round" d="'
        + 'M4.8 10.8h2.2V7.6a5 5 0 0 1 10 0v3.2h2.2a1.6 1.6 0 0 1 1.6 1.6v7a1.6 1.6 0 0 1-1.6 1.6H4.8a1.6 1.6 0 0 1-1.6-1.6v-7a1.6 1.6 0 0 1 1.6-1.6Z'
        + 'M9.6 10.8V7.6a2.4 2.4 0 0 1 4.8 0v3.2Z"/>'
        + '<circle cx="12" cy="15" r="2" fill="#7c2d12"/>'
        + '<rect x="11.05" y="15.7" width="1.9" height="3.1" rx="0.95" fill="#7c2d12"/>'
        + '</svg>';
      const symbol = state.completed ? '✓' : state.unlocked ? level.id : lockIcon;
      return `
        <button
          type="button"
          class="${classes}"
          data-level="${level.id}"
          style="left:${(point.x / WORLD_MAP_WIDTH) * 100}%;top:${(point.y / WORLD_MAP_HEIGHT) * 100}%;--marker-offset-x:${point.offsetX || 0}px;--marker-offset-y:${point.offsetY || 0}px"
          aria-label="${t('levelBadge', { level: level.id, name: t(level.nameKey) })}"
          aria-pressed="${selected}"
          ${copyIndex === 1 ? '' : 'tabindex="-1" aria-hidden="true"'}
        >
          <span class="stage-marker-number">${symbol}</span>
          <span class="stage-marker-label">${point.city}</span>
        </button>`;
    }).join('');

    const completedCount = levels.filter((level) =>
      this.getStageState(level, progress, bests).completed
    ).length;
    if (this.stageProgressSummary) {
      this.stageProgressSummary.textContent = t('worldTourProgress', {
        completed: completedCount,
        total: levels.length,
        percent: Math.round((completedCount / levels.length) * 100)
      });
    }

    const landPaths = WORLD_MAP_LANDMASSES.map(
      (land) => `<path d="${land.d}" />`
    ).join('');
    const landBaseForCopy = (copyIndex) => WORLD_MAP_LANDMASSES.map(
      (land) => `<path class="world-map-land" d="${land.d}" fill="${land.name === 'Greenland' ? land.fill : `url(#world-map-terrain-${copyIndex})`}"><title>${land.name}</title></path>`
    ).join('');
    const landShadow = WORLD_MAP_LANDMASSES.map(
      (land) => `<path class="world-map-land-shadow" d="${land.d}" />`
    ).join('');

    const copyHtml = (copyIndex) => `
      <div class="world-map-copy" data-map-copy="${copyIndex}" style="left:${copyIndex * (100 / 3)}%">
      <svg class="world-map-svg" viewBox="0 0 ${WORLD_MAP_WIDTH} ${WORLD_MAP_HEIGHT}" role="img" aria-label="World route map">
        <defs>
          <linearGradient id="world-map-ocean-${copyIndex}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#7dd3fc" />
            <stop offset="42%" stop-color="#0ea5e9" />
            <stop offset="78%" stop-color="#0369a1" />
            <stop offset="100%" stop-color="#075985" />
          </linearGradient>
          <linearGradient id="world-map-terrain-${copyIndex}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#d9e7a3" />
            <stop offset="24%" stop-color="#8fce62" />
            <stop offset="48%" stop-color="#58b368" />
            <stop offset="68%" stop-color="#79b657" />
            <stop offset="100%" stop-color="#a8c686" />
          </linearGradient>
          <linearGradient id="world-map-ocean-glow-${copyIndex}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#ffffff" stop-opacity="0.16" />
            <stop offset="45%" stop-color="#ffffff" stop-opacity="0.03" />
            <stop offset="100%" stop-color="#082f49" stop-opacity="0.22" />
          </linearGradient>
          <pattern id="world-map-waves-${copyIndex}" width="25" height="18" patternUnits="userSpaceOnUse">
            <path d="M1 9 Q7 4 13 9 T25 9" fill="none" stroke="#e0f2fe" stroke-opacity="0.16" stroke-width="1.4" stroke-linecap="round" />
          </pattern>
          <clipPath id="world-map-land-clip-${copyIndex}">${landPaths}</clipPath>
        </defs>
        <rect width="${WORLD_MAP_WIDTH}" height="${WORLD_MAP_HEIGHT}" fill="url(#world-map-ocean-${copyIndex})" />
        <rect width="${WORLD_MAP_WIDTH}" height="${WORLD_MAP_HEIGHT}" fill="url(#world-map-waves-${copyIndex})" />
        <g class="world-map-grid">${gridLines.join('')}</g>
        <g transform="translate(0 2.4)">${landShadow}</g>
        <g class="world-map-lands">${landBaseForCopy(copyIndex)}</g>
        <g clip-path="url(#world-map-land-clip-${copyIndex})" class="world-map-terrain-patches" aria-hidden="true">
          <ellipse cx="548" cy="282" rx="72" ry="34" fill="#e7c46a" opacity="0.72" />
          <ellipse cx="625" cy="262" rx="48" ry="28" fill="#dfb95f" opacity="0.62" />
          <ellipse cx="858" cy="425" rx="58" ry="34" fill="#d9a45b" opacity="0.66" />
          <ellipse cx="305" cy="355" rx="48" ry="42" fill="#2f9e44" opacity="0.5" />
          <ellipse cx="720" cy="150" rx="150" ry="48" fill="#cfe3a1" opacity="0.42" />
          <ellipse cx="205" cy="150" rx="105" ry="44" fill="#b7d977" opacity="0.38" />
          <ellipse cx="745" cy="315" rx="72" ry="42" fill="#2f9e44" opacity="0.34" />
          <ellipse cx="540" cy="205" rx="58" ry="30" fill="#a3c96b" opacity="0.45" />
        </g>
        <rect width="${WORLD_MAP_WIDTH}" height="${WORLD_MAP_HEIGHT}" fill="url(#world-map-ocean-glow-${copyIndex})" pointer-events="none" />
        <g class="world-map-labels">${mapLabels}</g>
        <g class="world-map-route">${routeSegments}</g>
        <g class="world-map-compass" transform="translate(962 516)">
          <circle r="15" />
          <path d="M0 -12 L3.5 0 L0 12 L-3.5 0 Z" />
          <path d="M-12 0 L0 -3.5 L12 0 L0 3.5 Z" />
          <text y="-19">N</text>
        </g>
      </svg>
      ${markersForCopy(copyIndex)}
      </div>
    `;
    this.worldMap.innerHTML = [0, 1, 2].map(copyHtml).join('');

    this.applyMapZoom();
    this.renderStageDetail({ levels, progress, bests });
    if (this.activeView === 'stages') this.animateRoutePlane(this.selectedLevelId);
  }

  renderStageDetail({ levels, progress, bests }) {
    const level = levels.find((item) => item.id === this.selectedLevelId) || levels[0];
    const state = this.getStageState(level, progress, bests);
    const medal = state.best > 0 ? getMedalInfo(state.best, state.targetKm) : null;
    const metaParts = [
      `📏 ${formatDistance(state.targetKm)}`,
      `⏱️ ${t('stageDuration', { seconds: Math.round(level.durationSec || 0) })}`
    ];
    if (medal) metaParts.push(`${medal.icon} ${Math.round(state.progressRatio * 100)}%`);
    if (!state.unlocked && level.id > 1) {
      metaParts.push(t('stageRequirement', { level: level.id - 1 }));
    }
    const statusHtml = state.completed
      ? `<span class="stage-status completed">${t('stageCompleted')}</span>`
      : !state.unlocked
        ? `<span class="stage-status locked">${t('stageLocked')}</span>`
        : '';

    this.stageDetail.innerHTML = `
      <div class="stage-detail-main">
        <button type="button" class="stage-nav-btn" data-stage-action="prev" aria-label="${t('previousStage')}">‹</button>
        <div class="stage-detail-copy">
          <div class="stage-detail-kicker">
            <span>${t('levelBadge', { level: level.id, name: '' }).replace(/·\s*$/, '').trim()}</span>
            ${statusHtml}
          </div>
          <div class="stage-detail-route">${t(level.nameKey)}</div>
          <div class="stage-detail-meta">${metaParts.join(' · ')}</div>
          ${state.best > 0 ? `
          <div class="stage-progress-track" aria-hidden="true">
            <div class="stage-progress-fill" style="width:${Math.round(state.progressRatio * 100)}%"></div>
          </div>` : ''}
        </div>
        <button type="button" class="stage-nav-btn" data-stage-action="next" aria-label="${t('nextStage')}">›</button>
      </div>
      <button type="button" class="btn-primary stage-takeoff-btn" data-stage-action="start" ${state.unlocked ? '' : 'disabled'}>
        ${state.unlocked ? `▶ ${t('takeOff')}` : `🔒 ${t('stageLocked')}`}
      </button>
    `;
  }

  showMenu({ levels, progress, bests, coins, hangar }, view = this.activeView) {
    this.lastMenuData = { levels, progress, bests, coins, hangar };
    this.menuCoins.textContent = coins;

    if (hangar && (!this.previewPlaneId || !PLANES.some((p) => p.id === this.previewPlaneId))) {
      this.previewPlaneId = hangar.selectedPlane;
    }
    if (!this.selectedLevelId) {
      this.selectedLevelId = firstUnbeatenLevelId(levels, progress, bests, UNLOCK_ALL_LEVELS);
    }

    this.renderStageMap({ levels, progress, bests });

    if (hangar) {
      this.renderHangar({ hangar, coins });
    }

    this.menuScreen.classList.remove('hidden');
    this.setView(view, { notify: false });
    this.hideHud();
  }

  hideMenu() {
    this.menuScreen.classList.add('hidden');
    this.closeLeaderboard();
    this.closeSettings();
  }

  // Tras resetear el progreso: la próxima vez que se abra el mapa
  // debe salir el nivel 1 seleccionado y el Aero Classic en el hangar.
  resetMenuSelection() {
    this.selectedLevelId = null;
    this.previewPlaneId = PLANES[0].id;
  }

  isLeaderboardOpen() {
    return Boolean(
      this.leaderboardScreen && !this.leaderboardScreen.classList.contains('hidden')
    );
  }

  openLeaderboard() {
    const { levels = [], bests = {} } = this.lastMenuData || {};
    const score = campaignScore(bests, levels);
    const percent = Math.round(score.percent);

    if (this.leaderboardKmEl) this.leaderboardKmEl.textContent = formatKm(score.km);
    if (this.leaderboardPercentEl) this.leaderboardPercentEl.textContent = `${percent}%`;
    if (this.leaderboardFillEl) {
      this.leaderboardFillEl.style.width = `${Math.min(100, Math.max(0, score.percent))}%`;
    }
    if (this.leaderboardTotalEl) {
      this.leaderboardTotalEl.textContent = t('leaderboardOfTotal', {
        total: formatKm(score.totalKm)
      });
    }

    this.leaderboardScreen?.classList.remove('hidden');
  }

  closeLeaderboard() {
    this.leaderboardScreen?.classList.add('hidden');
  }

  isSettingsOpen() {
    return Boolean(
      this.settingsScreen && !this.settingsScreen.classList.contains('hidden')
    );
  }

  openSettings() {
    this.showResetConfirm(false);
    this.settingsScreen?.classList.remove('hidden');
  }

  closeSettings() {
    this.settingsScreen?.classList.add('hidden');
    this.showResetConfirm(false);
  }

  // Cierra el modal abierto (ajustes o clasificación), si lo hay.
  // Lo usa el botón atrás de Android.
  closeTopModal() {
    if (this.isSettingsOpen()) {
      this.closeSettings();
      return true;
    }
    if (this.isLeaderboardOpen()) {
      this.closeLeaderboard();
      return true;
    }
    return false;
  }

  showResetConfirm(show) {
    this.settingsMain?.classList.toggle('hidden-panel', show);
    this.settingsResetConfirm?.classList.toggle('hidden-panel', !show);
  }

  setSoundSettings({ musicEnabled, sfxEnabled }) {
    const apply = (toggle, stateEl, enabled) => {
      toggle?.setAttribute('aria-pressed', String(Boolean(enabled)));
      if (stateEl) stateEl.textContent = t(enabled ? 'settingsOn' : 'settingsOff');
    };
    apply(this.toggleMusic, this.toggleMusicState, musicEnabled);
    apply(this.toggleSfx, this.toggleSfxState, sfxEnabled);
  }

  showPause() {
    this.pauseScreen.classList.remove('hidden');
  }

  hidePause() {
    this.pauseScreen.classList.add('hidden');
  }

  prepareGameOver({ level, distance, best, coins, medal }) {
    this.goLevelEl.textContent = t('levelBadge', {
      level: level.id,
      name: t(level.nameKey)
    });
    this.goDistanceEl.textContent = formatDistance(distance);
    this.goBestEl.textContent = formatDistance(best);
    this.goCoinsEl.innerHTML = `<span class="coin-icon coin-icon-lg" aria-hidden="true"></span>+${coins}`;
    this.goMedalIconEl.textContent = medal.icon;
    this.goMedalTextEl.textContent = medal.text;

    if (this.gameOverTimeout) clearTimeout(this.gameOverTimeout);
    this.gameOverTimeout = setTimeout(() => {
      this.gameoverScreen.classList.remove('hidden');
    }, 420);
  }

  hideGameOver() {
    if (this.gameOverTimeout) clearTimeout(this.gameOverTimeout);
    this.gameoverScreen.classList.add('hidden');
  }

  prepareLevelComplete({ level, distance, best, coins, medal, hasNext }) {
    this.completeBadgeEl.textContent = t('completeBadge', { level: level.id });
    this.completeTitleEl.textContent = t(hasNext ? 'completeTitle' : 'allCompleteTitle');
    this.completeSubtitleEl.textContent = t(
      hasNext ? 'completeSubtitle' : 'allCompleteSubtitle'
    );
    this.completeDistanceEl.textContent = formatDistance(distance);
    this.completeBestEl.textContent = formatDistance(best);
    this.completeCoinsEl.innerHTML = `<span class="coin-icon coin-icon-lg" aria-hidden="true"></span>+${coins}`;
    this.completeMedalIconEl.textContent = medal.icon;
    this.completeMedalTextEl.textContent = medal.text;
    this.btnNextLevel.style.display = hasNext ? '' : 'none';

    if (this.completeTimeout) clearTimeout(this.completeTimeout);
    this.completeTimeout = setTimeout(() => {
      this.completeScreen.classList.remove('hidden');
    }, 600);
  }

  hideComplete() {
    if (this.completeTimeout) clearTimeout(this.completeTimeout);
    this.completeScreen.classList.add('hidden');
  }

  setSoundMuted(muted) {
    for (const icons of this.soundIcons) {
      icons.on?.classList.toggle('hidden-icon', muted);
      icons.off?.classList.toggle('hidden-icon', !muted);
    }
  }
}
