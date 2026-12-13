import test from "node:test";
import assert from "node:assert/strict";
import { generateCosmicName } from "./names.ts";

test("cosmic name has adjective-noun-number shape with known words", () => {
    const adjectives = new Set(["silent", "crimson", "wandering", "ancient", "luminous", "velvet", "frozen", "restless", "golden", "hidden", "burning", "distant", "sleeping", "misty", "fierce", "gentle"]);
    const nouns = new Set(["nebula", "quasar", "pulsar", "comet", "galaxy", "voyager", "eclipse", "zenith", "orbit", "supernova", "asteroid", "magnetar", "singularity", "starlight", "andromeda", "horizon"]);
    for (let i = 0; i < 50; i++) {
        const match = /^([a-z]+)-([a-z]+)-(\d{1,2})$/.exec(generateCosmicName());
        assert.ok(match, "name must match adjective-noun-number");
        assert.ok(adjectives.has(match[1]), `unknown adjective ${match[1]}`);
        assert.ok(nouns.has(match[2]), `unknown noun ${match[2]}`);
        assert.ok(Number(match[3]) >= 0 && Number(match[3]) < 100);
    }
});
