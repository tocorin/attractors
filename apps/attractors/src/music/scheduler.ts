import { createTrackPlan, generateBlock } from "./generator.ts";
import { SynthGraph } from "./synth.ts";
import type { EqBand, EqSettings, BusName, MixSettings } from "./synth.ts";
import type { MusicConfig, TrackPlan } from "./types.ts";

const LOOKAHEAD_SECONDS = 0.32;
const POLL_INTERVAL_MS = 40;

export interface PlayerSettings {
    mix: MixSettings;
    eq: EqSettings;
}

export interface PlayerCallbacks {
    onEnded?: () => void;
    onTick?: (elapsedSeconds: number, plan: TrackPlan) => void;
    onError?: (error: unknown) => void;
}

export class RealtimePlayer {
    private ctx: AudioContext | null = null;
    private graph: SynthGraph | null = null;
    private plan: TrackPlan | null = null;
    private timer: number | null = null;
    private endTimer: number | null = null;
    private tickTimer: number | null = null;
    private startTime = 0;
    private nextBlockIndex = 0;
    private stopped = true;

    async start(config: MusicConfig, volume: number, durationMinutes: number | undefined, callbacks: PlayerCallbacks, settings?: PlayerSettings): Promise<void> {
        await this.stop();
        this.stopped = false;
        const ctx = new AudioContext();
        this.ctx = ctx;
        try {
            await ctx.resume();
            this.graph = new SynthGraph(ctx, config, volume, settings?.mix, settings?.eq);
            this.plan = createTrackPlan(config, durationMinutes);
            this.startTime = ctx.currentTime + 0.12;
            this.nextBlockIndex = 0;
            this.pump(callbacks);
            this.timer = window.setInterval(() => {
                try {
                    this.pump(callbacks);
                } catch (error) {
                    callbacks.onError?.(error);
                    void this.stop();
                }
            }, POLL_INTERVAL_MS);
            if (this.plan.totalDuration !== null) {
                const remainingMs = Math.max(0, (this.startTime + this.plan.totalDuration - ctx.currentTime) * 1000);
                this.endTimer = window.setTimeout(() => {
                    callbacks.onEnded?.();
                    void this.stop();
                }, remainingMs + 350);
            }
            this.tickTimer = window.setInterval(() => {
                if (this.ctx && this.plan) callbacks.onTick?.(Math.max(0, this.ctx.currentTime - this.startTime), this.plan);
            }, 250);
        } catch (error) {
            await ctx.close().catch(() => undefined);
            this.ctx = null;
            this.stopped = true;
            throw error;
        }
    }

    private pump(callbacks: PlayerCallbacks): void {
        if (this.stopped || !this.ctx || !this.graph || !this.plan) return;
        const horizon = this.ctx.currentTime + LOOKAHEAD_SECONDS;
        let guard = 0;
        while (guard++ < 16) {
            const block = generateBlock(this.plan, this.nextBlockIndex);
            if (block.bars === 0) break;
            const blockStartAbs = this.startTime + block.startTime;
            if (blockStartAbs < horizon) {
                for (const event of block.events) this.graph.scheduleEvent(event, this.startTime);
                this.nextBlockIndex++;
            } else {
                break;
            }
        }
    }

    setVolume(volume: number): void {
        this.graph?.setVolume(volume);
    }

    setBusLevel(bus: BusName, level: number): void {
        this.graph?.setBusLevel(bus, level);
    }

    setEqBand(band: EqBand, db: number): void {
        this.graph?.setEqBand(band, db);
    }

    getSpectrum(): Uint8Array | null {
        return this.graph?.getSpectrum() ?? null;
    }

    async stop(): Promise<void> {
        this.stopped = true;
        if (this.timer !== null) window.clearInterval(this.timer);
        if (this.endTimer !== null) window.clearTimeout(this.endTimer);
        if (this.tickTimer !== null) window.clearInterval(this.tickTimer);
        this.timer = null;
        this.endTimer = null;
        this.tickTimer = null;
        this.graph?.stopAll(0.14);
        this.graph = null;
        const ctx = this.ctx;
        this.ctx = null;
        if (ctx && ctx.state !== "closed") {
            await new Promise((resolve) => setTimeout(resolve, 180));
            await ctx.close().catch(() => undefined);
        }
    }
}
