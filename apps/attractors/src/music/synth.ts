import { createRng, SeededRng } from "./prng.ts";
import { midiToFrequency } from "./theory.ts";
import type { DrumKind, MusicConfig, MusicEvent, NoteEvent } from "./types.ts";

export type BusName = "pad" | "bass" | "arp" | "drums" | "lead" | "fx";
export type EqBand = "low" | "mid" | "high";
export type MixSettings = Partial<Record<BusName, number>>;
export type EqSettings = Partial<Record<EqBand, number>>;

const BUS_LEVELS: Record<BusName, number> = { pad: 0.34, bass: 0.32, arp: 0.3, drums: 0.5, lead: 0.28, fx: 0.22 };

const EQ_BANDS: Record<EqBand, { type: BiquadFilterType; frequency: number; q?: number }> = {
    low: { type: "lowshelf", frequency: 220 },
    mid: { type: "peaking", frequency: 1000, q: 0.9 },
    high: { type: "highshelf", frequency: 3400 },
};

export const BUS_LABELS: Record<BusName, string> = { pad: "Пэд", bass: "Бас", arp: "Арп", drums: "Ударные", lead: "Лид", fx: "FX" };
export const EQ_LABELS: Record<EqBand, string> = { low: "Низкие", mid: "Середина", high: "Высокие" };
export const EQ_MIN_DB = -12;
export const EQ_MAX_DB = 12;

function makeNoiseBuffer(ctx: BaseAudioContext, rng: SeededRng): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * 2);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = rng.next() * 2 - 1;
    return buffer;
}

function makeImpulseResponse(ctx: BaseAudioContext, seconds: number, rng: SeededRng): AudioBuffer {
    const length = Math.max(1, Math.floor(ctx.sampleRate * seconds));
    const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let channel = 0; channel < 2; channel++) {
        const data = buffer.getChannelData(channel);
        let smoothed = 0;
        for (let i = 0; i < length; i++) {
            const t = i / ctx.sampleRate;
            const envelope = Math.exp((-4.2 * t) / seconds) * (1 - Math.exp(-t * 90));
            smoothed = smoothed * 0.72 + (rng.next() * 2 - 1) * 0.28;
            data[i] = smoothed * envelope * 0.85;
        }
    }
    return buffer;
}

export class SynthGraph {
    readonly ctx: BaseAudioContext;
    readonly config: MusicConfig;
    private readonly rng: SeededRng;
    private readonly masterGain: GainNode;
    private readonly compressor: DynamicsCompressorNode;
    private readonly buses: Record<BusName, GainNode>;
    private readonly eqFilters: Record<EqBand, BiquadFilterNode>;
    private readonly graphNodes: AudioNode[] = [];
    private readonly noiseBuffer: AudioBuffer;
    private readonly analyser: AnalyserNode;
    private readonly sidechainDips: Array<{ time: number; depth: number }> = [];
    private readonly active = new Set<AudioScheduledSourceNode>();
    private readonly isOffline: boolean;
    private disposed = false;

    constructor(ctx: BaseAudioContext, config: MusicConfig, volume = 0.8, mix: MixSettings = {}, eq: EqSettings = {}) {
        this.ctx = ctx;
        this.config = config;
        this.isOffline = "startRendering" in ctx;
        this.rng = createRng(config.seed, "audio");
        const beatDuration = 60 / config.bpm;
        const t = config.timbre;

        this.masterGain = ctx.createGain();
        let eqInput: AudioNode = this.masterGain;
        this.eqFilters = {} as Record<EqBand, BiquadFilterNode>;
        for (const band of Object.keys(EQ_BANDS) as EqBand[]) {
            const spec = EQ_BANDS[band];
            const filter = ctx.createBiquadFilter();
            filter.type = spec.type;
            filter.frequency.value = spec.frequency;
            if (spec.q !== undefined) filter.Q.value = spec.q;
            filter.gain.value = eq[band] ?? 0;
            eqInput.connect(filter);
            eqInput = filter;
            this.eqFilters[band] = filter;
        }
        this.compressor = ctx.createDynamicsCompressor();
        this.compressor.threshold.value = -14;
        this.compressor.knee.value = 18;
        this.compressor.ratio.value = 4;
        this.compressor.attack.value = 0.008;
        this.compressor.release.value = 0.24;
        eqInput.connect(this.compressor);
        this.analyser = ctx.createAnalyser();
        this.analyser.fftSize = 256;
        this.analyser.smoothingTimeConstant = 0.82;
        this.compressor.connect(this.analyser);
        this.analyser.connect(ctx.destination);
        this.setVolume(volume);

        const delaySend = ctx.createGain();
        delaySend.gain.value = 1;
        const reverbSend = ctx.createGain();
        reverbSend.gain.value = 1;

        this.buses = {
            pad: this.makeBus(mix.pad ?? BUS_LEVELS.pad, 0.35, 0.4, delaySend, reverbSend),
            bass: this.makeBus(mix.bass ?? BUS_LEVELS.bass, 0.04, 0.08, delaySend, reverbSend),
            arp: this.makeBus(mix.arp ?? BUS_LEVELS.arp, 0.55, 0.34, delaySend, reverbSend),
            drums: this.makeBus(mix.drums ?? BUS_LEVELS.drums, 0.14, 0.18, delaySend, reverbSend),
            lead: this.makeBus(mix.lead ?? BUS_LEVELS.lead, 0.7, 0.62, delaySend, reverbSend),
            fx: this.makeBus(mix.fx ?? BUS_LEVELS.fx, 0.8, 0.85, delaySend, reverbSend),
        };

        const delayL = ctx.createDelay(2);
        const delayR = ctx.createDelay(2);
        delayL.delayTime.value = Math.min(1.8, t.delayBeats * beatDuration);
        delayR.delayTime.value = Math.min(1.8, t.delayBeats * beatDuration * 0.5 + beatDuration * 0.5);
        const panL = ctx.createStereoPanner();
        const panR = ctx.createStereoPanner();
        panL.pan.value = -0.68 * t.stereoWidth;
        panR.pan.value = 0.68 * t.stereoWidth;
        const feedbackFilter = ctx.createBiquadFilter();
        feedbackFilter.type = "lowpass";
        feedbackFilter.frequency.value = 2400;
        const feedbackGain = ctx.createGain();
        feedbackGain.gain.value = Math.min(0.45, t.delayFeedback);
        const wetDelay = ctx.createGain();
        wetDelay.gain.value = t.delayMix;

        delaySend.connect(delayL);
        delayL.connect(panL);
        panL.connect(wetDelay);
        delayR.connect(panR);
        panR.connect(wetDelay);
        wetDelay.connect(this.masterGain);
        delayL.connect(feedbackFilter);
        feedbackFilter.connect(feedbackGain);
        feedbackGain.connect(delayR);
        delayR.connect(delayL);

        const convolver = ctx.createConvolver();
        convolver.buffer = makeImpulseResponse(ctx, t.reverbDecay, this.rng.fork("reverb"));
        const wetReverb = ctx.createGain();
        wetReverb.gain.value = t.reverbMix;
        reverbSend.connect(convolver);
        convolver.connect(wetReverb);
        wetReverb.connect(this.masterGain);

        this.noiseBuffer = makeNoiseBuffer(ctx, this.rng.fork("noise"));
        this.graphNodes.push(
            this.masterGain, this.compressor, this.analyser, delaySend, reverbSend, delayL, delayR, panL, panR,
            feedbackFilter, feedbackGain, wetDelay, convolver, wetReverb, ...Object.values(this.eqFilters),
        );
    }

    setBusLevel(bus: BusName, level: number): void {
        if (this.disposed) return;
        const clamped = Math.max(0, Math.min(1.5, level));
        this.buses[bus].gain.setTargetAtTime(clamped, this.ctx.currentTime, 0.02);
    }

    setEqBand(band: EqBand, db: number): void {
        if (this.disposed) return;
        const clamped = Math.max(EQ_MIN_DB, Math.min(EQ_MAX_DB, db));
        this.eqFilters[band].gain.setTargetAtTime(clamped, this.ctx.currentTime, 0.02);
    }

    private makeBus(level: number, delayAmount: number, reverbAmount: number, delaySend: GainNode, reverbSend: GainNode): GainNode {
        const bus = this.ctx.createGain();
        bus.gain.value = level;
        const delayTap = this.ctx.createGain();
        delayTap.gain.value = delayAmount;
        const reverbTap = this.ctx.createGain();
        reverbTap.gain.value = reverbAmount;
        bus.connect(this.masterGain);
        bus.connect(delayTap);
        delayTap.connect(delaySend);
        bus.connect(reverbTap);
        reverbTap.connect(reverbSend);
        this.graphNodes.push(bus, delayTap, reverbTap);
        return bus;
    }

    setVolume(volume: number): void {
        const clamped = Math.max(0, Math.min(1, volume));
        if (!this.disposed) this.masterGain.gain.setTargetAtTime(1.15 * clamped, this.ctx.currentTime, 0.02);
    }

    getSpectrum(): Uint8Array | null {
        if (this.disposed) return null;
        const data = new Uint8Array(this.analyser.frequencyBinCount);
        this.analyser.getByteFrequencyData(data);
        return data;
    }

    scheduleEvent(event: MusicEvent, timeOffset: number): void {
        if (this.disposed) return;
        const when = Math.max(this.ctx.currentTime, timeOffset + event.time);
        if (event.type === "drum") {
            if (event.kind === "kick" && this.config.timbre.sidechain > 0) {
                while (this.sidechainDips.length > 0 && this.sidechainDips[0].time < when - 30) this.sidechainDips.shift();
                this.sidechainDips.push({ time: when, depth: this.config.timbre.sidechain });
            }
            this.scheduleDrum(event.kind, event.velocity, event.pan, when);
        } else {
            this.scheduleNote(event, when);
        }
    }

    private track(source: AudioScheduledSourceNode, cleanupNodes: AudioNode[], when: number, stopAt: number, offset?: number): void {
        this.active.add(source);
        source.onended = () => {
            this.active.delete(source);
            source.disconnect();
            for (const node of cleanupNodes) node.disconnect();
        };
        if (source instanceof AudioBufferSourceNode && offset !== undefined) source.start(when, offset);
        else source.start(when);
        source.stop(stopAt);
    }

    private buildVoice(chain: AudioNode[], sources: AudioScheduledSourceNode[], bus: GainNode, when: number, stopAt: number): void {
        for (let i = 0; i < chain.length - 1; i++) chain[i].connect(chain[i + 1]);
        chain[chain.length - 1].connect(bus);
        const cleanup = [...chain, ...sources];
        for (const source of sources) this.track(source, cleanup, when, stopAt);
    }

    private scheduleNote(event: NoteEvent, when: number): void {
        const ctx = this.ctx;
        const freq = midiToFrequency(event.midi);
        const dur = event.duration;
        const vel = event.velocity;
        const t = this.config.timbre;
        const amp = ctx.createGain();
        const filter = ctx.createBiquadFilter();
        const panner = ctx.createStereoPanner();
        panner.pan.setValueAtTime(event.pan, when);

        if (event.layer === "pad") {
            const cutoff = event.cutoff ?? t.padCutoff;
            filter.type = "lowpass";
            filter.Q.value = 0.7;
            filter.frequency.setValueAtTime(cutoff * 0.4, when);
            filter.frequency.linearRampToValueAtTime(cutoff, when + t.padAttack * 1.3);
            filter.frequency.setTargetAtTime(cutoff * 0.62, when + t.padAttack * 1.3, dur * 0.4);
            const attack = Math.min(t.padAttack, dur * 0.45);
            amp.gain.setValueAtTime(0.0001, when);
            amp.gain.exponentialRampToValueAtTime(vel * 0.13, when + attack);
            amp.gain.setTargetAtTime(vel * 0.1, when + attack, 0.6);
            amp.gain.setTargetAtTime(0.0001, when + Math.max(attack, dur - 1.1), 0.32);
            const sources = [-t.padDetune, t.padDetune].map((detune) => {
                const osc = ctx.createOscillator();
                osc.type = t.padWave;
                osc.frequency.value = freq;
                osc.detune.value = detune;
                osc.connect(filter);
                return osc;
            });
            this.buildVoice([filter, amp, panner], sources, this.buses.pad, when, when + dur + 0.15);
        } else if (event.layer === "bass") {
            filter.type = "lowpass";
            filter.Q.value = t.bassResonance;
            filter.frequency.setValueAtTime(t.bassCutoff * 2.4, when);
            filter.frequency.exponentialRampToValueAtTime(Math.max(80, t.bassCutoff), when + 0.16);
            const sustain = vel * 0.18;
            amp.gain.setValueAtTime(0.0001, when);
            amp.gain.exponentialRampToValueAtTime(vel * 0.32, when + 0.006);
            amp.gain.setTargetAtTime(sustain, when + 0.06, 0.08);
            amp.gain.setTargetAtTime(0.0001, when + Math.max(0.08, dur - 0.04), 0.018);
            if (t.sidechain > 0) {
                const duckTo = sustain * (1 - t.sidechain);
                for (const dip of this.sidechainDips) {
                    if (dip.time < when - 0.005 || dip.time > when + dur) continue;
                    const k = Math.max(when + 0.005, dip.time);
                    amp.gain.setTargetAtTime(duckTo, k, 0.004);
                    amp.gain.setTargetAtTime(sustain, k + 0.07, 0.1);
                }
            }
            const osc = ctx.createOscillator();
            osc.type = "sawtooth";
            osc.frequency.value = freq;
            const sub = ctx.createOscillator();
            sub.type = "sine";
            sub.frequency.value = freq;
            const subGain = ctx.createGain();
            subGain.gain.value = 0.38;
            osc.connect(filter);
            sub.connect(subGain);
            subGain.connect(filter);
            this.buildVoice([filter, amp, panner], [osc, sub], this.buses.bass, when, when + dur + 0.12);
        } else if (event.layer === "arp") {
            const cutoff = event.cutoff ?? t.arpCutoff;
            filter.type = "lowpass";
            filter.Q.value = 3.2;
            filter.frequency.setValueAtTime(cutoff * 2.4, when);
            filter.frequency.exponentialRampToValueAtTime(Math.max(200, cutoff * 0.45), when + t.arpDecay);
            const end = when + Math.max(0.05, Math.min(dur, t.arpDecay + 0.06));
            amp.gain.setValueAtTime(0.0001, when);
            amp.gain.exponentialRampToValueAtTime(vel * 0.17, when + 0.003);
            amp.gain.exponentialRampToValueAtTime(0.0001, end);
            const osc = ctx.createOscillator();
            osc.type = t.arpWave;
            osc.frequency.value = freq;
            osc.connect(filter);
            this.buildVoice([filter, amp, panner], [osc], this.buses.arp, when, end + 0.05);
        } else if (event.layer === "lead") {
            filter.type = "lowpass";
            filter.frequency.value = event.cutoff ?? 2400;
            filter.Q.value = 1.1;
            amp.gain.setValueAtTime(0.0001, when);
            amp.gain.exponentialRampToValueAtTime(vel * 0.2, when + 0.045);
            amp.gain.setTargetAtTime(vel * 0.14, when + 0.06, 0.3);
            amp.gain.setTargetAtTime(0.0001, when + Math.max(0.06, dur - 0.06), 0.09);
            const osc = ctx.createOscillator();
            osc.type = t.leadWave;
            osc.frequency.value = freq;
            const lfo = ctx.createOscillator();
            lfo.frequency.value = 5.1;
            const lfoDepth = ctx.createGain();
            lfoDepth.gain.value = t.leadVibrato;
            lfo.connect(lfoDepth);
            lfoDepth.connect(osc.detune);
            osc.connect(filter);
            this.buildVoice([filter, amp, panner], [osc, lfo], this.buses.lead, when, when + dur + 0.35);
        } else {
            filter.type = "lowpass";
            filter.frequency.value = event.cutoff ?? 3200;
            const end = when + dur + 0.2;
            amp.gain.setValueAtTime(0.0001, when);
            amp.gain.exponentialRampToValueAtTime(vel * 0.14, when + 0.025);
            amp.gain.exponentialRampToValueAtTime(0.0001, end);
            const osc = ctx.createOscillator();
            osc.type = "sine";
            osc.frequency.value = freq;
            const partial = ctx.createOscillator();
            partial.type = "sine";
            partial.frequency.value = freq * 2.01;
            const partialGain = ctx.createGain();
            partialGain.gain.value = 0.25;
            osc.connect(filter);
            partial.connect(partialGain);
            partialGain.connect(filter);
            this.buildVoice([filter, amp, panner], [osc, partial], this.buses.fx, when, end + 0.05);
        }
    }

    private scheduleDrum(kind: DrumKind, velocity: number, pan: number, when: number): void {
        const ctx = this.ctx;
        const amp = ctx.createGain();
        const filter = ctx.createBiquadFilter();
        const panner = ctx.createStereoPanner();
        panner.pan.value = pan;
        amp.connect(filter);
        filter.connect(panner);
        panner.connect(this.buses.drums);

        if (kind === "kick") {
            filter.type = "lowpass";
            filter.frequency.value = 900;
            const osc = ctx.createOscillator();
            osc.type = "sine";
            osc.frequency.setValueAtTime(155, when);
            osc.frequency.exponentialRampToValueAtTime(45, when + 0.09);
            amp.gain.setValueAtTime(0.0001, when);
            amp.gain.exponentialRampToValueAtTime(velocity * 0.88, when + 0.003);
            amp.gain.exponentialRampToValueAtTime(0.0001, when + 0.24);
            osc.connect(amp);
            this.track(osc, [amp, filter, panner], when, when + 0.28);
        } else {
            const noise = ctx.createBufferSource();
            noise.buffer = this.noiseBuffer;
            const offset = this.rng.float(0, 1.2);
            let stopAt = when + 0.22;
            if (kind === "snare") {
                filter.type = "bandpass";
                filter.frequency.value = 1900;
                filter.Q.value = 0.75;
                amp.gain.setValueAtTime(0.0001, when);
                amp.gain.exponentialRampToValueAtTime(velocity * 0.34, when + 0.002);
                amp.gain.exponentialRampToValueAtTime(0.0001, when + 0.17);
                const body = ctx.createOscillator();
                body.type = "triangle";
                body.frequency.setValueAtTime(195, when);
                body.frequency.exponentialRampToValueAtTime(120, when + 0.07);
                const bodyGain = ctx.createGain();
                bodyGain.gain.value = 0.14;
                body.connect(bodyGain);
                bodyGain.connect(amp);
                this.track(body, [bodyGain], when, when + 0.1);
            } else if (kind === "perc") {
                filter.type = "bandpass";
                filter.frequency.value = 3400;
                filter.Q.value = 4.5;
                amp.gain.setValueAtTime(0.0001, when);
                amp.gain.exponentialRampToValueAtTime(velocity * 0.22, when + 0.001);
                amp.gain.exponentialRampToValueAtTime(0.0001, when + 0.07);
            } else {
                filter.type = "highpass";
                filter.frequency.value = kind === "hatOpen" ? 6600 : 7600;
                const decay = kind === "hatOpen" ? 0.28 : 0.045;
                stopAt = when + decay + 0.04;
                amp.gain.setValueAtTime(0.0001, when);
                amp.gain.exponentialRampToValueAtTime(velocity * 0.2, when + 0.001);
                amp.gain.exponentialRampToValueAtTime(0.0001, when + decay);
            }
            noise.connect(amp);
            this.track(noise, [amp, filter, panner], when, stopAt, offset);
        }
    }

    stopAll(fadeSeconds = 0.12): void {
        if (this.disposed) return;
        this.disposed = true;
        const now = this.ctx.currentTime;
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setTargetAtTime(0.0001, now, Math.max(0.01, fadeSeconds / 3));
        const stopAt = now + fadeSeconds + 0.05;
        for (const source of this.active) {
            try {
                source.onended = null;
                source.stop(stopAt);
            } catch {
                /* already stopped */
            }
        }
        this.active.clear();
        const cleanup = () => {
            for (const node of this.graphNodes) node.disconnect();
        };
        if (this.isOffline) cleanup();
        else setTimeout(cleanup, (fadeSeconds + 0.12) * 1000);
    }
}
