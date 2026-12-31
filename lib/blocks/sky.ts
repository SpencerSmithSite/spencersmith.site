import { night, dawn, type Palette } from "./dawn"

const fragment = `precision highp float;uniform vec2 R,C;uniform float G,D,Z;uniform vec3 A,B,E;
float h(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*43.7);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
float fb(vec2 p){return n(p)*.6+n(p*2.03+7.)*.28+n(p*4.1+3.)*.12;}
float bloom(vec2 u,vec2 c,float r,float a,float k){vec2 p=(u-c)*vec2(R.x/R.y,1.)/min(1.,R.x/R.y*1.15);p+=(vec2(fb(u*2.2+Z+k),fb(u*2.2+Z+9.+k))-.5)*.55;
 float s=sin(a),o=cos(a);p=mat2(o,-s,s,o)*p;p.y*=1.75;float w=step(1.05,R.x/R.y);return exp(-dot(p,p)/(r*r))*mix(1.,smoothstep(.2,.62,u.x),w);}
void main(){vec2 u=vec2(gl_FragCoord.x,R.y-gl_FragCoord.y)/R;vec3 c;
 float a=bloom(u,C+vec2(.1,-.12),.6,.7,0.),b=bloom(u,C+vec2(-.22,.32),.5,.4,4.);c=mix(A,B,smoothstep(.02,.95,a)*.95);c=mix(c,E,smoothstep(.02,.95,b)*.9);
 vec2 g=floor(gl_FragCoord.xy/max(1.,D*.75));float r=h(g+17.)+h(g*1.31+91.)-1.;c+=r*G*(.55+.45*(1.-dot(c,vec3(.33))));
 // Limit bright grain peaks on the amber bloom to preserve text contrast.
 if (G < .1 && A.r < .15) {
   vec3 linear = pow((max(c,vec3(0.))+.055)/1.055,vec3(2.4));
   float luminance = dot(linear,vec3(.2126,.7152,.0722));
   if(luminance>.156) c=(c+.055)*pow(.156/luminance,1./2.4)-.055;
 }
 gl_FragColor=vec4(c,1.);}`

// Narrow screens: the whole page's background in one picture, drawn once and scrolled by the browser.
// Each scene keeps the bloom it has on wide screens and blends into its neighbours. Grain is a tile on top.
const MAX = 10
const pageFragment = `precision highp float;uniform float W,H,V,P;uniform vec4 S[${MAX}];uniform vec3 A[${MAX}],B[${MAX}],E[${MAX}];uniform int N;
float h(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*43.7);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
float fb(vec2 p){return n(p)*.6+n(p*2.03+7.)*.28+n(p*4.1+3.)*.12;}
float bloom(vec2 u,vec2 c,float r,float a,float k,float z){float q=W/V;vec2 p=(u-c)*vec2(q,1.)/min(1.,q*1.15);p+=(vec2(fb(u*2.2+z+k),fb(u*2.2+z+9.+k))-.5)*.55;
 float s=sin(a),o=cos(a);p=mat2(o,-s,s,o)*p;p.y*=1.75;return exp(-dot(p,p)/(r*r));}
void main(){float y=(P-gl_FragCoord.y)/P*H,x=gl_FragCoord.x*H/P/W;vec3 o=vec3(0.);
 for(int i=0;i<${MAX};i++){if(i>=N)break;float t=S[i].x,z=S[i].y,e=V*.22;
  float w=(i==0?1.:smoothstep(t-e,t+e,y))*(i==N-1?1.:1.-smoothstep(S[i].z-e,S[i].z+e,y));if(w<=0.)continue;
  vec2 u=vec2(x,(y-t)/V),c=vec2(.55,.5-.23*min(1.,z/1.7));
  float a=bloom(u,c+vec2(.1,-.12),.6,.7,0.,z),b=bloom(u,c+vec2(-.22,.32),.5,.4,4.,z);
  // The page's top edge is plain ground, so it meets the status bar without a line.
  float g=i==0?smoothstep(0.,V*.16,y):1.;
  vec3 k=mix(A[i],B[i],smoothstep(.02,.95,a)*.95*g);k=mix(k,E[i],smoothstep(.02,.95,b)*.9*g);o+=k*w;}
 gl_FragColor=vec4(o,1.);}`

function values(key: Palette, dark: boolean) {
  return [
    ...(dark ? night : dawn)[key].flatMap((hex) =>
      [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255),
    ),
    Object.keys(dawn).indexOf(key) * 1.7,
  ]
}

// Supply both palettes during SSR so CSS can choose before the first draw.
export function fallback(key: Palette) {
  return {
    "--light-ground": dawn[key][0],
    "--light-first": dawn[key][1],
    "--light-second": dawn[key][2],
    "--dark-ground": night[key][0],
    "--dark-first": night[key][1],
    "--dark-second": night[key][2],
  }
}

export type Band = { palette: Palette; top: number }

function compile(gl: WebGLRenderingContext, source: string) {
  const program = gl.createProgram()!
  for (const [type, text] of [
    [
      gl.VERTEX_SHADER,
      "attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}",
    ],
    [gl.FRAGMENT_SHADER, source],
  ] as const) {
    const shader = gl.createShader(type)!
    gl.shaderSource(shader, text)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
    gl.deleteShader(shader)
  }
  gl.bindAttribLocation(program, 0, "a")
  gl.linkProgram(program)
  return gl.getProgramParameter(program, gl.LINK_STATUS) ? program : undefined
}

/** A repeating picture of the same still grain the wide shader draws. */
function grainTile(dark: boolean) {
  const size = 256
  const tile = document.createElement("canvas")
  tile.width = tile.height = size
  const context = tile.getContext("2d")!
  const image = context.createImageData(size, size)
  const strength = dark ? 0.047 : 0.06
  for (let i = 0; i < image.data.length; i += 4) {
    const r = Math.random() + Math.random() - 1
    const light = r > 0
    // Balanced so light and dark specks look equally strong on each mode's grounds.
    const alpha =
      Math.abs(r) * strength * (light ? (dark ? 1.25 : 5) : dark ? 3.2 : 1.15)
    image.data.fill(light ? 255 : 0, i, i + 3)
    image.data[i + 3] = Math.round(alpha * 255)
  }
  context.putImageData(image, 0, 0)
  return `url(${tile.toDataURL()})`
}

export function createSky(
  canvas: HTMLCanvasElement,
  initial: Palette,
  dark: boolean,
  reduced: MediaQueryList,
) {
  const context = canvas.getContext("webgl", { antialias: false })
  if (!context) return
  const gl = context
  const wide = compile(gl, fragment)
  const page = compile(gl, pageFragment)
  if (!wide || !page) return
  const buffer = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 3, -1, -1, 3]),
    gl.STATIC_DRAW,
  )
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
  const names = (program: WebGLProgram, list: string) =>
    Object.fromEntries(
      [...list].map((k) => [k, gl.getUniformLocation(program, k)]),
    )
  const u = names(wide, "RCGDZABE")
  const v = names(page, "WHVPSABEN")
  const limit = Math.min(4096, gl.getParameter(gl.MAX_TEXTURE_SIZE))
  const root = canvas.parentElement!
  const tiles: Partial<Record<"light" | "dark", string>> = {}

  let key = initial,
    current = values(key, dark),
    from = current,
    target = current,
    start = 0,
    duration = 850
  // 0 is light and 1 is dark. Only the page picture uses it.
  let shade = Number(dark),
    shadeFrom = shade
  let narrow = false,
    bands: Band[] = [],
    viewport = 1,
    width = 0,
    height = 0
  let frame = 0,
    visible = false

  function request() {
    if (!frame && visible && !document.hidden)
      frame = requestAnimationFrame(draw)
  }
  function fit(w: number, h: number) {
    if (canvas.width === w && canvas.height === h) return
    canvas.width = w
    canvas.height = h
  }
  function draw(ms: number) {
    frame = 0
    if (!width || !height) return
    const t = reduced.matches
      ? 1
      : Math.min(1, Math.max(0, (ms - start) / duration))
    const ease = 1 - (1 - t) ** 3
    if (narrow) drawPage(shadeFrom + (Number(dark) - shadeFrom) * ease)
    else {
      current = target.map((n, i) => from[i] + (n - from[i]) * ease)
      drawWide()
    }
    if (t < 1) request()
  }
  function drawWide() {
    const d = Math.min(devicePixelRatio, 2)
    fit(Math.round(width * d), Math.round(height * d))
    gl.viewport(0, 0, canvas.width, canvas.height)
    gl.useProgram(wide!)
    gl.uniform2f(u.R, canvas.width, canvas.height)
    gl.uniform2f(u.C, 0.74, 0.52)
    gl.uniform1f(u.G, dark ? 0.05 : 0.1)
    gl.uniform1f(u.D, d)
    gl.uniform1f(u.Z, current[9])
    gl.uniform3fv(u.A, current.slice(0, 3))
    gl.uniform3fv(u.B, current.slice(3, 6))
    gl.uniform3fv(u.E, current.slice(6, 9))
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }
  function drawPage(k: number) {
    shade = k
    // The blooms are soft, so a small picture stretched over the page looks the same.
    const scale = Math.min(0.5, limit / height)
    fit(Math.ceil(width * scale), Math.floor(height * scale))
    gl.viewport(0, 0, canvas.width, canvas.height)
    gl.useProgram(page!)
    const colors = bands.map(({ palette }) => {
      const a = values(palette, false),
        b = values(palette, true)
      return a.map((n, i) => n + (b[i] - n) * k)
    })
    const pick = (at: number) => {
      const out = new Float32Array(MAX * 3)
      colors.forEach((c, i) => out.set(c.slice(at, at + 3), i * 3))
      return out
    }
    const spans = new Float32Array(MAX * 4)
    bands.forEach((band, i) =>
      spans.set(
        [band.top, colors[i][9], bands[i + 1]?.top ?? height, 0],
        i * 4,
      ),
    )
    gl.uniform1f(v.W, width)
    gl.uniform1f(v.H, height)
    gl.uniform1f(v.V, viewport)
    gl.uniform1f(v.P, canvas.height)
    gl.uniform1i(v.N, bands.length)
    gl.uniform4fv(v.S, spans)
    gl.uniform3fv(v.A, pick(0))
    gl.uniform3fv(v.B, pick(3))
    gl.uniform3fv(v.E, pick(6))
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }
  function grain() {
    const mode = dark ? "dark" : "light"
    root.style.setProperty(
      "--grain",
      narrow ? (tiles[mode] ??= grainTile(dark)) : "none",
    )
  }
  function visibility() {
    if (document.hidden || !visible) {
      cancelAnimationFrame(frame)
      frame = 0
    } else request()
  }
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    visibility()
  })
  observer.observe(canvas)
  document.addEventListener("visibilitychange", visibility)
  return {
    /** Call when the page's layout changes, never while scrolling. */
    layout(isNarrow: boolean, list: Band[], viewHeight: number) {
      const w = root.clientWidth,
        h = root.clientHeight
      const same =
        w === width &&
        h === height &&
        isNarrow === narrow &&
        viewHeight === viewport &&
        list.length === bands.length &&
        list.every((b, i) => b.top === bands[i].top)
      if (same) return
      narrow = isNarrow
      bands = list.slice(0, MAX)
      viewport = viewHeight
      width = w
      height = h
      grain()
      if (visible) {
        cancelAnimationFrame(frame)
        draw(performance.now())
      }
    },
    show(next: Palette, nextDark: boolean) {
      if (key === next && dark === nextDark) return
      const switched = dark !== nextDark
      if (narrow && !switched) {
        key = next
        from = current = target = values(key, dark)
        return
      }
      duration = switched ? 250 : 850
      shadeFrom = shade
      dark = nextDark
      if (!narrow) shadeFrom = shade = Number(dark)
      key = next
      from = current
      target = values(key, dark)
      start = performance.now()
      if (switched) grain()
      request()
    },
    dispose() {
      observer.disconnect()
      document.removeEventListener("visibilitychange", visibility)
      cancelAnimationFrame(frame)
      gl.deleteBuffer(buffer)
      gl.deleteProgram(wide)
      gl.deleteProgram(page)
    },
  }
}
