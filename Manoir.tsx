"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { useAuth } from "../AuthProvider";

type Phase = "menu" | "playing" | "paused" | "won" | "lost";
type Result = { xp: number; coins: number; score: number; keys: number; time: number };

const N = 8; // cellules par côté
const SIZE = N * 2 + 1; // tuiles par côté
const TILE = 3;
const KEYS_TOTAL = 5;
const BOOST_COST = 25;

function shuffle<T>(a: T[]) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function genMaze(): number[][] {
  const g: number[][] = Array.from({ length: SIZE }, () => Array(SIZE).fill(1));
  const stack: [number, number][] = [[1, 1]];
  g[1][1] = 0;
  while (stack.length) {
    const [x, y] = stack[stack.length - 1];
    let moved = false;
    for (const [dx, dy] of shuffle([[2, 0], [-2, 0], [0, 2], [0, -2]])) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx > 0 && ny > 0 && nx < SIZE - 1 && ny < SIZE - 1 && g[ny][nx] === 1) {
        g[y + dy / 2][x + dx / 2] = 0;
        g[ny][nx] = 0;
        stack.push([nx, ny]);
        moved = true;
        break;
      }
    }
    if (!moved) stack.pop();
  }
  // quelques passages en plus : le labyrinthe a des boucles (on peut fuir en rond)
  for (let i = 0; i < 14; i++) {
    const x = 1 + Math.floor(Math.random() * (SIZE - 2));
    const y = 1 + Math.floor(Math.random() * (SIZE - 2));
    if (g[y][x] === 1 && (x % 2 === 0) !== (y % 2 === 0)) g[y][x] = 0;
  }
  return g;
}

function bfs(g: number[][], sx: number, sy: number) {
  const dist: number[][] = Array.from({ length: SIZE }, () => Array(SIZE).fill(-1));
  const q: [number, number][] = [[sx, sy]];
  dist[sy][sx] = 0;
  for (let i = 0; i < q.length; i++) {
    const [x, y] = q[i];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx >= 0 && ny >= 0 && nx < SIZE && ny < SIZE && g[ny][nx] === 0 && dist[ny][nx] < 0) {
        dist[ny][nx] = dist[y][x] + 1;
        q.push([nx, ny]);
      }
    }
  }
  return dist;
}

function makeTexture(base: string, brick: boolean) {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  g.fillStyle = base;
  g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 2600; i++) {
    const v = Math.floor(Math.random() * 90);
    g.fillStyle = `rgba(${v},${v},${v},0.28)`;
    g.fillRect(Math.random() * 128, Math.random() * 128, 2, 2);
  }
  if (brick) {
    g.strokeStyle = "rgba(0,0,0,0.55)";
    g.lineWidth = 2;
    for (let y = 0; y <= 128; y += 32) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(128, y);
      g.stroke();
      const off = (y / 32) % 2 === 0 ? 0 : 32;
      for (let x = off; x <= 128; x += 64) {
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x, y + 32);
        g.stroke();
      }
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export default function Manoir() {
  const { award, spend, profile } = useAuth();
  const host = useRef<HTMLDivElement>(null);
  const vignette = useRef<HTMLDivElement>(null);
  const engine = useRef<{ start: (slow: boolean, level: number) => void } | null>(null);
  const awardRef = useRef(award);
  const [phase, setPhase] = useState<Phase>("menu");
  const [keys, setKeys] = useState(0);
  const [time, setTime] = useState(0);
  const [level, setLevel] = useState(1);
  const [hint, setHint] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    awardRef.current = award;
  }, [award]);

  useEffect(() => {
    const el = host.current!;
    const coarse = window.matchMedia("(pointer: coarse)").matches;

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    el.appendChild(renderer.domElement);
    const canvas = renderer.domElement;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x020204);
    scene.fog = new THREE.FogExp2(0x020204, 0.12);
    const camera = new THREE.PerspectiveCamera(72, 1, 0.1, 80);
    scene.add(camera);
    const flash = new THREE.PointLight(0xffe2b0, 30, 16, 2);
    camera.add(flash);
    scene.add(new THREE.AmbientLight(0x1a1a30, 0.7));

    const wallTex = makeTexture("#4b3f3a", true);
    const floorTex = makeTexture("#2a2420", false);
    floorTex.repeat.set(SIZE, SIZE);
    const ceilTex = makeTexture("#1c1815", false);
    ceilTex.repeat.set(SIZE, SIZE);
    const wallMat = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.95 });
    const floorMat = new THREE.MeshStandardMaterial({ map: floorTex, roughness: 1 });
    const ceilMat = new THREE.MeshStandardMaterial({ map: ceilTex, roughness: 1 });

    let world = new THREE.Group();
    scene.add(world);

    // ---------- état de partie ----------
    let playing = false;
    let paused = false;
    let grid: number[][] = [];
    let px = 0, pz = 0, yaw = 0, pitch = 0;
    let elapsed = 0;
    let hudTimer = 0;
    let repath = 0;
    let slow = false;
    let lvl = 1;
    let collected = 0;
    let doorOpen = false;
    let thumpTimer = 0;
    let hintTimer = 0;
    let keyMeshes: THREE.Group[] = [];
    let monster: THREE.Group | null = null;
    let exit: { mesh: THREE.Mesh; light: THREE.PointLight; x: number; z: number } | null = null;
    let nextStep: [number, number] | null = null;

    const input = new Set<string>();
    const touch = { moveId: -1, lookId: -1, mx0: 0, my0: 0, lx: 0, ly: 0, mx: 0, my: 0 };

    // ---------- audio ----------
    let ac: AudioContext | null = null;
    let droneGain: GainNode | null = null;
    const initAudio = () => {
      if (ac) return;
      try {
        const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        ac = new AC();
        const osc = ac.createOscillator();
        osc.type = "sawtooth";
        osc.frequency.value = 46;
        const lp = ac.createBiquadFilter();
        lp.type = "lowpass";
        lp.frequency.value = 110;
        droneGain = ac.createGain();
        droneGain.gain.value = 0;
        osc.connect(lp).connect(droneGain).connect(ac.destination);
        osc.start();
      } catch {
        ac = null;
      }
    };
    const beep = (freq: number, dur = 0.15, vol = 0.12) => {
      if (!ac) return;
      const o = ac.createOscillator();
      const g = ac.createGain();
      o.frequency.value = freq;
      g.gain.setValueAtTime(vol, ac.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
      o.connect(g).connect(ac.destination);
      o.start();
      o.stop(ac.currentTime + dur);
    };

    const clearWorld = () => {
      scene.remove(world);
      world.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.geometry) m.geometry.dispose();
      });
      world = new THREE.Group();
      scene.add(world);
    };

    const solid = (wx: number, wz: number) => {
      const tx = Math.floor(wx / TILE);
      const ty = Math.floor(wz / TILE);
      if (tx < 0 || ty < 0 || tx >= SIZE || ty >= SIZE) return true;
      return grid[ty][tx] === 1;
    };
    const hits = (x: number, z: number) => {
      const r = 0.38;
      return solid(x - r, z - r) || solid(x + r, z - r) || solid(x - r, z + r) || solid(x + r, z + r);
    };
    const center = (t: number) => (t + 0.5) * TILE;

    const buildMonster = () => {
      const m = new THREE.Group();
      const dark = new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 0.6 });
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.55, 2.0, 10), dark);
      body.position.y = 1.0;
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.38, 12, 10), dark);
      head.position.y = 2.25;
      const eyeMat = new THREE.MeshBasicMaterial({ color: 0xff1a1a });
      const e1 = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), eyeMat);
      const e2 = e1.clone();
      e1.position.set(-0.14, 2.3, 0.3);
      e2.position.set(0.14, 2.3, 0.3);
      const arm1 = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.5, 6), dark);
      arm1.position.set(-0.55, 1.2, 0.1);
      arm1.rotation.z = 0.2;
      const arm2 = arm1.clone();
      arm2.position.x = 0.55;
      arm2.rotation.z = -0.2;
      const glow = new THREE.PointLight(0xff2020, 6, 7, 2);
      glow.position.set(0, 2.3, 0.6);
      m.add(body, head, e1, e2, arm1, arm2, glow);
      return m;
    };

    const start = (useSlow: boolean, level: number) => {
      clearWorld();
      initAudio();
      slow = useSlow;
      lvl = level;
      grid = genMaze();
      elapsed = 0;
      hudTimer = 0;
      collected = 0;
      doorOpen = false;
      nextStep = null;
      repath = 0;
      thumpTimer = 0;

      // murs
      let count = 0;
      for (const row of grid) for (const c of row) if (c === 1) count++;
      const walls = new THREE.InstancedMesh(new THREE.BoxGeometry(TILE, 3, TILE), wallMat, count);
      const mtx = new THREE.Matrix4();
      let i = 0;
      for (let y = 0; y < SIZE; y++)
        for (let x = 0; x < SIZE; x++)
          if (grid[y][x] === 1) {
            mtx.setPosition(center(x), 1.5, center(y));
            walls.setMatrixAt(i++, mtx);
          }
      world.add(walls);

      const floor = new THREE.Mesh(new THREE.PlaneGeometry(SIZE * TILE, SIZE * TILE), floorMat);
      floor.rotation.x = -Math.PI / 2;
      floor.position.set((SIZE * TILE) / 2, 0, (SIZE * TILE) / 2);
      const ceil = new THREE.Mesh(new THREE.PlaneGeometry(SIZE * TILE, SIZE * TILE), ceilMat);
      ceil.rotation.x = Math.PI / 2;
      ceil.position.set((SIZE * TILE) / 2, 3, (SIZE * TILE) / 2);
      world.add(floor, ceil);

      // cases ouvertes (cellules impaires) triées par distance au départ
      const d0 = bfs(grid, 1, 1);
      const cells: { x: number; y: number; d: number }[] = [];
      for (let y = 1; y < SIZE; y += 2) for (let x = 1; x < SIZE; x += 2) if (d0[y][x] > 0) cells.push({ x, y, d: d0[y][x] });
      cells.sort((a, b) => b.d - a.d);

      // sortie = case la plus loin
      const ex = cells[0];
      const door = new THREE.Mesh(
        new THREE.BoxGeometry(TILE * 0.8, 2.6, 0.3),
        new THREE.MeshStandardMaterial({ color: 0x551111, emissive: 0x330000, emissiveIntensity: 1 })
      );
      door.position.set(center(ex.x), 1.3, center(ex.y));
      const doorLight = new THREE.PointLight(0xff2a2a, 8, 9, 2);
      doorLight.position.set(center(ex.x), 2.2, center(ex.y));
      world.add(door, doorLight);
      exit = { mesh: door, light: doorLight, x: center(ex.x), z: center(ex.y) };

      // clés : cases à plus de 6 de distance, éloignées de la sortie
      const pool = shuffle(cells.filter((c) => c.d >= 6 && c !== ex));
      keyMeshes = [];
      for (const c of pool.slice(0, KEYS_TOTAL)) {
        const g = new THREE.Group();
        const gem = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.28),
          new THREE.MeshStandardMaterial({ color: 0xffd34a, emissive: 0xffa800, emissiveIntensity: 2 })
        );
        const l = new THREE.PointLight(0xffc040, 5, 7, 2);
        g.add(gem, l);
        g.position.set(center(c.x), 1.1, center(c.y));
        world.add(g);
        keyMeshes.push(g);
      }

      // monstre : loin du départ, pas sur la sortie
      const spawn = cells.find((c) => c.d >= 10 && c !== ex) ?? cells[cells.length - 1];
      monster = buildMonster();
      monster.position.set(center(spawn.x), 0, center(spawn.y));
      world.add(monster);

      px = center(1);
      pz = center(1);
      yaw = 0;
      // regarder vers le premier couloir ouvert
      yaw = grid[1][2] === 0 ? -Math.PI / 2 : 0;
      pitch = 0;

      playing = true;
      paused = false;
      if (!coarse) {
        try {
          const r = canvas.requestPointerLock() as unknown as Promise<void> | undefined;
          r?.catch?.(() => {});
        } catch {
          /* ignoré */
        }
      }
    };
    engine.current = { start: (s, l) => { start(s, l); setPhase("playing"); setKeys(0); setTime(0); setHint(""); } };

    const finish = (won: boolean) => {
      if (!playing) return;
      playing = false;
      if (document.pointerLockElement) document.exitPointerLock();
      if (droneGain) droneGain.gain.value = 0;
      const timeSec = Math.floor(elapsed);
      let xp: number, coins: number, score: number;
      if (won) {
        xp = 60 + 15 * lvl;
        coins = 15 + 5 * lvl;
        score = Math.max(0, 1000 - timeSec * 3) + 200 * lvl;
        beep(660, 0.3, 0.15);
      } else {
        xp = 5 + collected * 8;
        coins = collected * 2;
        score = collected * 100;
        beep(80, 0.6, 0.25);
      }
      if (vignette.current) vignette.current.style.opacity = won ? "0" : "1";
      setResult({ xp, coins, score, keys: collected, time: timeSec });
      setPhase(won ? "won" : "lost");
      void awardRef.current("manoir", xp, coins, score);
    };

    // ---------- entrées ----------
    const onKeyDown = (e: KeyboardEvent) => input.add(e.code);
    const onKeyUp = (e: KeyboardEvent) => input.delete(e.code);
    const onMouseMove = (e: MouseEvent) => {
      if (!playing || paused || document.pointerLockElement !== canvas) return;
      yaw -= e.movementX * 0.0024;
      pitch = Math.max(-1.2, Math.min(1.2, pitch - e.movementY * 0.0024));
    };
    const onLockChange = () => {
      if (!playing) return;
      if (document.pointerLockElement === canvas) {
        paused = false;
        setPhase("playing");
      } else {
        paused = true;
        setPhase("paused");
      }
    };
    const onCanvasClick = () => {
      if (playing && paused && !coarse) canvas.requestPointerLock();
    };

    const rect = () => canvas.getBoundingClientRect();
    const onTouchStart = (e: TouchEvent) => {
      if (!playing) return;
      e.preventDefault();
      const r = rect();
      for (const t of Array.from(e.changedTouches)) {
        if (t.clientX - r.left < r.width / 2 && touch.moveId < 0) {
          touch.moveId = t.identifier;
          touch.mx0 = t.clientX;
          touch.my0 = t.clientY;
          touch.mx = 0;
          touch.my = 0;
        } else if (touch.lookId < 0) {
          touch.lookId = t.identifier;
          touch.lx = t.clientX;
          touch.ly = t.clientY;
        }
      }
    };
    const onTouchMove = (e: TouchEvent) => {
      if (!playing) return;
      e.preventDefault();
      for (const t of Array.from(e.changedTouches)) {
        if (t.identifier === touch.moveId) {
          touch.mx = Math.max(-1, Math.min(1, (t.clientX - touch.mx0) / 55));
          touch.my = Math.max(-1, Math.min(1, (t.clientY - touch.my0) / 55));
        } else if (t.identifier === touch.lookId) {
          yaw -= (t.clientX - touch.lx) * 0.006;
          pitch = Math.max(-1.2, Math.min(1.2, pitch - (t.clientY - touch.ly) * 0.006));
          touch.lx = t.clientX;
          touch.ly = t.clientY;
        }
      }
    };
    const onTouchEnd = (e: TouchEvent) => {
      for (const t of Array.from(e.changedTouches)) {
        if (t.identifier === touch.moveId) {
          touch.moveId = -1;
          touch.mx = touch.my = 0;
        }
        if (t.identifier === touch.lookId) touch.lookId = -1;
      }
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    document.addEventListener("mousemove", onMouseMove);
    document.addEventListener("pointerlockchange", onLockChange);
    canvas.addEventListener("click", onCanvasClick);
    canvas.addEventListener("touchstart", onTouchStart, { passive: false });
    canvas.addEventListener("touchmove", onTouchMove, { passive: false });
    canvas.addEventListener("touchend", onTouchEnd);
    canvas.addEventListener("touchcancel", onTouchEnd);

    // ---------- redimensionnement ----------
    const resize = () => {
      const w = el.clientWidth || 640;
      const h = el.clientHeight || 400;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(el);
    resize();

    // ---------- boucle ----------
    const clock = new THREE.Clock();
    let raf = 0;
    const loop = () => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(clock.getDelta(), 0.05);

      if (playing && !paused) {
        elapsed += dt;

        // déplacement du joueur
        let fwd = 0, str = 0;
        if (input.has("KeyW") || input.has("KeyZ") || input.has("ArrowUp")) fwd += 1;
        if (input.has("KeyS") || input.has("ArrowDown")) fwd -= 1;
        if (input.has("KeyD") || input.has("ArrowRight")) str += 1;
        if (input.has("KeyA") || input.has("KeyQ") || input.has("ArrowLeft")) str -= 1;
        fwd += -touch.my;
        str += touch.mx;
        const len = Math.hypot(fwd, str);
        if (len > 1) { fwd /= len; str /= len; }
        const speed = 3.7;
        const sx = Math.sin(yaw), cz = Math.cos(yaw);
        const dx = (-sx * fwd + cz * str) * speed * dt;
        const dz = (-cz * fwd - sx * str) * speed * dt;
        if (!hits(px + dx, pz)) px += dx;
        if (!hits(px, pz + dz)) pz += dz;
        const moving = len > 0.05;

        camera.position.set(px, 1.5 + (moving ? Math.sin(elapsed * 9) * 0.045 : 0), pz);
        camera.rotation.set(pitch, yaw, 0, "YXZ");

        // clés
        for (let k = keyMeshes.length - 1; k >= 0; k--) {
          const km = keyMeshes[k];
          km.rotation.y += dt * 2;
          km.position.y = 1.1 + Math.sin(elapsed * 2 + k) * 0.12;
          if (Math.hypot(km.position.x - px, km.position.z - pz) < 1.1) {
            world.remove(km);
            keyMeshes.splice(k, 1);
            collected++;
            setKeys(collected);
            beep(880, 0.2);
            if (collected === KEYS_TOTAL) {
              doorOpen = true;
              if (exit) {
                (exit.mesh.material as THREE.MeshStandardMaterial).color.set(0x1d7a3a);
                (exit.mesh.material as THREE.MeshStandardMaterial).emissive.set(0x0a5a1e);
                exit.light.color.set(0x3dff7a);
              }
              setHint("La porte est ouverte ! Cours vers la lumière verte.");
              hintTimer = 4;
            } else {
              setHint(`Clé ${collected}/${KEYS_TOTAL}`);
              hintTimer = 2;
            }
          }
        }

        // sortie
        if (exit && Math.hypot(exit.x - px, exit.z - pz) < 1.7) {
          if (doorOpen) return finish(true);
          setHint(`Il te manque ${KEYS_TOTAL - collected} clé(s)…`);
          hintTimer = 2;
        }

        // monstre
        let proximity = 0;
        if (monster) {
          const awake = elapsed > 8;
          if (awake) {
            const mspeed = (2.2 + 0.28 * Math.min(lvl, 6)) * (slow ? 0.8 : 1);
            repath -= dt;
            if (repath <= 0) {
              repath = 0.25;
              const dist = bfs(grid, Math.floor(px / TILE), Math.floor(pz / TILE));
              const mx = Math.floor(monster.position.x / TILE);
              const my = Math.floor(monster.position.z / TILE);
              let best = dist[my]?.[mx] ?? -1;
              nextStep = null;
              if (best > 0) {
                for (const [ddx, ddy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
                  const d = dist[my + ddy]?.[mx + ddx];
                  if (d !== undefined && d >= 0 && d < best) {
                    best = d;
                    nextStep = [mx + ddx, my + ddy];
                  }
                }
              }
            }
            const tx = nextStep ? center(nextStep[0]) : px;
            const tz = nextStep ? center(nextStep[1]) : pz;
            const vx = tx - monster.position.x;
            const vz = tz - monster.position.z;
            const vl = Math.hypot(vx, vz) || 1;
            monster.position.x += (vx / vl) * mspeed * dt;
            monster.position.z += (vz / vl) * mspeed * dt;
            monster.rotation.y = Math.atan2(px - monster.position.x, pz - monster.position.z);
          } else if (elapsed > 6.5 && hintTimer <= 0) {
            setHint("Tu entends quelque chose bouger…");
            hintTimer = 2;
          }
          monster.position.y = Math.sin(elapsed * 6) * 0.05;
          const d = Math.hypot(monster.position.x - px, monster.position.z - pz);
          proximity = awake ? Math.max(0, Math.min(1, 1 - d / 13)) : 0;
          if (awake && d < 1.0) return finish(false);
        }

        // ambiance
        flash.intensity = 30 * (0.88 + Math.random() * 0.12) * (proximity > 0.5 && Math.random() < 0.06 ? 0.2 : 1);
        if (vignette.current) vignette.current.style.opacity = String(Math.pow(proximity, 1.6) * 0.85);
        if (droneGain) droneGain.gain.value = proximity * 0.22;
        if (proximity > 0.35 && ac) {
          thumpTimer -= dt;
          if (thumpTimer <= 0) {
            thumpTimer = 1.3 - proximity;
            beep(58, 0.18, 0.28);
          }
        }

        if (hintTimer > 0) {
          hintTimer -= dt;
          if (hintTimer <= 0) setHint("");
        }
        hudTimer += dt;
        if (hudTimer > 0.5) {
          hudTimer = 0;
          setTime(Math.floor(elapsed));
        }
      }

      renderer.render(scene, camera);
    };
    loop();

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      document.removeEventListener("mousemove", onMouseMove);
      document.removeEventListener("pointerlockchange", onLockChange);
      canvas.removeEventListener("click", onCanvasClick);
      canvas.removeEventListener("touchstart", onTouchStart);
      canvas.removeEventListener("touchmove", onTouchMove);
      canvas.removeEventListener("touchend", onTouchEnd);
      canvas.removeEventListener("touchcancel", onTouchEnd);
      if (document.pointerLockElement === canvas) document.exitPointerLock();
      playing = false;
      clearWorld();
      [wallMat, floorMat, ceilMat].forEach((m) => m.dispose());
      [wallTex, floorTex, ceilTex].forEach((t) => t.dispose());
      renderer.dispose();
      canvas.remove();
      ac?.close();
      engine.current = null;
    };
  }, []);

  const play = async (withBoost: boolean) => {
    setError("");
    if (withBoost) {
      const ok = await spend(BOOST_COST);
      if (!ok) return setError(`Il te faut ${BOOST_COST} 🪙 pour l'amulette.`);
    }
    if (vignette.current) vignette.current.style.opacity = "0";
    setResult(null);
    engine.current?.start(withBoost, level);
  };

  const mm = String(Math.floor(time / 60)).padStart(1, "0");
  const ss = String(time % 60).padStart(2, "0");

  return (
    <div ref={host} style={{ position: "absolute", inset: 0 }}>
      <div ref={vignette} className="vignette" />
      {(phase === "playing" || phase === "paused") && (
        <div className="hudbar">
          <span className="chip">🗝️ {keys}/{KEYS_TOTAL}</span>
          <span className="chip">{hint}</span>
          <span className="chip">⏱ {mm}:{ss}</span>
        </div>
      )}

      {phase === "paused" && (
        <div className="overlay" style={{ background: "rgba(5,5,10,0.55)", pointerEvents: "none" }}>
          <h2>Pause</h2>
          <p>Clique sur l'écran pour reprendre.</p>
        </div>
      )}

      {phase === "menu" && (
        <div className="overlay">
          <h2>🕯️ Le Manoir Hanté</h2>
          <p>Trouve les {KEYS_TOTAL} clés dorées dans le labyrinthe, puis rejoins la porte. Quelque chose te cherche… et il se réveille au bout de 8 secondes.</p>
          <button className="btn" onClick={() => play(false)}>Jouer (niveau {level})</button>
          <button className="btn ghost" onClick={() => play(true)} disabled={profile.coins < BOOST_COST}>
            🧿 Amulette : monstre 20 % plus lent ({BOOST_COST} 🪙)
          </button>
          {error && <p className="error">{error}</p>}
        </div>
      )}

      {(phase === "won" || phase === "lost") && result && (
        <div className="overlay">
          <h2>{phase === "won" ? "🎉 Tu t'es échappé !" : "💀 Il t'a attrapé…"}</h2>
          <p>
            {result.keys}/{KEYS_TOTAL} clés · {result.time}s · Score {result.score}
          </p>
          <p>+{result.xp} XP · +{result.coins} 🪙</p>
          <button
            className="btn"
            onClick={() => {
              const next = phase === "won" ? Math.min(level + 1, 6) : level;
              setLevel(next);
              setPhase("menu");
            }}
          >
            {phase === "won" ? "Niveau suivant (plus dur)" : "Réessayer"}
          </button>
        </div>
      )}
    </div>
  );
}
