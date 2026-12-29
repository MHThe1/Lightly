import { toneLut } from '../model/curve';
import type { Geometry, Rect } from '../model/edit';
import { FULL } from '../model/edit';
import { MIXER, SCALARS, type ScalarKey, type Settings, type Wheel } from '../model/settings';
import { cropMatrix, cropSize, fitRect } from './geometry';
import { ADJUST, BLUR, VERTEX } from './shader';

export type Source = ImageBitmap | HTMLCanvasElement | OffscreenCanvas;
export class Unsupported extends Error {}
/** The stage colour, shown around a tilted photo while cropping. */
const BACKDROP = [0x11 / 255, 0x11 / 255, 0x12 / 255];
const AS_IS = new Set<ScalarKey>(['exposure', 'sharpenRadius', 'mono']);

interface Program { p: WebGLProgram; at: (name: string) => WebGLUniformLocation | null }
interface DrawOptions { whole?: boolean; tile?: Rect; size?: [number, number] }

export class Engine {
  readonly gl: WebGL2RenderingContext;
  w = 0; h = 0;
  /** Called when the graphics chip has reset and the picture needs drawing again. */
  onRestore: () => void = () => {};
  private adjust!: Program; private blur!: Program;
  private photo!: WebGLTexture; private soft!: WebGLTexture; private curve!: WebGLTexture;
  private target!: { tex: WebGLTexture; fb: WebGLFramebuffer; w: number; h: number };
  private region: Rect = FULL; private last?: { src: Source; wide: boolean; scale: number }; private scale = 1; private wide = false;

  constructor(readonly canvas: HTMLCanvasElement | OffscreenCanvas) {
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false }) as WebGL2RenderingContext | null;
    if (!gl) throw new Unsupported('WebGL 2 is not available');
    this.gl = gl; this.setup();
    canvas.addEventListener('webglcontextlost', this.lost);
    canvas.addEventListener('webglcontextrestored', this.restored);
  }
  private lost = (e: Event) => e.preventDefault();
  private restored = () => { this.setup(); if (this.last) this.setImage(this.last.src, this.last.wide, this.last.scale); this.onRestore(); };

  get maxTexture(): number { return this.gl.getParameter(this.gl.MAX_TEXTURE_SIZE); }
  get colorSpace(): PredefinedColorSpace { return this.wide ? 'display-p3' : 'srgb'; }

  private setup() {
    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.adjust = this.program(ADJUST); this.blur = this.program(BLUR);
    this.photo = this.texture(); this.soft = this.texture(); this.curve = this.texture();
    this.target = { tex: this.texture(), fb: gl.createFramebuffer()!, w: 0, h: 0 };
  }
  private program(fragment: string): Program {
    const gl = this.gl, p = gl.createProgram()!;
    for (const [type, text] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, fragment]] as const) {
      const s = gl.createShader(type)!; gl.shaderSource(s, text); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Unsupported(gl.getShaderInfoLog(s) ?? 'shader');
      gl.attachShader(p, s);
    }
    gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p);
    const found = new Map<string, WebGLUniformLocation | null>();
    return { p, at: (n) => { if (!found.has(n)) found.set(n, gl.getUniformLocation(p, n)); return found.get(n)!; } };
  }
  private texture(): WebGLTexture {
    const gl = this.gl, t = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, t);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
    return t;
  }
  private useColorSpace(wide: boolean) {
    this.wide = wide && 'drawingBufferColorSpace' in this.gl;
    if ('drawingBufferColorSpace' in this.gl) { this.gl.drawingBufferColorSpace = this.colorSpace; this.gl.unpackColorSpace = this.colorSpace; }
  }
  private upload(src: Source) {
    const gl = this.gl; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.photo);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src as TexImageSource);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  }

  /** `scale` is the size of `src` compared with the original, so that detail settings mean the same at any size. */
  setImage(src: Source, wide = false, scale = 1) {
    this.last = { src, wide, scale }; this.scale = scale; this.w = src.width; this.h = src.height; this.region = FULL;
    this.useColorSpace(wide); this.upload(src); this.makeBlur();
  }
  /** Swaps in one part of a bigger photo at full detail. The wide blur of the whole photo stays. */
  setPart(src: Source, region: Rect, fullW: number, fullH: number, scale = 1) { this.scale = scale; this.upload(src); this.region = region; this.w = fullW; this.h = fullH; }

  private makeBlur() {
    const gl = this.gl, k = 256 / Math.max(this.w, this.h), w = Math.max(1, Math.round(this.w * k)), h = Math.max(1, Math.round(this.h * k));
    const make = () => {
      const t = this.texture(), fb = gl.createFramebuffer()!;
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      return { t, fb };
    };
    gl.activeTexture(gl.TEXTURE0);
    const a = make(), b = make();
    gl.useProgram(this.blur.p); gl.viewport(0, 0, w, h); gl.uniform1i(this.blur.at('T'), 0); gl.uniform1f(this.blur.at('flip'), -1);
    for (const [from, to, dir] of [[this.photo, a, [1 / w, 0]], [a.t, b, [0, 1 / h]]] as const) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, to.fb); gl.bindTexture(gl.TEXTURE_2D, from);
      gl.uniform2f(this.blur.at('dir'), dir[0], dir[1]); gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    gl.deleteTexture(this.soft); gl.deleteTexture(a.t); gl.deleteFramebuffer(a.fb); gl.deleteFramebuffer(b.fb);
    this.soft = b.t; gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  /** Draws to the canvas. `whole` shows the entire photo, for cropping. */
  draw(s: Settings, g: Geometry, w: number, h: number, o: DrawOptions = {}) {
    this.gl.bindFramebuffer(this.gl.FRAMEBUFFER, null);
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
    this.run(s, g, w, h, 1, o);
  }
  pixels(s: Settings, g: Geometry, w: number, h: number, o: DrawOptions = {}): ImageData {
    const gl = this.gl, t = this.target;
    gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb);
    if (t.w !== w || t.h !== h) {
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t.tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.tex, 0); t.w = w; t.h = h;
    }
    this.run(s, g, w, h, -1, o);
    const data = new ImageData(w, h, { colorSpace: this.colorSpace });
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(data.data.buffer));
    return data;
  }
  private run(s: Settings, g: Geometry, w: number, h: number, flip: number, { whole = false, tile = FULL, size = [w, h] }: DrawOptions) {
    const gl = this.gl, { p, at } = this.adjust;
    gl.viewport(0, 0, w, h); gl.useProgram(p);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.curve);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, toneLut(s));
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.soft);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.photo);
    ['T', 'B', 'C'].forEach((n, i) => gl.uniform1i(at(n), i));
    gl.uniform1f(at('flip'), flip);
    gl.uniformMatrix3fv(at('M'), false, cropMatrix(g, this.w, this.h, whole));
    const rect = (n: string, r: Rect) => gl.uniform4f(at(n), r.x, r.y, r.w, r.h);
    rect('region', this.region); rect('tile', tile); rect('frame', whole ? fitRect(g, this.w, this.h) : FULL);
    gl.uniform2f(at('size'), size[0], size[1]);
    gl.uniform1f(at('detail'), this.scale);
    gl.uniform3f(at('backdrop'), BACKDROP[0], BACKDROP[1], BACKDROP[2]);
    gl.uniform1fv(at('u'), SCALARS.map((k) => (AS_IS.has(k) ? s[k] : s[k] / 100)));
    gl.uniform4fv(at('mixer'), MIXER.flatMap((_, i) => [s.hue[i], s.sat[i], s.lum[i], s.gray[i]].map((x) => x / 100)));
    for (const [n, wheel] of [['gS', s.grade.shadow], ['gM', s.grade.mid], ['gH', s.grade.high], ['gG', s.grade.global]] as const) { const t = tint(wheel); gl.uniform4f(at(n), t[0], t[1], t[2], wheel.l / 100); }
    gl.uniform2f(at('gBlend'), s.grade.blend / 100, s.grade.balance / 100);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  /** The edited picture at a size that fits in `longest`, for thumbnails and previews. */
  picture(s: Settings, g: Geometry, longest: number): ImageData {
    const [cw, ch] = cropSize(g, this.w, this.h), k = Math.min(1, longest / Math.max(cw, ch));
    return this.pixels(s, g, Math.max(1, Math.round(cw * k)), Math.max(1, Math.round(ch * k)));
  }

  /** False once the graphics chip has reset or run out of memory, when anything read back would be black. */
  healthy(): boolean { return !this.gl.isContextLost() && this.gl.getError() === this.gl.NO_ERROR; }

  dispose() {
    this.canvas.removeEventListener('webglcontextlost', this.lost); this.canvas.removeEventListener('webglcontextrestored', this.restored);
    this.gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
}

/** A wheel's hue and amount as a tint with no brightness of its own. */
function tint({ h, s }: Wheel): [number, number, number] {
  const c = [0, 4, 2].map((k) => Math.min(1, Math.max(0, Math.abs(((h / 60 + k) % 6) - 3) - 1)));
  const l = c[0] * 0.2126 + c[1] * 0.7152 + c[2] * 0.0722;
  return c.map((v) => ((v - l) * s) / 100) as [number, number, number];
}
