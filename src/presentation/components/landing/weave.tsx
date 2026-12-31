'use client';

import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { approach, createLoop, type Loop } from './loop';

/** Banyak benang lungsin; dipakai bersama oleh benang lepas dan kain. */
const WARPS = 116;
/** Batas benang lepas dan kain, sebagai bagian dari panjang kain. */
const EDGE = 0.4;

/** `mulai`: benang lepas menjadi kain. `selesai`: kain utuh. `dekat`: tenunan dari dekat, motifnya terisi menurut `progress`. */
export type View = 'mulai' | 'dekat' | 'selesai';

const shape = /* glsl */ `
uniform float time, whole;
float hash1(float n) { return fract(sin(n * 127.1) * 43758.5453); }
vec3 cloth(float u, float v) {
  float c = v - 0.5;
  float open = smoothstep(0.36, 1.0, u);
  float phase = c * 8.6 + u * 4.2;
  float deep = mix(mix(0.10, 0.82, smoothstep(0.22, 0.9, u)), 0.62, whole);
  float wide = mix(mix(2.5, 8.0, open), 11.5, whole);
  float y = mix(mix(-3.35, -0.35, smoothstep(0.26, 1.0, u)), 0.0, whole) + c * wide;
  // Angin: lipatan besar berjalan ke ujung kain, riak kecil menumpang di atasnya, dan hembusannya datang dan pergi.
  float gust = 0.80 + 0.20 * sin(time * 0.31 - u * 2.4);
  float swing = phase - time * 0.68;
  float wave = sin(swing) + 0.42 * sin(phase * 1.83 - u * 5.0 - time * 0.93 + 1.0) + 0.09 * sin(u * 13.0 + c * 5.0 - time * 1.7);
  y += deep * 0.34 * cos(swing);
  return vec3(mix(-10.0, 10.0, u), y, deep * gust * wave);
}`;

const weave = /* glsl */ `
uniform float time;
const vec3 NAVY = vec3(0.050, 0.128, 0.225);
const vec3 STEEL = vec3(0.150, 0.275, 0.400);
const vec3 GOLD = vec3(0.830, 0.530, 0.130);
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
vec3 warpColor(float i) {
  float pick = hash(vec2(i, 4.0));
  return pick > 0.90 ? GOLD : mix(NAVY, STEEL, pick * pick);
}
/** Motif geometris: tumpal, belah ketupat, dan taburan titik. c = (lungsin, pakan). */
float motif(vec2 c) {
  float b = mod(c.y, 168.0);
  float gold = 0.0;
  if (b < 3.0 || (b > 5.0 && b < 6.5)) gold = 1.0;
  float x = abs(mod(c.x, 24.0) - 12.0);
  if (b >= 9.0 && b < 33.0) { float d = (33.0 - b) * 0.5; gold = step(x, d) * step(1.5, mod(d - x, 5.0)); }
  if (b >= 36.0 && b < 38.0) gold = 1.0;
  float y = abs(b - 62.0);
  if (y < 21.0) {
    float d = abs(mod(c.x, 42.0) - 21.0) + y;
    gold = step(d, 20.0) * step(2.5, mod(d, 6.0));
    float o = 42.0 - d;
    gold = max(gold, step(o, 17.0) * step(2.5, mod(o, 6.0)));
  }
  if (b >= 86.0 && b < 88.0) gold = 1.0;
  if (b >= 91.0 && b < 115.0) { float d = (b - 91.0) * 0.5; gold = step(x, d) * step(1.5, mod(d - x, 5.0)); }
  if ((b >= 117.0 && b < 118.5) || (b >= 120.0 && b < 123.0)) gold = 1.0;
  if (b >= 128.0 && b < 164.0) {
    float row = floor((b - 128.0) / 12.0);
    vec2 dot = vec2(abs(mod(c.x + row * 9.0, 18.0) - 9.0), abs(mod(b - 128.0, 12.0) - 6.0));
    gold = step(dot.x + dot.y, 2.0);
  }
  return gold;
}
/** Satu titik kain. at = (lungsin, pakan); N, A (searah pakan), B (searah lungsin) = kerangka permukaan. */
vec3 stitch(vec2 at, float goldOn, vec3 N, vec3 A, vec3 B, vec3 eye, vec3 sun) {
  vec2 cell = floor(at), f = fract(at);
  float blur = max(fwidth(at.x), fwidth(at.y));
  float fine = smoothstep(0.75, 0.22, blur);
  float isGold = motif(cell) * goldOn;
  float run = mod(cell.x + cell.y * 1.0, 4.0);
  // Pakan emas melompati beberapa lungsin; dasarnya kepar dua-dua.
  float weftUp = isGold > 0.5 ? step(0.5, mod(cell.x + cell.y * 3.0, 7.0)) : step(run, 1.5);
  float across = (weftUp > 0.5 ? f.y : f.x) - 0.5;
  float along = weftUp > 0.5 ? (isGold > 0.5 ? (mod(at.x + cell.y * 3.0, 7.0) - 4.0) / 6.0 : (mod(at.x + cell.y, 4.0) - 1.0) * 0.5) : (mod(at.y + cell.x, 4.0) - 3.0) * 0.5;
  vec3 T = weftUp > 0.5 ? A : B, S = weftUp > 0.5 ? B : A;
  float twist = sin((across * 1.6 + (weftUp > 0.5 ? at.x : at.y) * 2.3) * 6.2831);
  vec3 bent = normalize(N + (S * across * 1.55 + T * along * 0.42 + S * twist * 0.07) * fine);
  vec3 thread = isGold > 0.5 && weftUp > 0.5 ? GOLD : weftUp > 0.5 ? mix(NAVY, STEEL, 0.18 + 0.12 * hash(vec2(cell.y, 9.0))) : (isGold > 0.5 ? GOLD * 0.72 : warpColor(cell.x) * (hash(vec2(cell.x, 4.0)) > 0.9 ? 0.55 : 1.0));
  thread *= 0.90 + 0.20 * hash(vec2(weftUp > 0.5 ? cell.y : cell.x, 21.0));
  float groove = mix(1.0, smoothstep(0.5, 0.26, abs(across)) * 0.72 + 0.28, fine);
  float shine = isGold;
  float light = max(0.0, dot(bent, sun));
  vec3 H = normalize(sun + eye);
  vec3 bentT = normalize(T + N * -along * 0.42 * fine);
  float TH = dot(bentT, H);
  float gloss = pow(max(0.0, 1.0 - TH * TH), shine > 0.5 ? 26.0 : 34.0) * max(0.0, dot(N, sun) * 0.7 + 0.3);
  vec3 color = thread * (0.24 + 1.05 * light) * groove;
  color += mix(vec3(0.20, 0.32, 0.44) * 0.36, vec3(1.0, 0.80, 0.42) * 0.62, shine) * gloss * groove * (0.6 + 0.4 * bent.z);
  return color;
}`;

const clothVertex = /* glsl */ `
${shape}
varying vec3 place, side, along;
varying vec2 at;
varying float crease;
void main() {
  float start = mix(${EDGE.toFixed(2)}, 0.0, whole);
  float u = mix(start, 1.0, position.x), v = position.y;
  place = cloth(u, v);
  side = cloth(u, v + 0.004) - place;
  along = cloth(u + 0.004, v) - place;
  at = vec2(v * mix(${WARPS.toFixed(1)}, 176.0, whole), (u - ${EDGE.toFixed(2)}) * 330.0);
  crease = place.z;
  gl_Position = projectionMatrix * viewMatrix * vec4(place, 1.0);
}`;
const clothFragment = /* glsl */ `
precision highp float;
${weave}
uniform float whole;
varying vec3 place, side, along;
varying vec2 at;
varying float crease;
void main() {
  vec3 A = normalize(side), B = normalize(along);
  vec3 N = normalize(cross(B, A));
  if (N.z < 0.0) N = -N;
  vec3 eye = normalize(cameraPosition - place);
  vec3 sun = normalize(vec3(-0.42, 0.72, 0.62));
  // Kainnya bergerak pelan ke kanan selama baris baru ditenun.
  vec2 thread = at - vec2(0.0, time * 1.1 + 26.0);
  thread.y = -thread.y;
  vec3 color = stitch(thread, 1.0, N, A, -B, eye, sun);
  color *= mix(mix(0.36, 0.62, whole), 1.08, smoothstep(-1.15, 0.75, crease));
  gl_FragColor = vec4(pow(color, vec3(0.80)), 1.0);
}`;

/** Benang lepas: pita yang menghadap kamera dan diberi bayangan seperti silinder. */
const strandVertex = /* glsl */ `
${shape}
attribute float index;
varying float edge, tone, reach, far;
vec3 strand(float u) {
  float v = (index + 0.5) / ${WARPS.toFixed(1)};
  vec3 p = cloth(u, v);
  float free = pow(clamp(1.0 - u / ${EDGE.toFixed(2)}, 0.0, 1.0), 1.35);
  float a = hash1(index + 3.0) - 0.5, b = hash1(index + 71.0) - 0.5, c = hash1(index + 137.0);
  p.y += free * (a * 3.3 + 0.15 * sin(time * 0.9 + c * 6.28 + u * 9.0)) + sin(u / ${EDGE.toFixed(2)} * 3.1416) * b * 0.55;
  p.z += free * b * 3.0;
  return p;
}
void main() {
  float u = position.x * (${EDGE.toFixed(2)} + 0.006);
  vec3 p = strand(u);
  vec4 here = viewMatrix * vec4(p, 1.0), next = viewMatrix * vec4(strand(u + 0.004), 1.0);
  vec2 way = normalize(next.xy / -next.z - here.xy / -here.z);
  float thick = 0.021 + 0.004 * hash1(index + 11.0);
  here.xy += vec2(-way.y, way.x) * position.y * thick;
  edge = position.y;
  tone = index;
  reach = u * 260.0;
  far = p.z;
  gl_Position = projectionMatrix * here;
}`;
const strandFragment = /* glsl */ `
precision highp float;
${weave}
varying float edge, tone, reach, far;
void main() {
  vec3 thread = warpColor(floor(tone + 0.5));
  float round = sqrt(max(0.0, 1.0 - edge * edge));
  float light = 0.42 + 0.62 * clamp(edge * 0.75 + round * 0.62, 0.0, 1.0);
  float twist = 0.90 + 0.10 * sin((reach + edge * 0.9) * 6.2831);
  vec3 color = thread * light * 1.35 * twist + vec3(0.42, 0.44, 0.42) * pow(max(0.0, 1.0 - abs(edge - 0.42)), 7.0) * 0.38;
  gl_FragColor = vec4(pow(color * mix(0.82, 1.1, smoothstep(-1.4, 1.2, far)), vec3(0.80)), 1.0);
}`;

const closeFragment = /* glsl */ `
precision highp float;
${weave}
uniform vec2 size, middle;
uniform float progress, pitch;
void main() {
  vec2 uv = gl_FragCoord.xy / size;
  // Lipatan berjalan menyerong di bawah tenunan: high tingginya, slope kemiringannya.
  vec2 q = gl_FragCoord.xy / size.y;
  float a = dot(q, vec2(2.7, 1.9)) - time * 0.62, b = dot(q, vec2(-1.5, 3.6)) - time * 0.47 + 1.3, c = dot(q, vec2(5.6, -2.2)) - time * 0.95;
  float high = 0.55 * sin(a) + 0.30 * sin(b) + 0.15 * sin(c);
  vec2 slope = 0.55 * cos(a) * vec2(2.7, 1.9) + 0.30 * cos(b) * vec2(-1.5, 3.6) + 0.15 * cos(c) * vec2(5.6, -2.2);
  vec2 at = (gl_FragCoord.xy - middle * size) / pitch - slope * 0.9;
  // Pinggang belah ketupat berada di tengah; satu motif selesai dalam 44 baris.
  float row = floor(at.y), last = progress * 44.0 - 22.0;
  float across = (gl_FragCoord.x / size.x);
  float on = row < floor(last) ? 1.0 : row == floor(last) ? step(across, fract(last)) : 0.0;
  if (abs(row) > 21.0) on = row < 0.0 ? 1.0 : 0.0;
  vec3 N = normalize(vec3(-slope * 0.24, 1.0));
  vec3 A = normalize(vec3(1.0, 0.0, -N.x)), B = normalize(vec3(0.0, 1.0, -N.y));
  vec3 sun = normalize(vec3(-0.45, 0.62, 0.62));
  vec3 color = stitch(vec2(at.x + 21.0, at.y + 62.0), on, N, A, B, normalize(vec3((0.5 - uv) * 0.7, 1.0)), sun);
  color *= mix(0.62, 1.0, smoothstep(1.05, 0.25, length((uv - vec2(0.5, 0.55)) * vec2(1.0, 0.9)))) * mix(0.70, 1.18, smoothstep(-0.75, 0.75, high));
  gl_FragColor = vec4(pow(color, vec3(0.80)), 1.0);
}`;

/** Saat (detik) yang tergambar di gambar diam; adegan selalu dimulai dari sini supaya pergantiannya tidak melompat. */
const STILL = 6;

export default function Weave({
  view,
  progress = 1,
  ground = '#f3f5f7',
  spill = 0,
}: {
  view: View;
  progress?: number;
  ground?: string;
  /** Bagian tinggi wadah yang menjuntai melewati bagiannya; bingkai kamera mengikuti sisanya. */
  spill?: number;
}) {
  const container = useRef<HTMLDivElement>(null);
  const goal = useRef(progress);
  const redraw = useRef<() => void>(null);

  useEffect(() => {
    const root = container.current!;
    const uniforms = {
      time: { value: STILL },
      whole: { value: view === 'selesai' ? 1 : 0 },
      progress: { value: goal.current },
      size: { value: new THREE.Vector2(1, 1) },
      middle: { value: new THREE.Vector2(0.5, 0.5) },
      pitch: { value: 16 },
    };
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(ground);
    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 60);
    const meshes: THREE.Mesh[] = [];
    if (view === 'dekat') {
      meshes.push(
        new THREE.Mesh(
          new THREE.PlaneGeometry(2, 2),
          new THREE.ShaderMaterial({ uniforms, vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: closeFragment }),
        ),
      );
    } else {
      const sheet = new THREE.PlaneGeometry(1, 1, 170, 130).translate(0.5, 0.5, 0);
      meshes.push(
        new THREE.Mesh(sheet, new THREE.ShaderMaterial({ uniforms, vertexShader: clothVertex, fragmentShader: clothFragment, side: THREE.DoubleSide })),
      );
      if (view === 'mulai') {
        const ribbon = new THREE.InstancedBufferGeometry();
        const plane = new THREE.PlaneGeometry(1, 2, 72, 1).translate(0.5, 0, 0);
        ribbon.setIndex(plane.index);
        ribbon.setAttribute('position', plane.getAttribute('position'));
        ribbon.setAttribute(
          'index',
          new THREE.InstancedBufferAttribute(
            Float32Array.from({ length: WARPS }, (_, at) => at),
            1,
          ),
        );
        ribbon.instanceCount = WARPS;
        meshes.push(
          new THREE.Mesh(ribbon, new THREE.ShaderMaterial({ uniforms, vertexShader: strandVertex, fragmentShader: strandFragment, side: THREE.DoubleSide })),
        );
      }
    }
    for (const mesh of meshes) {
      mesh.frustumCulled = false;
      scene.add(mesh);
    }

    let loop: Loop;
    try {
      loop = createLoop(
        root,
        (_, delta) => {
          if (!loop.still) uniforms.time.value += delta;
          uniforms.progress.value = approach(uniforms.progress.value, goal.current, 1.5, delta);
          loop.renderer.render(scene, camera);
        },
        (width, height) => {
          const main = height * (1 - spill);
          const tall = width / main < 0.8;
          camera.aspect = width / main;
          if (spill) camera.setViewOffset(width, main, 0, 0, width, height);
          // Layar tegak melihat sambungan benang dan kain, bukan seluruh panjangnya.
          camera.position.set(view === 'mulai' ? (tall ? -2.5 : 0) : 0, view === 'mulai' ? (tall ? 0.7 : 0.5) : 0, view === 'mulai' ? (tall ? 19 : 16.5) : 13);
          camera.lookAt(camera.position.x, camera.position.y - (view === 'mulai' ? 0.2 : 0), 0);
          camera.updateProjectionMatrix();
          loop.renderer.getDrawingBufferSize(uniforms.size.value);
          const ratio = uniforms.size.value.y / height;
          uniforms.pitch.value = Math.max(9, Math.min(17, width / 84)) * ratio;
          uniforms.middle.value.set(0.5, tall ? 0.6 : 0.56);
        },
        { pixelRatio: 2 },
      );
    } catch {
      return; // Konteks WebGL gagal dibuat; gambar diam tetap tampak.
    }
    loop.renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    scene.background = new THREE.Color(ground).convertLinearToSRGB();
    redraw.current = loop.redraw;
    return () => {
      loop.dispose();
      for (const { geometry, material } of meshes) {
        geometry.dispose();
        (material as THREE.Material).dispose();
      }
    };
  }, [view, ground, spill]);

  useEffect(() => {
    goal.current = progress;
    redraw.current?.();
  }, [progress]);

  return <div ref={container} aria-hidden className="absolute inset-0" />;
}
