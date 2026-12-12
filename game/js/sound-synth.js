// Tiny WebAudio synth: every sound is an oscillator envelope, no audio files.
// The context wakes on the first user gesture, as browsers require.

export class SoundSynth {
  constructor() {
    this.context = null;
    this.muted = false;
  }

  wake() {
    if (!this.context) {
      const AudioCtor = window.AudioContext || window.webkitAudioContext;
      if (AudioCtor) this.context = new AudioCtor();
    }
    if (this.context && this.context.state === "suspended") this.context.resume();
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  tone(frequency, seconds, { type = "sine", gain = 0.12, slideTo = null, delay = 0 } = {}) {
    if (this.muted || !this.context) return;
    const start = this.context.currentTime + delay;
    const oscillator = this.context.createOscillator();
    const envelope = this.context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, start);
    if (slideTo) oscillator.frequency.exponentialRampToValueAtTime(slideTo, start + seconds);
    envelope.gain.setValueAtTime(gain, start);
    envelope.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    oscillator.connect(envelope).connect(this.context.destination);
    oscillator.start(start);
    oscillator.stop(start + seconds + 0.02);
  }

  footstep() {
    this.tone(190 + Math.random() * 40, 0.07, { type: "triangle", gain: 0.035 });
  }

  bump() {
    this.tone(110, 0.12, { type: "square", gain: 0.045, slideTo: 70 });
  }

  crystal() {
    this.tone(1318, 0.16, { gain: 0.09 });
    this.tone(1975, 0.22, { gain: 0.07, delay: 0.06 });
  }

  keyPickup() {
    [784, 988, 1318].forEach((note, i) => this.tone(note, 0.18, { type: "triangle", gain: 0.1, delay: i * 0.08 }));
  }

  portal() {
    this.tone(320, 0.34, { type: "sine", gain: 0.1, slideTo: 1240 });
    this.tone(1240, 0.3, { type: "sine", gain: 0.06, slideTo: 420, delay: 0.16 });
  }

  lockedRattle() {
    this.tone(220, 0.09, { type: "square", gain: 0.05 });
    this.tone(196, 0.11, { type: "square", gain: 0.05, delay: 0.1 });
  }

  fanfare() {
    [523, 659, 784, 1046, 1318].forEach((note, i) =>
      this.tone(note, 0.34, { type: "triangle", gain: 0.11, delay: i * 0.11 }));
  }
}
