import { createRng, hashSeed, SeededRng } from "./prng.ts";
import { buildChord, MODES, ROOT_CANDIDATES, scalePitch } from "./theory.ts";
import type {
    ChordSpec,
    DrumEvent,
    GeneratedBlock,
    ModeName,
    MotifCharacter,
    MotifNote,
    MusicConfig,
    MusicEvent,
    NoteEvent,
    SectionPhase,
    TrackPlan,
} from "./types.ts";

export const BEATS_PER_BAR = 4;
export const BARS_PER_BLOCK = 8;

const PROGRESSIONS: Record<ModeName, number[][]> = {
    aeolian: [[0, 5, 2, 6], [0, 3, 5, 6], [0, 6, 5, 2], [0, 2, 5, 6], [5, 2, 0, 6]],
    dorian: [[0, 3, 4, 0], [0, 5, 3, 0], [0, 6, 3, 4], [3, 0, 5, 4]],
    phrygian: [[0, 1, 6, 0], [0, 1, 5, 6], [0, 6, 1, 0], [1, 6, 0, 0]],
    harmonicMinor: [[0, 5, 3, 4], [0, 4, 5, 4], [0, 3, 5, 4], [0, 6, 3, 4]],
};

const INFINITE_CYCLE: SectionPhase[] = ["main", "main", "breakdown", "build", "main", "main"];

type BassStep = { beat: number; offset: number; length: number };

const BASS_CELLS: BassStep[][] = [
    [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5].map((beat, i) => ({ beat, offset: i === 3 || i === 7 ? 12 : 0, length: 0.42 })),
    [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5].map((beat, i) => ({ beat, offset: [0, 0, 12, 0, 0, 7, 0, 12][i], length: 0.42 })),
    [
        { beat: 0, offset: 0, length: 0.65 },
        { beat: 0.75, offset: 0, length: 0.6 },
        { beat: 1.5, offset: 12, length: 0.42 },
        { beat: 2, offset: 0, length: 0.65 },
        { beat: 2.75, offset: 7, length: 0.6 },
        { beat: 3.5, offset: 12, length: 0.42 },
    ],
    [
        { beat: 0, offset: 0, length: 0.42 },
        { beat: 0.5, offset: 0, length: 0.42 },
        { beat: 0.75, offset: 12, length: 0.2 },
        { beat: 1.5, offset: 0, length: 0.42 },
        { beat: 2, offset: 7, length: 0.42 },
        { beat: 2.5, offset: 0, length: 0.42 },
        { beat: 2.75, offset: 12, length: 0.2 },
        { beat: 3.5, offset: 0, length: 0.42 },
    ],
    [
        { beat: 0, offset: 0, length: 0.42 },
        { beat: 0.75, offset: 0, length: 0.42 },
        { beat: 1.5, offset: 0, length: 0.42 },
        { beat: 2, offset: 12, length: 0.42 },
        { beat: 3, offset: 0, length: 0.42 },
        { beat: 3.75, offset: 12, length: 0.2 },
    ],
    [
        { beat: 0, offset: 0, length: 0.3 },
        { beat: 0.25, offset: 0, length: 0.3 },
        { beat: 0.5, offset: 12, length: 0.2 },
        { beat: 1, offset: 0, length: 0.3 },
        { beat: 1.25, offset: 0, length: 0.3 },
        { beat: 1.5, offset: 12, length: 0.2 },
        { beat: 2, offset: 0, length: 0.3 },
        { beat: 2.25, offset: 0, length: 0.3 },
        { beat: 2.5, offset: 12, length: 0.2 },
        { beat: 3, offset: 0, length: 0.3 },
        { beat: 3.25, offset: 0, length: 0.3 },
        { beat: 3.5, offset: 12, length: 0.2 },
    ],
    [
        { beat: 0, offset: 0, length: 0.9 },
        { beat: 1.25, offset: 12, length: 0.3 },
        { beat: 2, offset: 0, length: 0.9 },
        { beat: 3.25, offset: 7, length: 0.55 },
    ],
    [
        { beat: 0.5, offset: 0, length: 0.42 },
        { beat: 1, offset: 12, length: 0.42 },
        { beat: 1.5, offset: 0, length: 0.42 },
        { beat: 2.5, offset: 0, length: 0.42 },
        { beat: 3, offset: 7, length: 0.42 },
    ],
];

const BASS_FILLS: BassStep[][] = [
    [
        { beat: 0, offset: 0, length: 0.42 },
        { beat: 1, offset: 0, length: 0.42 },
        { beat: 1.75, offset: 12, length: 0.2 },
        { beat: 2, offset: 0, length: 0.3 },
        { beat: 2.25, offset: 0, length: 0.3 },
        { beat: 2.5, offset: 12, length: 0.2 },
        { beat: 2.75, offset: 0, length: 0.2 },
        { beat: 3, offset: 12, length: 0.42 },
    ],
    [
        { beat: 0, offset: 0, length: 0.42 },
        { beat: 0.75, offset: 7, length: 0.42 },
        { beat: 1.5, offset: 0, length: 0.42 },
        { beat: 2, offset: 0, length: 0.42 },
        { beat: 3, offset: 12, length: 0.42 },
        { beat: 3.75, offset: 12, length: 0.2 },
    ],
    [
        { beat: 0, offset: 0, length: 0.42 },
        { beat: 1, offset: 0, length: 0.42 },
        { beat: 1.5, offset: 12, length: 0.2 },
        { beat: 1.75, offset: 12, length: 0.2 },
        { beat: 2, offset: 0, length: 0.42 },
        { beat: 3, offset: 7, length: 0.6 },
    ],
];

const KICK_PATTERNS: Array<Array<{ beat: number; velocity: number }>> = [
    [0, 1, 2, 3].map((beat) => ({ beat, velocity: 1 })),
    [{ beat: 0, velocity: 1 }, { beat: 1, velocity: 0.9 }, { beat: 2.5, velocity: 0.95 }, { beat: 3, velocity: 1 }],
    [{ beat: 0, velocity: 1 }, { beat: 0.75, velocity: 0.7 }, { beat: 2, velocity: 1 }, { beat: 3.5, velocity: 0.8 }],
    [{ beat: 0, velocity: 1 }, { beat: 1, velocity: 0.85 }, { beat: 2, velocity: 0.85 }, { beat: 2.75, velocity: 0.9 }, { beat: 3, velocity: 1 }],
    [{ beat: 0, velocity: 1 }, { beat: 2, velocity: 0.95 }],
];

const HAT_ACCENT_SHAPES = [
    [1, 0.7, 0.85, 0.7, 1, 0.7, 0.85, 0.75],
    [1, 0.55, 0.9, 0.65, 0.8, 0.55, 1, 0.7],
    [1, 0.6, 0.8, 0.6, 1, 0.5, 0.85, 0.6],
];

const ARP_SHAPES = [
    [0, 1, 2, 3, 4, 5, 4, 3],
    [0, 1, 2, 3, 5, 4, 2, 1],
    [0, 2, 4, 1, 3, 5, 2, 4],
    [0, 3, 2, 4, 1, 3, 5, 2],
    [5, 4, 3, 2, 1, 0, 1, 2],
];

function buildProgression(
    rng: SeededRng,
    rootMidi: number,
    scale: number[],
    modeName: ModeName,
    degrees: number[],
): ChordSpec[] {
    return degrees.map((degree, index) =>
        buildChord(rootMidi, scale, modeName, index === degrees.length - 1 && rng.chance(0.18) ? 0 : degree, rng.chance(0.45)),
    );
}

export function createMusicConfig(seed: string): MusicConfig {
    const rng = createRng(seed, "config");
    const bpmRoll = rng.next();
    const bpm = bpmRoll < 0.3 ? rng.int(74, 86) : bpmRoll < 0.8 ? rng.int(88, 110) : rng.int(112, 126);
    const rootMidi = rng.pick(ROOT_CANDIDATES);
    const modeName = rng.pick<ModeName>(["aeolian", "aeolian", "dorian", "phrygian", "harmonicMinor"]);
    const scale = MODES[modeName].intervals;
    const template = rng.pick(PROGRESSIONS[modeName]);
    const length = rng.int(3, 6);
    const degrees: number[] = [];
    for (let i = 0; i < length; i++) {
        const degree = i < template.length ? template[i] : rng.int(0, 6);
        degrees.push(degree === degrees[i - 1] ? (degree + 2) % 7 : degree);
    }
    const progression = buildProgression(rng, rootMidi, scale, modeName, degrees);
    const firstCharacter = rng.pick<MotifCharacter>(["flowing", "sparse", "staccato"]);
    const secondCharacter = rng.pick<MotifCharacter>(["flowing", "sparse", "staccato"].filter((c) => c !== firstCharacter) as MotifCharacter[]);
    const leadMotifs = [buildLeadMotif(rng, firstCharacter), buildLeadMotif(rng, secondCharacter)];
    const altTemplate = rng.pick(PROGRESSIONS[modeName].filter((t) => t !== template));
    const altDegrees: number[] = [];
    for (let i = 0; i < length; i++) {
        const degree = i < altTemplate.length ? altTemplate[i] : rng.int(0, 6);
        altDegrees.push(degree === altDegrees[i - 1] ? (degree + 2) % 7 : degree);
    }
    const altProgression = buildProgression(rng, rootMidi, scale, modeName, altDegrees);
    const leadOctave = rng.pick([24, 36]);
    return {
        seed,
        bpm,
        rootMidi,
        modeName,
        scale,
        progression,
        altProgression,
        leadMotifs,
        leadOctave,
        timbre: {
            padDetune: rng.float(8, 18),
            padCutoff: rng.float(750, 1450),
            padAttack: rng.float(1.1, 2.4),
            padWave: rng.pick(["sawtooth", "sawtooth", "triangle"]),
            bassCutoff: rng.float(380, 780),
            bassResonance: rng.float(2.5, 5.5),
            arpDecay: rng.float(0.18, 0.32),
            arpCutoff: rng.float(1500, 2900),
            arpWave: rng.pick(["sawtooth", "triangle", "square", "sawtooth"]),
            leadVibrato: rng.float(8, 18),
            leadWave: rng.pick(["sawtooth", "square", "triangle"]),
            sidechain: rng.chance(0.65) ? rng.float(0.25, 0.55) : 0,
            delayBeats: rng.pick([0.5, 0.75, 0.75, 1, 1.5]),
            delayFeedback: rng.float(0.26, 0.4),
            delayMix: rng.float(0.2, 0.32),
            reverbMix: rng.float(0.24, 0.36),
            reverbDecay: rng.float(3.6, 5.4),
            stereoWidth: rng.float(0.5, 0.9),
        },
    };
}

export function getBlockProgression(config: MusicConfig, blockIndex: number): ChordSpec[] {
    return hashSeed(config.seed, "alt-prog", blockIndex) % 4 === 0 ? config.altProgression : config.progression;
}

export function createTrackPlan(config: MusicConfig, durationMinutes?: number): TrackPlan {
    const beatDuration = 60 / config.bpm;
    const barDuration = BEATS_PER_BAR * beatDuration;
    if (durationMinutes === undefined) {
        return { config, barsPerBlock: BARS_PER_BLOCK, barDuration, beatDuration, totalBars: null, totalDuration: null };
    }
    const totalBars = Math.min(160, Math.max(16, Math.round((durationMinutes * 60) / barDuration / 4) * 4));
    return { config, barsPerBlock: BARS_PER_BLOCK, barDuration, beatDuration, totalBars, totalDuration: totalBars * barDuration };
}

export function getPhaseAtBar(bar: number, totalBars: number | null): SectionPhase {
    if (totalBars !== null) {
        const introBars = Math.max(4, Math.round(totalBars * 0.1));
        const outroBars = Math.max(4, Math.round(totalBars * 0.1));
        if (bar >= totalBars - outroBars) return "outro";
        if (bar < introBars) return "intro";
        const body = totalBars - introBars - outroBars;
        const buildEnd = introBars + Math.round(body * 0.24);
        const breakdownStart = introBars + Math.round(body * 0.56);
        const breakdownEnd = introBars + Math.round(body * 0.72);
        if (bar < buildEnd) return "build";
        if (bar >= breakdownStart && bar < breakdownEnd) return "breakdown";
        return "main";
    }
    const blockIndex = Math.floor(bar / BARS_PER_BLOCK);
    if (blockIndex === 0) return "intro";
    if (blockIndex === 1) return "build";
    return INFINITE_CYCLE[(blockIndex - 2) % INFINITE_CYCLE.length];
}

export function getPhaseIntensity(phase: SectionPhase, bar: number, totalBars: number | null): number {
    switch (phase) {
        case "intro": return 0.38;
        case "build": return 0.68;
        case "main": return 1;
        case "breakdown": return 0.45;
        case "outro": return totalBars ? Math.max(0.15, 1 - (bar - (totalBars - Math.max(4, Math.round(totalBars * 0.1)))) / 4) : 0.3;
    }
}

export function isPitchInScale(midi: number, rootMidi: number, scale: number[]): boolean {
    const rel = (((midi - rootMidi) % 12) + 12) % 12;
    return scale.includes(rel);
}

export function isChordTone(midi: number, chord: ChordSpec): boolean {
    const rel = (((midi - chord.root) % 12) + 12) % 12;
    return chord.tones.some((tone) => (((tone - chord.root) % 12) + 12) % 12 === rel);
}

function addNote(
    events: MusicEvent[],
    layer: NoteEvent["layer"],
    bar: number,
    beat: number,
    barStart: number,
    beatDuration: number,
    durationBeats: number,
    midi: number,
    velocity: number,
    pan: number,
    cutoff?: number,
): void {
    events.push({
        type: "note",
        layer,
        bar,
        beat,
        time: barStart + beat * beatDuration,
        duration: durationBeats * beatDuration,
        midi,
        velocity,
        pan,
        cutoff,
    });
}

function addDrum(
    events: MusicEvent[],
    bar: number,
    beat: number,
    barStart: number,
    beatDuration: number,
    kind: DrumEvent["kind"],
    velocity: number,
    pan = 0,
): void {
    events.push({ type: "drum", layer: "drums", bar, beat, time: barStart + beat * beatDuration, kind, velocity, pan });
}

function foldPitch(midi: number, min: number, max: number): number {
    let result = midi;
    while (result > max) result -= 12;
    while (result < min) result += 12;
    return result;
}

function buildLeadMotif(rng: SeededRng, character: MotifCharacter): MotifNote[] {
    const pools: Record<MotifCharacter, { starts: number[]; lengths: number[]; gaps: number[]; count: [number, number] }> = {
        flowing: { starts: [0, 0.5, 1], lengths: [0.5, 1, 1], gaps: [0.25, 0.5, 0.5, 1], count: [3, 5] },
        sparse: { starts: [0, 1, 2], lengths: [1.5, 2, 3], gaps: [0.5, 1, 1.5], count: [2, 4] },
        staccato: { starts: [0.5, 0.75, 1.5, 2.5], lengths: [0.25, 0.5, 0.5], gaps: [0, 0.25, 0.5], count: [4, 6] },
    };
    const pool = pools[character];
    const motif: MotifNote[] = [];
    let beat = rng.pick(pool.starts);
    let degree = rng.pick([0, 2, 4]);
    const count = rng.int(pool.count[0], pool.count[1]);
    for (let i = 0; i < count; i++) {
        const length = i === count - 1 ? rng.pick([1.5, 2]) : rng.pick(pool.lengths);
        motif.push({ beat, degree, length });
        beat += length + rng.pick(pool.gaps);
        if (beat > 3.5) break;
        const step = i === count - 2 ? -degree : rng.pick([-2, -1, 1, 2, 1, -1]);
        degree += step;
    }
    return motif;
}

export function generateBlock(plan: TrackPlan, blockIndex: number): GeneratedBlock {
    const { config, barsPerBlock, barDuration, beatDuration, totalBars } = plan;
    const startBar = blockIndex * barsPerBlock;
    const bars = totalBars === null ? barsPerBlock : Math.max(0, Math.min(barsPerBlock, totalBars - startBar));
    const rng = createRng(config.seed, "block", blockIndex);
    const events: MusicEvent[] = [];
    const bassCell = rng.pick(BASS_CELLS);
    const bassFill = rng.pick(BASS_FILLS);
    const bassArticulation = rng.pick([0.62, 1, 1, 1.35]);
    const arpShape = rng.pick(ARP_SHAPES);
    const leadVariant = rng.pick(["full", "full", "fragment", "shift", "high"] as const);
    const fxDensity = rng.float(0.25, 0.9);
    const progression = getBlockProgression(config, blockIndex);
    const bassDropBars = new Set<number>();
    if (rng.chance(0.3)) {
        for (let n = 0; n < rng.int(1, 2); n++) bassDropBars.add(rng.int(1, Math.max(1, bars - 1)));
    }
    const arpSparse = rng.chance(0.3);
    const kickDropFirst = rng.chance(0.15);
    const blockMotif = rng.pick(config.leadMotifs);
    const leadEveryBar = rng.chance(0.3);

    for (let i = 0; i < bars; i++) {
        const bar = startBar + i;
        const phase = getPhaseAtBar(bar, totalBars);
        const intensity = getPhaseIntensity(phase, bar, totalBars);
        const barStart = bar * barDuration;
        const isLastBar = totalBars !== null && bar === totalBars - 1;
        const barRng = rng.fork("rhythm", bar);
        const hatCell = barRng.int(0, 2);
        const kickPattern = barRng.pick(KICK_PATTERNS);
        const hatAccents = barRng.pick(HAT_ACCENT_SHAPES);
        const isBlockEnd = i === bars - 1;
        const chord = isLastBar ? config.progression[0] : progression[bar % progression.length];
        const padBase = config.rootMidi + 12;
        const arpNote = (index: number) => foldPitch(padBase + 12 + (chord.tones[arpShape[index % arpShape.length] % 4] - config.rootMidi), 69, 86);

        const padVoices = [chord.tones[0], chord.tones[1], chord.tones[2], chord.tones[3]];
        padVoices.forEach((tone, voiceIndex) => {
            addNote(
                events, "pad", bar, 0, barStart, beatDuration,
                phase === "outro" && i === bars - 1 ? 7.5 : 4.1,
                padBase + (tone - config.rootMidi),
                0.5 + intensity * 0.12,
                [-0.55, -0.18, 0.18, 0.55][voiceIndex] * config.timbre.stereoWidth,
                config.timbre.padCutoff * (0.75 + intensity * 0.5),
            );
        });

        if (phase === "intro") {
            addNote(events, "bass", bar, 0, barStart, beatDuration, 3.6, chord.root, 0.5, 0);
            for (let step = 0; step < 8; step++) {
                if (step % 2 === 1 && !rng.chance(0.55)) continue;
                const midi = arpNote(step);
                addNote(events, "arp", bar, step * 0.5, barStart, beatDuration, 0.38, midi, 0.28, Math.sin(step) * 0.3, config.timbre.arpCutoff * 0.7);
            }
        } else if (phase === "build") {
            if (!bassDropBars.has(i)) {
                const bassSteps = isBlockEnd && barRng.chance(0.6) ? bassFill : bassCell;
                for (const step of bassSteps) {
                    addNote(events, "bass", bar, step.beat, barStart, beatDuration, step.length * bassArticulation, chord.root + (step.offset >= 12 ? 12 : 0), step.beat % 1 === 0 ? 0.85 : 0.65, 0);
                }
            }
            if (!(arpSparse && i % 2 === 1)) {
                for (let step = 0; step < 16; step += 2) {
                    const midi = arpNote(step / 2);
                    addNote(events, "arp", bar, step * 0.25, barStart, beatDuration, 0.34, midi, 0.34, Math.sin(step * 0.8) * 0.35, config.timbre.arpCutoff * 0.85);
                }
            }
        } else if (phase === "main") {
            if (!bassDropBars.has(i)) {
                const bassSteps = isBlockEnd && barRng.chance(0.6) ? bassFill : bassCell;
                for (const step of bassSteps) {
                    addNote(events, "bass", bar, step.beat, barStart, beatDuration, step.length * bassArticulation, chord.root + (step.offset >= 12 ? 12 : 0), step.beat % 1 === 0 ? 0.92 : 0.7, 0);
                }
            }
            if (!(arpSparse && i % 2 === 1)) {
                for (let step = 0; step < 16; step++) {
                    if (step === 15 && rng.chance(0.4)) continue;
                    const midi = arpNote(step);
                    addNote(events, "arp", bar, step * 0.25, barStart, beatDuration, 0.2, midi, step % 4 === 0 ? 0.46 : 0.3, Math.sin(step * 0.9) * 0.45 * config.timbre.stereoWidth, config.timbre.arpCutoff);
                }
            }
        } else if (phase === "breakdown") {
            addNote(events, "bass", bar, 0, barStart, beatDuration, 2.2, chord.root, 0.55, 0);
            for (let step = 0; step < 8; step++) {
                if (step % 2 === 1) continue;
                const midi = arpNote(step);
                addNote(events, "arp", bar, step * 0.5, barStart, beatDuration, 0.42, midi, 0.28, Math.sin(step) * 0.4, config.timbre.arpCutoff * 0.75);
            }
        } else if (i === 0) {
            addNote(events, "bass", bar, 0, barStart, beatDuration, 3.8, chord.root, 0.65, 0);
        }

        if (phase === "build" || phase === "main") {
            const kickScale = phase === "main" ? 1 : 0.88;
            if (!(kickDropFirst && i === 0)) {
                for (const { beat, velocity } of kickPattern) addDrum(events, bar, beat, barStart, beatDuration, "kick", velocity * kickScale);
            }
            const snareBeats = phase === "main" ? [1, 3] : bar % 2 === 1 ? [3] : [];
            for (const beat of snareBeats) addDrum(events, bar, beat, barStart, beatDuration, "snare", 0.82);
            if (phase === "main" && !isBlockEnd && barRng.chance(0.35)) {
                for (const beat of [1.25, 3.25]) addDrum(events, bar, beat, barStart, beatDuration, "snare", 0.3, 0.08);
            }
            if (phase === "main" && isBlockEnd) {
                for (const [beat, velocity] of [[3, 0.55], [3.25, 0.68], [3.5, 0.78], [3.75, 0.88]] as Array<[number, number]>) {
                    addDrum(events, bar, beat, barStart, beatDuration, "snare", velocity, 0.1);
                }
            }
            for (let step = 0; step < 8; step++) {
                const beat = step * 0.5;
                if (hatCell === 2 && step % 2 === 0) continue;
                addDrum(events, bar, beat, barStart, beatDuration, "hatClosed", (step % 2 === 0 ? 0.42 : 0.28) * hatAccents[step], 0.18);
            }
            if (hatCell === 1) addDrum(events, bar, 3.75, barStart, beatDuration, "hatClosed", 0.3 * hatAccents[7], 0.18);
            if (phase === "main" && (barRng.chance(0.72) || bar % 2 === 1)) {
                for (const beat of [0.5, 1.5, 2.5, 3.5]) addDrum(events, bar, beat, barStart, beatDuration, "hatOpen", 0.38, 0.25);
            }
            if (phase === "main" && rng.chance(0.5)) {
                for (const beat of [0.75, 2.75]) addDrum(events, bar, beat, barStart, beatDuration, "perc", 0.24, -0.35);
            }
        } else if (phase === "breakdown") {
            addDrum(events, bar, 0, barStart, beatDuration, "kick", 0.65);
            addDrum(events, bar, 2, barStart, beatDuration, "snare", 0.42, -0.1);
        }

        if ((phase === "main" && (leadEveryBar || bar % 2 === 0) && rng.chance(0.72)) || (phase === "breakdown" && bar % 2 === 0)) {
            const motif = leadVariant === "fragment" || phase === "breakdown" ? blockMotif.slice(0, 3) : blockMotif;
            const transpose = chord.degree - progression[0].degree + (leadVariant === "high" ? 2 : 0);
            for (const m of motif) {
                const beat = leadVariant === "shift" ? m.beat + 0.5 : m.beat;
                if (beat > 3.5) continue;
                const midi = foldPitch(scalePitch(config.scale, config.rootMidi + config.leadOctave, m.degree + transpose), 67, 79);
                if (!isPitchInScale(midi, config.rootMidi, config.scale)) continue;
                addNote(events, "lead", bar, beat, barStart, beatDuration, m.length * 0.92, midi, 0.42 + rng.next() * 0.16, -0.15, 2200);
            }
        }

        if (bar % 4 === 0 && phase !== "outro" && rng.chance(fxDensity)) {
            const fxCount = rng.chance(0.4) ? 2 : 1;
            const usedBeats = new Set<number>();
            for (let fx = 0; fx < fxCount; fx++) {
                const shimmerMidi = foldPitch(chord.tones[rng.int(1, 3)] + rng.pick([24, 36]), 79, 90);
                let fxBeat = rng.pick([0, 1.5, 2]);
                if (usedBeats.has(fxBeat)) fxBeat = rng.pick([0.5, 1, 2.5, 3]);
                usedBeats.add(fxBeat);
                addNote(events, "fx", bar, fxBeat, barStart, beatDuration, 2.6, shimmerMidi, 0.26, rng.pick([-0.6, 0.6]), 3200);
            }
        }
    }

    const startTime = startBar * barDuration;
    const endTime = startTime + bars * barDuration;
    const phase = getPhaseAtBar(startBar, totalBars);
    return {
        index: blockIndex,
        startBar,
        bars,
        startTime,
        endTime,
        phase,
        intensity: getPhaseIntensity(phase, startBar, totalBars),
        events: events.sort((a, b) => a.time - b.time),
    };
}
