/** A few synthesised sounds. Off until the player turns them on: this gets opened in class. */
export function createSound() {
  let context: AudioContext | null = null;
  let on = false;
  const tone = (from: number, to: number, length: number, volume: number, type: OscillatorType = 'sine', delay = 0) => {
    if (!on || !context) return;
    const start = context.currentTime + delay;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(from, start);
    oscillator.frequency.exponentialRampToValueAtTime(to, start + length);
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start(start);
    oscillator.stop(start + length);
  };
  return {
    set(next: boolean) {
      on = next;
      if (on) { context ??= new AudioContext(); void context.resume(); tone(660, 880, 0.15, 0.08); }
    },
    play(event: 'star' | 'close' | 'jump' | 'slide' | 'crash') {
      if (event === 'star') { tone(1180, 1180, 0.12, 0.07); tone(1760, 1760, 0.22, 0.06, 'sine', 0.06); }
      if (event === 'close') tone(300, 1300, 0.25, 0.06, 'triangle');
      if (event === 'jump') tone(190, 430, 0.2, 0.07, 'triangle');
      if (event === 'slide') tone(420, 130, 0.28, 0.06, 'triangle');
      if (event === 'crash') { tone(130, 32, 0.6, 0.3, 'sawtooth'); for (let i = 0; i < 9; i += 1) tone(i % 2 ? 1480 : 1870, i % 2 ? 1480 : 1870, 0.09, 0.05, 'square', 0.5 + i * 0.09); }
    },
    close() { void context?.close(); context = null; },
  };
}
