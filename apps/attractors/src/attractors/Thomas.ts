import { c3d, df, System } from "./types";

const thomas: df = (t, state, parameters) => {
    const [x, y, z] = state;
    const { b = 0.208 } = parameters || {};

    return [
        Math.sin(y) - b * x,
        Math.sin(z) - b * y,
        Math.sin(x) - b * z
    ];
}

export function registerThomas(modules: System[]) {
    const system: System = {
        name: "thomas",
        info: {
            title: "Аттрактор Томаса",
            description: "Симметричная система с циклически переставленной нелинейностью (аттрактор Томаса–Рёсслера). При b ≈ 0.208 формирует сложную бесформенную хаотическую структуру, заполняющую пространство.",
            equations: String.raw`\begin{aligned}
\dot{x} &= \sin y - b x \\
\dot{y} &= \sin z - b y \\
\dot{z} &= \sin x - b z
\end{aligned}`,
        },
        parameters: [
            { key: "b", label: "b", default: 0.208, step: 0.002, description: "Коэффициент диссипации (затухания); при b ≈ 0.208 система хаотична, при увеличении переходит к регулярным колебаниям." },
        ],
        integration: { timeSpan: 500, dt: 0.01 },
        initialConditions: [
            [1.1, 1.1, 0.1],
            [0.1, 1.1, 1.1],
            [1.1, 0.1, 1.1],
            [0.1, 0.1, 0.1]
        ] as c3d[],
        origin: [0, 0, 0],
        scale: 8,
        view: {
            target: [1.3, 1.3, 1.3],
            cameraPosition: [7, 6, 9]
        },
        derivative: thomas
    }
    modules.push(system);
}
