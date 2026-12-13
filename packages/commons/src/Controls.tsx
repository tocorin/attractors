import { useState } from "react";
import { useStore } from "zustand";
import CollapsibleSection from "./CollapsibleSection";
import type { AutoRotateDirection, GridPlane, VisualProfile, SettingsStore } from "./store";
import type { c3d } from "./types";

function formatVec(v: [number, number, number]): string {
    return `[${v.join(", ")}]`;
}

function copyToClipboard(text: string, onDone: () => void) {
    const fallbackCopy = () => {
        const textarea = document.createElement("textarea");
        textarea.value = text;
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand("copy");
        document.body.removeChild(textarea);
        onDone();
    };
    if (navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(text).then(onDone).catch(fallbackCopy);
    } else {
        fallbackCopy();
    }
}

export interface ControlsProps {
    store: SettingsStore;
}

export default function Controls({ store }: ControlsProps) {
    const [copied, setCopied] = useState(false);
    const [originCopied, setOriginCopied] = useState(false);

    const registry = useStore(store, (state) => state.registry);
    const system = useStore(store, (state) => state.system);
    const setSystem = useStore(store, (state) => state.setSystem);
    const params = useStore(store, (state) => state.params);
    const setParam = useStore(store, (state) => state.setParam);
    const grids = useStore(store, (state) => state.grids);
    const toggleGrid = useStore(store, (state) => state.toggleGrid);
    const gridSize = useStore(store, (state) => state.gridSize);
    const setGridSize = useStore(store, (state) => state.setGridSize);
    const gridStep = useStore(store, (state) => state.gridStep);
    const setGridStep = useStore(store, (state) => state.setGridStep);
    const animationSpeed = useStore(store, (state) => state.animationSpeed);
    const setAnimationSpeed = useStore(store, (state) => state.setAnimationSpeed);
    const particleSize = useStore(store, (state) => state.particleSize);
    const setParticleSize = useStore(store, (state) => state.setParticleSize);
    const particleCount = useStore(store, (state) => state.particleCount);
    const setParticleCount = useStore(store, (state) => state.setParticleCount);
    const cameraPosition = useStore(store, (state) => state.cameraPosition);
    const cameraTarget = useStore(store, (state) => state.cameraTarget);
    const origin = useStore(store, (state) => state.origin);
    const setOrigin = useStore(store, (state) => state.setOrigin);
    const scale = useStore(store, (state) => state.scale);
    const setScale = useStore(store, (state) => state.setScale);
    const colors = useStore(store, (state) => state.colors);
    const addColor = useStore(store, (state) => state.addColor);
    const removeColor = useStore(store, (state) => state.removeColor);
    const setColor = useStore(store, (state) => state.setColor);
    const visualProfile = useStore(store, (state) => state.visualProfile);
    const setVisualProfile = useStore(store, (state) => state.setVisualProfile);
    const showTrajectories = useStore(store, (state) => state.showTrajectories);
    const setShowTrajectories = useStore(store, (state) => state.setShowTrajectories);
    const showAxes = useStore(store, (state) => state.showAxes);
    const setShowAxes = useStore(store, (state) => state.setShowAxes);
    const autoRotate = useStore(store, (state) => state.autoRotate);
    const setAutoRotate = useStore(store, (state) => state.setAutoRotate);
    const autoRotateDirection = useStore(store, (state) => state.autoRotateDirection);
    const setAutoRotateDirection = useStore(store, (state) => state.setAutoRotateDirection);
    const autoRotateSpeed = useStore(store, (state) => state.autoRotateSpeed);
    const setAutoRotateSpeed = useStore(store, (state) => state.setAutoRotateSpeed);
    const visualSettings = useStore(store, (state) => state.visualSettings);
    const setVisualSetting = useStore(store, (state) => state.setVisualSetting);

    const meta = registry.find((m) => m.name === system);
    const parameterDescriptors = meta?.parameters ?? [];

    const slider = (
        id: string,
        label: string,
        group: "sprites" | "spheres" | "trail" | "common",
        key: string,
        value: number,
        min: number,
        max: number,
        step: number,
        format?: (v: number) => string,
    ) => (
        <div className="control-row" key={id}>
            <label htmlFor={id}>{label}</label>
            <div className="slider-row">
                <input
                    type="range"
                    id={id}
                    min={min}
                    max={max}
                    step={step}
                    value={value}
                    onChange={(e) =>
                        setVisualSetting(
                            group,
                            key as never,
                            parseFloat(e.target.value),
                        )
                    }
                />
                <span className="value-badge">{format ? format(value) : value}</span>
            </div>
        </div>
    );

    const updateOriginAxis = (axis: 0 | 1 | 2, value: number) => {
        const next: c3d = [...origin];
        next[axis] = value;
        setOrigin(next);
    };

    return (
      <CollapsibleSection variant="panel" id="controls" title="🎛️ Ручки" ariaLabel="панель">
            <CollapsibleSection title="Система" ariaLabel="система">
              <div className="control-row">
                <label htmlFor="system-select">Система:</label>
                <select
                  className="vis-field"
                  id="system-select"
                  value={system}
                  onChange={(e) => setSystem(e.target.value)}
                >
                  {registry.map((m) => (
                    <option key={m.name} value={m.name}>{m.label}</option>
                  ))}
                </select>
              </div>
              {parameterDescriptors.map((p) => (
                <div className="control-row" key={p.key}>
                  <label htmlFor={`param-${p.key}`}>{p.label}</label>
                  <input
                    type="number"
                    className="vis-field"
                    id={`param-${p.key}`}
                    value={params[p.key] ?? p.default}
                    step={p.step ?? 0.1}
                    min={p.min}
                    onChange={(e) => {
                      const value = parseFloat(e.target.value);
                      if (!isNaN(value)) setParam(p.key, value);
                    }}
                  />
                </div>
              ))}
              <CollapsibleSection title="Ракурс (текущий)" ariaLabel="ракурс" defaultCollapsed>
                <div className="view-row">
                  <span>target:</span>
                  <code>{formatVec(cameraTarget)}</code>
                </div>
                <div className="view-row">
                  <span>camera:</span>
                  <code>{formatVec(cameraPosition)}</code>
                </div>
                <button
                  type="button"
                  className="copy-button"
                  onClick={() => {
                    const markCopied = () => {
                      setCopied(true);
                      setTimeout(() => setCopied(false), 1500);
                    };
                    copyToClipboard(
                      `view: {\n    target: ${formatVec(cameraTarget.map((v) => v / scale) as c3d)},\n    cameraPosition: ${formatVec(cameraPosition.map((v) => v / scale) as c3d)}\n},`,
                      markCopied
                    );
                  }}
                >
                  {copied ? "Скопировано" : "Копировать view"}
                </button>
              </CollapsibleSection>
              <div className="control-row">
                <label htmlFor="system-scale">Масштаб</label>
                <div className="slider-row">
                  <input
                    type="range"
                    id="system-scale"
                    min="0.1"
                    max="10"
                    step="0.1"
                    value={scale}
                    onChange={(e) => setScale(parseFloat(e.target.value))}
                  />
                  <span className="value-badge">{scale.toFixed(2)}</span>
                  <button
                    type="button"
                    className="copy-button"
                    onClick={() => setScale(meta?.scale ?? 1)}
                    title="Сбросить к масштабу системы"
                  >
                    ↺
                  </button>
                </div>
              </div>
              <CollapsibleSection title="Смещение (origin)" ariaLabel="смещение" defaultCollapsed>
                {([0, 1, 2] as const).map((axis) => (
                  <div className="control-row" key={axis}>
                    <label htmlFor={`origin-${axis}`}>{"xyz"[axis]}:</label>
                    <input
                      type="number"
                      className="vis-field"
                      id={`origin-${axis}`}
                      value={origin[axis]}
                      step={0.1}
                      onChange={(e) => {
                        const value = parseFloat(e.target.value);
                        if (!isNaN(value)) updateOriginAxis(axis, value);
                      }}
                    />
                  </div>
                ))}
                <button
                  type="button"
                  className="copy-button"
                  onClick={() => {
                    const markCopied = () => {
                      setOriginCopied(true);
                      setTimeout(() => setOriginCopied(false), 1500);
                    };
                    copyToClipboard(`origin: ${formatVec(origin)},`, markCopied);
                  }}
                >
                  {originCopied ? "Скопировано" : "Копировать origin"}
                </button>
              </CollapsibleSection>
            </CollapsibleSection>

            <CollapsibleSection title="Сетки" ariaLabel="сетки" defaultCollapsed>
              <div className="checkbox-row">
                {(["xy", "yz", "xz"] as GridPlane[]).map((plane) => (
                  <label key={plane}>
                    <input
                      type="checkbox"
                      id={`grid-${plane}`}
                      checked={grids[plane]}
                      onChange={() => toggleGrid(plane)}
                    /> {plane.toUpperCase()}
                  </label>
                ))}
              </div>
              <div className="control-row">
                <label htmlFor="grid-size">Размер грида</label>
                <div className="slider-row">
                  <input
                    type="range"
                    id="grid-size"
                    min="10"
                    max="200"
                    step="10"
                    value={gridSize}
                    onChange={(e) => setGridSize(parseInt(e.target.value, 10))}
                  />
                  <span className="value-badge">{gridSize}</span>
                </div>
              </div>
              <div className="control-row">
                <label htmlFor="grid-step">Шаг сетки</label>
                <div className="slider-row">
                  <input
                    type="range"
                    id="grid-step"
                    min="0.5"
                    max="20"
                    step="0.5"
                    value={gridStep}
                    onChange={(e) => setGridStep(parseFloat(e.target.value))}
                  />
                  <span className="value-badge">{gridStep}</span>
                </div>
              </div>
            </CollapsibleSection>

            <CollapsibleSection title="Вид" ariaLabel="вид" defaultCollapsed>
              <div className="checkbox-row">
                <label>
                  <input
                    type="checkbox"
                    id="show-trajectories"
                    checked={showTrajectories}
                    onChange={(e) => setShowTrajectories(e.target.checked)}
                  /> Линии траекторий
                </label>
              </div>
              <div className="checkbox-row">
                <label>
                  <input
                    type="checkbox"
                    id="show-axes"
                    checked={showAxes}
                    onChange={(e) => setShowAxes(e.target.checked)}
                  /> Оси координат
                </label>
              </div>
              <div className="control-row">
                <label htmlFor="animation-speed">Скорость анимации</label>
                <div className="slider-row">
                  <input
                    type="range"
                    id="animation-speed"
                    min="0"
                    max="5"
                    step="0.25"
                    value={animationSpeed}
                    onChange={(e) => setAnimationSpeed(parseFloat(e.target.value))}
                  />
                  <span className="value-badge">{animationSpeed}</span>
                </div>
              </div>

              <div className="control-row">
                <label htmlFor="particle-size">Размер частиц</label>
                <div className="slider-row">
                  <input
                    type="range"
                    id="particle-size"
                    min="0.05"
                    max="1.5"
                    step="0.05"
                    value={particleSize}
                    onChange={(e) => setParticleSize(parseFloat(e.target.value))}
                  />
                  <span className="value-badge">{particleSize.toFixed(2)}</span>
                </div>
              </div>

              <div className="control-row">
                <label htmlFor="particle-count">Количество частиц</label>
                <div className="slider-row">
                  <input
                    type="range"
                    id="particle-count"
                    min="0"
                    max="500"
                    step="10"
                    value={particleCount}
                    onChange={(e) => setParticleCount(parseInt(e.target.value, 10))}
                  />
                  <span className="value-badge">{particleCount}</span>
                </div>
              </div>
            </CollapsibleSection>

            <CollapsibleSection title="Автоповорот камеры" ariaLabel="автоповорот камеры" defaultCollapsed>
              <div className="checkbox-row">
                <label>
                  <input
                    type="checkbox"
                    id="auto-rotate"
                    checked={autoRotate}
                    onChange={(e) => setAutoRotate(e.target.checked)}
                  /> Включено
                </label>
              </div>
              <div className="control-row">
                <label htmlFor="auto-rotate-direction">Направление вращения</label>
                <select
                  className="vis-field"
                  id="auto-rotate-direction"
                  value={autoRotateDirection}
                  onChange={(e) => setAutoRotateDirection(e.target.value as AutoRotateDirection)}
                >
                  <option value="cw">По часовой стрелке</option>
                  <option value="ccw">Против часовой стрелки</option>
                </select>
              </div>
              <div className="control-row">
                <label htmlFor="auto-rotate-speed">Скорость вращения</label>
                <div className="slider-row">
                  <input
                    type="range"
                    id="auto-rotate-speed"
                    min="0.1"
                    max="10"
                    step="0.1"
                    value={autoRotateSpeed}
                    onChange={(e) => setAutoRotateSpeed(parseFloat(e.target.value))}
                  />
                  <span className="value-badge">{autoRotateSpeed.toFixed(1)}</span>
                </div>
              </div>
            </CollapsibleSection>

            <CollapsibleSection title="Детали визуализации" ariaLabel="детали визуализации" defaultCollapsed>
              <div className="control-row">
                <label htmlFor="visual-profile">Профиль визуализации</label>
                <select
                  className="vis-field"
                  id="visual-profile"
                  value={visualProfile}
                  onChange={(e) => setVisualProfile(e.target.value as VisualProfile)}
                >
                  <option value="sprites">Спрайты + свечение</option>
                  <option value="spheres">Шары</option>
                  <option value="points">Точки (шейдер)</option>
                  <option value="trail">Шлейфы (кометный след)</option>
                </select>
              </div>
              {slider(
                "line-opacity", "Прозрачность линий", "common", "lineOpacity",
                visualSettings.common.lineOpacity, 0, 1, 0.05,
                (v) => v.toFixed(2),
              )}
              {visualProfile === 'sprites' && (
                <>
                  {slider(
                    "sprite-scale", "Масштаб спрайтов", "sprites", "spriteScale",
                    visualSettings.sprites.spriteScale, 1, 10, 0.5,
                  )}
                  {slider(
                    "bloom-strength", "Bloom: сила", "sprites", "bloomStrength",
                    visualSettings.sprites.bloomStrength, 0, 3, 0.1,
                  )}
                  {slider(
                    "bloom-radius", "Bloom: радиус", "sprites", "bloomRadius",
                    visualSettings.sprites.bloomRadius, 0, 1, 0.05,
                  )}
                  {slider(
                    "bloom-threshold", "Bloom: порог", "sprites", "bloomThreshold",
                    visualSettings.sprites.bloomThreshold, 0, 1, 0.05,
                  )}
                </>
              )}
              {visualProfile === 'spheres' && (
                <>
                  {slider(
                    "sphere-base-size", "Базовый размер шаров", "spheres", "sphereBaseSize",
                    visualSettings.spheres.sphereBaseSize, 0.1, 1, 0.05,
                    (v) => v.toFixed(2),
                  )}
                  {slider(
                    "emissive-intensity", "Свечение шаров", "spheres", "emissiveIntensity",
                    visualSettings.spheres.emissiveIntensity, 0, 1, 0.05,
                    (v) => v.toFixed(2),
                  )}
                </>
              )}
              {visualProfile === 'trail' && (
                slider(
                  "trail-damp", "Затухание шлейфа", "trail", "trailDamp",
                  visualSettings.trail.trailDamp, 0.5, 0.99, 0.01,
                  (v) => v.toFixed(2),
                )
              )}
            </CollapsibleSection>

            <CollapsibleSection title="Цвета" ariaLabel="цвета" defaultCollapsed>
              {colors.map((color, index) => (
                <div className="color-row" key={index}>
                  <input
                    type="color"
                    value={color}
                    onChange={(e) => setColor(index, e.target.value)}
                  />
                  <code>{color}</code>
                  <button
                    type="button"
                    onClick={() => removeColor(index)}
                    disabled={colors.length <= 1}
                    aria-label={`Удалить цвет ${color}`}
                  >
                    ×
                  </button>
                </div>
              ))}
              <button type="button" className="copy-button" onClick={addColor}>
                Добавить цвет
              </button>
            </CollapsibleSection>
      </CollapsibleSection>
    );
}
