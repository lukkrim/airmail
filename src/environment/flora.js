// Trees (realistic impostors, see impostors.js) and houses scattered over the
// land by what covers it: forests are
// dense, open country has the odd tree, towns are full of houses. The land is
// split into square chunks; only chunks near the camera are drawn, so a big
// forest costs no more than a small one. Placement is seeded per chunk, so
// the same course always grows the same trees.
import * as THREE from 'three';
import { mulberry32, smooth } from '../core/noise.js';
import { COVER } from './cover.js';
import { houseSize } from './houses.js';

const CHUNK = 200;
const SMALL = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;

// Draws only the first `cap` instances into the shadow map.
function shadowCap(mesh, cap) {
  let full = 0;
  mesh.onBeforeShadow = () => { full = mesh.count; mesh.count = Math.min(full, cap); };
  mesh.onAfterShadow = () => { mesh.count = full; };
}

// ---------- shapes (unit size: about 1 tall, scaled per instance) ----------
function paint(geo, fn) {
  const p = geo.attributes.position, c = new Float32Array(p.count * 3), col = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    fn(p.getX(i), p.getY(i), p.getZ(i), col);
    c[i * 3] = col.r; c[i * 3 + 1] = col.g; c[i * 3 + 2] = col.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return geo;
}
const clean = (g) => { for (const k of Object.keys(g.attributes)) if (k !== 'position') g.deleteAttribute(k); g.index && (g = g.toNonIndexed()); return g; };

/** House walls (1 × 1 × 1 box, base at 0) and a gable roof above them. */
export function houseGeometry() {
  const walls = clean(new THREE.BoxGeometry(1, 1, 1));
  walls.translate(0, 0.5, 0);
  const o = 0.08; // eaves overhang
  const v = [
    [-0.5 - o, 1, -0.5 - o], [0.5 + o, 1, -0.5 - o], [0, 1.55, -0.5 - o],
    [-0.5 - o, 1, 0.5 + o], [0.5 + o, 1, 0.5 + o], [0, 1.55, 0.5 + o]
  ];
  const tri = [[0, 2, 1], [3, 4, 5], [0, 3, 5], [0, 5, 2], [1, 2, 5], [1, 5, 4], [0, 1, 4], [0, 4, 3]];
  const pos = [];
  for (const t of tri) for (const k of t) pos.push(...v[k]);
  const roof = new THREE.BufferGeometry();
  roof.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  roof.computeVertexNormals();
  walls.computeVertexNormals();
  return {
    walls: paint(walls, (x, y, z, c) => c.setScalar(y < 0.05 ? 0.7 : 1)),
    roof: paint(roof, (x, y, z, c) => c.setScalar(y < 1.01 ? 0.65 : 1))
  };
}

const WALLS = ['#e9e2d3', '#efe7da', '#d9cdb7', '#e3d6c2', '#cfc5b8', '#f1ece2'].map((c) => new THREE.Color(c));
const ROOFS = ['#8e4532', '#a0533b', '#6a5f59', '#4d4c50', '#7b4a36', '#9a8f84'].map((c) => new THREE.Color(c));

// chance per candidate spot, by cover
const TREE_P = { [COVER.WOOD]: 0.75, [COVER.WETLAND]: 0.1, [COVER.GRASS]: 0.05, [COVER.NONE]: 0.03, [COVER.FARM]: 0.006, [COVER.URBAN]: 0.06, [COVER.SAND]: 0.004 };
const TREE_STEP = 7;
const HOUSE_STEP = 15;

/**
 * opts: coverAt(x,z), heightAt(x,z), metresAt(x,z) → real height or null,
 * lat (for the mix of trees), keepOut(x,z) → true where nothing may grow
 * (fields, the town, the launch), budget { trees, houses }.
 */
export class Scatter {
  constructor(root, opts, shapes) {
    this.o = opts;
    this.chunks = new Map();
    this.active = '';
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0 });
    const make = (geo, n, material = mat) => {
      const m = new THREE.InstancedMesh(geo, material, n);
      m.count = 0;
      m.castShadow = true;
      m.receiveShadow = true;
      m.frustumCulled = false;
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      root.add(m);
      return m;
    };
    // trees: realistic impostors (impostors.js), two kinds of fir and two
    // broadleaves; each kind is one draw call. Only the nearest cast sun
    // shadows (the instances are filled nearest first; the shadow box only
    // covers the area around the plane anyway).
    this.kinds = shapes.trees.map((k) => {
      const m = make(k.geometry || shapes.quad, opts.budget.trees, k.material);
      if (k.depth) m.customDepthMaterial = k.depth;
      shadowCap(m, SMALL ? 350 : 900);
      m.receiveShadow = !k.depth; // impostors can't receive; simple 3D trees can
      return { ...k, mesh: m, n: 0 };
    });
    // houses: plain boxes until the realistic house set has loaded (setHouses)
    this.make = make;
    this.styleMeshes = null;
    this.walls = make(shapes.house.walls, opts.budget.houses);
    this.roofs = make(shapes.house.roof, opts.budget.houses);
    for (const m of [...this.kinds.map((k) => k.mesh), this.walls, this.roofs]) m.setColorAt(0, new THREE.Color(1, 1, 1));
  }

  /** Switches the houses to the realistic house set: { style: { geometry, material } }. */
  setHouses(kit) {
    this.styleMeshes = {};
    for (const [style, k] of Object.entries(kit)) {
      const m = this.make(k.geometry, this.o.budget.houses, k.material);
      m.instanceColor = null;
      shadowCap(m, SMALL ? 40 : 120);
      this.styleMeshes[style] = { mesh: m, n: 0 };
    }
    this.walls.visible = this.roofs.visible = false;
    this.active = '';
  }

  // A chunk's trees as ready-made instance data per tree kind (matrices and
  // tints), so redrawing the forest is a quick copy rather than thousands of
  // matrix builds.
  packTrees(trees) {
    const cones = [], broads = [];
    this.kinds.forEach((k, i) => (k.cone ? cones : broads).push(i));
    const per = this.kinds.map(() => ({ m: [], c: [] }));
    const m4 = this._m4 ||= new THREE.Matrix4(), q = this._q ||= new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), sv = new THREE.Vector3();
    for (const t of trees) {
      const pool = t.cone ? cones : broads;
      const ki = pool[Math.floor(t.v * pool.length)];
      const sc = t.s / this.kinds[ki].height;
      q.setFromAxisAngle(up, t.rot);
      m4.compose(p.set(t.x, t.y, t.z), q, sv.set(sc, sc, sc));
      per[ki].m.push(...m4.elements);
      per[ki].c.push(t.tint, t.tint, t.tint);
    }
    return per.map((x) => ({ m: new Float32Array(x.m), c: new Float32Array(x.c), n: x.c.length / 3 }));
  }

  packHouses(houses) {
    const by = {};
    const m4 = this._m4 ||= new THREE.Matrix4(), q = this._q ||= new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), sv = new THREE.Vector3();
    for (const h of houses) {
      q.setFromAxisAngle(up, h.rot);
      m4.compose(p.set(h.x, h.y, h.z), q, sv.set(h.sc, h.sc, h.sc));
      (by[h.style] ||= []).push(...m4.elements);
    }
    for (const k of Object.keys(by)) by[k] = { m: new Float32Array(by[k]), n: by[k].length / 16 };
    return by;
  }

  chunk(ci, cj) {
    const key = `${ci},${cj}`;
    let c = this.chunks.get(key);
    if (c) return c;
    const { coverAt, heightAt, metresAt, keepOut } = this.o;
    const rng = mulberry32(((ci * 73856093) ^ (cj * 19349663)) >>> 0);
    const trees = [], houses = [];
    const x0 = ci * CHUNK, z0 = cj * CHUNK;
    const conif = (x, z) => {
      const m = metresAt(x, z);
      const high = m === null ? smooth(40, 120, heightAt(x, z)) : smooth(500, 1500, m);
      const north = smooth(48, 60, Math.abs(this.o.lat || 45));
      return Math.max(high, north * 0.8, 0.25);
    };
    for (let a = 0; a < CHUNK; a += TREE_STEP) {
      for (let b = 0; b < CHUNK; b += TREE_STEP) {
        const x = x0 + a + rng() * TREE_STEP, z = z0 + b + rng() * TREE_STEP;
        const p = TREE_P[coverAt(x, z)] || 0;
        if (rng() >= p || keepOut(x, z)) { rng(); rng(); continue; }
        const y = heightAt(x, z);
        if (y < 0.6) { rng(); rng(); continue; }
        const cone = rng() < conif(x, z);
        const s = (cone ? 14 : 10) * (0.65 + rng() * 0.6);
        trees.push({ x, y: y - 0.3, z, s, cone, rot: rng() * 6.28, tint: 0.85 + rng() * 0.25, v: rng() });
      }
    }
    for (let a = 0; a < CHUNK; a += HOUSE_STEP) {
      for (let b = 0; b < CHUNK; b += HOUSE_STEP) {
        const x = x0 + a + HOUSE_STEP / 2 + (rng() - 0.5) * 4, z = z0 + b + HOUSE_STEP / 2 + (rng() - 0.5) * 4;
        const c = coverAt(x, z);
        const p = c === COVER.URBAN ? 0.55 : c === COVER.NONE || c === COVER.FARM ? 0.004 : 0;
        if (rng() >= p || keepOut(x, z)) continue;
        const style = this.o.styleAt(c, rng());
        const size = houseSize(style);
        const sc = (style === 'block' ? 0.75 : 0.88) + rng() * (style === 'block' ? 0.12 : 0.2);
        const w = size.W * sc, d = size.D * sc, h = size.eave * sc;
        const rot = (rng() < 0.5 ? 0 : Math.PI / 2) + (rng() - 0.5) * 0.3;
        const ys = [heightAt(x - w / 2, z - d / 2), heightAt(x + w / 2, z + d / 2), heightAt(x - w / 2, z + d / 2), heightAt(x + w / 2, z - d / 2), heightAt(x, z)];
        const y = Math.min(...ys);
        if (y < 0.6 || Math.max(...ys) - y > 4) continue;
        houses.push({ x, y: y - 0.3, z, w, d, h, sc, style, rot, wall: WALLS[Math.floor(rng() * WALLS.length)], roof: ROOFS[Math.floor(rng() * ROOFS.length)] });
      }
    }
    c = { trees, houses, d: 0, treePack: this.packTrees(trees), housePack: this.packHouses(houses) };
    this.chunks.set(key, c);
    if (this.chunks.size > 600) this.chunks.delete(this.chunks.keys().next().value);
    return c;
  }

  /** Draws the chunks nearest the camera, up to the budget. */
  update(cam, radius = 900) {
    const ci0 = Math.floor(cam.x / CHUNK), cj0 = Math.floor(cam.z / CHUNK), R = Math.ceil(radius / CHUNK);
    const want = [];
    for (let i = ci0 - R; i <= ci0 + R; i++) {
      for (let j = cj0 - R; j <= cj0 + R; j++) {
        const d = Math.hypot((i + 0.5) * CHUNK - cam.x, (j + 0.5) * CHUNK - cam.z);
        if (d <= radius + CHUNK * 0.7) want.push([d, i, j]);
      }
    }
    want.sort((a, b) => a[0] - b[0]);
    const key = want.map((w) => w[1] + ',' + w[2]).join(';');
    if (key === this.active) return;
    // new chunks are worked out a couple per frame (all at once only on the
    // first fill), so flying into new land never stalls a frame
    const first = this.active === '';
    let made = 0, complete = true;
    const chunks = [];
    for (const [, i, j] of want) {
      if (!this.chunks.has(`${i},${j}`)) {
        if (!first && made >= 1) { complete = false; continue; }
        made++;
      }
      chunks.push(this.chunk(i, j));
    }
    this.active = complete ? key : 'partial';
    this.heroPack ||= this.packTrees(this.o.heroTrees || []);
    let nt = 0, nh = 0;
    for (const k of this.kinds) k.n = 0;
    if (this.styleMeshes) for (const sm of Object.values(this.styleMeshes)) sm.n = 0;
    const B = this.o.budget;
    const packs = [this.heroPack, ...chunks.map((c) => c.treePack)];
    for (const pack of packs) {
      for (let ki = 0; ki < pack.length && nt < B.trees; ki++) {
        const src = pack[ki], k = this.kinds[ki];
        const take = Math.min(src.n, B.trees - nt);
        if (!take) continue;
        k.mesh.instanceMatrix.array.set(take === src.n ? src.m : src.m.subarray(0, take * 16), k.n * 16);
        k.mesh.instanceColor.array.set(take === src.n ? src.c : src.c.subarray(0, take * 3), k.n * 3);
        k.n += take;
        nt += take;
      }
    }
    if (this.styleMeshes) {
      for (const c of chunks) {
        for (const [style, src] of Object.entries(c.housePack)) {
          const sm = this.styleMeshes[style];
          if (!sm || nh >= B.houses) continue;
          const take = Math.min(src.n, B.houses - nh, sm.mesh.instanceMatrix.count - sm.n);
          if (take <= 0) continue;
          sm.mesh.instanceMatrix.array.set(take === src.n ? src.m : src.m.subarray(0, take * 16), sm.n * 16);
          sm.n += take;
          nh += take;
        }
      }
    } else {
      // plain boxes until the house set has loaded
      const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), sv = new THREE.Vector3();
      for (const c of chunks) {
        for (const h of c.houses) {
          if (nh >= B.houses) break;
          q.setFromAxisAngle(up, h.rot);
          m4.compose(p.set(h.x, h.y, h.z), q, sv.set(h.w, h.h, h.d));
          this.walls.setMatrixAt(nh, m4);
          this.walls.setColorAt(nh, h.wall);
          this.roofs.setMatrixAt(nh, m4);
          this.roofs.setColorAt(nh, h.roof);
          nh++;
        }
      }
    }
    const styled = this.styleMeshes ? Object.values(this.styleMeshes).map((sm) => [sm.mesh, sm.n]) : [];
    if (this.styleMeshes) nh = 0;
    for (const [m, n] of [...this.kinds.map((k) => [k.mesh, k.n]), [this.walls, nh], [this.roofs, nh], ...styled]) {
      m.count = n;
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
  }
}
