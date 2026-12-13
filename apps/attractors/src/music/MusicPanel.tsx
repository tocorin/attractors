import { useEffect, useMemo, useRef, useState } from "react";
import { createMusicConfig } from "./generator.ts";
import { generateSeedString } from "./prng.ts";
import { generateCosmicName } from "./names.ts";
import { MODES } from "./theory.ts";
import { renderTrack } from "./offline.ts";
import { RealtimePlayer } from "./scheduler.ts";
import { downloadWav, encodeWav } from "./wav.ts";
import { BUS_LABELS, EQ_LABELS, EQ_MAX_DB, EQ_MIN_DB } from "./synth.ts";
import type { BusName, EqBand } from "./synth.ts";
import type { PlaybackStatus } from "./types.ts";
import "./music.css";

const BUS_ORDER: BusName[] = ["pad", "bass", "arp", "drums", "lead", "fx"];
const EQ_ORDER: EqBand[] = ["low", "mid", "high"];

const NOTE_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const STATUS_LABELS: Record<PlaybackStatus, string> = {
    stopped: "Остановлено",
    playing: "Играет",
    rendering: "Рендерится",
    ready: "Готово",
    error: "Ошибка",
};

function formatTime(seconds: number): string {
    const total = Math.max(0, Math.floor(seconds));
    return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

export default function MusicPanel() {
    const [collapsed, setCollapsed] = useState(false);
    const [animating, setAnimating] = useState(false);
    const animTimerRef = useRef<number | null>(null);
    const [seed, setSeed] = useState("voyager-64");
    const [mode, setMode] = useState<"infinite" | "finite">("infinite");
    const [durationMinutes, setDurationMinutes] = useState(3);
    const [volume, setVolume] = useState(75);
    const [mix, setMix] = useState<Record<BusName, number>>({ pad: 100, bass: 100, arp: 100, drums: 100, lead: 100, fx: 100 });
    const [eq, setEq] = useState<Record<EqBand, number>>({ low: 0, mid: 0, high: 0 });
    const [status, setStatus] = useState<PlaybackStatus>("stopped");
    const [progress, setProgress] = useState(0);
    const [elapsed, setElapsed] = useState(0);
    const [errorText, setErrorText] = useState("");
    const playerRef = useRef<RealtimePlayer | null>(null);
    const renderingRef = useRef(false);
    const spectrumRef = useRef<HTMLCanvasElement | null>(null);

    const previewConfig = useMemo(() => createMusicConfig(seed.trim() || "voyager-64"), [seed]);
    const busy = status === "rendering";

    useEffect(() => {
        return () => {
            if (animTimerRef.current !== null) window.clearTimeout(animTimerRef.current);
            if (playerRef.current) void playerRef.current.stop();
        };
    }, []);

    useEffect(() => {
        if (status !== "playing") return;
        let raf = 0;
        const draw = () => {
            const canvas = spectrumRef.current;
            const data = playerRef.current?.getSpectrum();
            if (canvas) {
                const dpr = window.devicePixelRatio || 1;
                const width = Math.max(1, Math.floor(canvas.clientWidth * dpr));
                const height = Math.max(1, Math.floor(canvas.clientHeight * dpr));
                if (canvas.width !== width || canvas.height !== height) {
                    canvas.width = width;
                    canvas.height = height;
                }
                const g = canvas.getContext("2d");
                if (g) {
                    g.clearRect(0, 0, width, height);
                    g.strokeStyle = "rgba(99, 230, 164, 0.85)";
                    g.lineWidth = Math.max(1, dpr);
                    g.shadowColor = "rgba(99, 230, 164, 0.5)";
                    g.shadowBlur = 3 * dpr;
                    const bars = 42;
                    const mid = height / 2;
                    const usable = data ? Math.floor(data.length * 0.72) : 0;
                    for (const mirror of [1, -1]) {
                        g.beginPath();
                        for (let i = 0; i <= bars; i++) {
                            const index = Math.min(usable - 1, Math.floor(Math.pow(i / bars, 1.6) * usable));
                            const value = data ? data[index] / 255 : 0;
                            const x = (i / bars) * width;
                            const y = mid - mirror * Math.max(dpr, value * (mid - dpr));
                            if (i === 0) g.moveTo(x, y);
                            else g.lineTo(x, y);
                        }
                        g.stroke();
                    }
                }
            }
            raf = window.requestAnimationFrame(draw);
        };
        raf = window.requestAnimationFrame(draw);
        return () => window.cancelAnimationFrame(raf);
    }, [status]);

    const toggleCollapsed = () => {
        if (animTimerRef.current !== null) window.clearTimeout(animTimerRef.current);
        setAnimating(true);
        setCollapsed((prev) => !prev);
        animTimerRef.current = window.setTimeout(() => setAnimating(false), 300);
    };

    const handlePlayToggle = async () => {
        if (busy || renderingRef.current) return;
        if (status === "playing") {
            await playerRef.current?.stop();
            setStatus("stopped");
            setElapsed(0);
            return;
        }
        if (!playerRef.current) playerRef.current = new RealtimePlayer();
        const config = createMusicConfig(seed.trim() || "voyager-64");
        const settings = {
            mix: Object.fromEntries(BUS_ORDER.map((bus) => [bus, mix[bus] / 100])) as Record<BusName, number>,
            eq: { ...eq },
        };
        setStatus("playing");
        setErrorText("");
        setElapsed(0);
        try {
            await playerRef.current.start(config, volume / 100, mode === "finite" ? durationMinutes : undefined, {
                onEnded: () => {
                    setStatus("stopped");
                    setElapsed(0);
                },
                onTick: (seconds) => setElapsed(seconds),
                onError: (error) => {
                    setStatus("error");
                    setErrorText(error instanceof Error ? error.message : String(error));
                },
            }, settings);
        } catch (error) {
            setStatus("error");
            setErrorText(error instanceof Error ? error.message : String(error));
        }
    };

    const handleExport = async () => {
        if (busy || renderingRef.current) return;
        renderingRef.current = true;
        if (status === "playing") {
            await playerRef.current?.stop();
            setElapsed(0);
        }
        const cleanSeed = seed.trim() || "voyager-64";
        setStatus("rendering");
        setProgress(0);
        setErrorText("");
        try {
            const config = createMusicConfig(cleanSeed);
            const mixSettings = Object.fromEntries(BUS_ORDER.map((bus) => [bus, mix[bus] / 100]));
            const { buffer } = await renderTrack(config, durationMinutes, volume / 100, setProgress, mixSettings, { ...eq });
            downloadWav(encodeWav(buffer), `attractors-${cleanSeed}-${durationMinutes}min.wav`);
            setStatus("ready");
        } catch (error) {
            setStatus("error");
            setErrorText(error instanceof Error ? error.message : String(error));
        } finally {
            renderingRef.current = false;
        }
    };

    return (
        <div id="music-panel" className={`${collapsed ? "collapsed" : ""} ${animating ? "animating" : ""}`.trim()}>
            <div
                className="music-header"
                role="button"
                tabIndex={0}
                aria-expanded={!collapsed}
                aria-label={collapsed ? "Развернуть панель музыки" : "Свернуть панель музыки"}
                onClick={toggleCollapsed}
                onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        toggleCollapsed();
                    }
                }}
            >
                <h3>🎺 Музыка</h3>
                <span className="music-toggle" aria-hidden="true">{collapsed ? "▸" : "▾"}</span>
            </div>
            <div className="music-body-clip" aria-hidden={collapsed}>
                <div className="music-body" inert={collapsed}>
                    <div className="music-body-inner">
                    <div className="control-row">
                        <label htmlFor="music-seed">Сид</label>
                        <div className="music-seed-row">
                            <input
                                id="music-seed"
                                type="text"
                                className="vis-field"
                                value={seed}
                                disabled={busy}
                                spellCheck={false}
                                onChange={(e) => setSeed(e.target.value)}
                            />
                            <button
                                type="button"
                                className="music-icon-btn"
                                disabled={busy}
                                title="Космическое название"
                                aria-label="Космическое название"
                                onClick={() => setSeed(generateCosmicName())}
                            >
                                🎲
                            </button>
                            <button
                                type="button"
                                className="music-icon-btn"
                                disabled={busy}
                                title="Случайный сид"
                                aria-label="Случайный сид"
                                onClick={() => setSeed(generateSeedString())}
                            >
                                ↻
                            </button>
                        </div>
                        <div className="music-meta">
                            {previewConfig.bpm} BPM · {NOTE_NAMES[previewConfig.rootMidi % 12]} · {MODES[previewConfig.modeName].label}
                        </div>
                    </div>

                    <div className="music-grid">
                        <div className="control-row">
                            <label htmlFor="music-mode">Режим</label>
                            <select
                                id="music-mode"
                                className="vis-field"
                                value={mode}
                                disabled={busy}
                                onChange={(e) => setMode(e.target.value as "infinite" | "finite")}
                            >
                                <option value="infinite">Бесконечный</option>
                                <option value="finite">Конечный трек</option>
                            </select>
                        </div>
                        <div className="control-row">
                            <label htmlFor="music-duration">Длительность</label>
                            <select
                                id="music-duration"
                                className="vis-field"
                                value={durationMinutes}
                                disabled={busy}
                                onChange={(e) => setDurationMinutes(Number(e.target.value))}
                            >
                                <option value={2}>2 минуты</option>
                                <option value={3}>3 минуты</option>
                                <option value={5}>5 минут</option>
                            </select>
                        </div>
                    </div>

                    <div className="control-row">
                        <label htmlFor="music-volume">Громкость</label>
                        <div className="slider-row">
                            <input
                                id="music-volume"
                                type="range"
                                min={0}
                                max={100}
                                step={1}
                                value={volume}
                                onChange={(e) => {
                                    const next = Number(e.target.value);
                                    setVolume(next);
                                    playerRef.current?.setVolume(next / 100);
                                }}
                            />
                            <span className="value-badge">{volume}%</span>
                        </div>
                    </div>

                    <details className="music-mixer">
                        <summary>Микшер и эквалайзер</summary>
                        <div className="music-mixer-body">
                            <div className="music-mixer-title">Громкость партий</div>
                            {BUS_ORDER.map((bus) => (
                                <div className="control-row" key={bus}>
                                    <label htmlFor={`music-bus-${bus}`}>{BUS_LABELS[bus]}</label>
                                    <div className="slider-row">
                                        <input
                                            id={`music-bus-${bus}`}
                                            type="range"
                                            min={0}
                                            max={150}
                                            step={1}
                                            value={mix[bus]}
                                            onChange={(e) => {
                                                const next = Number(e.target.value);
                                                setMix((prev) => ({ ...prev, [bus]: next }));
                                                playerRef.current?.setBusLevel(bus, next / 100);
                                            }}
                                        />
                                        <span className="value-badge">{mix[bus]}%</span>
                                    </div>
                                </div>
                            ))}
                            <div className="music-mixer-title">Эквалайзер</div>
                            {EQ_ORDER.map((band) => (
                                <div className="control-row" key={band}>
                                    <label htmlFor={`music-eq-${band}`}>{EQ_LABELS[band]}</label>
                                    <div className="slider-row">
                                        <input
                                            id={`music-eq-${band}`}
                                            type="range"
                                            min={EQ_MIN_DB}
                                            max={EQ_MAX_DB}
                                            step={1}
                                            value={eq[band]}
                                            onChange={(e) => {
                                                const next = Number(e.target.value);
                                                setEq((prev) => ({ ...prev, [band]: next }));
                                                playerRef.current?.setEqBand(band, next);
                                            }}
                                        />
                                        <span className="value-badge">{eq[band] > 0 ? `+${eq[band]}` : eq[band]} дБ</span>
                                    </div>
                                </div>
                            ))}
                            <button
                                type="button"
                                className="music-secondary-btn music-mixer-reset"
                                onClick={() => {
                                    const resetMix = { pad: 100, bass: 100, arp: 100, drums: 100, lead: 100, fx: 100 };
                                    const resetEq = { low: 0, mid: 0, high: 0 };
                                    setMix(resetMix);
                                    setEq(resetEq);
                                    if (playerRef.current) {
                                        for (const bus of BUS_ORDER) playerRef.current.setBusLevel(bus, 1);
                                        for (const band of EQ_ORDER) playerRef.current.setEqBand(band, 0);
                                    }
                                }}
                            >
                                Сбросить
                            </button>
                        </div>
                    </details>

                    <div className="music-actions">
                        <button type="button" className="music-primary-btn" disabled={busy} onClick={handlePlayToggle}>
                            {status === "playing" ? "■ Stop" : "▶ Play"}
                        </button>
                    </div>

                    <div className="music-export-row">
                        <button
                            type="button"
                            className="music-secondary-btn"
                            disabled={busy}
                            onClick={handleExport}
                            title="Отрендерить трек выбранной длительности и скачать WAV"
                        >
                            Экспорт WAV ({durationMinutes} мин)
                        </button>
                    </div>

                    {status === "rendering" && (
                        <div className="music-progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)}>
                            <div className="music-progress-fill" style={{ width: `${Math.round(progress * 100)}%` }} />
                        </div>
                    )}

                    <div className={`music-status music-status-${status}`}>
                        <span className="music-status-dot" aria-hidden="true" />
                        <span>{STATUS_LABELS[status]}</span>
                        {status === "playing" && <canvas ref={spectrumRef} className="music-spectrum" aria-hidden="true" />}
                        {status === "playing" && <span className="music-elapsed">{formatTime(elapsed)}</span>}
                        {status === "rendering" && <span>{Math.round(progress * 100)}%</span>}
                        {status === "ready" && <span>WAV сохранён</span>}
                    </div>
                    {status === "error" && errorText && <div className="music-error">{errorText}</div>}
                    </div>
                </div>
            </div>
        </div>
    );
}
