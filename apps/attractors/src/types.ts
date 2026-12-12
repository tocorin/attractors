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

export type System = {
    name: string;
    info: SystemInfo;
    parameters: ParameterDescriptor[];
    integration: IntegrationSettings;
    initialConditions: c3d[];
    origin: c3d;
    view: ViewSettings;
    derivative: df;
};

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

export type IntegrationSettings = {
    timeSpan: number;
    dt: number;
};
