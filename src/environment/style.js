// Which look the world is drawn in. The game's art direction is pixel-3D
// (chosen 2026-12-05): the 3D world drawn at a low resolution with chunky
// pixels, a limited warm palette with dithering, outlines and faceted shapes.
// The other looks stay available for comparison:
//   ?style=paper  papercraft: folded land, paper trees, ink edges, paper grain
//   ?style=real   the earlier realistic look (photo ground, impostor trees…)
// Gameplay, land and weather are the same in every look.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const STYLE = (() => {
  const v = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('style') : null;
  return v === 'paper' || v === 'real' ? v : 'pixel';
})();
export const STYLIZED = STYLE !== 'real';

/** Pixel-3D: how many pixels tall the picture is drawn, by quality level (quality.js). */
export const PIXEL_HEIGHTS = [324, 300, 270, 240, 216, 200];

// ---------- simple faceted trees (unit height, base at 0) ----------
function paint(geo, color) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  for (const k of Object.keys(g.attributes)) if (k !== 'position') g.deleteAttribute(k);
  const n = g.attributes.position.count, c = new Float32Array(n * 3);
  const col = new THREE.Color(color);
  for (let i = 0; i < n; i++) {
    // a little darker low down and on the inside, so facets read
    const y = g.attributes.position.getY(i);
    const k = 0.78 + 0.32 * Math.min(1, y);
    c[i * 3] = col.r * k; c[i * 3 + 1] = col.g * k; c[i * 3 + 2] = col.b * k;
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g;
}

function trunk(h, r, color) {
  const g = new THREE.CylinderGeometry(r * 0.7, r, h, 5, 1);
  g.translate(0, h / 2, 0);
  return paint(g, color);
}

/** A fir: three stacked cones. */
export function styleConifer(dark, light, bark) {
  const parts = [trunk(0.22, 0.05, bark)];
  [[0.12, 0.42, 0.42, dark], [0.38, 0.33, 0.36, dark], [0.6, 0.22, 0.34, light]].forEach(([y, r, h, c]) => {
    const g = new THREE.ConeGeometry(r, h, 7, 1);
    g.translate(0, y + h / 2, 0);
    parts.push(paint(g, c));
  });
  const g = mergeGeometries(parts);
  g.computeVertexNormals();
  return g;
}

/** A leafy tree: a trunk under a lumpy, faceted crown. */
export function styleBroadleaf(dark, light, bark) {
  const parts = [trunk(0.4, 0.06, bark)];
  [[0, 0.66, 0, 0.3, light], [0.16, 0.54, 0.08, 0.22, dark], [-0.14, 0.56, -0.1, 0.23, dark]].forEach(([x, y, z, r, c]) => {
    const g = new THREE.IcosahedronGeometry(r, 0);
    g.translate(x, y, z);
    parts.push(paint(g, c));
  });
  const g = mergeGeometries(parts);
  g.computeVertexNormals();
  return g;
}

/** The tree kinds for flora.js in a stylized look: { name, cone, height, material, geometry }. */
export function styleTreeKinds() {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, flatShading: true });
  const paper = STYLE === 'paper';
  return [
    { name: 'fir_a', cone: true, height: 1, material: mat, geometry: styleConifer(paper ? '#4f6b45' : '#2f5a3a', paper ? '#6d8a5a' : '#4b7d4a', '#6b4f3a') },
    { name: 'fir_b', cone: true, height: 1, material: mat, geometry: styleConifer(paper ? '#5b7247' : '#355f34', paper ? '#7a9462' : '#5a8a46', '#6b4f3a') },
    { name: 'broad_a', cone: false, height: 1, material: mat, geometry: styleBroadleaf(paper ? '#7d9655' : '#4f7d38', paper ? '#98ad68' : '#79a045', '#7a5a40') },
    { name: 'broad_b', cone: false, height: 1, material: mat, geometry: styleBroadleaf(paper ? '#8d9a58' : '#5d7a30', paper ? '#a9b46e' : '#8fae4a', '#7a5a40') }
  ];
}

// ---------- pixel water ----------
// Flat bands of colour that lighten towards the horizon, drifting ripple
// lines and twinkling glints, instead of smooth reflections. Uses the shared
// time (atmosphere.js AIR.airTime) and the haze colour for day and night.
export function usePixelWater(mat, AIR) {
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = function (sh, r) {
    if (prev) prev.call(this, sh, r);
    sh.uniforms.airTime = AIR.airTime;
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float airTime;')
      .replace('#include <opaque_fragment>', `#include <opaque_fragment>
        #ifdef USE_FOG
        {
          vec3 V = normalize(cameraPosition - vFogWorld);
          float fres = pow(1.0 - clamp(V.y, 0.0, 1.0), 3.0);
          vec3 deep = vec3(0.09, 0.2, 0.34), mid = vec3(0.2, 0.38, 0.55), light = vec3(0.45, 0.64, 0.78);
          vec3 wc = fres < 0.3 ? deep : fres < 0.65 ? mid : light;
          vec2 p = vFogWorld.xz;
          float t = airTime;
          float rip = sin(p.x * 0.08 + sin(p.y * 0.045 + t * 0.5) * 2.2 + t * 0.7) * sin(p.y * 0.19 - t * 0.45 + p.x * 0.02);
          float line = step(0.94, rip);
          vec2 cell = floor(p / 1.1);
          float spark = step(0.997, fract(sin(dot(cell, vec2(12.9898, 78.233)) + floor(t * 1.5 + cell.x * 0.37)) * 43758.5453));
          wc = mix(wc, vec3(0.86, 0.93, 0.96), max(line * 0.75, spark));
          float lightLevel = clamp(dot(fogColor, vec3(0.333)) * 1.5, 0.12, 1.0);   // dark at night
          gl_FragColor.rgb = wc * lightLevel;
        }
        #endif`);
  };
  const key = mat.customProgramCacheKey;
  mat.customProgramCacheKey = function () { return (key ? key.call(this) : '') + '|pixelwater'; };
}

// ---------- the final colour pass ----------
// Pixel-3D palette: warm and printed, like the stamps (32 colours).
const PALETTE = [
  '#1b1b22', '#2e2a33', '#4a3f45', '#6b5a55', '#8f7b6c', '#b5a08b', '#ddd0b8', '#f6efdf',
  '#24402f', '#2f5a3a', '#4b7d4a', '#79a045', '#a8c264', '#d6dc8c',
  '#6b4f3a', '#94693f', '#c08a4e', '#e0b46a', '#f2d892',
  '#8e3b2f', '#c0583a', '#e88a55',
  '#2b3f63', '#3b6a95', '#5c95bd', '#8cbad6', '#c3dde8',
  '#5a4a78', '#8e6f9e', '#c79bb0',
  '#3d5a5c', '#6e8f87'
].map((h) => new THREE.Color(h));

export const StyleShader = {
  uniforms: {
    tDiffuse: { value: null },
    mode: { value: STYLE === 'pixel' ? 1 : STYLE === 'paper' ? 2 : 0 },
    palette: { value: PALETTE.map((c) => new THREE.Vector3(c.r, c.g, c.b)) },
    resolution: { value: new THREE.Vector2(1, 1) }
  },
  vertexShader: /* glsl */`
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse;
    uniform float mode;
    uniform vec3 palette[${PALETTE.length}];
    uniform vec2 resolution;
    varying vec2 vUv;
    float bayer4(vec2 p) {
      ivec2 i = ivec2(mod(p, 4.0));
      int k = i.x + i.y * 4;
      float m[16] = float[16](0.0, 8.0, 2.0, 10.0, 12.0, 4.0, 14.0, 6.0, 3.0, 11.0, 1.0, 9.0, 15.0, 7.0, 13.0, 5.0);
      return m[k] / 16.0;
    }
    float h21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float vnoise(vec2 p) {
      vec2 i = floor(p), f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + 1.0), f.x), f.y);
    }
    void main() {
      vec3 c = texture2D(tDiffuse, vUv).rgb;  // display colours (after the tone curve)
      if (mode > 0.5 && mode < 1.5) {
        // pixel-3D: a touch more contrast, ordered dithering, nearest palette colour
        c = clamp((c - 0.5) * 1.08 + 0.5, 0.0, 1.0);
        c += (bayer4(gl_FragCoord.xy) - 0.47) * 0.05;
        vec3 best = palette[0];
        float bd = 1e9;
        for (int i = 0; i < ${PALETTE.length}; i++) {
          vec3 d = (c - palette[i]) * vec3(0.9, 1.15, 0.75);
          float e = dot(d, d);
          if (e < bd) { bd = e; best = palette[i]; }
        }
        c = best;
      } else if (mode > 1.5) {
        // paper: softer, warmer colour on fibrous paper, darker at the edges
        float l = dot(c, vec3(0.299, 0.587, 0.114));
        c = mix(vec3(l), c, 0.92);
        // flat layers of coloured paper: brightness stepped into bands
        float lq = floor(l * 8.0 + 0.5) / 8.0;
        c = mix(c, c * (lq / max(l, 0.02)), 0.7);
        c = c * vec3(1.03, 1.0, 0.92) + vec3(0.03, 0.025, 0.0);
        vec2 p = gl_FragCoord.xy;
        float fibre = vnoise(p * vec2(0.9, 0.12)) * 0.5 + vnoise(p * vec2(0.13, 0.8)) * 0.5;
        float grain = vnoise(p * 0.7) * 0.6 + vnoise(p * 0.08) * 0.4;
        c *= 0.9 + 0.1 * fibre + 0.06 * grain;
        vec2 q = vUv - 0.5;
        c *= 1.0 - dot(q, q) * 0.5;
      }
      gl_FragColor = vec4(c, 1.0);
    }`
};
