type Cue = "open" | "close" | "pick" | "drop" | "group" | "release" | "delete" | "save" | "tick";
let enabled = false;
let volume = 0.35;
let context: AudioContext | undefined;
export function configureSound(on: boolean, level: number) { enabled = on; volume = Math.max(0, Math.min(1, level)); }
const notes: Record<Cue, number[]> = { open:[330,550,740], close:[550,330], pick:[480], drop:[220,330], group:[330,440,660], release:[660,440], delete:[250,130], save:[440,660,880], tick:[620] };
export function playSound(cue: Cue) {
  if (!enabled || !volume) return;
  try {
    context ||= new AudioContext();
    const ctx = context;
    void ctx.resume().then(() => {
      if (!enabled || ctx.state !== "running") return;
      const start = ctx.currentTime;
      notes[cue].forEach((frequency, index) => {
        const oscillator = ctx.createOscillator();
        const gain = ctx.createGain();
        const time = start + index * 0.045;
        oscillator.type = "sine";
        oscillator.frequency.setValueAtTime(frequency, time);
        oscillator.frequency.exponentialRampToValueAtTime(frequency * 0.85, time + 0.09);
        gain.gain.setValueAtTime(0.0001, time);
        gain.gain.exponentialRampToValueAtTime(0.11 * volume, time + 0.008);
        gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.11);
        oscillator.connect(gain).connect(ctx.destination);
        oscillator.start(time); oscillator.stop(time + 0.12);
        oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); };
      });
    }).catch(() => {});
  } catch { /* Audio unavailable; interaction still works. */ }
}
export function readSoundSettings(): Promise<{enabled:boolean; volume:number}> {
  return new Promise(resolve => {
    if (typeof chrome !== "undefined" && chrome.storage?.local) chrome.storage.local.get("spaces:sound", result => resolve(result["spaces:sound"] || {enabled:false,volume:0.35}));
    else resolve({enabled:false,volume:0.35});
  });
}
export function saveSoundSettings(enabled:boolean, volume:number) {
  configureSound(enabled, volume);
  if (typeof chrome !== "undefined" && chrome.storage?.local) chrome.storage.local.set({"spaces:sound":{enabled,volume}});
}
