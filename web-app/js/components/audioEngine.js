/**
 * Global Persistent Studio Audio Engine
 * Keeps audiobooks & archive audio alive seamlessly across route changes,
 * manages the Floating Mini Audio Player, Web Audio AnalyserNode (with graceful
 * synthetic fallback), Sleep Timer, Resume Position, and Media Session API.
 */
import { escapeHtml, formatTimecode, icon } from '../utils/format.js?v=20261221a';
import { libraryStore } from '../store/libraryStore.js?v=20261221a';
import { showToast } from './ui.js?v=20261221a';
import { trackEvent } from '../services/analytics.js?v=20261221a';


class GlobalAudioEngine {
  constructor() {
    this.audio = null;
    this.item = null;
    this.tracks = [];
    this.trackIndex = 0;
    const savedSpeed = Number(libraryStore.getState().settings.audioSpeed);
    this.speed = Number.isFinite(savedSpeed) && savedSpeed > 0
      ? Math.max(0.5, Math.min(2, savedSpeed)) : 1.0;
    this.sleepTimerId = null;   // 1s countdown interval while timer runs
    this.sleepEndAt = null;
    this.sleepMinutes = null;
    this.sleepEndOfTrack = false;
    this._sleepBaseVolume = null; // volume before fade-out, restored after
    this.visualizerEnabled = libraryStore.getState().settings.visualizerEnabled !== false;
    this.audioCtx = null;
    this.analyser = null;
    this.sourceNode = null;
    this.freqData = null;
    this.listeners = new Set();
    // True only while sound is actually coming out (set by the media
    // 'playing' event, cleared on pause/ended/waiting/stalled/seeking/
    // error). Drives the artwork rotation so it never spins while paused,
    // ended, or buffering — unlike !audio.paused, which stays true then.
    this.isActuallyPlaying = false;
    this.lastSavedSec = 0;
    this.navigateFn = null;
  }

  init(navigateFn) {
    // Idempotent: app.js lazy-loads this module on idle/interaction
    // and passes navigateFn then; the audio page may load it first
    // (loadItem self-inits below). Later calls only refresh the
    // navigate callback — listeners are attached exactly once.
    if (navigateFn) this.navigateFn = navigateFn;
    if (this._initialised) return;
    this.audio = document.getElementById('global-audio-el');
    if (!this.audio) return;
    this._initialised = true;
    this.audio.playbackRate = this.speed;

    this.audio.addEventListener('timeupdate', () => {
      if (!this.audio.paused && !this.audio.ended) {
        clearTimeout(this._stallTimer);
        if (!this.isActuallyPlaying) this.isActuallyPlaying = true;
      }
      this.syncMiniProgress();
      this._applySleepFade(); // end-of-track fade (timed fade runs on the 1s tick)
      const cur = Math.floor(this.audio.currentTime || 0);
      if (this.item && Math.abs(cur - this.lastSavedSec) >= 5) {
        this.lastSavedSec = cur;
        libraryStore.saveAudioResume(this.item.identifier, this.trackIndex, cur);
      }
      this.emit();
    });

    this.audio.addEventListener('play', () => {
      // Analytics: count a real play start once per item+track. This
      // single listener covers the audio page, mini player, chapter
      // clicks, auto-advance and media-session play; pause/resume of
      // the same track is deduped by key.
      if (this.item) {
        const playKey = `${this.item.identifier}:${this.trackIndex}`;
        if (playKey !== this._lastAudioPlayKey) {
          this._lastAudioPlayKey = playKey;
          try {
            trackEvent('audio_play', {
              item_id: this.item.identifier,
              item_type: this.item.mediatype || 'audio',
              player: 'engine', track: this.trackIndex + 1
            });
          } catch { /* analytics never blocks playback */ }
        }
      }
      this.isActuallyPlaying = true;
      this.ensureAnalyser();
      this.updateMediaSession();
      this.renderMiniPlayer();
      this.emit();
    });

    this.audio.addEventListener('playing', () => {
      clearTimeout(this._stallTimer);
      this.isActuallyPlaying = true;
      this.emit();
    });

    // Buffering/seeking: keep spinning briefly — archive.org streams fire
    // waiting/stalled often and 'playing' may not refire after a seek, which
    // froze the disc mid-playback. Only a long stall (>4s) stops the spin;
    // any timeupdate/playing clears the timer.
    ['waiting', 'stalled'].forEach((evt) => {
      this.audio.addEventListener(evt, () => {
        clearTimeout(this._stallTimer);
        this._stallTimer = setTimeout(() => {
          if (this.isActuallyPlaying) { this.isActuallyPlaying = false; this.emit(); }
        }, 4000);
      });
    });

    this.audio.addEventListener('pause', () => {
      this._restoreSleepVolume();
      this.isActuallyPlaying = false;
      this.updateMediaSession();
      this.renderMiniPlayer();
      this.emit();
    });

    this.audio.addEventListener('loadedmetadata', () => {
      this.syncMiniProgress();
      this.emit();
    });

    this.audio.addEventListener('ended', () => {
      this.isActuallyPlaying = false;
      if (this.sleepEndOfTrack) {
        this._clearSleepTimer();
        showToast('Sleep timer stopped at end of chapter');
        this.emit();
        return;
      }
      if (this.trackIndex < this.tracks.length - 1) {
        this.playTrack(this.trackIndex + 1, true);
      } else {
        this.emit();
      }
    });

    this.audio.addEventListener('error', () => {
      this.isActuallyPlaying = false;
      showToast('Unable to stream this audio format — try another track');
      this.emit();
    });
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  emit() {
    this.listeners.forEach((fn) => {
      try { fn(this.getSnapshot()); } catch {}
    });
  }

  getSnapshot() {
    const curTrack = this.tracks[this.trackIndex] || null;
    return {
      item: this.item,
      tracks: this.tracks,
      trackIndex: this.trackIndex,
      currentTrack: curTrack,
      isPlaying: Boolean(this.audio && !this.audio.paused),
      isActuallyPlaying: Boolean(this.isActuallyPlaying && this.audio && !this.audio.paused && !this.audio.ended),
      currentTime: this.audio?.currentTime || 0,
      duration: Number.isFinite(this.audio?.duration) ? this.audio.duration : (curTrack?.defaultFile?.durationSec || 0),
      speed: this.speed,
      visualizerEnabled: this.visualizerEnabled,
      sleepEndAt: this.sleepEndAt,
      sleepMinutes: this.sleepMinutes,
      sleepRemainingSec: this.sleepEndAt
        ? Math.max(0, Math.ceil((this.sleepEndAt - Date.now()) / 1000)) : null,
      sleepEndOfTrack: this.sleepEndOfTrack
    };
  }

  ensureAnalyser() {
    if (!this.audio || this.analyser) return;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      this.audioCtx = new Ctx();
      this.sourceNode = this.audioCtx.createMediaElementSource(this.audio);
      this.analyser = this.audioCtx.createAnalyser();
      this.analyser.fftSize = 64;
      this.sourceNode.connect(this.analyser);
      this.analyser.connect(this.audioCtx.destination);
      this.freqData = new Uint8Array(this.analyser.frequencyBinCount);
    } catch {
      this.analyser = null;
    }
  }

  sampleVisualizerLevels(barCount = 32) {
    const out = new Float32Array(barCount);
    if (!this.audio || this.audio.paused) return out;

    let hasRealSignal = false;
    if (this.analyser && this.freqData) {
      try {
        if (this.audioCtx?.state === 'suspended') this.audioCtx.resume();
        this.analyser.getByteFrequencyData(this.freqData);
        for (let i = 0; i < this.freqData.length; i++) {
          if (this.freqData[i] > 4) { hasRealSignal = true; break; }
        }
        if (hasRealSignal) {
          for (let i = 0; i < barCount; i++) {
            const idx = Math.floor((i / barCount) * this.freqData.length);
            out[i] = this.freqData[idx] / 255;
          }
          return out;
        }
      } catch {}
    }

    // Smooth synthetic harmonic fallback when CORS restricts AudioContext reading
    const t = performance.now() * 0.004;
    for (let i = 0; i < barCount; i++) {
      const wave = 0.35 + 0.3 * Math.sin(t + i * 0.45) + 0.22 * Math.cos(t * 1.7 - i * 0.28);
      out[i] = Math.max(0.12, Math.min(0.95, wave));
    }
    return out;
  }

  loadItem(item, tracks, startTrackIndex = null, autoPlay = true) {
    if (!this.audio) this.init(); // direct /audio/:id load before app.js idle-init
    if (!this.audio || !tracks.length) return;
    const sameItem = this.item && this.item.identifier === item.identifier;
    if (sameItem && startTrackIndex === null) {
      if (autoPlay && this.audio.paused) this.audio.play().catch(() => {});
      this.renderMiniPlayer();
      this.emit();
      return;
    }

    this.item = item;
    this.tracks = tracks;
    const resume = libraryStore.getAudioResume(item.identifier);
    const resolvedIndex = startTrackIndex !== null
      ? Math.max(0, Math.min(tracks.length - 1, startTrackIndex))
      : (resume ? Math.min(tracks.length - 1, resume.trackIndex || 0) : 0);

    const seekTo = (startTrackIndex === null && resume && resume.trackIndex === resolvedIndex && resume.timeSec > 3)
      ? resume.timeSec
      : 0;

    libraryStore.recordHistory(item, `${tracks.length} tracks`);
    this.playTrack(resolvedIndex, autoPlay, seekTo);
  }

  playTrack(index, autoPlay = true, seekToSec = 0) {
    if (!this.audio || !this.tracks[index]) return;
    this.isActuallyPlaying = false;
    this.trackIndex = index;
    const track = this.tracks[index];
    const url = track.defaultFile.url;
    this.audio.src = url;
    this.audio.playbackRate = this.speed;
    this.audio.load();

    if (seekToSec > 0) {
      const applySeek = () => {
        try { this.audio.currentTime = seekToSec; } catch {}
      };
      this.audio.addEventListener('loadedmetadata', applySeek, { once: true });
    }

    if (autoPlay) {
      this.audio.play().catch(() => {});
    }
    this.updateMediaSession();
    this.renderMiniPlayer();
    this.emit();
  }

  togglePlay() {
    if (!this.audio || !this.item) return;
    if (this.audio.paused) {
      if (this.audioCtx?.state === 'suspended') this.audioCtx.resume().catch(() => {});
      this.audio.play().catch(() => {});
    } else {
      this.audio.pause();
    }
  }

  seekTo(seconds) {
    if (!this.audio || !Number.isFinite(seconds)) return;
    const dur = Number.isFinite(this.audio.duration) ? this.audio.duration : 0;
    this.audio.currentTime = Math.max(0, Math.min(dur || seconds, seconds));
    this.emit();
  }

  seekBy(delta) {
    if (!this.audio) return;
    this.seekTo((this.audio.currentTime || 0) + delta);
  }

  prevTrack() {
    if (this.audio && this.audio.currentTime > 4) {
      this.seekTo(0);
    } else if (this.trackIndex > 0) {
      this.playTrack(this.trackIndex - 1, true);
    }
  }

  nextTrack() {
    if (this.trackIndex < this.tracks.length - 1) {
      this.playTrack(this.trackIndex + 1, true);
    }
  }

  setSpeed(rate) {
    const r = Number(rate);
    this.speed = Number.isFinite(r) && r > 0 ? Math.max(0.5, Math.min(2, r)) : 1.0;
    if (this.audio) this.audio.playbackRate = this.speed;
    libraryStore.updateSettings({ audioSpeed: this.speed }); // persisted
    this.emit();
    return this.speed;
  }

  toggleVisualizer() {
    this.visualizerEnabled = !this.visualizerEnabled;
    libraryStore.updateSettings({ visualizerEnabled: this.visualizerEnabled });
    this.emit();
  }

  /** Seconds until the timed sleep pause, or null when no timed timer. */
  sleepRemainingSec() {
    return this.sleepEndAt
      ? Math.max(0, Math.ceil((this.sleepEndAt - Date.now()) / 1000)) : null;
  }

  _restoreSleepVolume() {
    if (this.audio && this._sleepBaseVolume != null) {
      this.audio.volume = this._sleepBaseVolume;
    }
    this._sleepBaseVolume = null;
  }

  /**
   * Fade the last 10 seconds before a sleep pause (timed or
   * end-of-chapter) instead of cutting off abruptly. Volume is always
   * restored when the timer ends, is cancelled, or playback pauses.
   */
  _applySleepFade() {
    if (!this.audio || this.audio.paused) return;
    let remaining = null;
    if (this.sleepEndAt) remaining = (this.sleepEndAt - Date.now()) / 1000;
    else if (this.sleepEndOfTrack && Number.isFinite(this.audio.duration)) {
      remaining = this.audio.duration - this.audio.currentTime;
    }
    if (remaining == null || remaining > 10) return;
    if (this._sleepBaseVolume == null) this._sleepBaseVolume = this.audio.volume;
    this.audio.volume = Math.max(0, this._sleepBaseVolume * Math.max(0, remaining) / 10);
  }

  _clearSleepTimer() {
    if (this.sleepTimerId) clearInterval(this.sleepTimerId);
    this.sleepTimerId = null;
    this.sleepEndAt = null;
    this.sleepMinutes = null;
    this.sleepEndOfTrack = false;
    this._restoreSleepVolume();
  }

  /**
   * Sleep timer: '5'|'10'|'15'|'30'|'60' minutes, 'track' (end of
   * chapter) or 'off'. Timed mode ticks every second so the UI can
   * show a live mm:ss countdown; the last 10s fade out, then pause.
   */
  setSleepTimer(option) {
    this._clearSleepTimer();
    if (option === 'off') {
      showToast('Sleep timer cleared');
    } else if (option === 'track') {
      this.sleepEndOfTrack = true;
      showToast('Will fade out and stop at end of current chapter');
    } else {
      const mins = Number(option);
      if ([5, 10, 15, 30, 60].includes(mins) || mins > 0) {
        this.sleepMinutes = mins;
        this.sleepEndAt = Date.now() + mins * 60000;
        this.sleepTimerId = setInterval(() => {
          if (Date.now() >= this.sleepEndAt) {
            this._clearSleepTimer();
            this.audio?.pause();
            showToast('Sleep timer paused playback');
            this.emit();
            return;
          }
          this._applySleepFade();
          this.emit(); // live countdown for subscribers
        }, 1000);
        showToast(`Sleep timer set for ${mins} minutes`);
      }
    }
    this.emit();
  }

  stopAndClose() {
    this._clearSleepTimer();
    this.isActuallyPlaying = false;
    if (this.audio) {
      this.audio.pause();
      this.audio.removeAttribute('src');
      this.audio.load();
    }
    this.item = null;
    this.tracks = [];
    this.renderMiniPlayer();
    this.emit();
  }

  updateMediaSession() {
    if (!('mediaSession' in navigator) || !this.item) return;
    const track = this.tracks[this.trackIndex];
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: track ? track.displayName : this.item.title,
        artist: this.item.creator || 'Internet Archive',
        album: this.item.title,
        artwork: [{ src: this.item.thumbnail, sizes: '512x512', type: 'image/jpeg' }]
      });
      navigator.mediaSession.playbackState = this.audio?.paused ? 'paused' : 'playing';
      navigator.mediaSession.setActionHandler('play', () => this.audio?.play());
      navigator.mediaSession.setActionHandler('pause', () => this.audio?.pause());
      navigator.mediaSession.setActionHandler('seekbackward', () => this.seekBy(-10));
      navigator.mediaSession.setActionHandler('seekforward', () => this.seekBy(10));
      navigator.mediaSession.setActionHandler('previoustrack', () => this.prevTrack());
      navigator.mediaSession.setActionHandler('nexttrack', () => this.nextTrack());
    } catch {}
  }

  renderMiniPlayer() {
    const bar = document.getElementById('mini-audio-bar');
    if (!bar) return;
    const onAudioRoute = window.location.pathname.startsWith('/audio/') &&
      this.item && window.location.pathname.includes(encodeURIComponent(this.item.identifier));

    if (!this.item || onAudioRoute) {
      bar.classList.add('hidden');
      document.body.classList.remove('has-mini-player');
      return;
    }

    const snap = this.getSnapshot();
    const title = snap.currentTrack ? snap.currentTrack.displayName : snap.item.title;
    bar.classList.remove('hidden');
    document.body.classList.add('has-mini-player');
    bar.innerHTML = `
      <div class="mini-progress-track"><div class="mini-progress-fill" id="mini-progress-fill"></div></div>
      <div class="mini-audio-content">
        <button type="button" class="mini-audio-open" id="mini-open-btn">
          <img class="mini-thumb" src="${escapeHtml(snap.item.thumbnail)}" alt="${escapeHtml(snap.item.title)}" width="44" height="44" loading="lazy" decoding="async" onerror="this.style.visibility='hidden'" />
          <div class="mini-meta">
            <div class="mini-title text-truncate">${escapeHtml(title)}</div>
            <div class="mini-sub mono-tabular" id="mini-time-label">${formatTimecode(snap.currentTime)} / ${formatTimecode(snap.duration)} • ${escapeHtml(snap.item.title)}</div>
          </div>
        </button>
        <div class="mini-controls">
          <button type="button" class="mini-play-btn" id="mini-play-toggle" aria-label="${snap.isPlaying ? 'Pause' : 'Play'}">
            ${icon(snap.isPlaying ? 'pause' : 'play', 18)}
          </button>
          <button type="button" class="mini-close-btn" id="mini-close-btn" aria-label="Close audio player">
            ${icon('close', 18)}
          </button>
        </div>
      </div>
    `;

    bar.querySelector('#mini-open-btn')?.addEventListener('click', () => {
      if (this.navigateFn && this.item) {
        this.navigateFn(`/audio/${encodeURIComponent(this.item.identifier)}`);
      }
    });
    bar.querySelector('#mini-play-toggle')?.addEventListener('click', () => this.togglePlay());
    bar.querySelector('#mini-close-btn')?.addEventListener('click', () => this.stopAndClose());
    this.syncMiniProgress();
  }

  syncMiniProgress() {
    const fill = document.getElementById('mini-progress-fill');
    const lbl = document.getElementById('mini-time-label');
    if (!this.item || (!fill && !lbl)) return;
    const snap = this.getSnapshot();
    const pct = snap.duration > 0 ? Math.min(100, (snap.currentTime / snap.duration) * 100) : 0;
    if (fill) fill.style.width = `${pct}%`;
    if (lbl) {
      lbl.textContent = `${formatTimecode(snap.currentTime)} / ${formatTimecode(snap.duration)} • ${snap.item.title}`;
    }
  }
}

export const audioEngine = new GlobalAudioEngine();
