import * as THREE from "three";
import type { Trajectory } from "./types";
import type { VisualProfile } from "./store";

export interface ParticleRenderSettings {
    particleCount: number;
    particleSize: number;
    colors: string[];
    spriteScale?: number;
    sphereBaseSize?: number;
    emissiveIntensity?: number;
}

export interface ParticleRenderer {
    readonly object: THREE.Object3D;
    rebuild(trajectories: Trajectory[], settings: ParticleRenderSettings): void;
    setSize(size: number): void;
    setColors(colors: string[]): void;
    update(trajectories: Trajectory[], speed: number): void;
    dispose(): void;
}

// Радиальный градиент для glow-спрайтов, общий для всех частиц
let glowTexture: THREE.Texture | null = null;
function getGlowTexture(): THREE.Texture {
    if (!glowTexture) {
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = 64;
        const ctx = canvas.getContext("2d")!;
        const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
        gradient.addColorStop(0, "rgba(255,255,255,1)");
        gradient.addColorStop(0.35, "rgba(255,255,255,0.5)");
        gradient.addColorStop(1, "rgba(255,255,255,0)");
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, 64, 64);
        glowTexture = new THREE.CanvasTexture(canvas);
    }
    return glowTexture;
}

class SpriteParticleRenderer implements ParticleRenderer {
    readonly object = new THREE.Group();
    private sprites: THREE.Sprite[] = [];
    private indices: number[] = [];
    private trajectoryIndices: number[] = [];
    private size = 1;
    private spriteScale = 4;

    rebuild(trajectories: Trajectory[], settings: ParticleRenderSettings) {
        this.clearParticles();
        this.size = settings.particleSize;
        this.spriteScale = settings.spriteScale ?? this.spriteScale;
        const scale = this.size * this.spriteScale;

        trajectories.forEach((trajectory, idx) => {
            const color = settings.colors[idx % settings.colors.length];
            const { points } = trajectory;
            for (let i = 0; i < settings.particleCount; i++) {
                const material = new THREE.SpriteMaterial({
                    map: getGlowTexture(),
                    color,
                    blending: THREE.AdditiveBlending,
                    depthWrite: false,
                    transparent: true,
                });
                const sprite = new THREE.Sprite(material);
                sprite.scale.set(scale, scale, 1);
                const randomFrame = Math.floor(Math.random() * points.length);
                const point = points[randomFrame];
                sprite.position.set(point[0], point[1], point[2]);

                this.object.add(sprite);
                this.sprites.push(sprite);
                this.indices.push(randomFrame);
                this.trajectoryIndices.push(idx);
            }
        });
    }

    setSize(size: number) {
        this.size = size;
        const scale = size * this.spriteScale;
        this.sprites.forEach(sprite => sprite.scale.set(scale, scale, 1));
    }

    setColors(colors: string[]) {
        this.sprites.forEach((sprite, i) => {
            sprite.material.color.set(colors[this.trajectoryIndices[i] % colors.length]);
        });
    }

    update(trajectories: Trajectory[], speed: number) {
        this.sprites.forEach((sprite, idx) => {
            const trajectory = trajectories[this.trajectoryIndices[idx]];
            if (!trajectory || trajectory.points.length === 0) {
                return;
            }
            const frame = Math.floor(this.indices[idx]) % trajectory.points.length;
            const point = trajectory.points[frame];
            sprite.position.set(point[0], point[1], point[2]);
            this.indices[idx] = (this.indices[idx] + speed) % trajectory.points.length;
        });
    }

    dispose() {
        this.clearParticles();
    }

    private clearParticles() {
        this.sprites.forEach(sprite => {
            this.object.remove(sprite);
            sprite.material.dispose();
        });
        this.sprites.length = 0;
        this.indices.length = 0;
        this.trajectoryIndices.length = 0;
    }
}

class SphereParticleRenderer implements ParticleRenderer {
    readonly object = new THREE.Group();
    private meshes: THREE.Mesh[] = [];
    private indices: number[] = [];
    private trajectoryIndices: number[] = [];
    private size = 1;
    private baseSize = 0.35;
    private emissiveIntensity = 0.2;

    rebuild(trajectories: Trajectory[], settings: ParticleRenderSettings) {
        this.clearParticles();
        this.size = settings.particleSize;
        this.baseSize = settings.sphereBaseSize ?? this.baseSize;
        this.emissiveIntensity = settings.emissiveIntensity ?? this.emissiveIntensity;
        const scale = this.size / this.baseSize;

        trajectories.forEach((trajectory, idx) => {
            const color = settings.colors[idx % settings.colors.length];
            const { points } = trajectory;
            for (let i = 0; i < settings.particleCount; i++) {
                const geometry = new THREE.SphereGeometry(this.baseSize, 16, 16);
                const material = new THREE.MeshStandardMaterial({
                    color,
                    emissive: color,
                    emissiveIntensity: this.emissiveIntensity,
                });
                const mesh = new THREE.Mesh(geometry, material);
                mesh.scale.setScalar(scale);
                const randomFrame = Math.floor(Math.random() * points.length);
                const point = points[randomFrame];
                mesh.position.set(point[0], point[1], point[2]);

                this.object.add(mesh);
                this.meshes.push(mesh);
                this.indices.push(randomFrame);
                this.trajectoryIndices.push(idx);
            }
        });
    }

    setSize(size: number) {
        this.size = size;
        const scale = size / this.baseSize;
        this.meshes.forEach(mesh => mesh.scale.setScalar(scale));
    }

    setColors(colors: string[]) {
        this.meshes.forEach((mesh, i) => {
            const material = mesh.material as THREE.MeshStandardMaterial;
            const color = colors[this.trajectoryIndices[i] % colors.length];
            material.color.set(color);
            material.emissive.set(color);
        });
    }

    update(trajectories: Trajectory[], speed: number) {
        this.meshes.forEach((mesh, idx) => {
            const trajectory = trajectories[this.trajectoryIndices[idx]];
            if (!trajectory || trajectory.points.length === 0) {
                return;
            }
            const frame = Math.floor(this.indices[idx]) % trajectory.points.length;
            const point = trajectory.points[frame];
            mesh.position.set(point[0], point[1], point[2]);
            this.indices[idx] = (this.indices[idx] + speed) % trajectory.points.length;
        });
    }

    dispose() {
        this.clearParticles();
    }

    private clearParticles() {
        this.meshes.forEach(mesh => {
            this.object.remove(mesh);
            mesh.geometry.dispose();
            (mesh.material as THREE.Material).dispose();
        });
        this.meshes.length = 0;
        this.indices.length = 0;
        this.trajectoryIndices.length = 0;
    }
}

const pointsVertexShader = `
uniform float uSize;
varying vec3 vColor;

void main() {
    vColor = color;
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = uSize * (1400.0 / -mvPosition.z);
    gl_Position = projectionMatrix * mvPosition;
}
`;

const pointsFragmentShader = `
varying vec3 vColor;

void main() {
    float dist = distance(gl_PointCoord, vec2(0.5));
    if (dist > 0.5) discard;
    float alpha = smoothstep(0.5, 0.05, dist);
    gl_FragColor = vec4(vColor, alpha);
}
`;

class PointsParticleRenderer implements ParticleRenderer {
    readonly object = new THREE.Group();
    private points: THREE.Points | null = null;
    private positions: Float32Array = new Float32Array(0);
    private colorBuffer: Float32Array = new Float32Array(0);
    private indices: Float32Array = new Float32Array(0);
    private trajectoryIndices: Uint32Array = new Uint32Array(0);
    private material = new THREE.ShaderMaterial({
        uniforms: { uSize: { value: 1 } },
        vertexShader: pointsVertexShader,
        fragmentShader: pointsFragmentShader,
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
    });

    rebuild(trajectories: Trajectory[], settings: ParticleRenderSettings) {
        this.clearPoints();
        this.material.uniforms.uSize.value = settings.particleSize;

        const total = trajectories.length * settings.particleCount;
        this.positions = new Float32Array(total * 3);
        this.colorBuffer = new Float32Array(total * 3);
        this.indices = new Float32Array(total);
        this.trajectoryIndices = new Uint32Array(total);
        const color = new THREE.Color();

        let p = 0;
        trajectories.forEach((trajectory, idx) => {
            color.set(settings.colors[idx % settings.colors.length]);
            const { points } = trajectory;
            for (let i = 0; i < settings.particleCount; i++, p++) {
                const randomFrame = Math.floor(Math.random() * points.length);
                const point = points[randomFrame];
                this.positions[p * 3] = point[0];
                this.positions[p * 3 + 1] = point[1];
                this.positions[p * 3 + 2] = point[2];
                this.colorBuffer[p * 3] = color.r;
                this.colorBuffer[p * 3 + 1] = color.g;
                this.colorBuffer[p * 3 + 2] = color.b;
                this.indices[p] = randomFrame;
                this.trajectoryIndices[p] = idx;
            }
        });

        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute("position", new THREE.BufferAttribute(this.positions, 3));
        geometry.setAttribute("color", new THREE.BufferAttribute(this.colorBuffer, 3));

        this.points = new THREE.Points(geometry, this.material);
        this.points.frustumCulled = false;
        this.object.add(this.points);
    }

    setSize(size: number) {
        this.material.uniforms.uSize.value = size;
    }

    setColors(colors: string[]) {
        if (!this.points) {
            return;
        }
        const color = new THREE.Color();
        for (let i = 0; i < this.trajectoryIndices.length; i++) {
            color.set(colors[this.trajectoryIndices[i] % colors.length]);
            this.colorBuffer[i * 3] = color.r;
            this.colorBuffer[i * 3 + 1] = color.g;
            this.colorBuffer[i * 3 + 2] = color.b;
        }
        (this.points.geometry.getAttribute("color") as THREE.BufferAttribute).needsUpdate = true;
    }

    update(trajectories: Trajectory[], speed: number) {
        if (!this.points) {
            return;
        }
        for (let i = 0; i < this.indices.length; i++) {
            const trajectory = trajectories[this.trajectoryIndices[i]];
            if (!trajectory || trajectory.points.length === 0) {
                continue;
            }
            const frame = Math.floor(this.indices[i]) % trajectory.points.length;
            const point = trajectory.points[frame];
            this.positions[i * 3] = point[0];
            this.positions[i * 3 + 1] = point[1];
            this.positions[i * 3 + 2] = point[2];
            this.indices[i] = (this.indices[i] + speed) % trajectory.points.length;
        }
        (this.points.geometry.getAttribute("position") as THREE.BufferAttribute).needsUpdate = true;
    }

    private clearPoints() {
        if (this.points) {
            this.object.remove(this.points);
            this.points.geometry.dispose();
            this.points = null;
        }
    }

    dispose() {
        this.clearPoints();
        this.material.dispose();
        this.positions = new Float32Array(0);
        this.colorBuffer = new Float32Array(0);
        this.indices = new Float32Array(0);
        this.trajectoryIndices = new Uint32Array(0);
    }
}

export function createParticleRenderer(profile: VisualProfile): ParticleRenderer {
    if (profile === "sprites") {
        return new SpriteParticleRenderer();
    }
    if (profile === "points" || profile === "trail") {
        return new PointsParticleRenderer();
    }
    return new SphereParticleRenderer();
}
