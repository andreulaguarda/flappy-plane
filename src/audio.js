import {
  STORAGE_MUSIC_KEY,
  STORAGE_MUTE_KEY,
  STORAGE_SFX_KEY
} from './config.js';
import {
  themeForLevel,
  melodyNoteAt,
  bassNoteAt,
  arpNoteAt,
  chordFreqsAt,
  percussionAt,
  degreeFreq,
  stepDuration,
  STEPS_PER_LOOP
} from './music.js';

// Preferencias de sonido: música y efectos por separado. Si aún no
// existen (versiones anteriores con un solo mute global), ambos heredan
// el estado de ese mute para no cambiar lo que el jugador ya tenía.
export function loadSoundSettings(storage = globalThis.localStorage) {
  const read = (key) => {
    try {
      return storage?.getItem(key) ?? null;
    } catch {
      return null;
    }
  };
  const legacyMuted = read(STORAGE_MUTE_KEY) === 'true';
  const parse = (raw) => (raw === null ? !legacyMuted : raw !== 'false');
  return {
    musicEnabled: parse(read(STORAGE_MUSIC_KEY)),
    sfxEnabled: parse(read(STORAGE_SFX_KEY))
  };
}

// Todo el sonido del juego es sintetizado con WebAudio, sin archivos:
// efectos (aleteo, moneda, choque, escudo, compra...), motor de hélice
// en bucle durante el vuelo y música temática por zona (ver music.js).
export class SoundSystem {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.musicGain = null;
    this.sfxGain = null;
    const settings = loadSoundSettings();
    this.musicEnabled = settings.musicEnabled;
    this.sfxEnabled = settings.sfxEnabled;

    // Estado deseado: se aplica en cuanto el contexto exista (el audio
    // solo puede arrancar tras un gesto del usuario).
    this.musicLevelId = null; // nivel cuyo tema debe sonar, o null
    this.musicTimer = null;
    this.musicStep = 0;
    this.musicNextTime = 0;
    this.musicDucked = false;
    this.musicRegion = null; // región que está sonando (para reiniciar frase)
    this.reverbSend = null;
    this.delaySend = null;
    this.delayNode = null;

    this.engineWanted = false;
    this.engineNodes = null;

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (!this.ctx) return;
        if (document.hidden) {
          this.ctx.suspend?.();
        } else if (this.musicEnabled || this.sfxEnabled) {
          this.ctx.resume?.();
        }
      });
    }
  }

  // Silencio total: ni música ni efectos. Es lo que muestra el botón
  // de altavoz del menú, que actúa como mute general de ambos.
  get muted() {
    return !this.musicEnabled && !this.sfxEnabled;
  }

  getSettings() {
    return {
      musicEnabled: this.musicEnabled,
      sfxEnabled: this.sfxEnabled
    };
  }

  persistSettings() {
    try {
      localStorage.setItem(STORAGE_MUSIC_KEY, String(this.musicEnabled));
      localStorage.setItem(STORAGE_SFX_KEY, String(this.sfxEnabled));
      localStorage.setItem(STORAGE_MUTE_KEY, String(this.muted));
    } catch {
      // Sin almacenamiento: las preferencias viven solo en esta sesión.
    }
  }

  setMusicEnabled(enabled) {
    this.musicEnabled = Boolean(enabled);
    this.persistSettings();
    if (!this.musicEnabled) {
      this.stopScheduler();
    } else {
      this.init();
      this.applyDesiredState();
    }
    return this.musicEnabled;
  }

  setSfxEnabled(enabled) {
    this.sfxEnabled = Boolean(enabled);
    this.persistSettings();
    if (!this.sfxEnabled) {
      this.stopEngineNodes();
    } else {
      this.init();
      this.applyDesiredState();
    }
    return this.sfxEnabled;
  }

  init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
        // Compresor suave en la salida: música + motor + efectos sin
        // picos que clipen en el altavoz del móvil.
        const compressor = this.ctx.createDynamicsCompressor();
        compressor.threshold.value = -18;
        compressor.knee.value = 24;
        compressor.ratio.value = 4;
        compressor.attack.value = 0.004;
        compressor.release.value = 0.18;
        compressor.connect(this.ctx.destination);
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.95;
        this.master.connect(compressor);
        this.musicGain = this.ctx.createGain();
        this.musicGain.gain.value = this.musicDucked ? 0.3 : 0.9;
        this.musicGain.connect(this.master);
        this.sfxGain = this.ctx.createGain();
        this.sfxGain.gain.value = 1;
        this.sfxGain.connect(this.master);
        this.buildMusicSpace();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended' && !document.hidden) {
      this.ctx.resume();
    }
    this.applyDesiredState();
    return Boolean(this.ctx);
  }

  // Llamar tras el primer gesto: arranca música/motor si tocaban.
  unlock() {
    if (this.muted) return;
    this.init();
  }

  applyDesiredState() {
    if (!this.ctx) return;
    if (this.musicEnabled && this.musicLevelId !== null && !this.musicTimer) {
      this.startScheduler();
    }
    if (this.sfxEnabled && this.engineWanted && !this.engineNodes) {
      this.startEngineNodes();
    }
  }

  // Botón de altavoz del menú: mute general. Si algo suena, apaga
  // música y efectos; si todo está apagado, enciende ambos.
  toggleMute() {
    const turnOn = this.muted;
    this.musicEnabled = turnOn;
    this.sfxEnabled = turnOn;
    this.persistSettings();
    if (this.muted) {
      this.stopScheduler();
      this.stopEngineNodes();
    } else {
      this.init();
      this.applyDesiredState();
      this.playClick();
    }
    return this.muted;
  }

  // ---------- Música temática por zona ----------

  // Pide que suene el tema del nivel indicado (menú o partida).
  playMusicForLevel(levelId) {
    this.musicLevelId = levelId;
    if (this.musicEnabled && this.ctx) {
      this.init();
      if (!this.musicTimer) this.startScheduler();
    }
  }

  stopMusic() {
    this.musicLevelId = null;
    this.stopScheduler();
  }

  // Atenúa la música bajo modales (choque, nivel completado, pausa).
  duckMusic(ducked) {
    this.musicDucked = Boolean(ducked);
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(
        this.musicDucked ? 0.3 : 0.9,
        this.ctx.currentTime,
        0.15
      );
    }
  }

  // Espacio para la música: reverb corta generada (ruido con caída
  // exponencial) y delay con realimentación sincronizado al tempo.
  // Sin esto todo sonaba seco y de juguete, pegado al altavoz.
  buildMusicSpace() {
    const ctx = this.ctx;
    const convolver = ctx.createConvolver();
    const seconds = 1.6;
    const impulse = ctx.createBuffer(2, ctx.sampleRate * seconds, ctx.sampleRate);
    for (let channel = 0; channel < 2; channel++) {
      const data = impulse.getChannelData(channel);
      for (let i = 0; i < data.length; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / data.length, 2.6);
      }
    }
    convolver.buffer = impulse;
    const reverbGain = ctx.createGain();
    reverbGain.gain.value = 0.5;
    convolver.connect(reverbGain);
    reverbGain.connect(this.musicGain);
    this.reverbSend = ctx.createGain();
    this.reverbSend.gain.value = 1;
    this.reverbSend.connect(convolver);

    this.delayNode = ctx.createDelay(1);
    this.delayNode.delayTime.value = 0.32;
    const feedback = ctx.createGain();
    feedback.gain.value = 0.32;
    const delayFilter = ctx.createBiquadFilter();
    delayFilter.type = 'lowpass';
    delayFilter.frequency.value = 2200;
    const delayGain = ctx.createGain();
    delayGain.gain.value = 0.35;
    this.delayNode.connect(delayFilter);
    delayFilter.connect(feedback);
    feedback.connect(this.delayNode);
    delayFilter.connect(delayGain);
    delayGain.connect(this.musicGain);
    this.delaySend = ctx.createGain();
    this.delaySend.gain.value = 1;
    this.delaySend.connect(this.delayNode);
  }

  startScheduler() {
    if (!this.ctx || this.musicTimer) return;
    this.musicStep = 0;
    this.musicRegion = null;
    this.musicNextTime = this.ctx.currentTime + 0.08;
    const tick = () => {
      if (!this.ctx || this.musicLevelId === null) return;
      const theme = themeForLevel(this.musicLevelId);
      // Al cambiar de zona, la frase nueva empieza desde el principio.
      if (theme.region !== this.musicRegion) {
        this.musicRegion = theme.region;
        this.musicStep = 0;
        this.musicNextTime = Math.max(this.musicNextTime, this.ctx.currentTime + 0.05);
        if (this.delayNode) {
          // Delay de corchea con puntillo, al tempo del tema.
          this.delayNode.delayTime.setTargetAtTime(
            stepDuration(theme) * 1.5,
            this.ctx.currentTime,
            0.1
          );
        }
      }
      const stepDur = stepDuration(theme);
      while (this.musicNextTime < this.ctx.currentTime + 0.28) {
        this.scheduleStep(theme, this.musicStep, this.musicNextTime, stepDur);
        this.musicNextTime += stepDur;
        this.musicStep = (this.musicStep + 1) % STEPS_PER_LOOP;
      }
    };
    tick();
    this.musicTimer = setInterval(tick, 90);
  }

  stopScheduler() {
    if (this.musicTimer) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  scheduleStep(theme, step, time, stepDur) {
    const melody = melodyNoteAt(theme, step);
    if (melody) {
      this.musicTone({
        freq: melody.freq,
        instrument: theme.instrument,
        time,
        duration: stepDur * melody.durationSteps,
        volume: 0.085 * melody.velocity
      });
    }
    const bass = bassNoteAt(theme, step);
    if (bass) {
      this.bassTone({
        freq: bass.freq,
        time,
        duration: stepDur * bass.durationSteps,
        volume: 0.105 * bass.velocity
      });
    }
    // Colchón de acordes: tríada suave sostenida todo el compás.
    const chord = chordFreqsAt(theme, step);
    if (chord) {
      chord.forEach((freq) => {
        this.padTone({ freq, time, duration: stepDur * 8.4, volume: 0.02 });
      });
    }
    const arp = arpNoteAt(theme, step);
    if (arp) {
      this.musicTone({
        freq: arp.freq,
        instrument: 'pluck',
        time,
        duration: stepDur * arp.durationSteps,
        volume: 0.032 * arp.velocity
      });
    }
    for (const hit of percussionAt(theme, step)) {
      this.percussion(hit.type, time, hit.velocity);
    }
    // Bordón (drone) en India: tónica y quinta sostenidas por frase.
    if (theme.drone && step % 16 === 0) {
      [0, 4].forEach((degree) => {
        this.padTone({
          freq: degreeFreq(theme, degree, 0),
          time,
          duration: stepDur * 16.4,
          volume: 0.016
        });
      });
    }
  }

  // Voz melódica según el instrumento del tema: parciales, envolvente
  // y vibrato propios en vez de un oscilador crudo. Todo con un poco
  // de reverb y delay para que no suene seco.
  musicTone({ freq, instrument, time, duration, volume }) {
    if (!this.ctx) return;
    const voices = {
      // [tipo, ratio de frecuencia, nivel, desafinado en cents]
      flute:    { partials: [['sine', 1, 1, 0], ['triangle', 2, 0.28, 0]], attack: 0.045, vibrato: 0.005, lowpass: 3200, wet: 0.5 },
      whistle:  { partials: [['sine', 1, 1, 0], ['sine', 2, 0.18, 0]], attack: 0.03, vibrato: 0.007, lowpass: 4200, wet: 0.45 },
      accordion:{ gain: 0.85, partials: [['sawtooth', 1, 0.55, -7], ['sawtooth', 1, 0.55, 7], ['triangle', 2, 0.2, 0]], attack: 0.035, vibrato: 0.002, lowpass: 1900, wet: 0.3 },
      mandolin: { partials: [['triangle', 1, 0.9, -4], ['triangle', 1, 0.9, 4], ['sine', 3, 0.16, 0]], attack: 0.004, pluck: true, lowpass: 3800, wet: 0.35 },
      bouzouki: { partials: [['triangle', 1, 1, 0], ['sawtooth', 2, 0.14, 3]], attack: 0.004, pluck: true, lowpass: 3400, wet: 0.35 },
      oud:      { partials: [['triangle', 1, 1, 0], ['sine', 2, 0.32, 0], ['sine', 3, 0.1, 0]], attack: 0.006, pluck: true, lowpass: 2400, wet: 0.5 },
      sitar:    { partials: [['sawtooth', 1, 0.5, 0], ['sine', 2, 0.4, 0], ['sine', 3.01, 0.16, 0]], attack: 0.005, pluck: true, lowpass: 3000, wet: 0.6 },
      gamelan:  { partials: [['sine', 1, 1, 0], ['sine', 2.76, 0.32, 0], ['sine', 5.4, 0.08, 0]], attack: 0.003, pluck: true, lowpass: 5200, wet: 0.55 },
      koto:     { partials: [['triangle', 1, 1, 0], ['sine', 2, 0.3, 0]], attack: 0.004, pluck: true, lowpass: 3000, wet: 0.6 },
      ukulele:  { partials: [['triangle', 1, 1, 0], ['sine', 2, 0.24, 0]], attack: 0.004, pluck: true, lowpass: 3200, wet: 0.3 },
      banjo:    { partials: [['triangle', 1, 0.9, 0], ['sawtooth', 2, 0.12, 0]], attack: 0.003, pluck: true, lowpass: 4200, wet: 0.25 },
      clarinet: { gain: 0.62, partials: [['square', 1, 0.5, 0], ['sine', 1, 0.7, 0], ['sine', 3, 0.12, 0]], attack: 0.04, vibrato: 0.004, lowpass: 1500, wet: 0.4 },
      fiddle:   { gain: 0.85, partials: [['sawtooth', 1, 0.6, 0], ['triangle', 1, 0.5, 5]], attack: 0.05, vibrato: 0.006, lowpass: 2600, wet: 0.45 },
      pad:      { partials: [['triangle', 1, 0.8, -5], ['triangle', 1, 0.8, 5]], attack: 0.14, vibrato: 0.003, lowpass: 1800, wet: 0.7 },
      pluck:    { partials: [['sine', 1, 1, 0], ['triangle', 2, 0.2, 0]], attack: 0.004, pluck: true, lowpass: 3600, wet: 0.4 }
    };
    const voice = voices[instrument] || voices.flute;
    volume *= voice.gain ?? 1;
    const gain = this.ctx.createGain();
    const attack = Math.min(voice.attack, duration * 0.4);
    gain.gain.setValueAtTime(0, time);
    gain.gain.linearRampToValueAtTime(volume, time + attack);
    if (voice.pluck) {
      // Cuerda pulsada: caída exponencial desde el ataque.
      gain.gain.exponentialRampToValueAtTime(Math.max(0.001, volume * 0.12), time + duration * 0.7);
    } else {
      gain.gain.setValueAtTime(volume, time + Math.max(attack, duration - 0.09));
    }
    gain.gain.exponentialRampToValueAtTime(0.001, time + duration + 0.06);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = voice.lowpass;
    filter.connect(gain);
    gain.connect(this.musicGain);
    if (this.reverbSend) {
      const wet = this.ctx.createGain();
      wet.gain.value = voice.wet;
      gain.connect(wet);
      wet.connect(this.reverbSend);
      const echo = this.ctx.createGain();
      echo.gain.value = voice.wet * 0.55;
      gain.connect(echo);
      echo.connect(this.delaySend);
    }

    let vibratoGain = null;
    if (voice.vibrato && duration > 0.28) {
      const lfo = this.ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = 5.2;
      vibratoGain = this.ctx.createGain();
      vibratoGain.gain.setValueAtTime(0, time);
      vibratoGain.gain.linearRampToValueAtTime(freq * voice.vibrato, time + Math.min(0.45, duration * 0.7));
      lfo.connect(vibratoGain);
      lfo.start(time);
      lfo.stop(time + duration + 0.1);
    }

    for (const [type, ratio, level, detune] of voice.partials) {
      const osc = this.ctx.createOscillator();
      osc.type = type;
      osc.frequency.value = freq * ratio;
      osc.detune.value = detune;
      const partialGain = this.ctx.createGain();
      partialGain.gain.value = level;
      osc.connect(partialGain);
      partialGain.connect(filter);
      if (vibratoGain) vibratoGain.connect(osc.frequency);
      osc.start(time);
      osc.stop(time + duration + 0.12);
    }
  }

  // Bajo redondo: fundamental senoidal con un poco de armónico.
  bassTone({ freq, time, duration, volume }) {
    if (!this.ctx) return;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0, time);
    gain.gain.linearRampToValueAtTime(volume, time + 0.018);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.001, volume * 0.35), time + duration * 0.75);
    gain.gain.exponentialRampToValueAtTime(0.001, time + duration + 0.05);
    gain.connect(this.musicGain);
    [['sine', 1, 1], ['triangle', 2, 0.22]].forEach(([type, ratio, level]) => {
      const osc = this.ctx.createOscillator();
      osc.type = type;
      osc.frequency.value = freq * ratio;
      const partialGain = this.ctx.createGain();
      partialGain.gain.value = level;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 650;
      osc.connect(partialGain);
      partialGain.connect(filter);
      filter.connect(gain);
      osc.start(time);
      osc.stop(time + duration + 0.1);
    });
  }

  // Nota de colchón: dos triángulos desafinados, ataque lento.
  padTone({ freq, time, duration, volume }) {
    if (!this.ctx) return;
    const gain = this.ctx.createGain();
    const attack = Math.min(0.5, duration * 0.3);
    gain.gain.setValueAtTime(0, time);
    gain.gain.linearRampToValueAtTime(volume, time + attack);
    gain.gain.setValueAtTime(volume, time + Math.max(attack, duration - 0.45));
    gain.gain.linearRampToValueAtTime(0, time + duration + 0.1);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 1400;
    filter.connect(gain);
    gain.connect(this.musicGain);
    if (this.reverbSend) {
      const wet = this.ctx.createGain();
      wet.gain.value = 0.8;
      gain.connect(wet);
      wet.connect(this.reverbSend);
    }
    [-6, 6].forEach((detune) => {
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      osc.detune.value = detune;
      osc.connect(filter);
      osc.start(time);
      osc.stop(time + duration + 0.15);
    });
  }

  // Percusión suave sintetizada, muy por debajo de la melodía.
  percussion(type, time, velocity) {
    if (!this.ctx) return;
    if (type === 'kick') {
      this.tone({
        freq: 118, slideTo: 52, type: 'sine',
        time, duration: 0.16, volume: 0.09 * velocity,
        destination: this.musicGain
      });
    } else if (type === 'clap') {
      this.noise({
        time, duration: 0.09, volume: 0.04 * velocity,
        filterType: 'bandpass', from: 1700, to: 1400,
        destination: this.musicGain
      });
    } else {
      this.noise({
        time, duration: 0.045, volume: 0.028 * velocity,
        filterType: 'highpass', from: 7200, to: 9000,
        destination: this.musicGain
      });
    }
  }

  // ---------- Motor / hélice ----------

  startEngine() {
    this.engineWanted = true;
    if (this.sfxEnabled && this.ctx) {
      this.init();
      if (!this.engineNodes) this.startEngineNodes();
    }
  }

  stopEngine() {
    this.engineWanted = false;
    this.stopEngineNodes();
  }

  startEngineNodes() {
    if (!this.ctx || this.engineNodes) return;
    const now = this.ctx.currentTime;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.05, now + 0.6);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 340;
    filter.Q.value = 2;

    // Dos sierras desafinadas = zumbido de motor de hélice.
    const oscA = this.ctx.createOscillator();
    oscA.type = 'sawtooth';
    oscA.frequency.value = 58;
    const oscB = this.ctx.createOscillator();
    oscB.type = 'sawtooth';
    oscB.frequency.value = 87.5;

    // Trémolo rápido: el golpeteo de las palas de la hélice.
    const lfo = this.ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 13;
    const lfoGain = this.ctx.createGain();
    lfoGain.gain.value = 0.018;
    lfo.connect(lfoGain);
    lfoGain.connect(gain.gain);

    oscA.connect(filter);
    oscB.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain || this.master);
    oscA.start(now);
    oscB.start(now);
    lfo.start(now);

    this.engineNodes = { gain, filter, oscA, oscB, lfo };
  }

  stopEngineNodes() {
    if (!this.ctx || !this.engineNodes) return;
    const { gain, oscA, oscB, lfo } = this.engineNodes;
    const now = this.ctx.currentTime;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setTargetAtTime(0, now, 0.12);
    const stopAt = now + 0.5;
    oscA.stop(stopAt);
    oscB.stop(stopAt);
    lfo.stop(stopAt);
    this.engineNodes = null;
  }

  // ---------- Utilidades ----------

  tone({ freq, type = 'sine', time, duration, volume, destination, lowpass, slideTo }) {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, time);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(slideTo, time + duration);
    }
    gain.gain.setValueAtTime(0, time);
    gain.gain.linearRampToValueAtTime(volume, time + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, time + duration);

    let node = osc;
    if (lowpass) {
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = lowpass;
      osc.connect(filter);
      node = filter;
    }
    node.connect(gain);
    gain.connect(destination || this.sfxGain || this.master);
    osc.start(time);
    osc.stop(time + duration + 0.05);
  }

  noise({ time, duration, volume, filterType = 'lowpass', from, to, destination }) {
    if (!this.ctx) return;
    const bufferSize = Math.ceil(this.ctx.sampleRate * duration);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (this.ctx.sampleRate * duration * 0.4));
    }
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(from, time);
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, to), time + duration);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(destination || this.sfxGain || this.master);
    source.start(time);
  }

  ready() {
    if (!this.sfxEnabled) return false;
    this.init();
    return Boolean(this.ctx);
  }

  // ---------- Efectos ----------

  playFlap() {
    if (!this.ready()) return;
    const now = this.ctx.currentTime;
    this.tone({
      freq: 220, slideTo: 520, type: 'triangle',
      time: now, duration: 0.12, volume: 0.16
    });
    // Soplo de aire del aleteo
    this.noise({ time: now, duration: 0.1, volume: 0.05, filterType: 'bandpass', from: 700, to: 1600 });
  }

  playCoin() {
    if (!this.ready()) return;
    const now = this.ctx.currentTime;
    [1046.5, 1318.51, 1567.98].forEach((freq, idx) => {
      this.tone({
        freq, type: 'sine',
        time: now + idx * 0.045, duration: 0.17, volume: 0.065
      });
    });
  }

  playPhaseUp() {
    if (!this.ready()) return;
    const now = this.ctx.currentTime;
    [440, 554.37, 659.25, 880].forEach((freq, i) => {
      this.tone({
        freq, type: 'triangle',
        time: now + i * 0.08, duration: 0.29, volume: 0.16
      });
    });
  }

  playCrash() {
    if (!this.ready()) return;
    const now = this.ctx.currentTime;
    this.noise({ time: now, duration: 0.35, volume: 0.3, from: 900, to: 120 });
    this.tone({
      freq: 170, slideTo: 42, type: 'sawtooth',
      time: now, duration: 0.39, volume: 0.2, lowpass: 800
    });
  }

  playClick() {
    if (!this.ready()) return;
    const now = this.ctx.currentTime;
    this.tone({ freq: 620, type: 'sine', time: now, duration: 0.05, volume: 0.09 });
  }

  // Despegue: el motor sube de vueltas y el aire empieza a sonar.
  playTakeoff() {
    if (!this.ready()) return;
    const now = this.ctx.currentTime;
    this.tone({
      freq: 90, slideTo: 240, type: 'sawtooth',
      time: now, duration: 0.9, volume: 0.07, lowpass: 600
    });
    this.noise({ time: now + 0.15, duration: 0.8, volume: 0.045, filterType: 'bandpass', from: 400, to: 1400 });
  }

  // Escudo activándose: brillo cristalino ascendente.
  playShield() {
    if (!this.ready()) return;
    const now = this.ctx.currentTime;
    [880, 1174.66, 1567.98, 2093].forEach((freq, i) => {
      this.tone({
        freq, type: 'sine',
        time: now + i * 0.06, duration: 0.32, volume: 0.11
      });
    });
    this.noise({ time: now, duration: 0.25, volume: 0.06, filterType: 'highpass', from: 2400, to: 4200 });
  }

  // Columna rota por el escudo: estallido brillante de escombros con el
  // brillo cristalino del escudo. Nada del golpe sordo grave del choque:
  // ni ruido de baja frecuencia ni tono descendente.
  playShieldBreak() {
    if (!this.ready()) return;
    const now = this.ctx.currentTime;
    this.noise({ time: now, duration: 0.28, volume: 0.16, filterType: 'highpass', from: 1800, to: 3600 });
    this.noise({ time: now + 0.04, duration: 0.22, volume: 0.1, filterType: 'bandpass', from: 2400, to: 3800 });
    [1567.98, 2093, 2637, 3135.96].forEach((freq, i) => {
      this.tone({
        freq, type: 'sine',
        time: now + i * 0.05, duration: 0.3, volume: 0.09
      });
    });
  }

  // Comprar un avión: cascada de monedas y acorde de celebración.
  playBuy() {
    if (!this.ready()) return;
    const now = this.ctx.currentTime;
    [1318.51, 1567.98, 2093, 2637].forEach((freq, i) => {
      this.tone({
        freq, type: 'sine',
        time: now + i * 0.07, duration: 0.22, volume: 0.12
      });
    });
    [523.25, 659.25, 783.99].forEach((freq) => {
      this.tone({
        freq, type: 'triangle',
        time: now + 0.3, duration: 0.5, volume: 0.1
      });
    });
  }

  // Seleccionar un avión ya tuyo: dos notas amables.
  playSelect() {
    if (!this.ready()) return;
    const now = this.ctx.currentTime;
    this.tone({ freq: 659.25, type: 'triangle', time: now, duration: 0.16, volume: 0.13 });
    this.tone({ freq: 987.77, type: 'triangle', time: now + 0.09, duration: 0.24, volume: 0.13 });
  }

  // Fanfarria de nivel completado, distinta del arpegio de fase.
  playLevelComplete() {
    if (!this.ready()) return;
    const now = this.ctx.currentTime;
    const melody = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5];
    melody.forEach((freq, i) => {
      this.tone({
        freq, type: 'triangle',
        time: now + i * 0.13, duration: 0.34, volume: 0.15
      });
      this.tone({
        freq: freq / 2, type: 'sine',
        time: now + i * 0.13, duration: 0.34, volume: 0.08
      });
    });
    [523.25, 659.25, 783.99, 1046.5].forEach((freq) => {
      this.tone({
        freq, type: 'triangle',
        time: now + melody.length * 0.13, duration: 0.9, volume: 0.09
      });
    });
  }
}

export const sound = new SoundSystem();
