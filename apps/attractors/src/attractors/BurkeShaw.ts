import { df, System } from "./types";

const burkeShaw: df = (t, state, parameters) => {
    const [x, y, z] = state;
    const { s = 10, V = 4.272 } = parameters || {};

    return [
        -s * (x + y),
        -y - s * x * z,
        s * x * y + V
    ];
}

export function registerBurkeShaw(modules: System[]) {
    const system: System = {
        name: "burkeShaw",
        info: {
            title: "Аттрактор Берка–Шоу",
            description: "Диссипативная хаотическая система с простой квадратичной нелинейностью. Траектории образуют тонкую сложенную ленту, которая при классических параметрах многократно изгибается и пересекает сама себя в проекции.",
            equations: String.raw`\begin{aligned}
\dot{x} &= -s(x + y) \\
\dot{y} &= -y - s x z \\
\dot{z} &= s x y + V
\end{aligned}`,
        },
        parameters: [
            { key: "s", label: "s", default: 10, step: 0.1, description: "Коэффициент связи между координатами; классическое значение s = 10." },
            { key: "V", label: "V", default: 4.272, step: 0.01, description: "Постоянное смещение по оси Z, влияющее на форму ленты; классическое значение V = 4.272." },
        ],
        integration: { timeSpan: 30, dt: 0.005 },
        initialConditions: [
            [0.1, 0, 0]
        ],
        origin: [0, 0, 0.15],
        scale: 8,
        view: {
            target: [0, 0, 0],
            cameraPosition: [6, -8, 5]
        },
        derivative: burkeShaw
    }
    modules.push(system);
}
