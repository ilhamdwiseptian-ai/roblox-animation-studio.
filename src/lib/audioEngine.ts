import { CharacterProfile, StudioProject } from '../types/studio';

export type VoiceStyleId = 'natural' | 'mystery' | 'energetic' | 'educational';

const VOICE_STYLE_SETTINGS: Record<VoiceStyleId, { pitch: number; rate: number }> = {
  natural: { pitch: 1, rate: 1 },
  mystery: { pitch: 0.84, rate: 0.88 },
  energetic: { pitch: 1.16, rate: 1.12 },
  educational: { pitch: 1.02, rate: 0.94 },
};

/**
 * Web Speech API Voice Over helper (100% browser native, free, offline capable).
 */
export function getVoiceKey(voice: SpeechSynthesisVoice): string {
  return `${voice.voiceURI}::${voice.lang}::${voice.name}`;
}

export function getAvailableVoices(): SpeechSynthesisVoice[] {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return [];
  }
  const seen = new Set<string>();
  const unique: SpeechSynthesisVoice[] = [];
  for (const voice of window.speechSynthesis.getVoices()) {
    const key = getVoiceKey(voice);
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(voice);
    }
  }
  return unique;
}

export function stopVoiceOver(): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // ignore
  }
}

export function speakDialogue(
  text: string,
  character?: CharacterProfile,
  voiceKeyOrURI?: string,
  voiceStyle: VoiceStyleId = 'natural'
): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  const clean = text.trim();
  if (!clean) return;

  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(clean);
    const voices = window.speechSynthesis.getVoices();
    const chosen =
      (voiceKeyOrURI
        ? voices.find((v) => getVoiceKey(v) === voiceKeyOrURI) ||
          voices.find((v) => v.voiceURI === voiceKeyOrURI)
        : undefined) ||
      voices.find((v) => /neural|natural|premium|enhanced/i.test(v.name) && v.lang.toLowerCase().startsWith('id')) ||
      voices.find((v) => v.lang.toLowerCase().startsWith('id')) ||
      voices.find((v) => /neural|natural|premium|enhanced/i.test(v.name) && v.lang.toLowerCase().startsWith('en')) ||
      voices.find((v) => v.lang.toLowerCase().startsWith('en'));

    if (chosen) {
      utter.voice = chosen;
      utter.lang = chosen.lang;
    } else {
      utter.lang = 'id-ID';
    }

    const style = VOICE_STYLE_SETTINGS[voiceStyle] || VOICE_STYLE_SETTINGS.natural;
    const characterPitch = character ? character.voicePitch : 1;
    const characterRate = character ? character.voiceRate : 1;
    utter.pitch = Math.min(1.8, Math.max(0.6, characterPitch * style.pitch));
    utter.rate = Math.min(1.5, Math.max(0.7, characterRate * style.rate));
    window.speechSynthesis.speak(utter);
  } catch {
    // speech synthesis unavailable on restricted webviews
  }
}

/**
 * Simple procedural Web Audio background music loop.
 * Also supports capturing its MediaStreamAudioDestinationNode for MediaRecorder export!
 */
export class ProceduralBgm {
  private ctx: AudioContext | null = null;
  private dest: MediaStreamAudioDestinationNode | null = null;
  private masterGain: GainNode | null = null;
  private timer: number | null = null;
  private step = 0;
  private playing = false;

  start(mood: StudioProject['bgmMood'], forRecording = false): MediaStream | null {
    this.stop();
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    try {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.18;
      this.masterGain.connect(this.ctx.destination);

      if (forRecording) {
        this.dest = this.ctx.createMediaStreamDestination();
        this.masterGain.connect(this.dest);
      }

      const patterns: Record<StudioProject['bgmMood'], number[]> = {
        upbeat: [261.6, 329.6, 392.0, 523.2, 392.0, 329.6, 293.6, 349.2],
        adventure: [220.0, 261.6, 329.6, 392.0, 329.6, 293.6, 261.6, 196.0],
        mystery: [196.0, 233.1, 207.7, 174.6, 196.0, 155.6, 174.6, 130.8],
        calm: [261.6, 293.6, 329.6, 392.0, 329.6, 293.6, 246.9, 261.6],
      };
      const notes = patterns[mood] || patterns.adventure;
      const tempoMs = mood === 'upbeat' ? 300 : mood === 'calm' ? 560 : 420;
      this.playing = true;
      this.step = 0;
      // Android WebViews may create AudioContext in the suspended state.
      void this.ctx.resume().catch(() => {});

      const tick = () => {
        if (!this.playing || !this.ctx || !this.masterGain) return;
        const freq = notes[this.step % notes.length];
        this.step += 1;

        const osc = this.ctx.createOscillator();
        const env = this.ctx.createGain();
        osc.type = mood === 'mystery' ? 'triangle' : 'sine';
        osc.frequency.value = freq;
        const now = this.ctx.currentTime;
        env.gain.setValueAtTime(0.001, now);
        env.gain.exponentialRampToValueAtTime(0.6, now + 0.04);
        env.gain.exponentialRampToValueAtTime(0.001, now + tempoMs / 1000 - 0.03);
        osc.connect(env);
        env.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + tempoMs / 1000);
        this.timer = window.setTimeout(tick, tempoMs);
      };

      tick();
      return this.dest ? this.dest.stream : null;
    } catch {
      return null;
    }
  }

  stop(): void {
    this.playing = false;
    if (this.timer !== null) {
      window.clearTimeout(this.timer);
      this.timer = null;
    }
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    this.dest = null;
    this.masterGain = null;
  }
}
