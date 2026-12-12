import { useEffect, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { AfterimagePass } from "three/addons/postprocessing/AfterimagePass.js";
import type { c3d, Trajectory, SystemParameters } from './types';
import type { SettingsStore } from './store';
import { createParticleRenderer } from './particles';

/**
 * Builds the raw trajectories for the given system and parameter values.
 * The engine applies the origin shift and assigns colors; the application
 * only integrates its own model.
 */
export type SimulateFn = (
    systemName: string,
    params: SystemParameters,
) => Trajectory[];

function createTrajectoryLine(points: c3d[], color: string, opacity: number): THREE.Line {
    const geometry = new THREE.BufferGeometry();
    const positions = new Float32Array(points.length * 3);

    points.forEach((point, i) => {
        positions[i * 3] = point[0];
        positions[i * 3 + 1] = point[1];
        positions[i * 3 + 2] = point[2];
    });

    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    const material = new THREE.LineBasicMaterial({
        color,
        linewidth: 2,
        transparent: true,
        opacity
    });

    return new THREE.Line(geometry, material);
}

export interface CanvasProps {
    store: SettingsStore;
    simulate: SimulateFn;
}

export default function Canvas({ store, simulate }: CanvasProps) {
    const containerRef = useRef<HTMLDivElement>(null);
    const simulateRef = useRef(simulate);
    simulateRef.current = simulate;

    useEffect(() => {
        const container = containerRef.current!;
        let animationId: number | null = null;

        // Сцена
        const scene = new THREE.Scene();
        scene.background = new THREE.Color(0x1a1a2e);

        // Камера
        const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 1000);
        camera.up.set(0, 0, 1);

        // Рендерер
        const renderer = new THREE.WebGLRenderer({ antialias: true });
        renderer.setSize(window.innerWidth, window.innerHeight);
        renderer.setPixelRatio(window.devicePixelRatio);
        container.appendChild(renderer.domElement);

        // Постобработка для профиля 'sprites': свечение ярких областей
        const initialVisual = store.getState().visualSettings;
        const composer = new EffectComposer(renderer);
        composer.addPass(new RenderPass(scene, camera));
        const afterimagePass = new AfterimagePass(initialVisual.trail.trailDamp);
        afterimagePass.enabled = store.getState().visualProfile === 'trail';
        composer.addPass(afterimagePass);
        const bloomPass = new UnrealBloomPass(
            new THREE.Vector2(window.innerWidth, window.innerHeight),
            initialVisual.sprites.bloomStrength,
            initialVisual.sprites.bloomRadius,
            initialVisual.sprites.bloomThreshold
        );
        composer.addPass(bloomPass);
        composer.addPass(new OutputPass());

        // Контролы орбиты
        const controls = new OrbitControls(camera, renderer.domElement);
        controls.enableDamping = true;
        controls.dampingFactor = 0.05;

        // Синхронизация положения камеры в стор (для панели)
        let lastPoseSync = 0;
        const syncCameraPose = () => {
            const now = performance.now();
            if (now - lastPoseSync < 100) {
                return;
            }
            lastPoseSync = now;
            store.getState().setCameraPose(
                [camera.position.x, camera.position.y, camera.position.z],
                [controls.target.x, controls.target.y, controls.target.z]
            );
        };
        controls.addEventListener('change', syncCameraPose);

        // Оси координат
        const OVERLAY_LAYER = 1;
        camera.layers.enable(OVERLAY_LAYER);
        const axesHelper = new THREE.AxesHelper(30);
        axesHelper.layers.set(OVERLAY_LAYER);
        axesHelper.visible = store.getState().showAxes;
        scene.add(axesHelper);

        // Гриды по плоскостям XY, YZ, XZ (серый, прозрачность 75%)
        const createGrid = (size: number, divisions: number) => {
            const grid = new THREE.GridHelper(size, divisions, 0x808080, 0x808080);
            grid.layers.set(OVERLAY_LAYER);
            (grid.material as THREE.Material).transparent = true;
            (grid.material as THREE.Material).opacity = 0.25;
            return grid;
        };

        // GridHelper по умолчанию лежит в плоскости XZ
        let grids: Record<string, THREE.GridHelper> = {};
        const buildGrids = (size: number, step: number) => {
            Object.values(grids).forEach(grid => {
                scene.remove(grid);
                grid.geometry.dispose();
                (grid.material as THREE.Material).dispose();
            });

            const divisions = Math.max(1, Math.round(size / step));
            const gridXY = createGrid(size, divisions);
            gridXY.rotation.x = Math.PI / 2;
            const gridYZ = createGrid(size, divisions);
            gridYZ.rotation.z = Math.PI / 2;
            const gridXZ = createGrid(size, divisions);

            grids = { xy: gridXY, yz: gridYZ, xz: gridXZ };
            scene.add(gridXY, gridYZ, gridXZ);
        };

        const syncGrids = (gridsState: Record<string, boolean>) => {
            Object.entries(grids).forEach(([plane, grid]) => {
                grid.visible = !!gridsState[plane];
            });
        };
        buildGrids(
            store.getState().gridSize,
            store.getState().gridStep
        );
        syncGrids(store.getState().grids);
        const unsubscribeGrids = store.subscribe((state, prevState) => {
            if (state.gridSize !== prevState.gridSize || state.gridStep !== prevState.gridStep) {
                buildGrids(state.gridSize, state.gridStep);
            }
            syncGrids(state.grids);
        });

        // Свет
        const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
        scene.add(ambientLight);

        const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
        directionalLight.position.set(10, 20, 10);
        scene.add(directionalLight);

        // Симуляция
        const trajectories: Trajectory[] = [];
        const trajectoryMeshes: THREE.Line[] = [];
        let particleRenderer = createParticleRenderer(store.getState().visualProfile);
        scene.add(particleRenderer.object);

        const clearTrajectories = () => {
            trajectoryMeshes.forEach(mesh => {
                scene.remove(mesh);
                mesh.geometry.dispose();
                (mesh.material as THREE.Material).dispose();
            });
            trajectories.length = 0;
            trajectoryMeshes.length = 0;
        };

        const rebuildParticles = () => {
            const { particleCount, particleSize, colors, visualSettings } = store.getState();
            particleRenderer.rebuild(trajectories, {
                particleCount,
                particleSize,
                colors,
                spriteScale: visualSettings.sprites.spriteScale,
                sphereBaseSize: visualSettings.spheres.sphereBaseSize,
                emissiveIntensity: visualSettings.spheres.emissiveIntensity,
            });
        };

        const buildTrajectories = (systemName: string, paramValues: SystemParameters) => {
            clearTrajectories();

            const origin = store.getState().origin;
            const scale = store.getState().scale;
            const colors = store.getState().colors;

            const raw = simulateRef.current(systemName, paramValues);
            raw.forEach((trajectory, idx) => {
                const points: c3d[] = trajectory.points.map(([x, y, z]) => [
                    (x - origin[0]) * scale,
                    (y - origin[1]) * scale,
                    (z - origin[2]) * scale
                ]);
                const color = colors[idx % colors.length];

                trajectories.push({ ...trajectory, points, color });

                const line = createTrajectoryLine(points, color, store.getState().visualSettings.common.lineOpacity);
                line.visible = store.getState().showTrajectories;
                scene.add(line);
                trajectoryMeshes.push(line);
            });

            rebuildParticles();
        };

        // Ракурс применяется только при смене системы, не при изменении параметров
        const applyView = (position: c3d, target: c3d) => {
            camera.position.set(...position);
            controls.target.set(...target);
            controls.update();
        };

        const initialState = store.getState();
        applyView(initialState.cameraPosition, initialState.cameraTarget);
        buildTrajectories(initialState.system, initialState.params);
        const unsubscribeSystem = store.subscribe((state, prevState) => {
            if (state.system !== prevState.system) {
                applyView(state.cameraPosition, state.cameraTarget);
            }
            if (state.visualProfile !== prevState.visualProfile) {
                afterimagePass.enabled = state.visualProfile === 'trail';
                scene.remove(particleRenderer.object);
                particleRenderer.dispose();
                particleRenderer = createParticleRenderer(state.visualProfile);
                scene.add(particleRenderer.object);
                rebuildParticles();
            } else if (
                state.system !== prevState.system ||
                state.params !== prevState.params ||
                state.origin !== prevState.origin ||
                state.scale !== prevState.scale ||
                state.particleCount !== prevState.particleCount
            ) {
                buildTrajectories(state.system, state.params);
            }
        });
        const unsubscribeTrajectories = store.subscribe((state, prevState) => {
            if (state.showTrajectories !== prevState.showTrajectories) {
                trajectoryMeshes.forEach(mesh => { mesh.visible = state.showTrajectories; });
            }
        });
        const unsubscribeAxes = store.subscribe((state, prevState) => {
            if (state.showAxes !== prevState.showAxes) {
                axesHelper.visible = state.showAxes;
            }
        });
        const unsubscribeParticleSize = store.subscribe((state, prevState) => {
            if (state.particleSize !== prevState.particleSize) {
                particleRenderer.setSize(state.particleSize);
            }
        });
        // Перекраска без перестроения: цвета меняются чаще, чем траектории
        const applyColors = (colors: string[]) => {
            trajectoryMeshes.forEach((mesh, i) => {
                (mesh.material as THREE.LineBasicMaterial)
                    .color.set(colors[i % colors.length]);
            });
            particleRenderer.setColors(colors);
        };
        const unsubscribeColors = store.subscribe((state, prevState) => {
            if (state.colors !== prevState.colors) {
                applyColors(state.colors);
            }
        });
        // Настройки визуализации: bloom/damp/прозрачность — живое обновление,
        // параметры частиц — пересоздание частиц без перестроения траекторий
        const unsubscribeVisualSettings = store.subscribe((state, prevState) => {
            if (state.visualSettings === prevState.visualSettings) {
                return;
            }
            const vs = state.visualSettings;
            bloomPass.strength = vs.sprites.bloomStrength;
            bloomPass.radius = vs.sprites.bloomRadius;
            bloomPass.threshold = vs.sprites.bloomThreshold;
            afterimagePass.damp = vs.trail.trailDamp;
            if (vs.common.lineOpacity !== prevState.visualSettings.common.lineOpacity) {
                trajectoryMeshes.forEach(mesh => {
                    (mesh.material as THREE.LineBasicMaterial).opacity = vs.common.lineOpacity;
                });
            }
            if (
                vs.sprites.spriteScale !== prevState.visualSettings.sprites.spriteScale ||
                vs.spheres.sphereBaseSize !== prevState.visualSettings.spheres.sphereBaseSize ||
                vs.spheres.emissiveIntensity !== prevState.visualSettings.spheres.emissiveIntensity
            ) {
                rebuildParticles();
            }
        });

        const clock = new THREE.Clock();

        // Цикл рендеринга
        function animate() {
            animationId = requestAnimationFrame(animate);

            const delta = clock.getDelta();
            const state = store.getState();
            particleRenderer.update(trajectories, state.animationSpeed);

            controls.autoRotate = state.autoRotate;
            controls.autoRotateSpeed = state.autoRotateSpeed * (state.autoRotateDirection === 'cw' ? 1 : -1);
            controls.update(delta);
            if (state.visualProfile === 'sprites') {
                composer.render();
            } else if (state.visualProfile === 'trail') {
                camera.layers.disable(OVERLAY_LAYER);
                composer.render();

                camera.layers.set(OVERLAY_LAYER);
                renderer.autoClear = false;
                renderer.autoClearColor = false;
                renderer.clearDepth();
                renderer.render(scene, camera);

                renderer.autoClearColor = true;
                renderer.autoClear = true;
                camera.layers.enable(0);
                camera.layers.enable(OVERLAY_LAYER);
            } else {
                renderer.render(scene, camera);
            }
        }

        function onWindowResize() {
            camera.aspect = window.innerWidth / window.innerHeight;
            camera.updateProjectionMatrix();
            renderer.setSize(window.innerWidth, window.innerHeight);
            composer.setSize(window.innerWidth, window.innerHeight);
        }

        window.addEventListener('resize', onWindowResize);
        animate();

        // Очистка при размонтировании
        return () => {
            if (animationId !== null) {
                cancelAnimationFrame(animationId);
            }
            window.removeEventListener('resize', onWindowResize);
            unsubscribeGrids();
            unsubscribeSystem();
            unsubscribeTrajectories();
            unsubscribeAxes();
            unsubscribeParticleSize();
            unsubscribeColors();
            unsubscribeVisualSettings();
            controls.dispose();
            afterimagePass.dispose();
            composer.dispose();

            particleRenderer.dispose();
            clearTrajectories();

            renderer.dispose();
            container.removeChild(renderer.domElement);
        };
    }, [store]);

    return <div ref={containerRef} id="canvas-container"></div>;
}
