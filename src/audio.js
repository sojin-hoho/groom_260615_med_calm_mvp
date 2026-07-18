// TTS wrapper around the browser's built-in Web Speech API.
// Stands in for the doc's external TTS providers (ElevenLabs/OpenAI/Google) so the
// MVP has real audible narration with zero API keys.
export const tts = {
  voice: null,
  rate: 1.0,

  getVoices() {
    return window.speechSynthesis ? window.speechSynthesis.getVoices() : [];
  },

  pickDefaultVoice() {
    const voices = this.getVoices();
    const ko = voices.find((v) => v.lang && v.lang.startsWith("ko"));
    return ko || voices[0] || null;
  },

  speak(text, { onEnd } = {}) {
    if (!window.speechSynthesis) {
      onEnd && onEnd();
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.rate = this.rate;
    if (this.voice) utter.voice = this.voice;
    utter.onend = () => onEnd && onEnd();
    utter.onerror = () => onEnd && onEnd();
    window.speechSynthesis.speak(utter);
  },

  stop() {
    if (window.speechSynthesis) window.speechSynthesis.cancel();
  },
};

// Synthesized ambient noise engine (Web Audio API).
// Stands in for the doc's licensed soundscape asset library — no real audio
// files are used, everything is generated algorithmically in the browser.
class NoiseEngine {
  constructor() {
    this.ctx = null;
    this.layers = new Map(); // id -> { source, gain, filter, lfo }
  }

  ensureContext() {
    if (!this.ctx) {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (this.ctx.state === "suspended") this.ctx.resume();
    return this.ctx;
  }

  _makeNoiseBuffer(kind) {
    const ctx = this.ensureContext();
    const seconds = 4;
    const bufferSize = ctx.sampleRate * seconds;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);

    if (kind === "white") {
      for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
    } else if (kind === "pink") {
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        const pink = b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362;
        b6 = white * 0.115926;
        data[i] = pink * 0.11;
      }
    } else if (kind === "brown") {
      let last = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        last = (last + 0.02 * white) / 1.02;
        data[i] = last * 3.5;
      }
    }
    return buffer;
  }

  start(id, kind, { volume = 0.5, filter = null, wobble = false } = {}) {
    this.stop(id);
    const ctx = this.ensureContext();
    const buffer = this._makeNoiseBuffer(kind === "rain" || kind === "waves" ? (kind === "rain" ? "white" : "brown") : kind);

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;

    const gain = ctx.createGain();
    gain.gain.value = volume;

    let filterNode = null;
    let node = source;
    if (filter) {
      filterNode = ctx.createBiquadFilter();
      filterNode.type = filter.type;
      filterNode.frequency.value = filter.frequency;
      if (filter.Q) filterNode.Q.value = filter.Q;
      source.connect(filterNode);
      node = filterNode;
    }

    let lfo = null;
    let lfoGain = null;
    if (wobble) {
      lfo = ctx.createOscillator();
      lfo.frequency.value = 0.12;
      lfoGain = ctx.createGain();
      lfoGain.gain.value = volume * 0.35;
      lfo.connect(lfoGain);
      lfoGain.connect(gain.gain);
      lfo.start();
    }

    node.connect(gain);
    gain.connect(ctx.destination);
    source.start();

    this.layers.set(id, { source, gain, filter: filterNode, lfo });
  }

  setVolume(id, volume) {
    const layer = this.layers.get(id);
    if (layer) layer.gain.gain.value = volume;
  }

  stop(id) {
    const layer = this.layers.get(id);
    if (layer) {
      try { layer.source.stop(); } catch {}
      try { layer.lfo && layer.lfo.stop(); } catch {}
      this.layers.delete(id);
    }
  }

  stopAll() {
    for (const id of Array.from(this.layers.keys())) this.stop(id);
  }
}

export const noiseEngine = new NoiseEngine();
