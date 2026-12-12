import { df, System } from "./types";

const halvorsen: df = (t, state, parameters) => {
    const [x, y, z] = state;
    const { a = 1.4 } = parameters || {};

    return [
        -a * x - 4 * y - 4 * z - y ** 2,
        -a * y - 4 * z - 4 * x - z ** 2,
        -a * z - 4 * x - 4 * y - x ** 2
    ];
}

export function registerHalvorsen(modules: System[]) {
    const system: System = {
        name: "halvorsen",
        info: {
            title: "Аттрактор Халворсена",
            description: "Циклически симметричная хаотическая система с одним параметром. Квадратичные нелинейности и перекрёстные связи образуют сложную спиралевидную структуру, в которой три координаты участвуют симметрично.",
            equations: String.raw`\begin{aligned}
\dot{x} &= -a x - 4y - 4z - y^2 \\
\dot{y} &= -a y - 4z - 4x - z^2 \\
\dot{z} &= -a z - 4x - 4y - x^2
\end{aligned}`,
        },
        parameters: [
            { key: "a", label: "a", default: 1.4, step: 0.05, description: "Коэффициент затухания; классический хаотический режим наблюдается при a = 1.4." },
        ],
        integration: { timeSpan: 100, dt: 0.005 },
        initialConditions: [
            [1.01, 1, 1],
            [-5, 0, 0],
            [2, -1, 0]
        ],
        origin: [-3.5, -3.5, -3.5],
        scale: 3,
        view: {
            target: [0, 0, 0],
            cameraPosition: [20, -24, 18]
        },
        derivative: halvorsen
    }
    modules.push(system);
}
