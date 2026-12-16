"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { useAuth } from "../AuthProvider";

const GRID = 10;
const TILE = 2;
const BOOST_COST = 30;
const BOOST_MONEY = 500;

type BType = "house" | "shop" | "factory" | "park" | "tower";
type Tool = BType | "erase";

const BUILDINGS: Record<BType, { name: string; cost: number; emoji: string; info: string }> = {
  house: { name: "Maison", cost: 100, emoji: "🏠", info: "+4 habitants, bonus près d'un parc" },
  shop: { name: "Boutique", cost: 250, emoji: "🏪", info: "Gagne selon les habitants" },
  factory: { name: "Usine", cost: 600, emoji: "🏭", info: "Gros revenu, pollue les maisons voisines" },
  park: { name: "Parc", cost: 80, emoji: "🌳", info: "Booste les maisons voisines" },
  tower: { name: "Gratte-ciel", cost: 2500, emoji: "🏢", info: "Demande 30 habitants" },
};

type Sim = { money: number; grid: (BType | null)[]; totalEarned: number; done: string[]; savedAt: number };

function compute(grid: (BType | null)[]) {
  let pop = 0, shops = 0, count = 0;
  for (const c of grid) {
    if (!c) continue;
    count++;
    if (c === "house") pop += 4;
    if (c === "tower") pop += 10;
    if (c === "shop") shops++;
  }
  const sat = shops > 0 ? Math.min(1, pop / (shops * 5)) : 0;
  let income = 0;
  for (let i = 0; i < grid.length; i++) {
    const c = grid[i];
    if (!c) continue;
    const x = i % GRID, y = Math.floor(i / GRID);
    const adj = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => {
      const nx = x + dx, ny = y + dy;
      return nx >= 0 && ny >= 0 && nx < GRID && ny < GRID ? grid[ny * GRID + nx] : null;
    });
    if (c === "house") {
      const parks = adj.filter((a) => a === "park").length;
      const fact = adj.filter((a) => a === "factory").length;
      income += Math.max(0.5, 2 + Math.min(2, parks) - Math.min(2, fact));
    } else if (c === "shop") income += 8 * sat;
    else if (c === "factory") income += 16;
    else if (c === "tower") income += 70;
  }
  return { income, pop, count };
}

const countOf = (s: Sim, t: BType) => s.grid.filter((c) => c === t).length;

const OBJECTIVES: { id: string; label: string; xp: number; coins: number; check: (s: Sim, pop: number) => boolean }[] = [
  { id: "h3", label: "Construire 3 maisons", xp: 15, coins: 5, check: (s) => countOf(s, "house") >= 3 },
  { id: "park", label: "Poser un parc", xp: 15, coins: 5, check: (s) => countOf(s, "park") >= 1 },
  { id: "shop2", label: "Avoir 2 boutiques", xp: 25, coins: 6, check: (s) => countOf(s, "shop") >= 2 },
  { id: "pop20", label: "Atteindre 20 habitants", xp: 30, coins: 8, check: (_s, p) => p >= 20 },
  { id: "factory", label: "Construire une usine", xp: 40, coins: 10, check: (s) => countOf(s, "factory") >= 1 },
  { id: "earn2k", label: "Gagner 2 000 $ au total", xp: 50, coins: 12, check: (s) => s.totalEarned >= 2000 },
  { id: "b20", label: "Avoir 20 bâtiments", xp: 60, coins: 15, check: (s) => s.grid.filter(Boolean).length >= 20 },
  { id: "tower", label: "Construire un gratte-ciel", xp: 100, coins: 25, check: (s) => countOf(s, "tower") >= 1 },
  { id: "earn20k", label: "Gagner 20 000 $ au total", xp: 150, coins: 40, check: (s) => s.totalEarned >= 20000 },
];

const fmt = (n: number) => Math.floor(n).toLocaleString("fr-FR");

export default function CiteSim() {
  const { award, spend, saveGame, loadGame, ready, user, profile } = useAuth();
  const host = useRef<HTMLDivElement>(null);
  const engine = useRef<{ apply: (d: Sim | null) => string; boost: () => void } | null>(null);
  const toolRef = useRef<Tool>("house");
  const fns = useRef({ award, saveGame });
  const [tool, setTool] = useState<Tool>("house");
  const [stats, setStats] = useState({ money: 300, income: 0, pop: 0, count: 0 });
  const [done, setDone] = useState<string[]>([]);
  const [toast, setToast] = useState("");
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    fns.current = { award, saveGame };
  }, [award, saveGame]);
  useEffect(() => {
    toolRef.current = tool;
  }, [tool]);

  const say = (m: string) => {
    setToast(m);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(""), 3500);
  };

  useEffect(() => {
    const el = host.current!;
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    el.appendChild(renderer.domElement);
    const canvas = renderer.domElement;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0d1b33);
    scene.fog = new THREE.Fog(0x0d1b33, 30, 70);
    const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 200);
    scene.add(new THREE.HemisphereLight(0xbcd7ff, 0x223322, 1.1));
    const sun = new THREE.DirectionalLight(0xfff0d0, 2.2);
    sun.position.set(12, 22, 8);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 60 });
    scene.add(sun);

    const size = GRID * TILE;
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(size, size),
      new THREE.MeshStandardMaterial({ color: 0x2f5d3a, roughness: 1 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);
    const base = new THREE.Mesh(new THREE.BoxGeometry(size + 1, 0.6, size + 1), new THREE.MeshStandardMaterial({ color: 0x1b2a22 }));
    base.position.y = -0.31;
    scene.add(base);
    const gridHelper = new THREE.GridHelper(size, GRID, 0x9fe3b0, 0x4c8a5e);
    gridHelper.position.y = 0.01;
    (gridHelper.material as THREE.Material).opacity = 0.35;
    (gridHelper.material as THREE.Material).transparent = true;
    scene.add(gridHelper);

    const hover = new THREE.Mesh(
      new THREE.PlaneGeometry(TILE, TILE),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, depthWrite: false })
    );
    hover.rotation.x = -Math.PI / 2;
    hover.position.y = 0.03;
    hover.visible = false;
    scene.add(hover);

    // ---------- bâtiments ----------
    const mat = (c: number, extra: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8, ...extra });
    const shadowed = <T extends THREE.Object3D>(m: T): T => {
      m.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) {
          o.castShadow = true;
          o.receiveShadow = true;
        }
      });
      return m;
    };
    const build = (t: BType) => {
      const g = new THREE.Group();
      if (t === "house") {
        const body = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.0, 1.4), mat(0xe8c07a));
        body.position.y = 0.5;
        const roof = new THREE.Mesh(new THREE.ConeGeometry(1.2, 0.8, 4), mat(0xb5442f));
        roof.position.y = 1.4;
        roof.rotation.y = Math.PI / 4;
        const door = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.5, 0.05), mat(0x5a3b22));
        door.position.set(0, 0.25, 0.71);
        g.add(body, roof, door);
      } else if (t === "shop") {
        const body = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.0, 1.5), mat(0x5b9bd5));
        body.position.y = 0.5;
        const awning = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.12, 0.6), mat(0xff5d6c));
        awning.position.set(0, 0.85, 0.95);
        const sign = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.25, 0.05), mat(0xffd34a, { emissive: 0x553d00 }));
        sign.position.set(0, 1.12, 0.76);
        g.add(body, awning, sign);
      } else if (t === "factory") {
        const body = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.0, 1.5), mat(0x8a8f98));
        body.position.y = 0.5;
        const c1 = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.2, 1.1, 8), mat(0x4a4e55));
        c1.position.set(-0.5, 1.5, -0.3);
        const c2 = c1.clone();
        c2.position.x = 0.1;
        const smoke = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), new THREE.MeshStandardMaterial({ color: 0xbbbbbb, transparent: true, opacity: 0.5 }));
        smoke.position.set(-0.5, 2.25, -0.3);
        smoke.name = "smoke";
        g.add(body, c1, c2, smoke);
      } else if (t === "park") {
        const lawn = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.12, 1.8), mat(0x3fa65a));
        lawn.position.y = 0.06;
        g.add(lawn);
        for (const [x, z, h] of [[-0.5, -0.4, 0.9], [0.5, 0.3, 1.1], [-0.2, 0.55, 0.7]] as const) {
          const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.3, 6), mat(0x6b4a2b));
          trunk.position.set(x, 0.27, z);
          const leaves = new THREE.Mesh(new THREE.ConeGeometry(0.35, h, 7), mat(0x1f7a3a));
          leaves.position.set(x, 0.3 + h / 2, z);
          g.add(trunk, leaves);
        }
      } else {
        const body = new THREE.Mesh(new THREE.BoxGeometry(1.3, 4.2, 1.3), mat(0x6aa8e8, { metalness: 0.5, roughness: 0.3, emissive: 0x0a2244 }));
        body.position.y = 2.1;
        const top = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.8, 0.8), mat(0xbfd9ff, { metalness: 0.6, roughness: 0.2 }));
        top.position.y = 4.6;
        const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.8, 6), mat(0xdddddd));
        antenna.position.y = 5.4;
        g.add(body, top, antenna);
      }
      return shadowed(g);
    };

    const toWorld = (i: number) => {
      const x = i % GRID, y = Math.floor(i / GRID);
      return new THREE.Vector3((x - GRID / 2 + 0.5) * TILE, 0, (y - GRID / 2 + 0.5) * TILE);
    };

    // ---------- état ----------
    const sim: Sim = { money: 300, grid: Array(GRID * GRID).fill(null), totalEarned: 0, done: [], savedAt: Date.now() };
    const meshes: (THREE.Group | null)[] = Array(GRID * GRID).fill(null);
    const growing = new Set<THREE.Group>();
    let loaded = false;

    const placeMesh = (i: number, t: BType | null, animate: boolean) => {
      const old = meshes[i];
      if (old) {
        scene.remove(old);
        old.traverse((o) => {
          const m = o as THREE.Mesh;
          if (m.geometry) m.geometry.dispose();
        });
        growing.delete(old);
        meshes[i] = null;
      }
      if (!t) return;
      const g = build(t);
      g.position.copy(toWorld(i));
      if (animate) {
        g.scale.setScalar(0.01);
        growing.add(g);
      }
      scene.add(g);
      meshes[i] = g;
    };

    const refreshStats = () => {
      const c = compute(sim.grid);
      setStats({ money: sim.money, income: c.income, pop: c.pop, count: c.count });
      return c;
    };

    const checkObjectives = (pop: number) => {
      for (const o of OBJECTIVES) {
        if (sim.done.includes(o.id) || !o.check(sim, pop)) continue;
        sim.done.push(o.id);
        setDone([...sim.done]);
        sim.money += o.coins * 10;
        setToast(`🎯 Objectif : ${o.label} — +${o.xp} XP, +${o.coins} 🪙, +${o.coins * 10} $`);
        void fns.current.award("citesim", o.xp, o.coins, sim.totalEarned);
        void fns.current.saveGame("citesim", sim);
      }
    };

    engine.current = {
      apply: (d) => {
        let note = "";
        if (d && Array.isArray(d.grid) && d.grid.length === GRID * GRID) {
          sim.money = d.money ?? 300;
          sim.totalEarned = d.totalEarned ?? 0;
          sim.done = d.done ?? [];
          sim.grid = d.grid;
          sim.grid.forEach((t, i) => placeMesh(i, t, false));
          const c = compute(sim.grid);
          const away = Math.min(4 * 3600, Math.max(0, (Date.now() - (d.savedAt ?? Date.now())) / 1000));
          const gain = Math.floor(c.income * away * 0.5);
          if (gain > 20) {
            sim.money += gain;
            sim.totalEarned += gain;
            note = `Pendant ton absence, ta ville a rapporté ${fmt(gain)} $ !`;
          }
          setDone([...sim.done]);
        }
        loaded = true;
        refreshStats();
        return note;
      },
      boost: () => {
        sim.money += BOOST_MONEY;
        refreshStats();
      },
    };

    // ---------- caméra / interactions ----------
    let az = Math.PI / 4, el2 = 0.9, dist = 26;
    const placeCamera = () => {
      camera.position.set(Math.sin(az) * Math.cos(el2) * dist, Math.sin(el2) * dist, Math.cos(az) * Math.cos(el2) * dist);
      camera.lookAt(0, 0.5, 0);
    };
    placeCamera();

    const ray = new THREE.Raycaster();
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const tileAt = (cx: number, cy: number) => {
      const r = canvas.getBoundingClientRect();
      ray.setFromCamera(new THREE.Vector2(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1), camera);
      const p = new THREE.Vector3();
      if (!ray.ray.intersectPlane(plane, p)) return -1;
      const x = Math.floor(p.x / TILE + GRID / 2);
      const y = Math.floor(p.z / TILE + GRID / 2);
      return x >= 0 && y >= 0 && x < GRID && y < GRID ? y * GRID + x : -1;
    };

    const act = (i: number) => {
      if (i < 0 || !loaded) return;
      const t = toolRef.current;
      if (t === "erase") {
        const cur = sim.grid[i];
        if (!cur) return;
        sim.money += Math.floor(BUILDINGS[cur].cost / 2);
        sim.grid[i] = null;
        placeMesh(i, null, false);
      } else {
        if (sim.grid[i]) return setToast("Case déjà occupée. Utilise 🗑️ pour démolir.");
        const b = BUILDINGS[t];
        if (sim.money < b.cost) return setToast(`Pas assez d'argent (${fmt(b.cost)} $ requis).`);
        if (t === "tower" && compute(sim.grid).pop < 30) return setToast("Il faut 30 habitants pour un gratte-ciel.");
        sim.money -= b.cost;
        sim.grid[i] = t;
        placeMesh(i, t, true);
      }
      const c = refreshStats();
      checkObjectives(c.pop);
    };

    const ptrs = new Map<number, { x: number; y: number }>();
    let moved = 0;
    let pinch = 0;
    const onDown = (e: PointerEvent) => {
      canvas.setPointerCapture(e.pointerId);
      ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (ptrs.size === 1) moved = 0;
      if (ptrs.size === 2) {
        const [a, b] = Array.from(ptrs.values());
        pinch = Math.hypot(a.x - b.x, a.y - b.y);
      }
    };
    const onMove = (e: PointerEvent) => {
      const p = ptrs.get(e.pointerId);
      if (!p) {
        if (e.pointerType === "mouse") {
          const i = tileAt(e.clientX, e.clientY);
          hover.visible = i >= 0;
          if (i >= 0) hover.position.set(toWorld(i).x, 0.03, toWorld(i).z);
        }
        return;
      }
      const dx = e.clientX - p.x, dy = e.clientY - p.y;
      p.x = e.clientX;
      p.y = e.clientY;
      if (ptrs.size === 2) {
        const [a, b] = Array.from(ptrs.values());
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        dist = Math.max(10, Math.min(40, dist * (pinch / d)));
        pinch = d;
        moved = 99;
      } else {
        moved += Math.abs(dx) + Math.abs(dy);
        if (moved > 8) {
          az -= dx * 0.008;
          el2 = Math.max(0.45, Math.min(1.35, el2 + dy * 0.005));
        }
      }
      placeCamera();
    };
    const onUp = (e: PointerEvent) => {
      if (ptrs.has(e.pointerId) && ptrs.size === 1 && moved <= 8) act(tileAt(e.clientX, e.clientY));
      ptrs.delete(e.pointerId);
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      dist = Math.max(10, Math.min(40, dist + e.deltaY * 0.02));
      placeCamera();
    };
    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerup", onUp);
    canvas.addEventListener("pointercancel", onUp);
    canvas.addEventListener("wheel", onWheel, { passive: false });

    const resize = () => {
      const w = el.clientWidth || 640, h = el.clientHeight || 400;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(el);
    resize();

    // ---------- boucle ----------
    const clock = new THREE.Clock();
    let acc = 0, saveAcc = 0, raf = 0;
    const loop = () => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(clock.getDelta(), 0.1);
      const t = clock.elapsedTime;
      growing.forEach((g) => {
        const s = Math.min(1, g.scale.x + dt * 4);
        g.scale.setScalar(s);
        if (s >= 1) growing.delete(g);
      });
      for (const g of meshes) {
        const sm = g?.getObjectByName("smoke");
        if (sm) {
          sm.position.y = 2.25 + ((t * 0.6) % 1) * 0.6;
          (sm as THREE.Mesh).scale.setScalar(1 + ((t * 0.6) % 1));
        }
      }
      if (loaded) {
        acc += dt;
        saveAcc += dt;
        if (acc >= 1) {
          acc -= 1;
          const c = compute(sim.grid);
          sim.money += c.income;
          sim.totalEarned += c.income;
          const st = refreshStats();
          checkObjectives(st.pop);
        }
        if (saveAcc >= 15) {
          saveAcc = 0;
          sim.savedAt = Date.now();
          void fns.current.saveGame("citesim", sim);
        }
      }
      renderer.render(scene, camera);
    };
    loop();

    const onHide = () => {
      if (loaded) {
        sim.savedAt = Date.now();
        void fns.current.saveGame("citesim", sim);
      }
    };
    document.addEventListener("visibilitychange", onHide);

    return () => {
      onHide();
      document.removeEventListener("visibilitychange", onHide);
      cancelAnimationFrame(raf);
      ro.disconnect();
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onUp);
      canvas.removeEventListener("wheel", onWheel);
      renderer.dispose();
      canvas.remove();
      engine.current = null;
    };
  }, []);

  // Charge la ville sauvegardée dès que l'on sait si le joueur est connecté.
  useEffect(() => {
    if (!ready) return;
    let cancelled = false;
    loadGame<Sim>("citesim").then((d) => {
      if (cancelled) return;
      const note = engine.current?.apply(d) ?? "";
      if (note) say(note);
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, user?.id]);

  const buyBoost = async () => {
    const ok = await spend(BOOST_COST);
    if (!ok) return say(`Il te faut ${BOOST_COST} 🪙.`);
    engine.current?.boost();
    say(`+${BOOST_MONEY} $ ajoutés à ta ville !`);
  };

  return (
    <div ref={host} style={{ position: "absolute", inset: 0 }}>
      <div className="hudbar">
        <span className="chip">💰 {fmt(stats.money)} $</span>
        <span className="chip">📈 +{stats.income.toFixed(1)} $/s</span>
        <span className="chip">👥 {stats.pop} hab.</span>
        <span className="chip">🏗️ {stats.count}/{GRID * GRID}</span>
      </div>
      {toast && (
        <div className="hudbar" style={{ top: "auto", bottom: 64, justifyContent: "center" }}>
          <span className="chip">{toast}</span>
        </div>
      )}
      <div className="objectives">
        <b>🎯 Objectifs</b>
        {OBJECTIVES.map((o) => (
          <div key={o.id} className={done.includes(o.id) ? "done" : ""}>
            {done.includes(o.id) ? "✔" : "○"} {o.label}
          </div>
        ))}
      </div>
      <div className="citybar">
        {(Object.keys(BUILDINGS) as BType[]).map((k) => (
          <button
            key={k}
            className={`btn small ghost ${tool === k ? "sel" : ""}`}
            onClick={() => setTool(k)}
            title={BUILDINGS[k].info}
          >
            {BUILDINGS[k].emoji} {BUILDINGS[k].name} · {fmt(BUILDINGS[k].cost)} $
          </button>
        ))}
        <button className={`btn small ghost ${tool === "erase" ? "sel" : ""}`} onClick={() => setTool("erase")}>
          🗑️ Démolir
        </button>
        <button className="btn small gold" onClick={buyBoost} disabled={profile.coins < BOOST_COST}>
          ⚡ +{BOOST_MONEY} $ ({BOOST_COST} 🪙)
        </button>
      </div>
    </div>
  );
}
