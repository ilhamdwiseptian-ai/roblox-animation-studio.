import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  AspectRatio,
  CharacterProfile,
  SceneItem,
} from '../types/studio';
import {
  RobloxRig,
  applyCharacterAnimation,
  buildEnvironmentGroup,
  buildRobloxCharacter,
  buildSceneProp,
  getLightingColors,
} from '../three/robloxBuilders';
import { getTransitionEffect } from '../lib/studioMath';

export interface Viewport3DHandle {
  getWebGLCanvas: () => HTMLCanvasElement | null;
  renderImmediate: () => void;
}

interface Viewport3DProps {
  scene: SceneItem | null;
  characters: CharacterProfile[];
  localTime: number;
  isPlaying: boolean;
  aspectRatio: AspectRatio;
  showSubtitles: boolean;
  speakerName?: string;
}

// Reusable scratch objects at module scope (zero GC inside render loop)
const _targetPos = new THREE.Vector3();
const _targetLook = new THREE.Vector3();

function detectSoftwareGl(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export const Viewport3D = forwardRef<Viewport3DHandle, Viewport3DProps>(
  function Viewport3D(
    { scene, characters, localTime, isPlaying, aspectRatio, showSubtitles, speakerName },
    ref
  ) {
    const mountRef = useRef<HTMLDivElement>(null);
    const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
    const sceneObjRef = useRef<THREE.Scene | null>(null);
    const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
    const envGroupRef = useRef<THREE.Group | null>(null);
    const propsGroupRef = useRef<THREE.Group | null>(null);
    const actorsGroupRef = useRef<THREE.Group | null>(null);
    const rigsRef = useRef<Map<string, RobloxRig>>(new Map());
    const animalRigsRef = useRef<Map<string, THREE.Group>>(new Map());
    const lightsRef = useRef<{
      hemi: THREE.HemisphereLight;
      key: THREE.DirectionalLight;
      rim: THREE.DirectionalLight;
    } | null>(null);

    const requestRenderRef = useRef<() => void>(() => {});
    const isSoftwareGlRef = useRef(true);
    const sceneDataRef = useRef<{
      scene: SceneItem | null;
      characters: CharacterProfile[];
      localTime: number;
      isPlaying: boolean;
    }>({ scene, characters, localTime, isPlaying });

    const orbitOffsetRef = useRef({ yaw: 0, pitch: 0, dragging: false, lastX: 0, lastY: 0 });
    const builtSceneKeyRef = useRef('');
    const builtEnvKeyRef = useRef('');
    const [contextLost, setContextLost] = useState(false);

    sceneDataRef.current = { scene, characters, localTime, isPlaying };

    useImperativeHandle(ref, () => ({
      getWebGLCanvas: () => rendererRef.current?.domElement || null,
      renderImmediate: () => {
        if (rendererRef.current && sceneObjRef.current && cameraRef.current) {
          updateFrameState(sceneDataRef.current.localTime);
          rendererRef.current.render(sceneObjRef.current, cameraRef.current);
        }
      },
    }));

    function rebuildEnvironmentIfNeeded(activeScene: SceneItem) {
      const threeScene = sceneObjRef.current;
      const renderer = rendererRef.current;
      const lights = lightsRef.current;
      if (!threeScene || !renderer || !lights) return;

      const envKey = `${activeScene.environment}_${activeScene.lighting}`;
      if (builtEnvKeyRef.current === envKey) return;
      builtEnvKeyRef.current = envKey;

      const lighting = getLightingColors(activeScene.lighting);
      threeScene.background = new THREE.Color(lighting.sky);
      threeScene.fog = new THREE.Fog(lighting.fog, 22, 62);

      lights.hemi.color.setHex(lighting.hemiSky);
      lights.hemi.groundColor.setHex(lighting.hemiGround);
      lights.hemi.intensity = lighting.hemiIntensity;

      lights.key.color.setHex(lighting.keyColor);
      lights.key.intensity = lighting.keyIntensity;
      lights.key.position.set(...lighting.keyPos);

      lights.rim.color.setHex(lighting.rimColor);
      lights.rim.intensity = lighting.rimIntensity;

      if (envGroupRef.current) {
        threeScene.remove(envGroupRef.current);
        envGroupRef.current.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            const m = obj as THREE.Mesh;
            m.geometry.dispose();
          }
        });
      }

      const maxAniso = isSoftwareGlRef.current
        ? 1
        : Math.min(4, renderer.capabilities.getMaxAnisotropy());
      const envGroup = buildEnvironmentGroup(activeScene.environment, maxAniso);
      envGroupRef.current = envGroup;
      threeScene.add(envGroup);
    }

    function rebuildSceneContentsIfNeeded(activeScene: SceneItem, chars: CharacterProfile[]) {
      const actorsGroup = actorsGroupRef.current;
      const propsGroup = propsGroupRef.current;
      if (!actorsGroup || !propsGroup) return;

      const actorSignature = activeScene.actors
        .map((a) => {
          const ch = chars.find((c) => c.id === a.characterId);
          return `${a.id}:${a.kind || 'character'}:${a.animalType || ''}:${a.animalColor || ''}:${a.characterId}:${a.expression}:${ch?.skinColor}:${ch?.shirtColor}:${ch?.pantsColor}:${ch?.hatStyle}:${ch?.hatColor}:${ch?.accessory}`;
        })
        .join('|');
      const propSignature = activeScene.props
        .map((p) => `${p.id}:${p.assetType}:${p.x}:${p.z}:${p.rotationY}:${p.scale}:${p.color || ''}`)
        .join('|');
      const fullKey = `${activeScene.id}__${actorSignature}__${propSignature}`;
      if (builtSceneKeyRef.current === fullKey) return;
      builtSceneKeyRef.current = fullKey;

      // Clear previous actors
      while (actorsGroup.children.length > 0) {
        actorsGroup.remove(actorsGroup.children[0]);
      }
      rigsRef.current.clear();
      animalRigsRef.current.clear();

      for (const actor of activeScene.actors) {
        if (actor.kind === 'animal' && actor.animalType) {
          const animal = buildSceneProp({ id: actor.id, assetType: actor.animalType, label: actor.animalType, x: actor.x, z: actor.z, rotationY: actor.rotationY, scale: 1, color: actor.animalColor });
          actorsGroup.add(animal);
          animalRigsRef.current.set(actor.id, animal);
          continue;
        }
        const profile = chars.find((c) => c.id === actor.characterId) || chars[0];
        if (!profile) continue;
        const rig = buildRobloxCharacter(profile, actor.expression);
        rig.root.position.set(actor.x, 0, actor.z);
        rig.root.rotation.y = THREE.MathUtils.degToRad(actor.rotationY || 0);
        actorsGroup.add(rig.root);
        rigsRef.current.set(actor.id, rig);
      }

      // Clear previous props
      while (propsGroup.children.length > 0) {
        propsGroup.remove(propsGroup.children[0]);
      }
      for (const prop of activeScene.props) {
        propsGroup.add(buildSceneProp(prop));
      }
    }

    function updateFrameState(currentTime: number) {
      const { scene: activeScene, characters: chars } = sceneDataRef.current;
      const camera = cameraRef.current;
      if (!activeScene || !camera) return;

      rebuildEnvironmentIfNeeded(activeScene);
      rebuildSceneContentsIfNeeded(activeScene, chars);

      const dur = Math.max(1, activeScene.duration);
      const progress = Math.min(1, Math.max(0, currentTime / dur));

      // Update animated actors
      for (const actor of activeScene.actors) {
        if (actor.kind === 'animal' && actor.animalType) {
          const animal = animalRigsRef.current.get(actor.id);
          if (!animal) continue;
          const hasAnimalMove = typeof actor.targetX === 'number' || typeof actor.targetZ === 'number';
          const animalX = hasAnimalMove ? THREE.MathUtils.lerp(actor.x, typeof actor.targetX === 'number' ? actor.targetX : actor.x, progress) : actor.x;
          const animalZ = hasAnimalMove ? THREE.MathUtils.lerp(actor.z, typeof actor.targetZ === 'number' ? actor.targetZ : actor.z, progress) : actor.z;
          const gaitSpeed = actor.animation === 'run' ? 12 : actor.animation === 'walk' ? 7 : actor.animation === 'jump' ? 9 : 2.2;
          const gait = Math.sin(currentTime * gaitSpeed);
          const moving = actor.animation === 'walk' || actor.animation === 'run' || actor.animation === 'jump';
          animal.position.set(animalX, actor.animation === 'jump' ? Math.abs(gait) * 0.32 : moving ? Math.abs(gait) * 0.055 : Math.sin(currentTime * 2) * 0.018, animalZ);
          animal.rotation.y = THREE.MathUtils.degToRad(actor.rotationY || 0) + (hasAnimalMove ? Math.atan2((actor.targetX ?? actor.x) - actor.x, (actor.targetZ ?? actor.z) - actor.z) * 0.12 : Math.sin(currentTime * 1.2) * 0.035);
          animal.traverse((part) => {
            if (part.name.startsWith('animalLeg_')) {
              const legIndex = part.name.endsWith('_-0.48') || part.name.startsWith('animalLeg_-1_') ? 1 : -1;
              part.rotation.x = moving ? gait * 0.42 * legIndex : 0;
            } else if (part.name.startsWith('animalWing_')) {
              part.rotation.x = actor.animalType === 'bird' || actor.animalType === 'chicken' ? Math.sin(currentTime * 12) * 0.72 : 0;
            } else if (part.name === 'animalTail') {
              part.rotation.y = Math.sin(currentTime * 4.5) * 0.24;
            }
          });
          continue;
        }
        const rig = rigsRef.current.get(actor.id);
        if (!rig) continue;

        const hasMove =
          typeof actor.targetX === 'number' || typeof actor.targetZ === 'number';
        const destX = typeof actor.targetX === 'number' ? actor.targetX : actor.x;
        const destZ = typeof actor.targetZ === 'number' ? actor.targetZ : actor.z;

        const curX = hasMove ? THREE.MathUtils.lerp(actor.x, destX, progress) : actor.x;
        const curZ = hasMove ? THREE.MathUtils.lerp(actor.z, destZ, progress) : actor.z;

        rig.root.position.set(curX, 0, curZ);
        rig.root.rotation.y = THREE.MathUtils.degToRad(actor.rotationY || 0);

        const isSpeaking =
          activeScene.narratorEnabled &&
          Boolean(activeScene.dialogue.trim()) &&
          (activeScene.speakerId === actor.characterId || activeScene.actors[0]?.id === actor.id);

        applyCharacterAnimation(rig, actor.animation, currentTime, isSpeaking);
      }

      // Animate dynamic props (portal, campfire flame, floating star orb, flag)
      const propsGroup = propsGroupRef.current;
      if (propsGroup) {
        for (const animal of propsGroup.children) {
          const kind = animal.userData.assetType as string | undefined;
          if (kind === 'dog' || kind === 'cat' || kind === 'deer' || kind === 'bird' || kind === 'wolf' || kind === 'cow' || kind === 'pig' || kind === 'chicken' || kind === 'sheep' || kind === 'horse') {
            animal.position.y = Math.sin(currentTime * (kind === 'bird' ? 5 : 2.8) + animal.position.x) * (kind === 'bird' ? 0.18 : 0.035);
            animal.rotation.y += Math.sin(currentTime * 1.4 + animal.position.z) * 0.0018;
          }
        }
        propsGroup.traverse((obj) => {
          if (obj.name === 'animatedPortalCore') {
            obj.rotation.z = currentTime * 1.4;
          } else if (obj.name === 'animatedFlame') {
            const flicker = 0.9 + Math.sin(currentTime * 14) * 0.14;
            obj.scale.set(1, flicker, 1);
          } else if (obj.name === 'animatedOrb') {
            obj.position.y = 1.85 + Math.sin(currentTime * 3) * 0.25;
            obj.rotation.y = currentTime * 2.2;
          } else if (obj.name === 'animatedFlag') {
            obj.rotation.y = Math.sin(currentTime * 5) * 0.2;
          } else if (obj.name === 'farmWindmillBlade') {
            obj.rotation.z = currentTime * 1.8;
          }
        });
      }

      // Focus target near center of actors
      let fx = 0;
      let fz = 0;
      if (activeScene.actors.length > 0) {
        for (const a of activeScene.actors) {
          const rig = rigsRef.current.get(a.id);
          const animal = animalRigsRef.current.get(a.id);
          fx += rig ? rig.root.position.x : animal ? animal.position.x : a.x;
          fz += rig ? rig.root.position.z : animal ? animal.position.z : a.z;
        }
        fx /= activeScene.actors.length;
        fz /= activeScene.actors.length;
      }

      const dist = activeScene.cameraDistance || 9.2;
      const trans = getTransitionEffect(activeScene.transition, currentTime, dur);
      const effDist = Math.max(
        4.5,
        dist - (sceneDataRef.current.isPlaying ? trans.zoomOffset : 0)
      );
      const yawUser = orbitOffsetRef.current.yaw;
      const pitchUser = orbitOffsetRef.current.pitch;

      let baseYaw = 0;
      let camY = 3.2;
      let targetY = 1.75;

      switch (activeScene.camera) {
        case 'closeup':
          baseYaw = 0.18;
          camY = 2.6;
          targetY = 2.2;
          break;
        case 'orbit':
          baseYaw = -0.45 + progress * 0.9;
          camY = 3.4;
          break;
        case 'low_angle':
          baseYaw = 0.22;
          camY = 1.35;
          targetY = 2.2;
          break;
        case 'side_track':
          baseYaw = 1.05 - progress * 0.55;
          camY = 2.9;
          break;
        case 'over_shoulder':
          baseYaw = -0.65;
          camY = 2.9;
          targetY = 2.0;
          break;
        default:
          baseYaw = Math.sin(progress * Math.PI) * 0.2;
          camY = 3.6;
          break;
      }

      const yaw = baseYaw + yawUser;
      const finalY = Math.max(1.0, camY + pitchUser * 3.5);
      _targetPos.set(
        fx + Math.sin(yaw) * effDist,
        finalY,
        fz + Math.cos(yaw) * effDist
      );
      // Slide transition offsets the camera horizontally during the scene edges.
      // Keep the movement subtle so the characters remain inside the frame on mobile.
      if (sceneDataRef.current.isPlaying && activeScene.transition === 'slide') {
        _targetPos.x += (trans.slideX / 100) * Math.min(3.2, effDist * 0.28);
      }
      _targetLook.set(fx, targetY, fz);

      camera.position.copy(_targetPos);
      camera.lookAt(_targetLook);
    }

    // Mount WebGLRenderer once
    useEffect(() => {
      const container = mountRef.current;
      if (!container) return;

      const isSoftwareGl = detectSoftwareGl();
      isSoftwareGlRef.current = isSoftwareGl;

      const renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: true,
      });
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.08;
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
      renderer.shadowMap.enabled = !isSoftwareGl;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.domElement.style.display = 'block';
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      renderer.domElement.dataset.testid = 'studio-webgl-canvas';
      container.appendChild(renderer.domElement);
      rendererRef.current = renderer;

      const threeScene = new THREE.Scene();
      threeScene.background = new THREE.Color('#1a2232');
      threeScene.fog = new THREE.Fog('#1a2232', 22, 62);
      sceneObjRef.current = threeScene;

      // Studio PBR Environment reflection on every device
      const pmrem = new THREE.PMREMGenerator(renderer);
      const roomEnv = new RoomEnvironment();
      threeScene.environment = pmrem.fromScene(roomEnv, 0.04).texture;
      roomEnv.dispose();
      pmrem.dispose();

      const camera = new THREE.PerspectiveCamera(42, 16 / 9, 0.1, 160);
      camera.position.set(0, 3.6, 10);
      camera.lookAt(0, 1.8, 0);
      cameraRef.current = camera;

      // Balanced 3-point + hemisphere studio rig (1 shadow caster)
      const hemi = new THREE.HemisphereLight(0xbae6fd, 0x334155, 0.95);
      threeScene.add(hemi);

      const key = new THREE.DirectionalLight(0xfff5db, 2.0);
      key.position.set(11, 16, 12);
      key.castShadow = !isSoftwareGl;
      key.shadow.mapSize.set(1024, 1024);
      key.shadow.camera.near = 1;
      key.shadow.camera.far = 45;
      key.shadow.camera.left = -12;
      key.shadow.camera.right = 12;
      key.shadow.camera.top = 12;
      key.shadow.camera.bottom = -12;
      key.shadow.bias = -0.0005;
      key.shadow.normalBias = 0.02;
      threeScene.add(key);

      const rim = new THREE.DirectionalLight(0x93c5fd, 0.65);
      rim.position.set(-10, 8, -12);
      threeScene.add(rim);
      lightsRef.current = { hemi, key, rim };

      const actorsGroup = new THREE.Group();
      const propsGroup = new THREE.Group();
      threeScene.add(propsGroup, actorsGroup);
      actorsGroupRef.current = actorsGroup;
      propsGroupRef.current = propsGroup;

      builtSceneKeyRef.current = '';
      builtEnvKeyRef.current = '';

      // Paced software-WebGL render-on-demand loop
      let frameId = 0;
      let disposed = false;
      let renderBusy = false;
      let renderDirty = false;

      function afterDraw(cb: () => void) {
        const gl = renderer.getContext() as WebGL2RenderingContext;
        if (gl && typeof gl.fenceSync === 'function') {
          const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
          gl.flush();
          const poll = () => {
            if (disposed) return;
            const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
            if (status === gl.UNSIGNALED) {
              frameId = window.setTimeout(poll, 5);
            } else {
              if (sync) gl.deleteSync(sync);
              frameId = window.setTimeout(cb, 80);
            }
          };
          frameId = window.setTimeout(poll, 5);
        } else {
          frameId = window.setTimeout(cb, 80);
        }
      }

      function requestRender() {
        if (disposed) return;
        if (renderBusy) {
          renderDirty = true;
          return;
        }
        renderBusy = true;
        frameId = requestAnimationFrame(() => {
          if (disposed) return;
          renderDirty = false;
          updateFrameState(sceneDataRef.current.localTime);
          renderer.render(threeScene, camera);
          const done = () => {
            renderBusy = false;
            if (renderDirty) requestRender();
          };
          if (isSoftwareGl) afterDraw(done);
          else done();
        });
      }

      requestRenderRef.current = requestRender;

      const handleContextLost = (e: Event) => {
        e.preventDefault();
        setContextLost(true);
      };
      const handleContextRestored = () => {
        setContextLost(false);
        requestRender();
      };
      renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

      // Resize observer to fill container responsively
      const resize = () => {
        const w = Math.max(100, container.clientWidth);
        const h = Math.max(100, container.clientHeight);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
        requestRender();
      };
      const ro = new ResizeObserver(resize);
      ro.observe(container);
      resize();

      // Pointer drag for free camera orbit inspection
      const el = renderer.domElement;
      const onPointerDown = (e: PointerEvent) => {
        orbitOffsetRef.current.dragging = true;
        orbitOffsetRef.current.lastX = e.clientX;
        orbitOffsetRef.current.lastY = e.clientY;
        el.setPointerCapture(e.pointerId);
      };
      const onPointerMove = (e: PointerEvent) => {
        if (!orbitOffsetRef.current.dragging) return;
        const dx = e.clientX - orbitOffsetRef.current.lastX;
        const dy = e.clientY - orbitOffsetRef.current.lastY;
        orbitOffsetRef.current.lastX = e.clientX;
        orbitOffsetRef.current.lastY = e.clientY;
        orbitOffsetRef.current.yaw -= dx * 0.008;
        orbitOffsetRef.current.pitch = Math.max(
          -0.6,
          Math.min(0.8, orbitOffsetRef.current.pitch + dy * 0.006)
        );
        requestRender();
      };
      const onPointerUp = (e: PointerEvent) => {
        orbitOffsetRef.current.dragging = false;
        try {
          el.releasePointerCapture(e.pointerId);
        } catch {
          // ignore
        }
      };
      el.addEventListener('pointerdown', onPointerDown);
      el.addEventListener('pointermove', onPointerMove);
      el.addEventListener('pointerup', onPointerUp);
      el.addEventListener('pointercancel', onPointerUp);

      return () => {
        disposed = true;
        cancelAnimationFrame(frameId);
        window.clearTimeout(frameId);
        ro.disconnect();
        el.removeEventListener('pointerdown', onPointerDown);
        el.removeEventListener('pointermove', onPointerMove);
        el.removeEventListener('pointerup', onPointerUp);
        el.removeEventListener('pointercancel', onPointerUp);
        el.removeEventListener('webglcontextlost', handleContextLost);
        el.removeEventListener('webglcontextrestored', handleContextRestored);
        renderer.dispose();
        if (el.parentNode === container) {
          container.removeChild(el);
        }
        rendererRef.current = null;
      };
    }, []);

    // Trigger on-demand render whenever scene data, characters, or playhead changes
    useEffect(() => {
      requestRenderRef.current();
    }, [scene, characters, localTime, aspectRatio]);

    // Reset manual camera orbit when switching scene
    useEffect(() => {
      orbitOffsetRef.current.yaw = 0;
      orbitOffsetRef.current.pitch = 0;
      requestRenderRef.current();
    }, [scene?.id]);

    const trans = scene
      ? getTransitionEffect(scene.transition, localTime, Math.max(1, scene.duration))
      : { fadeAlpha: 0, zoomOffset: 0, slideX: 0 };

    return (
      <div className="relative w-full overflow-hidden rounded-xl border border-white/10 bg-[#14171f]">
        <div
          className={`relative mx-auto w-full transition-[aspect-ratio] ${
            aspectRatio === '9:16'
              ? 'max-w-[340px] aspect-[9/16]'
              : 'aspect-[16/9] max-h-[52vh] min-h-[240px]'
          }`}
        >
          {/* Isolated WebGL mount container */}
          <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

          {/* Context lost fallback */}
          {contextLost && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#0f1115]/95 px-6 text-center">
              <p className="text-sm font-semibold text-slate-100">
                Rendering 3D sedang dipulihkan
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Perangkat kehabisan konteks WebGL sementara. Ketuk play atau ubah scene untuk memuat ulang.
              </p>
            </div>
          )}

          {/* Scene transition fade overlay (active during playback only so paused editor stays bright) */}
          {isPlaying && trans.fadeAlpha > 0.01 && (
            <div
              className="pointer-events-none absolute inset-0 bg-[#0f1115]"
              style={{ opacity: Math.min(0.95, trans.fadeAlpha) }}
            />
          )}

          {/* Quiet top-left scene caption */}
          {scene && (
            <div className="pointer-events-none absolute left-3 top-3 rounded-lg bg-[#0f1115]/80 px-2.5 py-1 text-xs font-medium text-slate-100 border border-white/10">
              {scene.title}
            </div>
          )}

          {/* Aspect ratio guide label */}
          <div className="pointer-events-none absolute right-3 top-3 rounded-lg bg-[#0f1115]/80 px-2 py-1 font-mono text-[11px] tabular-nums text-slate-300 border border-white/10">
            {aspectRatio}
          </div>

          {/* Camera navigation hint */}
          <div className="pointer-events-none absolute bottom-3 left-3 hidden rounded-lg border border-white/10 bg-[#0f1115]/75 px-2.5 py-1.5 text-[10px] font-medium text-slate-300 sm:block">
            Geser / drag untuk memutar kamera
          </div>

          {/* Subtitle overlay on tablet/desktop */}
          {showSubtitles && scene?.dialogue && (
            <div className="pointer-events-none hidden sm:flex absolute inset-x-3 bottom-3 justify-center">
              <div className="max-w-[92%] rounded-lg bg-[#0b0d12]/88 px-3.5 py-2 text-center border border-white/10">
                {speakerName && (
                  <p className="mb-0.5 text-[11px] font-semibold text-orange-400">
                    {speakerName}
                  </p>
                )}
                <p className="text-xs sm:text-sm font-medium leading-snug text-white">
                  {scene.dialogue}
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Unobstructed subtitle strip underneath canvas on small mobile screens */}
        {showSubtitles && scene?.dialogue && (
          <div className="sm:hidden border-t border-white/8 bg-[#0b0d12] px-3 py-2 text-center">
            {speakerName && (
              <p className="mb-0.5 text-[11px] font-semibold text-orange-400">
                {speakerName}
              </p>
            )}
            <p className="text-xs font-medium leading-snug text-white">
              {scene.dialogue}
            </p>
          </div>
        )}
      </div>
    );
  }
);
