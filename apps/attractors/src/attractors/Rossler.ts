import { df, System } from "./types";

const rossler: df = (t, state, parameters) => {
    const [x, y, z] = state;
    const {a = 0.2, b = 0.2, c = 5.7} = parameters || {};

    return [
        -y - z,
        x + a * y,
        b + z * (x - c)
    ];
}

export function registerRossler(modules: System[]) {
    const system: System = {
        name: "rossler",
        info: {
            title: "Аттрактор Рёсслера",
            description: "Простейшая трёхмерная хаотическая система с одним нелинейным членом. Траектория совершает спиральные обороты в плоскости XY и периодически выбрасывается вдоль оси Z, образуя лентообразный аттрактор.",
            equations: String.raw`\begin{aligned}
\dot{x} &= -y - z \\
\dot{y} &= x + a y \\
\dot{z} &= b + z (x - c)
\end{aligned}`,
        },
        parameters: [
            { key: "a", label: "a", default: 0.2, step: 0.05, description: "Управляет растяжением спирали в плоскости XY (классическое значение 0.2)." },
            { key: "b", label: "b", default: 0.2, step: 0.05, description: "Смещение нелинейного выброса по оси Z (классическое значение 0.2)." },
            { key: "c", label: "c", default: 5.7, step: 0.1, description: "Порог возврата траектории в спираль; при увеличении усложняет структуру хаоса (классическое значение 5.7)." },
        ],
        integration: { timeSpan: 100, dt: 0.01 },
        initialConditions: [
            [1, 1, 0],
            [1.1, 1, 0],
            [-5, 0, 10],
            [5, 5, 5]
        ],
        origin: [0, 0, 0],
        scale: 2,
        view: {
            target: [0, 0, 4],
            cameraPosition: [25, 20, 30]
        },
        derivative: rossler
    }
    modules.push(system);
}
