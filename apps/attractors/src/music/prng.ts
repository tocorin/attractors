export function hashSeed(...parts: Array<string | number>): number {
    const text = parts.join("\u001f");
    let h = 1779033703 ^ text.length;
    for (let i = 0; i < text.length; i++) {
        h = Math.imul(h ^ text.charCodeAt(i), 3432918353);
        h = (h << 13) | (h >>> 19);
    }
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return (h ^= h >>> 16) >>> 0;
}

export class SeededRng {
    private state: number;

    constructor(seed: number) {
        this.state = seed >>> 0;
    }

    next(): number {
        this.state = (this.state + 0x6d2b79f5) >>> 0;
        let t = this.state;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }

    float(min: number, max: number): number {
        return min + this.next() * (max - min);
    }

    int(min: number, max: number): number {
        return Math.floor(this.float(min, max + 1));
    }

    pick<T>(items: readonly T[]): T {
        return items[Math.min(items.length - 1, Math.floor(this.next() * items.length))];
    }

    chance(probability: number): boolean {
        return this.next() < probability;
    }

    fork(...parts: Array<string | number>): SeededRng {
        return new SeededRng(hashSeed(this.state, ...parts));
    }
}

export function createRng(...parts: Array<string | number>): SeededRng {
    return new SeededRng(hashSeed(...parts));
}

export function generateSeedString(): string {
    const bytes = new Uint32Array(2);
    globalThis.crypto.getRandomValues(bytes);
    return `${bytes[0].toString(36)}-${bytes[1].toString(36)}`;
}
