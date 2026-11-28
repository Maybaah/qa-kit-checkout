/* The backdrop behind the glass: black and white silk, drawn by one fragment
   shader on a fixed canvas. The plane is pushed through a few rounds of
   sine warping, so straight bands curl into the folds of a ribbon, and each
   band's centre line glows softly, like smoke. Rendered below full resolution
   and capped at 30 fps, because every glass pane above it re-filters whatever
   this draws. */
(function () {
  var still = matchMedia("(prefers-reduced-motion: reduce)").matches;

  var canvas = document.createElement("canvas");
  canvas.className = "glass-bg";
  canvas.setAttribute("aria-hidden", "true");
  var gl = canvas.getContext("webgl", { antialias: false, alpha: false, preserveDrawingBuffer: false });
  if (!gl) return;

  var VERT = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";
  var FRAG = [
    "precision highp float;",
    "uniform vec2 res;uniform float t;uniform vec3 tint;uniform float light;",

    "vec2 flow(vec2 q){",
    "  float s=t*0.06;",
    "  for(int i=1;i<11;i++){",
    "    float k=float(i);",
    "    q.x+=0.80/k*sin(k*q.y*0.9+s+0.83*k);",
    "    q.y+=0.65/k*cos(k*q.x*0.8-s*1.3+1.71*k);",
    "  }",
    "  return q;",
    "}",

    "void main(){",
    "  vec2 uv=gl_FragCoord.xy/res;",
    "  vec2 p=(gl_FragCoord.xy-0.5*res)/res.y*1.6;",
    "  vec2 q=flow(p);",
    "  float band=sin(q.x*2.0+q.y*1.0);",
    "  float ribbon=pow(0.5+0.5*band,4.);",
    "  float grain=0.55+0.45*sin(q.x*11.+q.y*5.5);",
    "  float edge=abs(band);",
    "  float core=0.05/(edge+0.05);",
    "  float halo=0.12/(edge+0.12);",
    "  float lit=0.35+0.65*smoothstep(-0.7,1.,sin(q.y*0.8-q.x*0.35+t*0.03));",
    "  float v=ribbon*grain*0.15+ribbon*ribbon*0.234+core*0.25+halo*0.05;",
    "  float vig=smoothstep(1.25,0.25,length(uv-vec2(0.5,0.45))*1.35);",
    "  vec3 dark=(vec3(0.010)+lit*v*0.6*tint)*(0.35+0.65*vig);",
    "  vec3 ink=vec3(0.30,0.28,0.25);",
    "  vec3 pale=mix(vec3(0.935,0.925,0.905),ink,clamp(lit*v*0.75,0.,1.))*(0.92+0.08*vig);",
    "  vec3 col=mix(dark,pale,light);",
    "  float g=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);",
    "  col+=(g-0.5)*0.016;",
    "  gl_FragColor=vec4(col,1.);",
    "}",
  ].join("\n");

  function compile(type, src) {
    var s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null;
  }
  var vs = compile(gl.VERTEX_SHADER, VERT);
  var fs = compile(gl.FRAGMENT_SHADER, FRAG);
  if (!vs || !fs) return;
  var prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
  gl.useProgram(prog);

  var buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  var loc = gl.getAttribLocation(prog, "p");
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

  var uRes = gl.getUniformLocation(prog, "res");
  var uT = gl.getUniformLocation(prog, "t");
  var uTint = gl.getUniformLocation(prog, "tint");
  var uLight = gl.getUniformLocation(prog, "light");

  /* The theme's colour for the silk lives in glass.css as --silk and
     --silk-light, and arcade.js stamps data-theme after this has started, so
     the colour is read again whenever that attribute moves. */
  function readTheme() {
    var cs = getComputedStyle(document.documentElement);
    var rgb = (cs.getPropertyValue("--silk").trim() || "1 1 1").split(/\s+/).map(Number);
    gl.uniform3f(uTint, rgb[0] || 0, rgb[1] || 0, rgb[2] || 0);
    gl.uniform1f(uLight, Number(cs.getPropertyValue("--silk-light").trim()) || 0);
  }
  readTheme();

  /* A phone, a four-core laptop or a data saver gets the silk at half size
     and twenty frames a second: it is a backdrop, and every pane above it
     re-filters it on each frame. */
  var nav = navigator;
  var low = matchMedia("(max-width: 640px)").matches ||
    (nav.hardwareConcurrency && nav.hardwareConcurrency <= 4) ||
    (nav.deviceMemory && nav.deviceMemory <= 4) ||
    (nav.connection && nav.connection.saveData);
  var SCALE = low ? 0.5 : 0.75;
  var FRAME_MS = low ? 50 : 33;
  function size() {
    var w = Math.max(1, Math.round(innerWidth * SCALE));
    var h = Math.max(1, Math.round(innerHeight * SCALE));
    if (canvas.width === w && canvas.height === h) return;
    canvas.width = w;
    canvas.height = h;
    gl.viewport(0, 0, w, h);
    gl.uniform2f(uRes, w, h);
  }

  var t0 = performance.now() - 40000;
  var last = 0;
  function draw(now) {
    size();
    gl.uniform1f(uT, (now - t0) / 1000);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function loop(now) {
    if (!document.hidden && now - last >= FRAME_MS) {
      last = now;
      draw(now);
    }
    requestAnimationFrame(loop);
  }

  function mount() {
    document.body.prepend(canvas);
    document.documentElement.classList.add("glass-live");
    readTheme();
    new MutationObserver(function () {
      readTheme();
      if (still) draw(performance.now());
    }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    if (still) {
      draw(performance.now());
      addEventListener("resize", function () { draw(performance.now()); });
    } else {
      requestAnimationFrame(loop);
    }
  }
  if (document.body) mount();
  else document.addEventListener("DOMContentLoaded", mount);
})();
