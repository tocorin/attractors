export interface SystemMeta {
    name: string;
    label?: string;
    info?: SystemInfo;
    parameters: ParameterDescriptor[];
    view: ViewSettings;
    origin: c3d;
    /** Uniform scale applied to trajectory points together with the origin shift. */
    scale?: number;
}

/**
 * Static description of everything the engine needs to know about
 * a concrete system. The simulation itself (derivative, integration)
 * lives in the application; the engine only consumes metadata.
 */
export interface EngineRegistry {
    systems: SystemMeta[];
}

/**
 * A pair of 3 real number.
 */
export type c3d = [number, number, number];

/**
 * A derivative function.
 */
export type df = (t: number, state: c3d, parameters?: any) => c3d;

export interface Trajectory {
    points: c3d[];
    color: string;
    initial: c3d;
}

export interface SystemParameters {
    [key: string]: number;
}

export type SystemInfo = {
    title: string;
    description: string;
    equations: string;
};

export type ViewSettings = {
    target: c3d;
    cameraPosition: c3d;
};

export type ParameterDescriptor = {
    key: string;
    label: string;
    default: number;
    step?: number;
    min?: number;
    description?: string;
};
