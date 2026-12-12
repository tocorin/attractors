import type { SystemMeta, SystemParameters, Trajectory, c3d } from "@taco/vis-commons";
import { rk4 } from "@taco/vis-commons";
import type { System } from "./types";
import { registerRossler } from "./Rossler";
import { registerLorenz } from "./Lorenz";
import { registerThomas } from "./Thomas";
import { registerChen } from "./Chen";
import { registerAizawa } from "./Aizawa";
import { registerHalvorsen } from "./Halvorsen";
import { registerBurkeShaw } from "./BurkeShaw";

const modules: System[] = [];

registerRossler(modules);
registerLorenz(modules);
registerThomas(modules);
registerChen(modules);
registerAizawa(modules);
registerHalvorsen(modules);
registerBurkeShaw(modules);

const LABELS: Record<string, string> = {
    lorenz: "Лоренц (хаос)",
    rossler: "Рёсслер",
    thomas: "Томас",
    chen: "Чен",
    aizawa: "Айзава",
    halvorsen: "Халворсен",
    burkeShaw: "Берк–Шоу",
};

export function getSystemConfig(name: string): System | undefined {
  return modules.find((m) => m.name === name);
}

export function getDefaultParams(name: string): SystemParameters {
  const params: SystemParameters = {};
  getSystemConfig(name)?.parameters.forEach((p) => {
    params[p.key] = p.default;
  });
  return params;
}

/**
 * Engine registry: metadata only, no simulation internals.
 */
export const registry: SystemMeta[] = modules.map((m) => ({
    name: m.name,
    label: LABELS[m.name] ?? m.name,
    info: m.info,
    parameters: m.parameters,
    view: m.view,
    origin: m.origin,
    scale: m.scale,
}));

/**
 * Engine entry point: integrates the selected system and returns
 * raw trajectories (origin shift and colors are applied by the engine).
 */
export function simulate(systemName: string, params: SystemParameters): Trajectory[] {
    const config = getSystemConfig(systemName);
    if (!config) {
        return [];
    }
    const { derivative, integration, initialConditions } = config;
    const fullParams = { ...getDefaultParams(systemName), ...params };

    return initialConditions.map((ic: c3d) => ({
        points: rk4(derivative, ic, [0, integration.timeSpan], integration.dt, fullParams),
        color: "",
        initial: ic,
    }));
}

export default modules;
