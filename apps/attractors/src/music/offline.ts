import { createTrackPlan, generateBlock } from "./generator.ts";
import { SynthGraph } from "./synth.ts";
import type { EqSettings, MixSettings } from "./synth.ts";
import type { MusicConfig, TrackPlan } from "./types.ts";

const SAMPLE_RATE = 44100;
const TAIL_SECONDS = 4.5;

export interface RenderResult {
    buffer: AudioBuffer;
    plan: TrackPlan;
}

export async function renderTrack(
    config: MusicConfig,
    durationMinutes: number,
    volume: number,
    onProgress: (fraction: number) => void,
    mix?: MixSettings,
    eq?: EqSettings,
): Promise<RenderResult> {
    const plan = createTrackPlan(config, durationMinutes);
    const duration = (plan.totalDuration ?? 120) + TAIL_SECONDS;
    const offline = new OfflineAudioContext(2, Math.ceil(duration * SAMPLE_RATE), SAMPLE_RATE);
    const graph = new SynthGraph(offline, config, volume, mix, eq);

    const blockCount = Math.ceil((plan.totalBars ?? 0) / plan.barsPerBlock);
    for (let i = 0; i < blockCount; i++) {
        const block = generateBlock(plan, i);
        for (const event of block.events) graph.scheduleEvent(event, 0);
    }
    onProgress(0.05);

    const checkpoints = [0.25, 0.55, 0.85];
    for (const point of checkpoints) {
        const time = point * duration;
        try {
            const suspension = offline.suspend(time);
            void suspension.then(() => {
                onProgress(0.05 + point * 0.85);
                void offline.resume().catch(() => undefined);
            });
        } catch {
            /* suspend unsupported: startRendering still completes */
        }
    }

    const buffer = await offline.startRendering();
    onProgress(1);
    return { buffer, plan };
}
