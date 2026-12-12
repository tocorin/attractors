import { df, System } from "./types";

const chen: df = (t, state, parameters) => {
    const [x, y, z] = state;
    const { sigma = 35, rho = 28, beta = 3 } = parameters || {};

    return [
        sigma * (y - x),
        (rho - sigma) * x - x * z + rho * y,
        x * y - beta * z
    ];
}

export function registerChen(modules: System[]) {
    const system: System = {
        name: "chen",
        info: {
            title: "Аттрактор Чена",
            description: "Хаотическая система, открытая Ченом и Уэта в 1999 году. Близка к аттрактору Лоренца, но обладает более сложной топологией и переплетёнными спиральными структурами.",
            equations: String.raw`\begin{aligned}
\dot{x} &= \sigma (y - x) \\
\dot{y} &= (\rho - \sigma) x - xz + \rho y \\
\dot{z} &= xy - \beta z
\end{aligned}`,
        },
        parameters: [
            { key: "sigma", label: "σ (sigma)", default: 35, step: 0.5, description: "Коэффициент связи по оси X (классическое значение 35)." },
            { key: "rho", label: "ρ (rho)", default: 28, step: 0.5, description: "Управляющий параметр нелинейности; при значениях около 28 наблюдается хаос." },
            { key: "beta", label: "β (beta)", default: 3, step: 0.1, description: "Коэффициент затухания по оси Z (классическое значение 3)." },
        ],
        integration: { timeSpan: 100, dt: 0.005 },
        initialConditions: [
            [-3, 2, 20],
            [-3.1, 2, 20],
            [5, 5, 20],
            [-5, -5, 20]
        ],
        origin: [0, 0, 24],
        scale: 0.7,
        view: {
            target: [0, 0, 1],
            cameraPosition: [55, 45, 46]
        },
        derivative: chen
    }
    modules.push(system);
}
