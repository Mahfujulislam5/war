class AudioManager {
  ctx: AudioContext | null = null;
  masterGain: GainNode | null = null;
  isMuted: boolean = false;
  customAudioNode: HTMLAudioElement | null = null;

  init() {
    if (!this.ctx) {
      try {
        const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
        this.ctx = new AudioContextClass();
        this.masterGain = this.ctx.createGain();
        this.masterGain.connect(this.ctx.destination);
      } catch (e) {
        console.warn("Web Audio API not supported");
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
    this.updateMuteState();
  }

  setMuted(muted: boolean) {
    this.isMuted = muted;
    this.updateMuteState();
  }

  updateMuteState() {
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setValueAtTime(this.isMuted ? 0 : 1, this.ctx.currentTime);
    }
    if (this.customAudioNode) {
      this.customAudioNode.muted = this.isMuted;
    }
  }

  playCustomMusic(file: File) {
    if (this.customAudioNode) {
      this.customAudioNode.pause();
      URL.revokeObjectURL(this.customAudioNode.src);
    }
    this.customAudioNode = new Audio(URL.createObjectURL(file));
    this.customAudioNode.loop = true;
    this.customAudioNode.muted = this.isMuted;
    this.customAudioNode.play().catch(console.error);
  }

  playElimination() {}

  playGoal() {}

  playBounce() {}

  playKick() {}

  playNote(freq: number, duration: number) {}

  playHypeLoop() {}

  stopHypeLoop() {
    if (this.customAudioNode) {
      this.customAudioNode.pause();
      URL.revokeObjectURL(this.customAudioNode.src);
      this.customAudioNode = null;
    }
  }
}

export const audioManager = new AudioManager();
