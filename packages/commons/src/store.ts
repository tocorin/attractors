import { create } from 'zustand';
import type { SystemParameters, c3d, SystemMeta } from './types';

export type GridPlane = 'xy' | 'yz' | 'xz';

export type VisualProfile = 'sprites' | 'spheres' | 'points' | 'trail';

export type AutoRotateDirection = 'cw' | 'ccw';

export interface SpriteVisualSettings {
    spriteScale: number;
    bloomStrength: number;
    bloomRadius: number;
    bloomThreshold: number;
}

export interface SphereVisualSettings {
    sphereBaseSize: number;
    emissiveIntensity: number;
}

export interface TrailVisualSettings {
    trailDamp: number;
}

export interface CommonVisualSettings {
    lineOpacity: number;
}

export interface VisualSettings {
    sprites: SpriteVisualSettings;
    spheres: SphereVisualSettings;
    trail: TrailVisualSettings;
    common: CommonVisualSettings;
}

interface SettingsState {
    registry: SystemMeta[];
    system: string;
    params: SystemParameters;
    grids: Record<GridPlane, boolean>;
    gridSize: number;
    gridStep: number;
    animationSpeed: number;
    particleSize: number;
    particleCount: number;
    cameraPosition: c3d;
    cameraTarget: c3d;
    origin: c3d;
    scale: number;
    colors: string[];
    visualProfile: VisualProfile;
    showTrajectories: boolean;
    showAxes: boolean;
    autoRotate: boolean;
    autoRotateDirection: AutoRotateDirection;
    autoRotateSpeed: number;
    visualSettings: VisualSettings;
    setSystem: (system: string) => void;
    setParam: (key: string, value: number) => void;
    setOrigin: (origin: c3d) => void;
    setScale: (scale: number) => void;
    addColor: () => void;
    removeColor: (index: number) => void;
    setColor: (index: number, color: string) => void;
    setVisualProfile: (profile: VisualProfile) => void;
    setVisualSetting: <K extends keyof VisualSettings>(
        group: K,
        key: keyof VisualSettings[K],
        value: number,
    ) => void;
    setShowTrajectories: (visible: boolean) => void;
    setShowAxes: (visible: boolean) => void;
    setAutoRotate: (enabled: boolean) => void;
    setAutoRotateDirection: (direction: AutoRotateDirection) => void;
    setAutoRotateSpeed: (speed: number) => void;
    toggleGrid: (plane: GridPlane) => void;
    setGridSize: (size: number) => void;
    setGridStep: (step: number) => void;
    setAnimationSpeed: (speed: number) => void;
    setParticleSize: (size: number) => void;
    setParticleCount: (count: number) => void;
    setCameraPose: (position: c3d, target: c3d) => void;
}

export interface SettingsStoreConfig {
    registry: SystemMeta[];
    defaultSystem: string;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

const DEFAULT_COLORS = [
    "#0088ff", "#ff4444", "#00ff88", "#ffaa00",
    "#aa00ff", "#ff00aa", "#00ffff", "#ffff00",
];

// Значения, ранее захардкоженные в Canvas/particles
const DEFAULT_VISUAL_SETTINGS: VisualSettings = {
    sprites: {
        spriteScale: 4,
        bloomStrength: 1.2,
        bloomRadius: 0.4,
        bloomThreshold: 0.5,
    },
    spheres: {
        sphereBaseSize: 0.35,
        emissiveIntensity: 0.2,
    },
    trail: {
        trailDamp: 0.9,
    },
    common: {
        lineOpacity: 0.1,
    },
};

const getSystemMeta = (registry: SystemMeta[], name: string) =>
    registry.find((m) => m.name === name);

const getDefaultParams = (meta: SystemMeta | undefined): SystemParameters => {
    const params: SystemParameters = {};
    meta?.parameters.forEach((p) => {
        params[p.key] = p.default;
    });
    return params;
};

export function createSettingsStore(config: SettingsStoreConfig) {
    const defaultMeta = getSystemMeta(config.registry, config.defaultSystem);

    return create<SettingsState>((set) => ({
        registry: config.registry,
        system: config.defaultSystem,
        params: getDefaultParams(defaultMeta),
        grids: { xy: false, yz: false, xz: false },
        gridSize: 60,
        gridStep: 1,
        animationSpeed: 2,
        particleSize: 0.35,
        particleCount: 100,
        cameraPosition: (defaultMeta?.view.cameraPosition ?? [0, 0, 10]).map((v) => v * (defaultMeta?.scale ?? 1)) as c3d,
        cameraTarget: (defaultMeta?.view.target ?? [0, 0, 0]).map((v) => v * (defaultMeta?.scale ?? 1)) as c3d,
        origin: defaultMeta?.origin ?? [0, 0, 0],
        scale: defaultMeta?.scale ?? 1,
        colors: DEFAULT_COLORS,
        visualProfile: "sprites",
        showTrajectories: true,
        showAxes: false,
        autoRotate: false,
        autoRotateDirection: 'cw',
        autoRotateSpeed: 2,
        visualSettings: DEFAULT_VISUAL_SETTINGS,
        setSystem: (system) => set((state) => {
            const meta = getSystemMeta(state.registry, system);
            const scale = meta?.scale ?? 1;
            return {
                system,
                params: getDefaultParams(meta),
                origin: meta?.origin ?? [0, 0, 0],
                scale,
                cameraPosition: (meta?.view.cameraPosition ?? state.cameraPosition).map((v) => v * scale) as c3d,
                cameraTarget: (meta?.view.target ?? state.cameraTarget).map((v) => v * scale) as c3d,
            };
        }),
        setParam: (key, value) =>
            set((state) => ({ params: { ...state.params, [key]: value } })),
        setOrigin: (origin) => set({ origin }),
        setScale: (scale) => set({ scale }),
        addColor: () =>
            set((state) => ({
                colors: [
                    ...state.colors,
                    `#${Math.floor(Math.random() * 0xffffff).toString(16).padStart(6, "0")}`,
                ],
            })),
        removeColor: (index) =>
            set((state) => ({
                colors: state.colors.length > 1
                    ? state.colors.filter((_, i) => i !== index)
                    : state.colors,
            })),
        setColor: (index, color) =>
            set((state) => ({
                colors: state.colors.map((c, i) => (i === index ? color : c)),
            })),
        setVisualProfile: (profile) => set({ visualProfile: profile }),
        setVisualSetting: (group, key, value) =>
            set((state) => ({
                visualSettings: {
                    ...state.visualSettings,
                    [group]: { ...state.visualSettings[group], [key]: value },
                },
            })),
        setShowTrajectories: (visible) => set({ showTrajectories: visible }),
        setShowAxes: (visible) => set({ showAxes: visible }),
        setAutoRotate: (enabled) => set({ autoRotate: enabled }),
        setAutoRotateDirection: (direction) => set({ autoRotateDirection: direction }),
        setAutoRotateSpeed: (speed) => set({ autoRotateSpeed: speed }),
        toggleGrid: (plane) =>
            set((state) => ({ grids: { ...state.grids, [plane]: !state.grids[plane] } })),
        setGridSize: (size) => set({ gridSize: size }),
        setGridStep: (step) => set({ gridStep: step }),
        setAnimationSpeed: (speed) => set({ animationSpeed: speed }),
        setParticleSize: (size) => set({ particleSize: size }),
        setParticleCount: (count) => set({ particleCount: count }),
        setCameraPose: (position, target) => set({
            cameraPosition: [round2(position[0]), round2(position[1]), round2(position[2])],
            cameraTarget: [round2(target[0]), round2(target[1]), round2(target[2])],
        }),
    }));
}

export type SettingsStore = ReturnType<typeof createSettingsStore>;
