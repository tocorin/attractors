export type ModeName = "aeolian" | "dorian" | "phrygian" | "harmonicMinor";

export type SectionPhase = "intro" | "build" | "main" | "breakdown" | "outro";

export type MelodicLayer = "pad" | "bass" | "arp" | "lead" | "fx";

export type DrumKind = "kick" | "hatClosed" | "hatOpen" | "snare" | "perc";

export interface ChordSpec {
    degree: number;
    label: string;
    root: number;
    tones: number[];
}

export type Waveform = "sawtooth" | "triangle" | "square";

export interface SynthParams {
    padDetune: number;
    padCutoff: number;
    padAttack: number;
    padWave: Waveform;
    bassCutoff: number;
    bassResonance: number;
    arpDecay: number;
    arpCutoff: number;
    arpWave: Waveform;
    leadVibrato: number;
    leadWave: Waveform;
    sidechain: number;
    delayBeats: number;
    delayFeedback: number;
    delayMix: number;
    reverbMix: number;
    reverbDecay: number;
    stereoWidth: number;
}

export interface MotifNote {
    beat: number;
    degree: number;
    length: number;
}

export type MotifCharacter = "flowing" | "sparse" | "staccato";

export interface MusicConfig {
    seed: string;
    bpm: number;
    rootMidi: number;
    modeName: ModeName;
    scale: number[];
    progression: ChordSpec[];
    altProgression: ChordSpec[];
    leadMotifs: MotifNote[][];
    leadOctave: number;
    timbre: SynthParams;
}

export interface NoteEvent {
    type: "note";
    layer: MelodicLayer;
    bar: number;
    beat: number;
    time: number;
    duration: number;
    midi: number;
    velocity: number;
    pan: number;
    cutoff?: number;
}

export interface DrumEvent {
    type: "drum";
    layer: "drums";
    bar: number;
    beat: number;
    time: number;
    kind: DrumKind;
    velocity: number;
    pan: number;
}

export type MusicEvent = NoteEvent | DrumEvent;

export interface GeneratedBlock {
    index: number;
    startBar: number;
    bars: number;
    startTime: number;
    endTime: number;
    phase: SectionPhase;
    intensity: number;
    events: MusicEvent[];
}

export interface TrackPlan {
    config: MusicConfig;
    barsPerBlock: number;
    barDuration: number;
    beatDuration: number;
    totalBars: number | null;
    totalDuration: number | null;
}

export interface LayerLevels {
    pad: number;
    bass: number;
    arp: number;
    drums: number;
    lead: number;
    fx: number;
}

export type PlaybackStatus = "stopped" | "playing" | "rendering" | "ready" | "error";
