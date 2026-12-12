import { df, System } from "./types";

const aizawa: df = (t, state, parameters) => {
    const [x, y, z] = state;
    const { a = 0.95, b = 0.7, c = 0.6, d = 3.5, e = 0.25, f = 0.1 } = parameters || {};

    return [
        (z - b) * x - d * y,
        d * x + (z - b) * y,
        c + a * z - z ** 3 / 3 - (x ** 2 + y ** 2) * (1 + e * z) + f * z * x ** 3
    ];
}

export function registerAizawa(modules: System[]) {
    const system: System = {
        name: "aizawa",
        info: {
            title: "Аттрактор Айзавы",
            description: "Хаотическая система, формирующая сферический аттрактор с тоннелями, воронками и внутренней полостью. При классических параметрах траектории заполняют сложную пространственную структуру, сохраняя при этом её узнаваемую сферическую форму.",
            equations: String.raw`\begin{aligned}
\dot{x} &= (z - b) x - d y \\
\dot{y} &= d x + (z - b) y \\
\dot{z} &= c + a z - \frac{z^3}{3} - (x^2 + y^2)(1 + e z) + f z x^3
\end{aligned}`,
        },
        parameters: [
            { key: "a", label: "a", default: 0.95, step: 0.05, description: "Коэффициент линейного роста по оси Z (классическое значение 0.95)." },
            { key: "b", label: "b", default: 0.7, step: 0.05, description: "Смещение по вертикали, задающее положение центра вращения (классическое значение 0.7)." },
            { key: "c", label: "c", default: 0.6, step: 0.05, description: "Постоянное смещение по оси Z (классическое значение 0.6)." },
            { key: "d", label: "d", default: 3.5, step: 0.1, description: "Угловая скорость вращения в плоскости XY (классическое значение 3.5)." },
            { key: "e", label: "e", default: 0.25, step: 0.05, description: "Коэффициент нелинейного затухания радиальных движений (классическое значение 0.25)." },
            { key: "f", label: "f", default: 0.1, step: 0.05, description: "Коэффициент кубической нелинейности по оси Z (классическое значение 0.1)." },
        ],
        integration: { timeSpan: 60, dt: 0.01 },
        initialConditions: [
            [0.1, 0, 0]
        ],
        origin: [0, 0, 0.75],
        scale: 10,
        view: {
            target: [0, 0, 0],
            cameraPosition: [8, -11, 7]
        },
        derivative: aizawa
    }
    modules.push(system);
}
