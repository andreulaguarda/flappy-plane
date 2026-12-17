const EN = {
  documentTitle: 'Flappy Plane - Around the World in 80 Days',

  bestLabel: 'BEST',
  soundToggle: 'Toggle sound',
  pauseToggle: 'Pause game',

  menuBadge: 'AROUND THE WORLD',
  menuTitle: 'FLAPPY PLANE',
  menuPlay: 'PLAY',
  menuHangar: 'HANGAR',
  menuLeaderboard: 'LEADERBOARD',
  menuSettings: 'SETTINGS',
  settingsBadge: 'PILOT LOUNGE',
  settingsTitle: 'SETTINGS',
  settingsMusic: 'MUSIC',
  settingsSfx: 'SOUND EFFECTS',
  settingsOn: 'ON',
  settingsOff: 'OFF',
  settingsReset: 'RESET PROGRESS',
  settingsResetTitle: 'RESET EVERYTHING?',
  settingsResetText: 'Levels, best distances, coins and planes will be erased and the game will start from zero. This cannot be undone.',
  settingsResetConfirm: 'YES, RESET',
  settingsResetCancel: 'CANCEL',
  settingsClose: 'CLOSE',
  leaderboardBadge: 'AROUND THE WORLD',
  leaderboardTitle: 'LEADERBOARD',
  leaderboardCampaignKm: 'CAMPAIGN KM',
  leaderboardWorldTour: 'WORLD TOUR',
  leaderboardOfTotal: 'of {total} km around the world',
  leaderboardComingSoon: 'Online leaderboard coming soon with the Android version!',
  leaderboardClose: 'CLOSE',
  menuBack: 'Back to main menu',
  stagesTitle: 'SELECT STAGE',
  takeOff: 'TAKE OFF',
  stageLocked: 'LOCKED',
  stageCompleted: 'COMPLETED ✓',
  stageAvailable: 'READY TO FLY',
  previousStage: 'Previous stage',
  nextStage: 'Next stage',
  hangarTitle: 'HANGAR',
  levelBest: 'BEST {distance} / {total}',
  locked: 'LOCKED · {total}',
  stageDuration: '{seconds} SEC',
  stageRequirement: 'COMPLETE STAGE {level} TO UNLOCK',
  worldTourProgress: '🌍 {completed}/{total} · {percent}%',
  difficultyEasy: 'EASY',
  difficultyNormal: 'NORMAL',
  difficultyHard: 'HARD',
  difficultyExpert: 'EXPERT',
  difficultyMaster: 'MASTER',

  plane1Name: 'AERO CLASSIC',
  plane1Desc: 'Classic biplane. Reliable, with no special bonuses.',
  plane2Name: 'HIGHWING CUB',
  plane2Desc: 'Light cabin monoplane, smaller hitbox, light magnet.',
  plane3Name: 'BARON VINTAGE',
  plane3Desc: 'Touring biplane, 2x coins and an emergency shield.',
  plane4Name: 'TUNDRA SCOUT',
  plane4Desc: 'Rugged bush plane, strong magnet and 28% shield.',
  plane5Name: 'LAGOON HOPPER',
  plane5Desc: 'Amphibious floatplane, 3x coins, high survivability.',
  plane6Name: 'COMET RACER',
  plane6Desc: 'Ultra-compact racer. Tiny hitbox, 4x coins, 50% shield.',

  statSize: 'AGILITY',
  statMagnet: 'MAGNET',
  statMultiplier: 'COINS',
  statShield: 'SHIELD',
  statNone: 'NONE',
  sizeLarge: 'LARGE',
  sizeMedium: 'MEDIUM',
  sizeSmall: 'SMALL',
  sizeTiny: 'TINY',
  agilityHint: 'Smaller plane = easier gaps',
  planePrice: 'PRICE · {cost} COINS',
  needMoreCoins: 'NEED {missing} MORE COINS',

  statusSelected: 'SELECTED ✓',
  statusUnlocked: 'UNLOCKED',
  statusLocked: 'LOCKED · {cost} COINS',

  selectPlaneBtn: 'SELECT PLANE',
  selectedPlaneBtn: 'SELECTED ✓',
  buyPlaneBtn: 'BUY · {cost} COINS',
  prevPlaneAria: 'Previous plane',
  nextPlaneAria: 'Next plane',

  shieldSubBanner: 'EMERGENCY SHIELD',
  shieldActivatedBanner: 'IMPACT DEFLECTED!',

  level1Name: 'LONDON → PARIS',
  level2Name: 'PARIS → ROME',
  level3Name: 'ROME → ATHENS',
  level4Name: 'ATHENS → CAIRO',
  level5Name: 'CAIRO → BAGHDAD',
  level6Name: 'BAGHDAD → BOMBAY',
  level7Name: 'BOMBAY → CALCUTTA',
  level8Name: 'CALCUTTA → BANGKOK',
  level9Name: 'BANGKOK → SINGAPORE',
  level10Name: 'SINGAPORE → MANILA',
  level11Name: 'MANILA → TOKYO',
  level12Name: 'TOKYO → MIDWAY ISLANDS',
  level13Name: 'MIDWAY → HONOLULU',
  level14Name: 'HONOLULU → SAN FRANCISCO',
  level15Name: 'SAN FRANCISCO → NEW YORK',
  level16Name: 'NEW YORK → NEWFOUNDLAND',
  level17Name: 'NEWFOUNDLAND → GREENLAND',
  level18Name: 'GREENLAND → REYKJAVIK',
  level19Name: 'REYKJAVIK → DUBLIN',
  level20Name: 'DUBLIN → LONDON',

  levelBannerSub: 'STAGE {level} · {distance}',
  levelBadge: 'STAGE {level} · {name}',
  finalApproach: 'FINAL APPROACH · {city}',

  pauseBadge: 'FLIGHT ON HOLD',
  pauseTitle: 'PAUSED',
  pauseSubtitle: 'Take a breath before returning to the skies.',
  resumeFlight: 'RESUME FLIGHT',
  restartLevel: 'RESTART STAGE',
  menu: 'MENU',

  gameOverTitle: 'CRASH LANDING!',
  distanceLabel: 'DISTANCE',
  coinsLabel: 'COINS',
  retry: 'RETRY',

  completeBadge: 'STAGE {level} COMPLETE',
  completeTitle: 'PERFECT LANDING!',
  completeSubtitle: 'A flawless flight from takeoff to touchdown.',
  allCompleteTitle: 'WORLD TOUR COMPLETE!',
  allCompleteSubtitle: 'You have circled the globe from London back to London!',
  nextLevel: 'NEXT STAGE',

  medalLegend: 'Rank: World Navigator',
  medalGold: 'Rank: Gold Commander',
  medalSilver: 'Rank: Silver Captain',
  medalBronze: 'Rank: Bronze Aviator',
  medalCadet: 'Rank: Flight Cadet'
};

export const STRINGS = { en: EN };

let currentLocale = 'en';

export function setLocale(locale) {
  currentLocale = STRINGS[locale] ? locale : 'en';
}

export function t(key, params = {}) {
  const dictionary = STRINGS[currentLocale] || EN;
  const template = dictionary[key] ?? key;
  return template.replace(/\{(\w+)\}/g, (match, name) => {
    return params[name] !== undefined ? String(params[name]) : match;
  });
}

export function applyStaticTranslations(root = document) {
  root.querySelectorAll('[data-i18n]').forEach((el) => {
    el.textContent = t(el.dataset.i18n);
  });
  root.querySelectorAll('[data-i18n-title]').forEach((el) => {
    const text = t(el.dataset.i18nTitle);
    el.title = text;
    el.setAttribute('aria-label', text);
  });
  if (root === document) {
    document.title = t('documentTitle');
  }
}
