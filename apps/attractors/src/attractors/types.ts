import type { SystemMeta, c3d, df } from "@taco/vis-commons";
export type { c3d, df } from "@taco/vis-commons";

export type IntegrationSettings = {
    timeSpan: number;
    dt: number;
};

/**
 * A concrete dynamical system: engine metadata plus everything
 * needed to integrate it (owned by the application).
 */
export type System = SystemMeta & {
    integration: IntegrationSettings;
    initialConditions: c3d[];
    derivative: df;
};
