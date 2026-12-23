// ============================================================================
// hqAir.ts -- THE MORNING IN THE OFFICE: what is outside the glass, the sun's glare in it, the dust in its light, and the
// steam off a hot cup (A.R.C.H. headquarters, Scene 4). Each is one draw, and none is a light.
//
//   OUTDOORS   a picture of hills and trees seen by the WAY one looks, not by where it hangs, so it stays as far off as hills
//              are however she walks; and the sun itself, worked out where it really stands (hqRoom.ts SUN).
//   THE GLARE  on the glass, strongest looking toward the sun, and a bloom round it that spills over the posts.
//   THE BARS   the light in the air: thin sheets standing along the sun's way in each window, that show from the side and
//              melt away edge on.
//   THE DUST   motes that drift through the room and are only seen where they cross the sun.
// ============================================================================
import * as THREE from 'three';
import { seeded } from '../../story/glyphs';
import { OUTDOORS, outdoorsPicture } from './hqPictures';
import { HQ_ROLL_GLSL, type HqUniforms } from './hqMaterial';
import { HQ_WINDOW_GLSL, ROOM, SUN, WINDOWS } from './hqRoom';

/** GAME TUNING */
const AIR = Object.freeze({ bars: 0.026, barLong: 9.5, motes: 260, moteSize: 0.0075, bloom: 0.62 });
const SUN_WAY = `vec3(${SUN.x.toFixed(5)}, ${SUN.y.toFixed(5)}, ${SUN.z.toFixed(5)})`;
const n = (v: number): string => (Number.isInteger(v) ? v.toFixed(1) : String(v));

export class HqAir {
  readonly group = new THREE.Group();
  private readonly own: { dispose(): void }[] = [];

  constructor(uniforms: HqUniforms) {
    this.group.name = 'hq air';
    const picture = outdoorsPicture();
    this.own.push(picture);
    const add = (name: string, g: THREE.BufferGeometry, m: THREE.Material, order = 0, object: 'mesh' | 'points' = 'mesh'): void => {
      const o = object === 'mesh' ? new THREE.Mesh(g, m) : new THREE.Points(g, m);
      o.name = name; o.renderOrder = order; o.frustumCulled = object === 'mesh';
      this.group.add(o);
      this.own.push(g, m);
    };
    const shared = { hqTime: uniforms.hqTime, hqLit: uniforms.hqLit };

    // ---- OUTDOORS
    // (half a drum round the window side: whichever way one looks out, it is there)
    add('hq outdoors', new THREE.CylinderGeometry(60, 60, 90, 24, 1, true, -0.35, Math.PI + 0.7).translate(ROOM.east - 4, 10, 0), new THREE.ShaderMaterial({
      uniforms: { ...shared, picture: { value: picture } }, side: THREE.BackSide,
      vertexShader: 'varying vec3 vWay; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vWay = w.xyz - cameraPosition; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `varying vec3 vWay; uniform sampler2D picture; uniform float hqLit; ${HQ_ROLL_GLSL}
        void main() {
          vec3 d = normalize(vWay);
          vec2 at = vec2(0.5 + atan(d.z, d.x) / ${n(OUTDOORS.round * 2)}, (asin(d.y) - ${n(OUTDOORS.down)}) / ${n(OUTDOORS.up - OUTDOORS.down)});
          vec3 c = texture2D(picture, at).rgb * 0.8;
          float s = max(dot(d, ${SUN_WAY}), 0.0);
          // (the haze it lights up all round it, and the sun)
          c += vec3(1.0, 0.72, 0.42) * (0.1 * pow(s, 9.0) + 0.38 * pow(s, 90.0)) + vec3(1.0, 0.93, 0.8) * 2.5 * smoothstep(0.99955, 0.9998, s);
          gl_FragColor = vec4(hqRoll(c * mix(0.12, 1.0, hqLit)), 1.0);
          #include <colorspace_fragment>
        }`,
    }));

    // ---- THE GLARE on the glass
    const glassTall = WINDOWS.head - WINDOWS.sill;
    add('hq glass', new THREE.PlaneGeometry(ROOM.north - ROOM.south, glassTall).rotateY(-Math.PI / 2).translate(ROOM.east + 0.06, WINDOWS.sill + glassTall / 2, 0), new THREE.ShaderMaterial({
      uniforms: { ...shared }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: 'varying vec3 vAt; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vAt = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `varying vec3 vAt; uniform float hqLit;
        void main() {
          float s = max(dot(normalize(vAt - cameraPosition), ${SUN_WAY}), 0.0);
          // (old glass is never quite clean: long faint wipes across it catch the sun)
          float wipes = 0.9 + 0.1 * sin(vAt.z * 9.0 + sin(vAt.y * 2.1 + vAt.z) * 2.6) * sin(vAt.y * 5.0 + vAt.z * 3.0);
          gl_FragColor = vec4(vec3(1.0, 0.86, 0.64) * (0.008 + 0.045 * pow(s, 9.0) + 0.14 * pow(s, 60.0)) * wipes * hqLit, 1.0);
          #include <colorspace_fragment>
        }`,
    }), 2);

    // ---- THE BLOOM round the sun, when it can be seen from where one looks
    add('hq bloom', new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      uniforms: { ...shared }, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
      vertexShader: `varying vec2 vAt; varying float vMuch; ${HQ_WINDOW_GLSL}
        void main() {
          vAt = position.xy;
          // (is the sun behind glass from here? asked at five spots round it, so it comes and goes softly)
          vec3 side = normalize(vec3(-${SUN_WAY}.z, 0.0, ${SUN_WAY}.x));
          float seen = hqWindow(cameraPosition, ${SUN_WAY}, 0.02) * 2.0;
          for (int k = 0; k < 4; k++) { float a = float(k) * 1.5708; seen += hqWindow(cameraPosition, normalize(${SUN_WAY} + side * cos(a) * 0.022 + vec3(0.0, sin(a) * 0.022, 0.0)), 0.02); }
          vMuch = cameraPosition.x > ${n(ROOM.east)} ? 0.0 : seen / 6.0;
          vec4 c = projectionMatrix * vec4(mat3(viewMatrix) * ${SUN_WAY}, 1.0);
          vec2 size = vec2(projectionMatrix[0][0], projectionMatrix[1][1]) * ${n(AIR.bloom)};
          gl_Position = vMuch < 0.01 || c.w <= 0.0 ? vec4(2.0, 2.0, 2.0, 1.0) : vec4(c.xy / c.w + position.xy * size, 0.0, 1.0);
        }`,
      fragmentShader: `varying vec2 vAt; varying float vMuch; uniform float hqLit;
        void main() {
          float r = length(vAt);
          float streak = exp(-abs(vAt.y) * 60.0) * exp(-abs(vAt.x) * 3.2);
          float light = 0.95 * exp(-r * r * 60.0) + 0.42 * exp(-r * 5.2) * smoothstep(1.0, 0.55, r) + 0.24 * streak * smoothstep(1.0, 0.7, r);
          gl_FragColor = vec4(vec3(1.0, 0.8, 0.52) * light * vMuch * hqLit, 1.0);
          #include <colorspace_fragment>
        }`,
    }), 9);

    // ---- THE BARS: in each bay three sheets along the sun's way, each as tall as its window is open
    const p: number[] = [], uv: number[] = [], idx: number[] = [], way: number[] = [];
    WINDOWS.heads.forEach((head, k) => {
      for (let s = 0; s < 3; s++) {
        const z = ROOM.south + WINDOWS.bay * (k + 0.2 + s * 0.3), first = p.length / 3;
        for (const [along, y] of [[0, WINDOWS.sill], [0, head], [1, WINDOWS.sill], [1, head]] as const) {
          const far = along * AIR.barLong;
          p.push(ROOM.east - far * SUN.x, y - far * SUN.y, z - far * SUN.z); uv.push(along, (y - WINDOWS.sill) / (head - WINDOWS.sill)); way.push(k * 3 + s);
        }
        idx.push(first, first + 1, first + 2, first + 1, first + 3, first + 2);
      }
    });
    const bars = new THREE.BufferGeometry();
    bars.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); bars.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); bars.setAttribute('which', new THREE.Float32BufferAttribute(way, 1)); bars.setIndex(idx);
    // (a sheet's own facing: square to the sun's way and level)
    const facing = new THREE.Vector3(-SUN.z, 0, SUN.x).normalize();
    add('hq bars', bars, new THREE.ShaderMaterial({
      uniforms: { ...shared }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      vertexShader: 'attribute float which; varying vec2 vUv; varying vec3 vAt; varying float vWhich; void main() { vUv = uv; vWhich = which; vec4 w = modelMatrix * vec4(position, 1.0); vAt = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `varying vec2 vUv; varying vec3 vAt; varying float vWhich; uniform float hqTime; uniform float hqLit;
        void main() {
          vec3 look = vAt - cameraPosition; float far = length(look); look /= far;
          float side = abs(dot(look, vec3(${facing.x.toFixed(5)}, 0.0, ${facing.z.toFixed(5)})));
          float edge = smoothstep(0.0, 0.16, vUv.y) * smoothstep(1.0, 0.84, vUv.y);
          float along = pow(1.0 - vUv.x, 1.6) * smoothstep(0.0, 0.14, vUv.x);
          float smoke = 0.72 + 0.28 * sin(vUv.x * 11.0 - hqTime * 0.12 + vWhich * 1.7 + 1.8 * sin(vUv.y * 4.0 + hqTime * 0.09 + vWhich));
          float much = ${n(AIR.bars)} * edge * along * smoke * smoothstep(0.08, 0.45, side) * (1.0 - 0.6 * side) * smoothstep(0.35, 1.6, far) * smoothstep(0.0, 0.4, vAt.y);
          gl_FragColor = vec4(vec3(1.0, 0.82, 0.58) * much * hqLit, 1.0);
          #include <colorspace_fragment>
        }`,
    }), 3);

    // ---- THE DUST
    const random = seeded(9), at = new Float32Array(AIR.motes * 3), own = new Float32Array(AIR.motes);
    for (let k = 0; k < AIR.motes; k++) {
      at[k * 3] = ROOM.west + 2 + random() * (ROOM.east - ROOM.west - 2.2); at[k * 3 + 1] = 0.2 + random() * 2.7; at[k * 3 + 2] = ROOM.south + 0.2 + random() * (ROOM.north - ROOM.south - 0.4); own[k] = random();
    }
    const dust = new THREE.BufferGeometry();
    dust.setAttribute('position', new THREE.BufferAttribute(at, 3)); dust.setAttribute('own', new THREE.BufferAttribute(own, 1));
    const tall = { value: 430 };
    add('hq dust', dust, new THREE.ShaderMaterial({
      uniforms: { ...shared, tall }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute float own; varying float vMuch; uniform float hqTime; uniform float tall; ${HQ_WINDOW_GLSL}
        void main() {
          vec3 at = position + vec3(sin(hqTime * (0.05 + own * 0.06) + own * 40.0), 0.6 * sin(hqTime * (0.04 + own * 0.05) + own * 90.0), cos(hqTime * (0.045 + own * 0.05) + own * 70.0)) * 0.35;
          vec3 look = at - cameraPosition; float far = length(look);
          // (seen only in the sun, and best looking toward it)
          float ahead = max(dot(look / far, ${SUN_WAY}), 0.0);
          vMuch = hqWindow(at, ${SUN_WAY}, 0.012) * (0.2 + 1.1 * ahead * ahead * ahead) * smoothstep(0.35, 0.9, far) * (0.55 + 0.45 * sin(hqTime * (0.6 + own) + own * 50.0));
          vec4 v = viewMatrix * vec4(at, 1.0);
          gl_Position = projectionMatrix * v;
          gl_PointSize = clamp(${n(AIR.moteSize)} * (0.6 + own) * projectionMatrix[1][1] * tall / -v.z, 1.0, tall * 0.02);
        }`,
      fragmentShader: `varying float vMuch; uniform float hqLit;
        void main() { float r = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(vec3(1.0, 0.86, 0.62) * (1.0 - smoothstep(0.1, 1.0, r)) * vMuch * 0.8 * hqLit, 1.0);
          #include <colorspace_fragment>
        }`,
    }), 4, 'points');
    // (a mote's size is in the picture's own pixels: a sharper screen has more of them)
    const size = new THREE.Vector2();
    this.group.children[this.group.children.length - 1].onBeforeRender = (renderer) => { tall.value = renderer.getDrawingBufferSize(size).y; };
  }

  dispose(): void { this.group.removeFromParent(); for (const o of this.own) o.dispose(); }
}

/** WHAT GIVES ITS OWN LIGHT: screens, lamps, strips. `blink` 0..1: the coffee machine's little light (the parts marked metal). */
export function glowMaterial(sheet: THREE.Texture, blink: { value: number }): THREE.MeshBasicMaterial {
  const m = new THREE.MeshBasicMaterial({ map: sheet, vertexColors: true, fog: false });
  m.onBeforeCompile = (shader) => {
    shader.uniforms.hqBlink = blink;
    shader.vertexShader = `attribute vec3 hqKind; varying float vBlink;\n${shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vBlink = hqKind.y;')}`;
    shader.fragmentShader = `varying float vBlink; uniform float hqBlink;\n${shader.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= mix(1.0, 0.12 + 1.1 * hqBlink, vBlink);')}`;
  };
  m.customProgramCacheKey = () => 'hq glow';
  return m;
}

/** THE STEAM off a hot cup: two wisps in one small card that always faces the eye. Child of the cup, over its rim. */
export class Steam {
  readonly mesh: THREE.Mesh;
  private readonly material: THREE.ShaderMaterial;
  /** 0 none .. 1 just poured */
  heat = 1;
  constructor(time: { value: number }) {
    this.material = new THREE.ShaderMaterial({
      uniforms: { hqTime: time, heat: { value: 1 } }, transparent: true, depthWrite: false,
      vertexShader: `varying vec2 vUv; void main() { vUv = uv; vec4 v = viewMatrix * (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)); vec3 up = mat3(viewMatrix) * vec3(0.0, 1.0, 0.0);
        v.xyz += vec3(1.0, 0.0, 0.0) * position.x * 0.13 + up * (position.y + 0.5) * 0.23; gl_Position = projectionMatrix * v; }`,
      fragmentShader: `varying vec2 vUv; uniform float hqTime; uniform float heat;
        float wisp(float shift, float speed, float at) {
          float y = vUv.y, x = vUv.x - 0.5 - at;
          x += (0.05 + 0.2 * y) * sin(y * 6.5 - hqTime * speed + shift) * (0.35 + 0.65 * y) + 0.05 * sin(y * 15.0 - hqTime * speed * 1.7 + shift * 2.0) * y;
          float wide = 0.035 + 0.12 * y;
          return exp(-x * x / (wide * wide)) * (0.6 + 0.4 * sin(y * 10.0 - hqTime * speed * 1.4 + shift));
        }
        void main() {
          float fade = smoothstep(0.0, 0.12, vUv.y) * pow(1.0 - vUv.y, 1.4);
          float a = (wisp(0.0, 1.5, -0.07) + wisp(2.6, 1.15, 0.08)) * fade * 0.42 * heat;
          gl_FragColor = vec4(1.0, 0.965, 0.9, a);
          #include <colorspace_fragment>
        }`,
    });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.material);
    this.mesh.name = 'hq steam'; this.mesh.renderOrder = 6; this.mesh.frustumCulled = false;
  }
  update(): void { this.material.uniforms.heat.value = this.heat; this.mesh.visible = this.heat > 0.02; }
  dispose(): void { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.material.dispose(); }
}
