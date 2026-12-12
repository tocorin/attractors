import { df, System } from "./types";

const lorenz: df = (t, state, parameters) => {
    const [x, y, z] = state;
    const { sigma = 10, rho = 28, beta = 8 / 3 } = parameters || {};

    return [
        sigma * (y - x),
        x * (rho - z) - y,
        x * y - beta * z
    ];
}

export function registerLorenz(modules: System[]) {
    const system: System = {
        name: "lorenz",
        info: {
            title: "Аттрактор Лоренца",
            description: "Классическая диссипативная хаотическая система, описывающая упрощённую конвекцию атмосферы. Траектории образуют знаменитый «бабочкообразный» странный аттрактор с высокой чувствительностью к начальным условиям.",
            equations: String.raw`\begin{aligned}
\dot{x} &= \sigma (y - x) \\
\dot{y} &= x (\rho - z) - y \\
\dot{z} &= xy - \beta z
\end{aligned}`,
        },
        parameters: [
            { key: "sigma", label: "σ (sigma)", default: 10, step: 0.1, description: "Число Прандтля — отношение вязкости к теплопроводности (классическое значение 10)." },
            { key: "rho", label: "ρ (rho)", default: 28, step: 0.1, description: "Число Рэлея — перепад температур; при ρ > 24.74 возникает хаос (классическое значение 28)." },
            { key: "beta", label: "β (beta)", default: 8 / 3, step: 0.01, description: "Геометрический параметр ячейки конвекции (классическое значение 8/3)." },
        ],
        integration: { timeSpan: 100, dt: 0.01 },
        initialConditions: [
            [1, 1, 1],
            [1.1, 1, 1],
            [-5, 0, 10],
            [5, 5, 5],
        ],
        origin: [0, 0, 27],
        scale: 1,
        view: {
            target: [0.6, -0.56, -3.18],
            cameraPosition: [-33.15, 46.64, 6.58],
        },
        derivative: lorenz,
    };
    modules.push(system);
}
