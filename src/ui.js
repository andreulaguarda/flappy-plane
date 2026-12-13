import { t } from './strings.js';
import { formatDistance, levelDistanceKm } from './distance.js';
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
    this.menuSubheader = document.getElementById('menu-subheader');
    this.menuViewTitle = document.getElementById('menu-view-title');
    this.menuViewSubtitle = document.getElementById('menu-view-subtitle');
    this.btnMenuBack = document.getElementById('btn-menu-back');
    this.stagePanel = document.getElementById('stage-panel');
    this.worldMapViewport = document.getElementById('world-map-viewport');
    this.worldMap = document.getElementById('world-map');
    this.stageDetail = document.getElementById('stage-detail');
    this.hangarPanel = document.getElementById('hangar-panel');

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
    this.btnPause.addEventListener('click', wrap(handlers.onPauseToggle));
    this.btnSound.addEventListener('click', wrap(handlers.onSoundToggle));

    this.mainMenu?.addEventListener('click', (event) => {
      const button = event.target.closest('[data-menu-view]');
      if (!button) return;
      event.stopPropagation();
      this.setView(button.dataset.menuView);
    });

    this.btnMenuBack?.addEventListener('click', (event) => {
      event.stopPropagation();
      this.setView('home');
    });

    window.addEventListener('keydown', (event) => {
      if (this.menuScreen?.classList.contains('hidden')) return;
      if (event.key === 'Escape' && this.activeView !== 'home') {
        this.setView('home');
      } else if (this.activeView === 'stages' && event.key === 'ArrowLeft') {
        this.selectStage((this.selectedLevelId || 1) - 1);
      } else if (this.activeView === 'stages' && event.key === 'ArrowRight') {
        this.selectStage((this.selectedLevelId || 1) + 1);
      }
    });

    this.stagePanel?.addEventListener('click', (event) => {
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
        this.selectStage(Number(marker.dataset.level));
      }
    });

    this.bindWorldMapDrag();

    this.stagePanel?.querySelector('.world-map-controls')?.addEventListener('click', (event) => {
      const button = event.target.closest('[data-map-zoom]');
      if (!button) return;
      event.stopPropagation();
      if (button.dataset.mapZoom === 'reset') {
        this.scrollSelectedStageIntoView(true);
      } else {
        this.setMapZoom(this.mapZoomIndex + (button.dataset.mapZoom === 'in' ? 1 : -1));
      }
    });

    this.hangarPanel?.addEventListener('click', (event) => {
      const navBtn = event.target.closest('[data-hangar-nav]');
      if (navBtn) {
        const dir = navBtn.dataset.hangarNav === 'next' ? 1 : -1;
        this.stepPreviewPlane(dir);
        return;
      }

      const actionBtn = event.target.closest('[data-plane-action]');
      if (actionBtn && !actionBtn.disabled) {
        handlers.onEquipOrBuyPlane?.(actionBtn.dataset.planeAction);
      }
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
    this.menuCard?.classList.toggle('hangar-active', isHangar);
    this.menuCard?.classList.toggle('menu-home-active', isHome);
    this.menuCard?.classList.toggle('stages-active', isStages);

    if (this.menuViewTitle) {
      this.menuViewTitle.textContent = t(isHangar ? 'hangarTitle' : 'stagesTitle');
    }
    if (this.menuViewSubtitle) {
      this.menuViewSubtitle.textContent = t(
        isHangar ? 'hangarSubtitle' : 'stagesSubtitle'
      );
    }

    if (!isHangar && this.lastMenuData?.hangar) {
      this.previewPlaneId = this.lastMenuData.hangar.selectedPlane;
    }
    if (isHangar && this.lastMenuData) {
      this.renderHangar(this.lastMenuData);
    }
    if (isStages) {
      requestAnimationFrame(() => this.scrollSelectedStageIntoView(false));
    }

    if (notify && previousView !== this.activeView) {
      this.handlers?.onMenuNavigate?.(this.activeView);
      if ((previousView === 'hangar') !== isHangar) {
        this.handlers?.onHangarViewChange?.(isHangar, this.previewPlaneId);
      }
    }
  }

  setBest(km) {
    this.hudBest.textContent = formatDistance(km);
  }

  setDistance(km) {
    this.scoreDisplay.textContent = formatDistance(km);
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

    let statusClass = '';
    let statusText = '';
    if (isEquipped) {
      statusClass = 'selected';
      statusText = t('statusSelected');
    } else if (isUnlocked) {
      statusClass = '';
      statusText = t('statusUnlocked');
    } else {
      statusClass = 'locked';
      statusText = t('statusLocked', { cost: plane.unlockCost });
    }

    let actionBtnHtml = '';
    if (isEquipped) {
      actionBtnHtml = `<button type="button" class="plane-action-btn equipped" disabled>${t('selectedPlaneBtn')}</button>`;
    } else if (isUnlocked) {
      actionBtnHtml = `<button type="button" class="plane-action-btn" data-plane-action="${plane.id}">${t('selectPlaneBtn')}</button>`;
    } else {
      const canAfford = coins >= plane.unlockCost;
      actionBtnHtml = `<button type="button" class="plane-action-btn" data-plane-action="${plane.id}" ${canAfford ? '' : 'disabled'}>${t('buyPlaneBtn', { cost: plane.unlockCost })}</button>`;
    }

    // Barras visuales de los 4 atributos fijos del avión
    const sizeMeters = Math.round(15 * Math.pow(stats.sizeMultiplier, 4));
    const sizePct = Math.round(((1.05 - stats.sizeMultiplier) / 0.32) * 100);
    const magnetPct = Math.round((stats.magnetRadius / 6.2) * 100);
    const multPct = Math.round((stats.coinMultiplier / 4) * 100);
    const shieldPct = Math.round((stats.shieldChance / 0.5) * 100);

    const attrs = [
      {
        label: t('statSize'),
        value: `${sizeMeters} mt`,
        pct: Math.min(100, Math.max(15, sizePct))
      },
      {
        label: t('statMagnet'),
        value: `${stats.magnetRadius.toFixed(1)} m`,
        pct: Math.min(100, Math.max(6, magnetPct))
      },
      {
        label: t('statMultiplier'),
        value: `${stats.coinMultiplier}x`,
        pct: Math.min(100, Math.max(20, multPct))
      },
      {
        label: t('statShield'),
        value: `${Math.round(stats.shieldChance * 100)}%`,
        pct: Math.min(100, Math.max(6, shieldPct))
      }
    ];

    const attrsHtml = attrs
      .map(
        (a) => `
        <div class="hangar-attr-card">
          <div class="hangar-attr-header">
            <span>${a.label}</span>
            <span class="hangar-attr-val">${a.value}</span>
          </div>
          <div class="hangar-attr-track">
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
          <span class="hangar-status-pill ${statusClass}">${statusText}</span>
        </div>
        <button type="button" class="hangar-arrow-btn prev" data-hangar-nav="prev" aria-label="${t('prevPlaneAria')}">◀</button>
        <button type="button" class="hangar-arrow-btn next" data-hangar-nav="next" aria-label="${t('nextPlaneAria')}">▶</button>
        <div class="hangar-stage-bottom">
          <div class="plane-detail-title">${t(plane.nameKey)}</div>
        </div>
      </div>

      <div class="plane-detail-card">
        <div class="plane-detail-desc">${t(plane.descKey)}</div>
        <div class="hangar-attrs-grid">${attrsHtml}</div>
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

  bindWorldMapDrag() {
    const viewport = this.worldMapViewport;
    if (!viewport) return;

    let drag = null;
    viewport.addEventListener('pointerdown', (event) => {
      if (event.pointerType === 'touch' || event.target.closest('button')) return;
      drag = {
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        scrollLeft: viewport.scrollLeft,
        scrollTop: viewport.scrollTop
      };
      viewport.classList.add('dragging');
      viewport.setPointerCapture?.(event.pointerId);
    });
    viewport.addEventListener('pointermove', (event) => {
      if (!drag || drag.pointerId !== event.pointerId) return;
      viewport.scrollLeft = drag.scrollLeft - (event.clientX - drag.startX);
      viewport.scrollTop = drag.scrollTop - (event.clientY - drag.startY);
    });
    const endDrag = (event) => {
      if (!drag || drag.pointerId !== event.pointerId) return;
      drag = null;
      viewport.classList.remove('dragging');
    };
    viewport.addEventListener('pointerup', endDrag);
    viewport.addEventListener('pointercancel', endDrag);
  }

  applyMapZoom() {
    if (!this.worldMap) return;
    const width = WORLD_MAP_ZOOM_WIDTHS[this.mapZoomIndex];
    this.worldMap.style.width = `${width}px`;
    this.worldMap.style.height = `${Math.round((width * WORLD_MAP_HEIGHT) / WORLD_MAP_WIDTH)}px`;
    this.stagePanel
      ?.querySelectorAll('[data-map-zoom]')
      .forEach((button) => {
        if (button.dataset.mapZoom === 'in') {
          button.disabled = this.mapZoomIndex >= WORLD_MAP_ZOOM_WIDTHS.length - 1;
        } else if (button.dataset.mapZoom === 'out') {
          button.disabled = this.mapZoomIndex <= 0;
        }
      });
  }

  setMapZoom(index) {
    const viewport = this.worldMapViewport;
    const nextIndex = Math.max(0, Math.min(WORLD_MAP_ZOOM_WIDTHS.length - 1, index));
    if (!viewport || nextIndex === this.mapZoomIndex) return;

    const centerRatioX =
      (viewport.scrollLeft + viewport.clientWidth / 2) / Math.max(1, this.worldMap.offsetWidth);
    const centerRatioY =
      (viewport.scrollTop + viewport.clientHeight / 2) / Math.max(1, this.worldMap.offsetHeight);
    this.mapZoomIndex = nextIndex;
    this.applyMapZoom();
    viewport.scrollTo({
      left: centerRatioX * this.worldMap.offsetWidth - viewport.clientWidth / 2,
      top: centerRatioY * this.worldMap.offsetHeight - viewport.clientHeight / 2,
      behavior: 'auto'
    });
    this.handlers?.onMenuNavigate?.('stages');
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
    const nextLevelId = Math.max(1, Math.min(maxLevel, levelId));
    const changed = nextLevelId !== this.selectedLevelId;
    this.selectedLevelId = nextLevelId;
    this.renderStageMap(this.lastMenuData);
    if (scroll) this.scrollSelectedStageIntoView(true);
    if (notify && changed) this.handlers?.onMenuNavigate?.('stages');
  }

  scrollSelectedStageIntoView(smooth = true) {
    const viewport = this.worldMapViewport;
    const point = getStageMapPoint(this.selectedLevelId || 1);
    if (!viewport || !point || !this.worldMap) return;

    const left =
      (point.x / WORLD_MAP_WIDTH) * this.worldMap.offsetWidth -
      viewport.clientWidth / 2;
    const top =
      (point.y / WORLD_MAP_HEIGHT) * this.worldMap.offsetHeight -
      viewport.clientHeight / 2;
    viewport.scrollTo({
      left: Math.max(0, left),
      top: Math.max(0, top),
      behavior: smooth ? 'smooth' : 'auto'
    });
  }

  renderStageMap({ levels, progress, bests }) {
    if (!this.worldMap || !this.stageDetail) return;
    if (!this.selectedLevelId) {
      this.selectedLevelId = Math.max(1, Math.min(levels.length, progress.unlocked || 1));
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

    const landmasses = WORLD_MAP_LANDMASSES.map(
      (land) => `<path class="world-map-land" d="${land.d}" fill="${land.fill}"><title>${land.name}</title></path>`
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
        path = `
          <path class="${className}" d="M ${previous.x} ${previous.y} Q 950 228 ${WORLD_MAP_WIDTH} 252" />
          <path class="${className}" d="M 0 258 Q 6 260 ${point.x} ${point.y}" />`;
      } else {
        const controlX = (previous.x + point.x) / 2;
        const controlY = Math.min(previous.y, point.y) - 18;
        path = `<path class="${className}" d="M ${previous.x} ${previous.y} Q ${controlX} ${controlY} ${point.x} ${point.y}" />`;
      }
      previous = point;
      return path;
    }).join('');

    const markers = levels.map((level) => {
      const point = getStageMapPoint(level.id);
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
      const symbol = state.completed ? '✓' : state.unlocked ? level.id : '🔒';
      return `
        <span class="stage-city-dot" style="left:${(point.x / WORLD_MAP_WIDTH) * 100}%;top:${(point.y / WORLD_MAP_HEIGHT) * 100}%;--marker-offset-x:${point.offsetX || 0}px;--marker-offset-y:${point.offsetY || 0}px"></span>
        <button
          type="button"
          class="${classes}"
          data-level="${level.id}"
          style="left:${(point.x / WORLD_MAP_WIDTH) * 100}%;top:${(point.y / WORLD_MAP_HEIGHT) * 100}%;--marker-offset-x:${point.offsetX || 0}px;--marker-offset-y:${point.offsetY || 0}px"
          aria-label="${t('levelBadge', { level: level.id, name: t(level.nameKey) })}"
          aria-pressed="${selected}"
        >
          <span class="stage-marker-number">${symbol}</span>
          <span class="stage-marker-label">${point.city}</span>
          ${selected ? '<span class="stage-marker-plane" aria-hidden="true">✈</span>' : ''}
        </button>`;
    }).join('');

    this.worldMap.innerHTML = `
      <svg class="world-map-svg" viewBox="0 0 ${WORLD_MAP_WIDTH} ${WORLD_MAP_HEIGHT}" role="img" aria-label="World route map">
        <defs>
          <linearGradient id="world-map-ocean" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#38bdf8" />
            <stop offset="55%" stop-color="#0284c7" />
            <stop offset="100%" stop-color="#075985" />
          </linearGradient>
        </defs>
        <rect width="${WORLD_MAP_WIDTH}" height="${WORLD_MAP_HEIGHT}" fill="url(#world-map-ocean)" />
        <g class="world-map-grid">${gridLines.join('')}</g>
        <g class="world-map-lands">${landmasses}</g>
        <g class="world-map-labels">${mapLabels}</g>
        <g class="world-map-route">${routeSegments}</g>
        <g class="world-map-compass" transform="translate(962 516)">
          <circle r="15" />
          <path d="M0 -12 L3.5 0 L0 12 L-3.5 0 Z" />
          <path d="M-12 0 L0 -3.5 L12 0 L0 3.5 Z" />
          <text y="-19">N</text>
        </g>
      </svg>
      ${markers}
    `;

    this.applyMapZoom();
    this.renderStageDetail({ levels, progress, bests });
  }

  renderStageDetail({ levels, progress, bests }) {
    const level = levels.find((item) => item.id === this.selectedLevelId) || levels[0];
    const state = this.getStageState(level, progress, bests);
    const status = state.completed
      ? t('stageCompleted')
      : state.unlocked
        ? t('stageAvailable')
        : t('stageLocked');
    const meta = state.unlocked
      ? t('levelBest', {
          distance: formatDistance(state.best),
          total: formatDistance(state.targetKm)
        })
      : t('locked', { total: formatDistance(state.targetKm) });

    this.stageDetail.innerHTML = `
      <div class="stage-detail-main">
        <button type="button" class="stage-nav-btn" data-stage-action="prev" aria-label="${t('previousStage')}" ${level.id <= 1 ? 'disabled' : ''}>‹</button>
        <div class="stage-detail-copy">
          <div class="stage-detail-kicker">
            <span>${t('levelBadge', { level: level.id, name: '' }).replace(/·\s*$/, '').trim()}</span>
            <span class="stage-status ${state.completed ? 'completed' : state.unlocked ? 'available' : 'locked'}">${status}</span>
          </div>
          <div class="stage-detail-route">${t(level.nameKey)}</div>
          <div class="stage-detail-meta">${meta}</div>
          <div class="stage-progress-track" aria-hidden="true">
            <div class="stage-progress-fill" style="width:${Math.round(state.progressRatio * 100)}%"></div>
          </div>
        </div>
        <button type="button" class="stage-nav-btn" data-stage-action="next" aria-label="${t('nextStage')}" ${level.id >= levels.length ? 'disabled' : ''}>›</button>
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
      this.selectedLevelId = Math.max(1, Math.min(levels.length, progress.unlocked || 1));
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
    this.goCoinsEl.textContent = `+${coins}`;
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
    this.completeCoinsEl.textContent = `+${coins}`;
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
