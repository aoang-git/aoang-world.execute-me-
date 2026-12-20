import { AudioMetrics, AudioSourceMode, DemoTrack } from '../types/visualizer';

const MIDI_TO_HZ = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);

interface SynthPattern {
  bpm: number;
  bassNotes: number[]; // 16 steps
  arpNotes: number[]; // 16 steps
  chordRoots: number[][]; // 4 bars of 3-note chords
  kickSteps: number[];
  snareSteps: number[];
  hatSteps: number[];
}

const SYNTH_PATTERNS: Record<DemoTrack['style'], SynthPattern> = {
  synthwave: {
    bpm: 124,
    // D minor driving synthwave
    bassNotes: [38, 38, 50, 38, 38, 38, 45, 38, 34, 34, 46, 34, 36, 36, 48, 43],
    arpNotes: [62, 65, 69, 74, 72, 69, 65, 69, 62, 65, 70, 74, 72, 67, 64, 67],
    chordRoots: [
      [50, 53, 57], // Dm
      [46, 50, 53], // Bb
      [48, 52, 55], // C
      [45, 48, 52], // Am
    ],
    kickSteps: [0, 4, 8, 12],
    snareSteps: [4, 12],
    hatSteps: [0, 2, 3, 6, 8, 10, 11, 14, 15],
  },
  deepPulse: {
    bpm: 108,
    // Warm F major / D minor chill groove
    bassNotes: [41, 0, 41, 48, 0, 41, 45, 0, 38, 0, 38, 45, 0, 36, 43, 0],
    arpNotes: [65, 69, 72, 77, 72, 69, 64, 67, 62, 65, 69, 74, 72, 67, 65, 64],
    chordRoots: [
      [53, 57, 60], // F
      [52, 55, 60], // C/E
      [50, 53, 57], // Dm
      [46, 50, 53], // Bb
    ],
    kickSteps: [0, 6, 8, 14],
    snareSteps: [4, 12],
    hatSteps: [2, 4, 6, 10, 12, 14, 15],
  },
  hyperBass: {
    bpm: 132,
    // A minor energetic electro
    bassNotes: [33, 45, 33, 33, 45, 33, 40, 43, 36, 48, 36, 36, 48, 38, 43, 40],
    arpNotes: [69, 72, 76, 81, 79, 76, 72, 74, 69, 72, 76, 79, 76, 74, 71, 76],
    chordRoots: [
      [45, 48, 52], // Am
      [41, 45, 48], // F
      [48, 52, 55], // C
      [43, 47, 50], // G
    ],
    kickSteps: [0, 4, 8, 12, 15],
    snareSteps: [4, 12],
    hatSteps: [0, 1, 2, 4, 6, 8, 9, 10, 12, 14, 15],
  },
};

export class HexAudioEngine {
  private ctx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private masterGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private freqRaw: Uint8Array<ArrayBuffer> = new Uint8Array(new ArrayBuffer(512));
  private bands = new Float32Array(64);
  private fluxBands = new Float32Array(64);
  private rollingAvg = new Float32Array(64);
  private rollingPeak = new Float32Array(64).fill(0.22);
  private prevRaw = new Float32Array(64);
  private beatPulse = 0;
  private rollingBassFluxAvg = 0.08;

  private mode: AudioSourceMode = 'synth';
  private isPlaying = false;
  private volume = 0.78;

  // Synth scheduler state
  private currentDemo: DemoTrack | null = null;
  private synthTimer: number | null = null;
  private synthStep = 0;
  private synthBar = 0;
  private synthElapsedSec = 0;
  private lastStepTimestamp = 0;

  // Local file playback state
  private audioEl: HTMLAudioElement | null = null;
  private mediaSource: MediaElementAudioSourceNode | null = null;
  private fileUrl: string | null = null;

  // Microphone state
  private micStream: MediaStream | null = null;
  private micSource: MediaStreamAudioSourceNode | null = null;

  public ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();

      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 1024;
      // Low smoothing ensures fast 150-180 BPM transients stay razor-crisp
      this.analyser.smoothingTimeConstant = 0.42;
      this.freqRaw = new Uint8Array(new ArrayBuffer(this.analyser.frequencyBinCount));

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.volume;
      this.masterGain.connect(this.analyser);
      this.analyser.connect(this.ctx.destination);

      this.createNoiseBuffer();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private createNoiseBuffer() {
    if (!this.ctx) return;
    const length = this.ctx.sampleRate * 0.5;
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
  }

  public setVolume(v: number) {
    this.volume = Math.max(0, Math.min(1, v));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.03);
    }
  }

  public getMode(): AudioSourceMode {
    return this.mode;
  }

  public getIsPlaying(): boolean {
    return this.isPlaying;
  }

  public getTimeInfo(): { currentTime: number; duration: number } {
    if (this.mode === 'file' && this.audioEl) {
      return {
        currentTime: this.audioEl.currentTime || 0,
        duration: Number.isFinite(this.audioEl.duration) ? this.audioEl.duration : 0,
      };
    }
    if (this.mode === 'synth' && this.currentDemo) {
      return {
        currentTime: this.synthElapsedSec % this.currentDemo.durationSec,
        duration: this.currentDemo.durationSec,
      };
    }
    return { currentTime: 0, duration: 0 };
  }

  public seek(timeSec: number) {
    if (this.mode === 'file' && this.audioEl && Number.isFinite(this.audioEl.duration)) {
      this.audioEl.currentTime = Math.max(0, Math.min(this.audioEl.duration, timeSec));
    } else if (this.mode === 'synth' && this.currentDemo) {
      this.synthElapsedSec = Math.max(0, Math.min(this.currentDemo.durationSec, timeSec));
      const pattern = SYNTH_PATTERNS[this.currentDemo.style];
      const stepDur = 60 / pattern.bpm / 4;
      const totalSteps = Math.floor(this.synthElapsedSec / stepDur);
      this.synthStep = totalSteps % 16;
      this.synthBar = Math.floor(totalSteps / 16) % 4;
    }
  }

  public selectDemoTrack(track: DemoTrack, autoPlay = false) {
    this.stopMic();
    this.pauseFile();
    this.mode = 'synth';
    const isSame = this.currentDemo?.id === track.id;
    this.currentDemo = track;
    if (!isSame) {
      this.synthElapsedSec = 0;
      this.synthStep = 0;
      this.synthBar = 0;
    }
    if (autoPlay) {
      this.play();
    } else if (this.isPlaying) {
      this.stopSynthScheduler();
      this.startSynthScheduler();
    }
  }

  public async loadLocalFile(file: File): Promise<void> {
    this.stopSynthScheduler();
    this.stopMic();
    this.ensureContext();
    this.mode = 'file';

    if (!this.audioEl) {
      this.audioEl = new Audio();
      this.audioEl.crossOrigin = 'anonymous';
      this.audioEl.loop = true;
      if (this.ctx && this.masterGain) {
        this.mediaSource = this.ctx.createMediaElementSource(this.audioEl);
        this.mediaSource.connect(this.masterGain);
      }
    }

    if (this.fileUrl) {
      URL.revokeObjectURL(this.fileUrl);
    }
    this.fileUrl = URL.createObjectURL(file);
    this.audioEl.src = this.fileUrl;
    this.audioEl.load();

    await this.audioEl.play();
    this.isPlaying = true;
  }

  public async startMicrophone(): Promise<void> {
    this.stopSynthScheduler();
    this.pauseFile();
    const ctx = this.ensureContext();

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error('当前浏览器不支持麦克风音频采集。');
    }

    this.stopMic();
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false,
      },
    });
    this.micStream = stream;
    this.micSource = ctx.createMediaStreamSource(stream);
    // Connect mic directly to analyser ONLY (not destination) to prevent feedback loop
    if (this.analyser) {
      this.micSource.connect(this.analyser);
    }
    this.mode = 'mic';
    this.isPlaying = true;
  }

  public stopMic() {
    if (this.micSource) {
      try {
        this.micSource.disconnect();
      } catch {
        // ignore disconnect errors
      }
      this.micSource = null;
    }
    if (this.micStream) {
      this.micStream.getTracks().forEach((t) => t.stop());
      this.micStream = null;
    }
  }

  private pauseFile() {
    if (this.audioEl && !this.audioEl.paused) {
      this.audioEl.pause();
    }
  }

  public play() {
    this.ensureContext();
    if (this.mode === 'synth') {
      if (!this.currentDemo) return;
      this.isPlaying = true;
      this.startSynthScheduler();
    } else if (this.mode === 'file' && this.audioEl) {
      void this.audioEl.play();
      this.isPlaying = true;
    } else if (this.mode === 'mic') {
      this.isPlaying = true;
    }
  }

  public pause() {
    this.isPlaying = false;
    if (this.mode === 'synth') {
      this.stopSynthScheduler();
    } else if (this.mode === 'file' && this.audioEl) {
      this.audioEl.pause();
    } else if (this.mode === 'mic') {
      this.stopMic();
    }
  }

  private startSynthScheduler() {
    this.stopSynthScheduler();
    if (!this.currentDemo) return;
    const pattern = SYNTH_PATTERNS[this.currentDemo.style];
    const stepMs = (60 / pattern.bpm / 4) * 1000;
    this.lastStepTimestamp = performance.now();

    const triggerCurrent = () => {
      if (!this.isPlaying || this.mode !== 'synth' || !this.currentDemo) return;
      const nowMs = performance.now();
      const dt = (nowMs - this.lastStepTimestamp) / 1000;
      this.lastStepTimestamp = nowMs;
      this.synthElapsedSec = (this.synthElapsedSec + Math.min(dt, 0.35)) % this.currentDemo.durationSec;

      this.playSynthStep(pattern, this.synthStep, this.synthBar, stepMs / 1000);
      this.synthStep = (this.synthStep + 1) % 16;
      if (this.synthStep === 0) {
        this.synthBar = (this.synthBar + 1) % pattern.chordRoots.length;
      }
    };

    triggerCurrent();
    this.synthTimer = window.setInterval(triggerCurrent, stepMs);
  }

  private stopSynthScheduler() {
    if (this.synthTimer !== null) {
      clearInterval(this.synthTimer);
      this.synthTimer = null;
    }
  }

  private playSynthStep(pattern: SynthPattern, step: number, bar: number, stepSec: number) {
    if (!this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime + 0.01;

    // 1. Punchy Kick Drum
    if (pattern.kickSteps.includes(step)) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(145, t);
      osc.frequency.exponentialRampToValueAtTime(42, t + 0.11);
      gain.gain.setValueAtTime(0.85, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.25);
    }

    // 2. Crisp Snare / Clap
    if (pattern.snareSteps.includes(step) && this.noiseBuffer) {
      const noise = this.ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1600, t);
      filter.Q.value = 0.8;

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.32, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      noise.start(t);
      noise.stop(t + 0.15);
    }

    // 3. Hi-Hat
    if (pattern.hatSteps.includes(step) && this.noiseBuffer) {
      const noise = this.ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(7200, t);

      const gain = this.ctx.createGain();
      const isAccent = step % 4 === 2;
      gain.gain.setValueAtTime(isAccent ? 0.14 : 0.075, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + (isAccent ? 0.075 : 0.04));

      noise.connect(hp);
      hp.connect(gain);
      gain.connect(this.masterGain);
      noise.start(t);
      noise.stop(t + 0.08);
    }

    // 4. Filtered Sawtooth Bass
    const bassMidi = pattern.bassNotes[step];
    if (bassMidi > 0) {
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(MIDI_TO_HZ(bassMidi), t);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(620 + (step % 4 === 0 ? 320 : 0), t);
      filter.frequency.exponentialRampToValueAtTime(170, t + stepSec * 0.9);
      filter.Q.value = 3.2;

      gain.gain.setValueAtTime(0.26, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + stepSec * 0.92);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + stepSec * 0.95);
    }

    // 5. Shimmering Melodic Arpeggio
    const arpMidi = pattern.arpNotes[(step + bar * 2) % pattern.arpNotes.length];
    if (arpMidi > 0) {
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(MIDI_TO_HZ(arpMidi), t);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(3400, t);
      filter.frequency.exponentialRampToValueAtTime(900, t + stepSec * 1.1);

      gain.gain.setValueAtTime(0.13, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + stepSec * 1.15);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + stepSec * 1.2);
    }

    // 6. Lush Warm Synth Pad on Bar Downbeat
    if (step === 0) {
      const chord = pattern.chordRoots[bar % pattern.chordRoots.length];
      const barDur = stepSec * 15.5;
      chord.forEach((midi, idx) => {
        if (!this.ctx || !this.masterGain) return;
        const osc = this.ctx.createOscillator();
        const filter = this.ctx.createBiquadFilter();
        const gain = this.ctx.createGain();

        osc.type = idx === 1 ? 'sawtooth' : 'triangle';
        osc.frequency.setValueAtTime(MIDI_TO_HZ(midi), t);
        osc.detune.setValueAtTime((idx - 1) * 7, t);

        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(1100, t);

        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.065, t + 0.25);
        gain.gain.exponentialRampToValueAtTime(0.001, t + barDur);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.masterGain);
        osc.start(t);
        osc.stop(t + barDur + 0.05);
      });
    }
  }

  public getAnalysis(
    sensitivity: number,
    dynamicContrast = 2.0
  ): { bands: Float32Array; fluxBands: Float32Array; metrics: AudioMetrics } {
    if (!this.analyser || !this.isPlaying) {
      for (let i = 0; i < this.bands.length; i++) {
        this.bands[i] *= 0.84;
        this.fluxBands[i] *= 0.8;
      }
      this.beatPulse *= 0.84;
      return {
        bands: this.bands,
        fluxBands: this.fluxBands,
        metrics: { bass: 0, mid: 0, treble: 0, overall: 0, beatPulse: this.beatPulse },
      };
    }

    this.analyser.getByteFrequencyData(this.freqRaw);
    const binCount = this.freqRaw.length; // 512

    let bassSum = 0;
    let midSum = 0;
    let trebleSum = 0;
    let bassFluxSum = 0;

    for (let i = 0; i < 64; i++) {
      const startRatio = Math.pow(i / 64, 1.85);
      const endRatio = Math.pow((i + 1) / 64, 1.85);
      const startBin = Math.floor(startRatio * (binCount * 0.74));
      const endBin = Math.max(startBin + 1, Math.floor(endRatio * (binCount * 0.74)));

      let sum = 0;
      let count = 0;
      for (let b = startBin; b < endBin && b < binCount; b++) {
        sum += this.freqRaw[b];
        count++;
      }
      const rawNorm = count > 0 ? sum / (count * 255) : 0;

      // 1. Per-band sliding-window baseline & auto-gain peak tracker (AGC)
      // Adapts automatically to both quiet intros and loud mastered fast choruses
      this.rollingAvg[i] = this.rollingAvg[i] * 0.94 + rawNorm * 0.06;
      this.rollingPeak[i] = Math.max(rawNorm, this.rollingPeak[i] * 0.992, 0.16);

      // 2. AGC normalized sustained level
      const agcLevel = Math.min(1, rawNorm / this.rollingPeak[i]);

      // 3. Spectral Flux: positive delta above recent local baseline + frame-to-frame onset
      const aboveAvg = Math.max(0, rawNorm - this.rollingAvg[i] * 0.88);
      const instantDelta = Math.max(0, rawNorm - this.prevRaw[i]);
      this.prevRaw[i] = rawNorm;

      const fluxNorm = Math.min(
        1,
        (aboveAvg * 2.5 + instantDelta * 3.1) / Math.max(0.13, this.rollingPeak[i] * 0.78)
      );

      // Blend: 66% dynamic spectral flux + 34% AGC sustained level
      // Keeps loud fast tracks sharply articulated instead of saturating flat!
      const tilt = 0.92 + (i / 64) * 0.25;
      const combined = (agcLevel * 0.34 + fluxNorm * 0.66) * sensitivity * tilt;

      // 4. Noise gate + Non-linear Gamma Contrast Curve (deep calm lows, vivid peaks)
      const gated = Math.max(0, (combined - 0.11) / 0.89);
      const shaped = Math.min(1, Math.pow(gated, dynamicContrast));

      // 5. Asymmetric Fast Attack / Crisp Release envelope
      if (shaped > this.bands[i]) {
        this.bands[i] = this.bands[i] * 0.14 + shaped * 0.86;
      } else {
        this.bands[i] = this.bands[i] * 0.72 + shaped * 0.28;
      }

      // Snappy transient flux channel for beat sparkle & edge flashes
      const fluxShaped = Math.min(1, Math.pow(fluxNorm * sensitivity, 1.35));
      if (fluxShaped > this.fluxBands[i]) {
        this.fluxBands[i] = this.fluxBands[i] * 0.1 + fluxShaped * 0.9;
      } else {
        this.fluxBands[i] = this.fluxBands[i] * 0.66 + fluxShaped * 0.34;
      }

      if (i < 11) {
        bassSum += this.bands[i];
        bassFluxSum += this.fluxBands[i];
      } else if (i < 37) {
        midSum += this.bands[i];
      } else {
        trebleSum += this.bands[i];
      }
    }

    const bass = Math.min(1, bassSum / 11);
    const mid = Math.min(1, midSum / 26);
    const treble = Math.min(1, trebleSum / 27);
    const overall = bass * 0.4 + mid * 0.38 + treble * 0.22;

    // Adaptive bass transient beat detector (stays punchy even at 170+ BPM)
    const bassFlux = bassFluxSum / 11;
    this.rollingBassFluxAvg = this.rollingBassFluxAvg * 0.93 + bassFlux * 0.07;
    if (bassFlux > Math.max(0.18, this.rollingBassFluxAvg * 1.45)) {
      this.beatPulse = Math.min(1, Math.max(this.beatPulse, bassFlux * 1.35));
    } else {
      this.beatPulse *= 0.81;
    }

    return {
      bands: this.bands,
      fluxBands: this.fluxBands,
      metrics: {
        bass,
        mid,
        treble,
        overall,
        beatPulse: this.beatPulse,
      },
    };
  }

  public dispose() {
    this.stopSynthScheduler();
    this.stopMic();
    this.pauseFile();
    if (this.fileUrl) {
      URL.revokeObjectURL(this.fileUrl);
      this.fileUrl = null;
    }
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
