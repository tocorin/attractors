import test from "node:test";
import assert from "node:assert/strict";
import { createRng, SeededRng } from "./prng.ts";
import { buildChord } from "./theory.ts";
import {
    createMusicConfig,
    createTrackPlan,
    generateBlock,
    getBlockProgression,
    getPhaseAtBar,
    isChordTone,
    isPitchInScale,
} from "./generator.ts";
import type { GeneratedBlock, NoteEvent, TrackPlan } from "./types.ts";

function collectBlocks(plan: TrackPlan, count: number): GeneratedBlock[] {
    return Array.from({ length: count }, (_, i) => generateBlock(plan, i));
}

test("seeded PRNG produces identical streams for the same seed and different for others", () => {
    const a = new SeededRng(12345);
    const b = new SeededRng(12345);
    const c = new SeededRng(54321);
    const seqA = Array.from({ length: 32 }, () => a.next());
    const seqB = Array.from({ length: 32 }, () => b.next());
    const seqC = Array.from({ length: 32 }, () => c.next());
    assert.deepEqual(seqA, seqB);
    assert.notDeepEqual(seqA, seqC);
    for (const v of seqA) assert.ok(v >= 0 && v < 1);
});

test("same seed yields identical config and block events, different seeds diverge", () => {
    const configA1 = createMusicConfig("cosmic-drift-42");
    const configA2 = createMusicConfig("cosmic-drift-42");
    const configB = createMusicConfig("neon-highway-7");
    assert.deepEqual(configA1, configA2);

    const planA1 = createTrackPlan(configA1);
    const planA2 = createTrackPlan(configA2);
    const planB = createTrackPlan(configB);
    const blocksA1 = collectBlocks(planA1, 12);
    const blocksA2 = collectBlocks(planA2, 12);
    const blocksB = collectBlocks(planB, 12);

    assert.deepEqual(blocksA1, blocksA2);
    assert.notDeepEqual(
        blocksA1.flatMap((b) => b.events.map((e) => [e.time, e.type === "note" ? e.midi : e.kind])),
        blocksB.flatMap((b) => b.events.map((e) => [e.time, e.type === "note" ? e.midi : e.kind])),
    );
});

test("generated notes belong to the scale and bass/pad follow the bar chord", () => {
    for (const seed of ["alpha", "beta", "gamma", "delta"]) {
        const config = createMusicConfig(seed);
        const plan = createTrackPlan(config);
        for (let blockIdx = 0; blockIdx < 16; blockIdx++) {
            const block = generateBlock(plan, blockIdx);
            for (const event of block.events) {
                if (event.type !== "note") continue;
                assert.ok(
                    isPitchInScale(event.midi, config.rootMidi, config.scale),
                    `MIDI ${event.midi} in ${event.layer} outside ${config.modeName} scale`,
                );
                if (event.layer === "bass" || event.layer === "pad") {
                    const progression = getBlockProgression(config, blockIdx);
                    const chord = plan.totalBars !== null && event.bar === plan.totalBars - 1
                        ? config.progression[0]
                        : progression[event.bar % progression.length];
                    assert.ok(isChordTone(event.midi, chord), `${event.layer} note ${event.midi} is not a chord tone`);
                }
            }
        }
    }
});

test("diatonic chord builder returns in-scale triads and sevenths", () => {
    const config = createMusicConfig("chord-check");
    for (let degree = 0; degree < 7; degree++) {
        const chord = buildChord(config.rootMidi, config.scale, config.modeName, degree, true);
        for (const tone of chord.tones) {
            assert.ok(isPitchInScale(tone, config.rootMidi, config.scale));
        }
    }
});

test("event timings, durations and synthesis parameters stay within valid bounds", () => {
    const config = createMusicConfig("timing-check");
    const plan = createTrackPlan(config);
    assert.ok(config.bpm >= 74 && config.bpm <= 126);
    assert.ok(config.timbre.delayFeedback > 0 && config.timbre.delayFeedback < 0.5);
    assert.ok(config.timbre.delayMix > 0 && config.timbre.delayMix < 0.5);
    assert.ok(config.timbre.reverbMix > 0 && config.timbre.reverbMix < 0.5);
    assert.ok(config.timbre.reverbDecay >= 3 && config.timbre.reverbDecay <= 6);

    const blocks = collectBlocks(plan, 20);
    let previousTime = -1;
    for (const block of blocks) {
        assert.equal(block.startTime, block.startBar * plan.barDuration);
        assert.equal(block.endTime, block.startTime + block.bars * plan.barDuration);
        for (const event of block.events) {
            assert.ok(Number.isFinite(event.time) && event.time >= block.startTime);
            assert.ok(event.time >= previousTime);
            previousTime = event.time;
            const beats = (event.time - block.startTime) / plan.beatDuration;
            assert.ok(Math.abs(beats - Math.round(beats * 4) / 4) < 1e-6, `off-grid beat ${beats}`);
            assert.ok(event.velocity > 0 && event.velocity <= 1);
            assert.ok(event.pan >= -1 && event.pan <= 1);
            if (event.type === "note") {
                assert.ok(event.duration > 0 && event.duration <= plan.barDuration * 8);
                assert.ok(event.midi >= 30 && event.midi <= 90);
            }
        }
    }
});

test("finite track has intro, build, main, breakdown and outro with a clean ending", () => {
    const config = createMusicConfig("finite-track");
    const plan = createTrackPlan(config, 3);
    assert.ok(plan.totalBars !== null && plan.totalBars >= 48);
    const blocks: GeneratedBlock[] = [];
    for (let i = 0; i * plan.barsPerBlock < plan.totalBars!; i++) blocks.push(generateBlock(plan, i));
    const phases = new Set(blocks.flatMap((b) => Array.from({ length: b.bars }, (_, i) => getPhaseAtBar(b.startBar + i, plan.totalBars))));
    assert.deepEqual([...phases].sort(), ["breakdown", "build", "intro", "main", "outro"]);

    const lastBlock = blocks[blocks.length - 1];
    assert.equal(lastBlock.startBar + lastBlock.bars, plan.totalBars);
    for (const event of lastBlock.events) assert.ok(event.time < plan.totalDuration!);
    const lastPadChord = config.progression[0];
    const finalBar = plan.totalBars! - 1;
    const finalPadNotes = lastBlock.events.filter((e): e is NoteEvent => e.type === "note" && e.layer === "pad" && e.bar === finalBar);
    assert.ok(finalPadNotes.length >= 4);
    for (const note of finalPadNotes) assert.ok(isChordTone(note.midi, lastPadChord));
});

test("generating hundreds of infinite sections stays stable and bounded", () => {
    for (const seed of ["marathon-1", "marathon-2"]) {
        const config = createMusicConfig(seed);
        const plan = createTrackPlan(config);
        for (let i = 0; i < 400; i++) {
            const block = generateBlock(plan, i);
            assert.equal(block.bars, plan.barsPerBlock);
            assert.ok(block.events.length > 60 && block.events.length < 500);
            for (const event of block.events) {
                assert.ok(Number.isFinite(event.time));
                assert.ok(event.time >= block.startTime && event.time < block.endTime);
                assert.ok(event.velocity > 0 && event.velocity <= 1);
                if (event.type === "note") assert.ok(isPitchInScale(event.midi, config.rootMidi, config.scale));
            }
        }
    }
});

test("forked RNG streams are independent and reproducible", () => {
    const root = createRng("root-seed");
    const f1 = root.fork("block", 1).next();
    const f2 = root.fork("block", 2).next();
    assert.notEqual(f1, f2);
    assert.equal(root.fork("block", 1).next(), f1);
});
