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

export function createSky(
  canvas: HTMLCanvasElement,
  initial: Palette,
  dark: boolean,
  reduced: MediaQueryList,
) {
  const context = canvas.getContext("webgl", { antialias: false })
  if (!context) return
  const gl = context
  const program = gl.createProgram()!
  for (const [type, source] of [
    [
      gl.VERTEX_SHADER,
      "attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}",
    ],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(type)!
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
    gl.deleteShader(shader)
  }
  gl.bindAttribLocation(program, 0, "a")
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program)
    return
  }
  gl.useProgram(program)
  const buffer = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 3, -1, -1, 3]),
    gl.STATIC_DRAW,
  )
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
  const u = Object.fromEntries(
    [..."RCGDZABE"].map((k) => [k, gl.getUniformLocation(program, k)]),
  )

  let key = initial,
    current = values(key, dark),
    duration = 850,
    from = current,
    target = current,
    start = 0
  let frame = 0,
    visible = false,
    shift = 0,
    renderedShift = 0,
    startShift = 0,
    ratio = 0
  function request() {
    if (!frame && visible && !document.hidden)
      frame = requestAnimationFrame(draw)
  }
  function draw(ms: number) {
    frame = 0
    const d = Math.min(devicePixelRatio, 2)
    const width = Math.round(canvas.clientWidth * d),
      height = Math.round(canvas.clientHeight * d)
    if (!width || !height) return
    if (canvas.width !== width || canvas.height !== height || ratio !== d) {
      canvas.width = width
      canvas.height = height
      ratio = d
      gl.viewport(0, 0, width, height)
    }
    const t = reduced.matches
      ? 1
      : Math.min(1, Math.max(0, (ms - start) / duration))
    const ease = 1 - (1 - t) ** 3
    current = target.map((v, i) => from[i] + (v - from[i]) * ease)
    // Keep the same grain coordinates while the color fields move between sections.
    renderedShift =
      from === target ? shift : startShift + (shift - startShift) * ease
    const narrow = matchMedia("(max-width:839px)").matches
    const y = narrow
      ? 0.5 -
        0.23 * Math.min(1, current[9] / 1.7) -
        renderedShift / canvas.clientHeight
      : 0.52
    gl.uniform2f(u.R, width, height)
    gl.uniform2f(u.C, narrow ? 0.55 : 0.74, y)
    gl.uniform1f(u.G, dark ? 0.05 : 0.1)
    gl.uniform1f(u.D, d)
    gl.uniform1f(u.Z, current[9])
    gl.uniform3fv(u.A, current.slice(0, 3))
    gl.uniform3fv(u.B, current.slice(3, 6))
    gl.uniform3fv(u.E, current.slice(6, 9))
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    if (t < 1 && from !== target) request()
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
  const size = new ResizeObserver(request)
  size.observe(canvas)
  document.addEventListener("visibilitychange", visibility)
  return {
    sync(next: Palette, offset: number, nextDark: boolean) {
      if (key === next && shift === offset && dark === nextDark) return
      shift = offset
      if (next !== key || dark !== nextDark) {
        duration = dark !== nextDark ? 250 : 850
        dark = nextDark
        key = next
        startShift = renderedShift
        from = current
        target = values(key, dark)
        start = performance.now()
      }
      request()
    },
    dispose() {
      observer.disconnect()
      size.disconnect()
      document.removeEventListener("visibilitychange", visibility)
      cancelAnimationFrame(frame)
      gl.deleteBuffer(buffer)
      gl.deleteProgram(program)
    },
  }
}
