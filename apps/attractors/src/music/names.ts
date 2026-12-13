const ADJECTIVES = [
    "silent", "crimson", "wandering", "ancient", "luminous", "velvet", "frozen", "restless",
    "golden", "hidden", "burning", "distant", "sleeping", "misty", "fierce", "gentle",
];

const NOUNS = [
    "nebula", "quasar", "pulsar", "comet", "galaxy", "voyager", "eclipse", "zenith",
    "orbit", "supernova", "asteroid", "magnetar", "singularity", "starlight", "andromeda", "horizon",
];

export function generateCosmicName(): string {
    const bytes = new Uint32Array(3);
    globalThis.crypto.getRandomValues(bytes);
    const adjective = ADJECTIVES[bytes[0] % ADJECTIVES.length];
    const noun = NOUNS[bytes[1] % NOUNS.length];
    const number = bytes[2] % 100;
    return `${adjective}-${noun}-${number}`;
}
