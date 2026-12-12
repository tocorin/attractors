import type { ChordSpec, ModeName } from "./types.ts";

export const MODES: Record<ModeName, { label: string; intervals: number[] }> = {
    aeolian: { label: "Эолийский (minor)", intervals: [0, 2, 3, 5, 7, 8, 10] },
    dorian: { label: "Дорийский", intervals: [0, 2, 3, 5, 7, 9, 10] },
    phrygian: { label: "Фригийский", intervals: [0, 1, 3, 5, 7, 8, 10] },
    harmonicMinor: { label: "Гармонический минор", intervals: [0, 2, 3, 5, 7, 8, 11] },
};

const DEGREE_LABELS: Record<ModeName, string[]> = {
    aeolian: ["i", "ii°", "III", "iv", "v", "VI", "VII"],
    dorian: ["i", "ii", "III", "IV", "v", "vi°", "VII"],
    phrygian: ["i", "bII", "III", "iv", "v", "VI", "bvii"],
    harmonicMinor: ["i", "ii°", "III+", "iv", "V", "VI", "vii°"],
};

export const ROOT_CANDIDATES = [38, 40, 41, 43, 45, 48] as const;

export function scalePitch(scale: number[], rootMidi: number, degree: number): number {
    const octaves = Math.floor(degree / 7);
    const index = ((degree % 7) + 7) % 7;
    return rootMidi + octaves * 12 + scale[index];
}

export function buildChord(rootMidi: number, scale: number[], mode: ModeName, degree: number, ninth: boolean): ChordSpec {
    const norm = ((degree % 7) + 7) % 7;
    const root = scalePitch(scale, rootMidi, norm);
    const tones = [
        root,
        scalePitch(scale, rootMidi, norm + 2),
        scalePitch(scale, rootMidi, norm + 4),
        scalePitch(scale, rootMidi, norm + 6),
    ];
    if (ninth) tones.push(scalePitch(scale, rootMidi, norm + 8));
    return { degree: norm, label: DEGREE_LABELS[mode][norm], root, tones };
}

export function midiToFrequency(midi: number): number {
    return 440 * Math.pow(2, (midi - 69) / 12);
}
