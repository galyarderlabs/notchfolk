(globalThis.TURBOPACK||(globalThis.TURBOPACK=[])).push(["object"==typeof document?document.currentScript:void 0,30940,e=>{"use strict";var t=e.i(87420);e.s(["$",0,function({size:e=16}){return(0,t.jsx)("svg",{width:e,height:e,viewBox:"0 0 16 16",fill:"currentColor","aria-hidden":!0,children:(0,t.jsx)("path",{d:"M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z"})})},"P",0,function({size:e=14,className:a}){return(0,t.jsxs)("svg",{width:e,height:e,viewBox:"0 0 24 24",fill:"currentColor",fillRule:"evenodd","aria-hidden":!0,className:a,children:[(0,t.jsx)("path",{d:"M12 1.6c-2.9 0-4.6 2.3-4.6 5.2 0 1.6-.6 2.8-1.6 4.4-1.3 2.1-2 4.2-1.6 6.2.4 1.9 1.9 2.9 3.8 2.9h8c1.9 0 3.4-1 3.8-2.9.4-2-.3-4.1-1.6-6.2-1-1.6-1.6-2.8-1.6-4.4 0-2.9-1.7-5.2-4.6-5.2zM12 10.6c-2 0-3.5 2.4-3.5 5 0 2 1.5 3.4 3.5 3.4s3.5-1.4 3.5-3.4c0-2.6-1.5-5-3.5-5zM10.3 5.1c-.7 0-1.2.7-1.2 1.6s.5 1.6 1.2 1.6 1.2-.7 1.2-1.6-.5-1.6-1.2-1.6zm3.4 0c-.7 0-1.2.7-1.2 1.6s.5 1.6 1.2 1.6 1.2-.7 1.2-1.6-.5-1.6-1.2-1.6zM10.5 6.4a.5.6 0 1 0 0 1.2.5.6 0 0 0 0-1.2zm3.2 0a.5.6 0 1 0 0 1.2.5.6 0 0 0 0-1.2zM12 8.6l-1.6 1 1.6 1.1 1.6-1.1z"}),(0,t.jsx)("path",{d:"M3.6 21.1c.9-1.5 3.9-1.6 5-.1.7 1-.4 2-2.5 2-1.9 0-3.1-.9-2.5-1.9zm16.8 0c-.9-1.5-3.9-1.6-5-.1-.7 1 .4 2 2.5 2 1.9 0 3.1-.9 2.5-1.9z"})]})}])},65255,e=>{"use strict";var t=e.i(87420),a=e.i(67356);e.s(["Reveal",0,function({children:e,delay:o=0,className:n=""}){let[i,s]=(0,a.F)();return(0,t.jsx)("div",{ref:i,className:`rise ${s?"in":""} ${n}`,style:{"--delay":`${o}ms`},children:e})}])},97904,e=>{"use strict";var t=e.i(87420),a=e.i(61893),o=e.i(11981);let n=`#version 300 es
in vec2 at;
void main() { gl_Position = vec4(at, 0., 1.); }`,i=`#version 300 es
precision highp float;
precision highp sampler2D;
out vec4 cell;
uniform vec2 uGrid;    // cells across and up
uniform float uTime;
uniform float uLine;   // where the waterline crosses the window: 0 at its foot, 1 at its top
uniform float uDepth;  // how deep the view is: 0 just under the surface, 1 on the sea bed
uniform float uDawn;   // 0 night, 1 sunrise
uniform float uDrift;  // how far the view above water is lifted, in windows
uniform float uWord;   // how tall the isle's letters are, in windows; 0 for no isle
uniform vec3 uMoon;    // the moon: its middle, and how far it reaches, in the same measure as above()
uniform float uCell;   // one cell, in the screen's own pixels
uniform vec4 uQuiet[QUIETS];   // where words are: left, foot, right, top, in the same, from the foot of the window
uniform float uFade;   // over what distance the picture calms down around them
uniform sampler2D uLetters;   // them: S, L and E, with room for the lighthouse before them

float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) {
  float v = 0., a = .5;
  for (int i = 0; i < 4; i++) { v += a * noise(p); p = p * 2.03 + 17.; a *= .5; }
  return v;
}
float band(float x, float w) { return smoothstep(w, 0., abs(x)); }

// ---- Above water. x runs from the middle of the window, y from its foot; one unit is the window's height.
const float HORIZON = .27;
float wide;      // half the window's width
vec2 moonAt;
float moonSize;

// The moon's face, as it looks from the ground: its seas (middle, half their width and height), and the craters that
// show from here (middle, reach, how bright). One unit is the moon's radius.
const vec4 SEAS[12] = vec4[12](
  vec4(-.66, .12, .19, .36), vec4(-.31, .50, .28, .25), vec4(.27, .46, .185, .17), vec4(.46, .15, .23, .18),
  vec4(.80, .32, .075, .12), vec4(.74, -.08, .11, .18), vec4(.54, -.29, .09, .095), vec4(-.24, -.33, .18, .15),
  vec4(-.62, -.40, .11, .11), vec4(-.42, -.12, .20, .11), vec4(.13, .22, .12, .08), vec4(-.04, .83, .30, .035));
const vec4 CRATERS[7] = vec4[7](
  vec4(-.10, -.66, .085, 1.), vec4(-.32, .16, .065, .9), vec4(-.60, .14, .036, .7), vec4(-.66, .42, .034, .8),
  vec4(.13, -.52, .075, .35), vec4(.36, -.62, .085, .35), vec4(.06, -.24, .070, .35));
float moon(vec2 m) {
  float ball = sqrt(max(0., 1. - dot(m, m)));
  vec2 rough = vec2(noise(m * 7. + 3.), noise(m * 7. + 31.)) - .5 + .5 * (vec2(noise(m * 17.), noise(m * 17. + 9.)) - .5);
  float seas = 0.;
  for (int i = 0; i < 12; i++) {
    vec4 s = SEAS[i];
    seas = max(seas, smoothstep(1.12, .80, length((m + rough * .10 - s.xy) / s.zw)));
  }
  float v = .82 + .16 * (noise(m * 5. + 7.) - .5) - seas * (.40 + .18 * (noise(m * 4.) - .5));
  for (int i = 0; i < 7; i++) {
    vec4 k = CRATERS[i];
    float d = length(m - k.xy) / k.z;
    v += k.w * (.26 * smoothstep(.55, 0., abs(d - 1.)) - .30 * smoothstep(.75, .35, d));
    v += k.w * step(.6, k.w) * .16 * exp(-max(d - 1., 0.) * .75);
  }
  // Tycho's rays, right across the southern half.
  vec2 from = m - CRATERS[0].xy;
  float far = length(from), turn = atan(from.y, from.x);
  float rays = smoothstep(.55, 1., cos(turn * 7. + 1.2)) + smoothstep(.72, 1., cos(turn * 4. - .6));
  v += min(rays, 1.) * .30 * smoothstep(.07, .13, far) * smoothstep(1.25, .10, far);
  // Lit from the upper left; the night side goes without a line.
  float sun = dot(vec3(m, ball), normalize(vec3(-.44, .32, .84)));
  return clamp(v, 0., 1.) * smoothstep(-.10, .40, sun);
}

// The isle is its own name: the notch capsule glowing over the letters, on a low bank with palms at its ends.
// All of it is measured in the letters' height, from the middle of their foot.
uniform float uLong;    // how long the letters are for their height
uniform float uShift;   // how far right of the middle the isle stands, in windows; the word stays centred
uniform float uNarrow;  // 1 on a narrow window: the heavier drawing of the word, a radial lamp glow
const float FOOT = .055;
vec2 tower() {
  // On a narrow window the lighthouse stands left of the centred word, whole, with clear water between
  // it and the first letter: at natural proportions the ink reaches about 2.17 letter-heights each way,
  // so the tower's middle sits half a letter-height clear of that, past its own half-width.
  return vec2(uNarrow > .5 ? -2.85 : .24 - .5 * uLong, FOOT);
}
float ground(float x) {
  float reach = .5 * uLong + .62;
  float bank = pow(max(0., 1. - pow(abs(x) / reach, 5.)), .8);
  return bank * (.085 + .045 * sin(x * 2.1 + .6) + .05 * (noise(vec2(x * 7., 3.)) - .4)) - .012;
}
float palm(vec2 p, vec2 foot, float tall, float lean, float seed) {
  float sway = .024 * sin(uTime * .8 + seed);
  vec2 q = p - foot;
  float up = clamp(q.y / tall, 0., 1.);
  float trunk = step(0., q.y) * step(q.y, tall) * step(abs(q.x - (lean + sway) * up * up), .016 - .006 * up);
  vec2 c = q - vec2(lean + sway, tall);
  float leaves = 0.;
  for (int i = 0; i < 8; i++) {
    float side = i < 4 ? 1. : -1.;
    float k = float(i < 4 ? i : i - 4);
    float reach = tall * (.62 - .07 * k);
    float t = c.x * side / reach;
    if (t < 0. || t > 1.) continue;
    float slope = 1.05 - .52 * k + .05 * sin(uTime * 1.1 + seed + k);
    float y = reach * (slope * t - (1.02 + .1 * k) * t * t);
    float comb = .55 + .45 * step(.35, fract(t * 9.));
    leaves = max(leaves, step(abs(c.y - y), (.024 * (1. - t) + .008) * comb));
  }
  return max(trunk, leaves);
}
// x: is the isle here, y: how light it is, z: is it set in type.
vec3 isle(vec2 p) {
  if (uWord == 0.) return vec3(0.);
  p = vec2(p.x - uShift, p.y - HORIZON) / uWord;
  float end = .5 * uLong;
  if (abs(p.x) > end + .9 || p.y > 1.5) return vec3(0.);
  float top = ground(p.x);
  if (p.y < top) {
    float edge = smoothstep(.05, 0., top - p.y);
    return vec3(1., .06 + .10 * fbm(p * vec2(8., 14.)) + .26 * edge + .3 * smoothstep(.035, 0., p.y) * step(.4, noise(vec2(p.x * 22., uTime * .4))), 0.);
  }
  // On a narrow window the palms stand clear of the word's ink (2.17 letter-heights each way) too,
  // near enough the screen's edges to show whole beside it.
  float palmEnd = uNarrow > .5 ? 2.90 : end;
  if (max(max(palm(p, vec2(palmEnd + .16, .05), .86, .16, 0.), palm(p, vec2(palmEnd + .30, .04), .56, .16, 2.)), palm(p, vec2(-palmEnd - .20, .05), .60, -.14, 4.)) > .5)
    return vec3(1., .05, 0.);
  // Not a lighthouse: the notch itself, a glowing capsule floating over the word's left end, with
  // two folk eyes lit inside it. It bobs a little, as the island does.
  vec2 t = p - tower() - vec2(0., 1.18 + .03 * sin(uTime * .9));
  vec2 cap = abs(t) - vec2(.34, .02);
  float capsule = length(max(cap, 0.)) + min(max(cap.x, cap.y), 0.) - .11;
  if (capsule < 0.) {
    float rim = smoothstep(-.045, -.01, capsule);
    float eyes = step(length(t - vec2(-.13, 0.)), .035) + step(length(t - vec2(.13, 0.)), .035);
    return vec3(1., max(.08 + .92 * rim, eyes), 0.);
  }
  vec2 l = vec2(p.x / uLong + .5, 1. - (p.y - FOOT));
  float ink = 0.;
  if (l.x > -.05 && l.x < 1.05 && l.y > -.05 && l.y < 1.05) {
    // The texture holds the wide drawing in its top half, the narrow heavier one underneath.
    l = vec2(l.x, (uNarrow > .5 ? .5 : 0.) + .5 * l.y);
    ink = texture(uLetters, clamp(l, 0., 1.)).r;
    if (uNarrow > .5) {
      // A touch of dilation on top of the heavier drawing, so the fill reads solid, not dotted and
      // sparse, but not so much that a letter's counters close up and it stops reading as itself.
      vec2 d = vec2(.0012, .0025);
      ink = max(ink, texture(uLetters, clamp(l + vec2(d.x, 0.), 0., 1.)).r);
      ink = max(ink, texture(uLetters, clamp(l - vec2(d.x, 0.), 0., 1.)).r);
      ink = max(ink, texture(uLetters, clamp(l + vec2(0., d.y), 0., 1.)).r);
      ink = max(ink, texture(uLetters, clamp(l - vec2(0., d.y), 0., 1.)).r);
      ink = max(ink, texture(uLetters, clamp(l + d, 0., 1.)).r);
      ink = max(ink, texture(uLetters, clamp(l - d, 0., 1.)).r);
      ink = max(ink, texture(uLetters, clamp(l + vec2(d.x, -d.y), 0., 1.)).r);
      ink = max(ink, texture(uLetters, clamp(l + vec2(-d.x, d.y), 0., 1.)).r);
    }
  }
  if (l.x > 0. && l.x < 1. && l.y > 0. && l.y < 1. && ink > .5) {
    // Light runs along them, as a swell would.
    float swell = sin(p.x * 1.7 - uTime * .9 + sin(p.y * 2. + uTime * .5) * .7);
    // On a narrow window the letters burn near full bright all the way across, so the whole word
    // reads clearly at phone size instead of fading into the sea.
    float light = uNarrow > .5 ? clamp(.97 + .03 * swell, .2, 1.)
      : clamp(.82 + .10 * p.y + .12 * swell, .2, 1.);
    return vec3(1., light, .8);
  }
  return vec3(0.);
}
// The lamp's light: two beams turning about the tower, and a flash as one passes the window.
float lamp(vec2 p) {
  if (uWord == 0.) return 0.;
  vec2 q = vec2(p.x - uShift, p.y - HORIZON) / uWord - tower() - vec2(0., 1.18);
  float turn = uTime * .55, across = cos(turn), towards = sin(turn);
  float along = q.x * sign(across);
  float r = length(q);
  float reach = 4. * abs(across) + .2;
  float open = .05 + (.045 + .16 * abs(towards)) * abs(q.x);
  float lit = 0.;
  for (int i = 0; i < 2; i++) {
    float s = i == 0 ? along : -along;
    float mine = i == 0 ? .5 + .5 * towards : .5 - .5 * towards;
    // Never exp() of the far side: with the beam end on it overflows, and infinity times nothing is a black patch of sky.
    lit += step(0., s) * smoothstep(open, open * .25, abs(q.y)) * exp(-max(s, 0.) / reach * 3.2) * mix(.5, 1., mine) * smoothstep(0., .25, abs(across));
  }
  float flash = pow(abs(towards), 10.);
  if (uNarrow > .5)
    // On a phone the turning beams read as one hard yellow line through the word; upstream's lamp
    // is a radial glow around the light, so there the glow is all there is.
    return exp(-r * 2.6) * 1.2 + exp(-r * 10.) * 1.1;
  return lit * .85 + exp(-r * 10.) * 1.1 + flash * exp(-r * 2.4) * .8;
}
vec4 above(vec2 p) {
  vec2 q = vec2(p.x, p.y - uDrift);
  float t = uTime;
  float horizon = HORIZON;
  vec4 c = vec4(0., 0., uDawn, 0.);
  if (q.y >= horizon) {
    float h = (q.y - horizon) / (1. - horizon);
    float night = mix(.30, .045, pow(clamp(h, 0., 1.), .55));
    float day = mix(.92, .20, pow(clamp(h, 0., 1.), .62));
    float v = mix(night, day, uDawn);
    // Long thin clouds, brightest near the moon.
    float cloud = fbm(vec2(q.x * 1.5 + t * .012, (q.y - horizon) * 7.5 - t * .004));
    cloud = smoothstep(.50, .82, cloud) * smoothstep(0., .12, h) * smoothstep(1.05, .45, h);
    float d = distance(q, moonAt);
    float near = exp(-d * 2.6);
    v += near * .34 * (1. - .35 * uDawn);
    v = mix(v, v + .10 + .34 * near, cloud * mix(.9, .5, uDawn));
    // Stars, each with its own slow flicker.
    vec2 s = floor(gl_FragCoord.xy - vec2(0., uDrift * uGrid.y));
    float star = hash(s * .731);
    float blink = .55 + .45 * sin(t * (.6 + 2. * hash(s + 9.)) + star * 400.);
    v += step(.9965, star) * blink * (.35 + .65 * hash(s + 3.)) * smoothstep(.10, .5, h) * (1. - cloud) * (1. - uDawn);
    if (d < moonSize) {
      float face = moon((q - moonAt) / moonSize);
      // Its night side is only sky.
      if (face > .07) { v = mix(face, 1., uDawn); c.a = .8 * (1. - uDawn); }
      else v = mix(v, 1., uDawn);
    }
    float beam = lamp(q) * (1. - uDawn);
    c.y = beam;
    v += beam * .34;
    vec3 land = isle(q);
    if (land.x > .5) {
      v = land.y * (1. - .28 * uDawn * step(.5, land.z)) + uDawn * .08 * step(land.z, .5);
      c.a = land.z;
      c.y = land.y > .95 && land.z < .5 ? 1. : 0.;
    }
    c.x = v;
    return c;
  }
  // The water, in perspective: rows close up towards the horizon.
  float d = (horizon - q.y);
  float near = smoothstep(0., .27, d);
  vec2 w = vec2(q.x * mix(38., 7., pow(near, .45)), -log(d + .010) * 15.);
  float swell = noise(vec2(w.x * .5 + t * .16, w.y * .55 + t * .42));
  float chop = noise(vec2(w.x * 1.7 - t * .26, w.y * 1.7 + t * 1.05));
  float wave = swell * .5 + chop * .5;
  float v = mix(.23, .055, near) + (wave - .5) * .20;
  v = mix(v, mix(.74, .24, near) + (wave - .5) * .42, uDawn);
  // Far below the horizon the water goes dark.
  v *= 1. - .72 * smoothstep(.16, .50, d);
  // The moon's road on the water: broken into sparkles, wider as it nears.
  float off = (q.x - moonAt.x) + (swell - .5) * (.05 + .30 * d);
  float road = band(off, .050 + .46 * d);
  v += road * smoothstep(.50, .74, wave + .20 * road) * max(0., 1.05 - 2.2 * d);
  v += road * .07;
  // The isle, upside down and shaken.
  vec2 r = vec2(q.x + (wave - .5) * .030, horizon + d * 1.12 + (chop - .5) * .012);
  vec3 image = isle(r);
  if (image.x > .5) v = mix(v, image.y * mix(.16, .62, image.z) * (1. - .5 * uDawn), .85 * smoothstep(1.3, .1, d / uWord));
  float shine = uWord == 0. ? 0. : band(q.x - uShift - tower().x * uWord + (wave - .5) * (.05 + .3 * d), .010 + .06 * d) * smoothstep(.35, .7, wave) * exp(-d * 5.);
  c.y = shine * (1. - uDawn) * .9;
  v += shine * .5 * (1. - uDawn);
  // Foam where the sea meets the shore.
  v += band(d - .004, .006) * smoothstep(.62, .5, abs(q.x - uShift) / uWord - .5 * uLong) * step(.35, chop) * .5;
  c.x = v;
  return c;
}

// ---- Below water.
float fish(vec2 p, float size, float beat) {
  p /= size;
  p.y += .10 * sin(p.x * 3. - beat) * smoothstep(.2, -1., p.x);
  float body = step(length(p * vec2(1., 2.5)), 1.);
  float tail = step(abs(p.y), (-p.x - .75) * .85) * step(-1.65, p.x) * step(p.x, -.75);
  return max(body, tail);
}
// x: is it here, y: how light, z: is it set in type; the threads under its bell are finer than a character.
vec3 jelly(vec2 p, float size, float seed) {
  float t = uTime * .9 + seed;
  float pulse = .5 + .5 * sin(t);
  p /= size;
  p.x += .10 * sin(p.y * 1.4 + t * .5) * smoothstep(0., -3., p.y);
  float w = 1. + .16 * pulse, h = .92 - .16 * pulse;
  vec2 q = p / vec2(w, h);
  float dome = step(length(q), 1.) * step(-.18 - .07 * cos(p.x * 14.), p.y);
  float light = .42 + .5 * smoothstep(.3, 1., length(q)) + .3 * band(q.x + .35, .22) * step(0., q.y);
  float frill = 0., arms = 0.;
  if (p.y < -.1 && p.y > -3.4) {
    float down = -p.y;
    float x = p.x / (w * (.86 - .10 * down));
    float strands = abs(fract(x * 3.5 + .22 * sin(down * 2.6 - t * 1.6)) - .5);
    frill = step(abs(x), 1.) * step(strands, .20 - .035 * down) * step(fract(down * .9 + x), .93);
    arms = step(abs(p.x - .16 * sin(down * 3. - t * 1.8)), .15 * (1. - down / 2.3)) * step(down, 2.2);
    frill = max(frill * (.62 - .14 * down), arms * .85);
  }
  return dome > .5 ? vec3(1., light, 1.) : vec3(step(.05, frill), frill, arms);
}
// A whale, nose to the right, one unit long; x: is it here, y: how light.
vec2 whale(vec2 p, float beat) {
  float s = p.x + .5;                              // 0 at the tail, 1 at the nose
  p.y -= (.045 * sin(beat - s * 3.2)) * (1. - smoothstep(0., .75, s));
  if (s > 0. && s < 1.) {
    float girth = .118 * pow(sin(3.1416 * pow(s, 1.75)), .62) + .010 * (1. - s);
    float top = girth * .82 + .012 * band(s - .36, .05), foot = -girth * (1.02 + .10 * smoothstep(.6, .9, s));
    if (p.y < top && p.y > foot) {
      float mouth = -.022 + .050 * pow(max(0., .97 - s), .5) * step(s, .97) - .05 * smoothstep(.90, .72, s);
      mouth = mix(foot, mouth, smoothstep(.16, .52, s));
      float belly = step(p.y, mouth) * step(s, .97);
      // Lit from above, and pale underneath, with a few long pleats that close towards the tail.
      float light = .42 + .34 * smoothstep(top - .075, top, p.y);
      if (belly > .5) light = .92 - .30 * smoothstep(-.2, .5, sin(15. * (p.y - foot) / (mouth - foot))) * smoothstep(.40, .55, s);
      light -= .26 * step(.72, s) * band(p.y - mouth, .008);
      light += .6 * step(length(p - vec2(.31, mouth + .020)), .008);
      return vec2(1., clamp(light, .08, 1.));
    }
  }
  // Its flipper, long and swept back.
  vec2 a = p - vec2(.17, -.075);
  float lift = 2.55 + .22 * sin(beat * .8);
  a = vec2(a.x * cos(lift) + a.y * -sin(lift), a.x * sin(lift) + a.y * cos(lift));
  if (a.x > 0. && a.x < .27 && abs(a.y + .10 * a.x * (a.x - .27) * 4.) < .026 * sqrt(1. - a.x / .27)) return vec2(1., .62);
  // Its flukes.
  vec2 f = p - vec2(-.495, 0.);
  float span = abs(f.y);
  if (span < .125 && f.x > -.020 - .62 * span + 2.2 * span * span && f.x < .030 - .42 * span - .55 * span * span) return vec2(1., .66);
  return vec2(0.);
}
vec4 below(vec2 p, float line) {
  float t = uTime;
  float under = line - p.y;                       // how far below the waterline, in windows
  float deep = uDepth * 2.4 + max(under, 0.) * .55;
  float light = exp(-deep * 1.15);
  float v = .035 + .44 * light;
  vec4 c = vec4(0.);
  // Shafts of light leaning in from the surface, slowly opening and closing.
  float x = (p.x + .35) / (1.5 + under * .5) + .22 * p.y;
  float shafts = noise(vec2(x * 11. + t * .05, t * .07)) * .6 + noise(vec2(x * 29. - t * .08, t * .11 + 5.)) * .4;
  v += smoothstep(.44, .84, shafts) * .40 * exp(-deep * .95);
  // The net of light just under the surface.
  float net = noise(vec2(p.x * 11. + t * .3, under * 26. - t * .5)) - noise(vec2(p.x * 13. - t * .35, under * 22. + t * .4));
  v += band(net, .13) * .34 * exp(-under * 13. - uDepth * 14.);
  // Cloudiness, so the dark is never flat.
  v += (fbm(p * 1.9 + vec2(t * .015, -t * .02 - uDepth * 3.)) - .5) * .10;

  // A shoal, turning together.
  float shoal = smoothstep(0., .12, uDepth) * smoothstep(.46, .32, uDepth);
  if (shoal > 0.) {
    float head = mod(t * .045, 1.) * (2. * wide + 1.5) - wide - .75;
    for (int i = 0; i < 22; i++) {
      float n = float(i), a = hash(vec2(n, 1.)), b = hash(vec2(n, 2.));
      vec2 at = vec2(head - .75 * a + .05 * sin(t * .5 + n), .34 + .26 * (b - .5) + .05 * sin(head * 2.4 - a * 2.) + .012 * sin(t * 1.3 + n * 2.) + (1. - shoal) * sign(uDepth - .2) * .8);
      vec2 q = p - at;
      if (dot(q, q) > .0015) continue;
      float size = .012 + .012 * hash(vec2(n, 3.));
      if (fish(q, size, t * 7. + n * 3.) > .5) v = .40 + .22 * b + .34 * smoothstep(-.2, .35, q.y / size);
    }
  }
  // The whale, once in a while, right across the window.
  float passing = smoothstep(.24, .36, uDepth) * smoothstep(.78, .64, uDepth);
  if (passing > 0.) {
    float size = min(1., wide * 1.15);
    float at = mod(t * .020 + .30, 1.) * (2. * wide + size * 1.6) - wide - size * .8;
    vec2 body = whale((p - vec2(at, .54 + .03 * sin(t * .21) + (1. - passing) * sign(uDepth - .5) * 1.2)) / size, t * .85);
    if (body.x > .5) { v = body.y; c.a = 1.; }
  }
  // Jellyfish, lit from inside.
  float glow = smoothstep(.40, .55, uDepth) * smoothstep(1.02, .90, uDepth);
  if (glow > 0.) {
    for (int i = 0; i < 4; i++) {
      float n = float(i);
      float size = (.075 - .013 * n) * min(1., .55 + wide * .5);
      float side = mod(n, 2.) < .5 ? 1. : -1.;
      vec2 at = vec2(side * (wide * (.80 - .10 * n) ) + .03 * sin(t * .23 + n), fract(.62 + n * .37 + t * (.012 + .003 * n)) * 1.7 - .3 + (1. - glow) * 1.9);
      vec2 q = p - at;
      if (length(q) > size * 6.) continue;
      v += .22 * glow * exp(-length(q) / size * .75);
      vec3 j = jelly(q, size, n * 1.9);
      if (j.x > .5) { v = max(v, j.y); c.a = j.z; }
    }
  }
  // What drifts: specks nearer and farther, rising.
  for (int i = 0; i < 2; i++) {
    float n = float(i);
    vec2 g = vec2(p.x + .02 * sin(t * .3 + p.y * 5.), p.y - uDepth * (2.2 + 1.2 * n) - t * (.010 + .008 * n)) * (22. - 8. * n);
    vec2 id = floor(g);
    float r = hash(id + n * 31.);
    vec2 o = fract(g) - .5 - .35 * vec2(hash(id + 5.) - .5, hash(id + 8.) - .5);
    v += step(.80, r) * step(length(o), .045 + .035 * n) * (.22 + .5 * fract(r * 77.)) * (.6 + .4 * sin(t + r * 60.));
  }
  // The sea bed, and weed swaying on it.
  float bed = smoothstep(.74, 1., uDepth);
  if (bed > 0.) {
    float sink = (1. - bed) * .5;
    float floor_ = .085 + .040 * noise(vec2(p.x * 2.1, 7.)) + .012 * noise(vec2(p.x * 13., 2.)) - sink;
    for (int i = 0; i < 9; i++) {
      float n = float(i);
      float side = n < 5. ? 1. : -1.;
      float root = side * wide * (1.01 - .075 * mod(n, 5.) - .03 * hash(vec2(n, 9.)));
      float tall = .20 + .28 * hash(vec2(n, 4.)) - .03 * mod(n, 5.);
      float up = (p.y - floor_ + .02) / tall;
      if (up < 0. || up > 1.) continue;
      float bend = root + .045 * up * sin(t * .55 + n * 1.7 + up * 2.6);
      float leaf = .004 + .022 * abs(sin(up * 21. + n)) * (1. - up * .6);
      float s = sin(up * 21. + n) > 0. ? 1. : -1.;
      if (abs(p.x - bend) < .0035 || ((p.x - bend) * s > 0. && abs(p.x - bend) < leaf)) { v = (.34 + .42 * up) * bed + v * .2; c.a = 1.; }
    }
    if (p.y < floor_) { v = .06 + .30 * smoothstep(.05, 0., floor_ - p.y) + .06 * noise(p * vec2(60., 160.)); c.a = 0.; }
  }
  c.x = v;
  c.z = uDawn * .55 * light;
  return c;
}

void main() {
  vec2 p = gl_FragCoord.xy / uGrid.y;
  wide = .5 * uGrid.x / uGrid.y;
  p.x -= wide;
  // By night the moon is wherever the words leave it room; the sun comes up right behind the name.
  moonAt = mix(uMoon.xy, vec2(0., HORIZON + .13), uDawn);
  moonSize = mix(uMoon.z, min(.26, wide * .62), uDawn);
  float roll = .012 * sin(p.x * 7. + uTime * .9) + .007 * sin(p.x * 17. - uTime * 1.3) + .004 * sin(p.x * 41. + uTime * 2.1);
  float line = mix(-.04, 1.04, uLine) + roll;
  vec4 c = p.y > line ? above(p) : below(p, line);
  float skin = line - p.y;
  if (uLine > 0. && uLine < 1. && skin > -.004 && skin < .008) c = vec4(.95, 0., uDawn, 0.);
  // Each stretch of words sits in a soft round shade; where two meet they flow together.
  float clear = 1.;
  for (int i = 0; i < QUIETS; i++) {
    vec4 r = uQuiet[i];
    if (r.z <= r.x) break;
    vec2 middle = (r.xy + r.zw) * .5, half_ = (r.zw - r.xy) * .5;
    vec2 far = max(abs(gl_FragCoord.xy * uCell - middle) - half_ * .72, 0.) / (half_ * .28 + uFade);
    clear *= smoothstep(0., 1., length(far));
  }
  // How it is drawn (0 dots, 1 type, 2 type that gives way to words), and in the same byte how clear of them it is.
  float kind = step(.5, c.a) + step(.9, c.a);
  cell = vec4(clamp(c.xyz, 0., 1.), (kind * 85. + floor(clear * 84. + .5)) / 255.);
}`,s=`#version 300 es
precision highp float;
precision highp sampler2D;
out vec4 color;
uniform sampler2D uCells;
uniform sampler2D uType;   // the characters side by side, light to heavy
uniform vec2 uGrid;
uniform float uCell;       // one cell, in the screen's own pixels
uniform vec2 uBox;         // one character, in the same
uniform float uCalm;       // how far the picture calms down behind words
uniform float uLight;      // the whole picture's, as it arrives
uniform vec3 uNight[TONES];
uniform vec3 uDawn[TONES];
uniform vec3 uLamp;

const int BAYER[16] = int[16](0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5);
const float LAST = float(TONES - 1);

vec3 tone(float v, float dawn) {
  int i = int(clamp(v, 0., LAST));
  return mix(uNight[i], uDawn[i], dawn);
}
vec4 cellAt(vec2 pixel) { return texelFetch(uCells, ivec2(clamp(floor(pixel / uCell), vec2(0.), uGrid - 1.)), 0); }
void main() {
  vec2 pixel = gl_FragCoord.xy;
  vec2 at = floor(pixel / uCell);
  vec4 c = cellAt(pixel);
  float threshold = (float(BAYER[(int(at.y) & 3) * 4 + (int(at.x) & 3)]) + .5) / 16.;
  int how = int(c.a * 255. + .5);
  float clear = float(how % 85) / 84.;
  float calm = (1. - uCalm * (1. - clear)) * uLight;
  // Set in type: the shape keeps its own edge, cell by cell, and its light shows in the paper as well as in the
  // characters, so it reads as a picture first. Which character it is never changes with what is in front of it.
  if (how >= 85) {
    bool gives = how >= 170;
    vec2 box = floor(pixel / uBox);
    vec4 m = cellAt((box + .5) * uBox);
    float v = m.a * 255. > 84.5 ? m.x : c.x;
    float face = floor(clamp(v * 1.02, 0., .999) * float(FACES));
    vec2 in_ = (pixel - box * uBox) / uBox;
    float ink = texture(uType, vec2((face + in_.x) / float(FACES), 1. - in_.y)).r;
    float shade = mix(gives ? .35 : .85, 1., clear) * uLight;
    float under = gives ? 4. * v * v : 2. + 3.4 * v * v;
    vec3 paper = tone(floor(under * shade + threshold), c.z);
    vec3 type = mix(tone(ceil(1.2 * clear + v * shade * (LAST - 1.2)), c.z), uLamp, smoothstep(.3, .6, c.y));
    color = vec4(mix(paper, type, ink), 1.);
    return;
  }
  color = vec4(c.y * calm > threshold * .9 + .08 ? uLamp : tone(floor(c.x * calm * LAST + threshold), c.z), 1.);
}`,r={cell:3,box:[6,10]},l={cell:2,box:[5,8]},c=[32,66,1/0],h=[0,30,46],f=e=>Math.max(0,Math.min(1,e)),u=e=>e*e*(3-2*e),d=e=>[1,3,5].map(t=>parseInt(e.slice(t,t+2),16)/255);function m(e,t){let a=e.createProgram();for(let[o,i]of[[e.VERTEX_SHADER,n],[e.FRAGMENT_SHADER,t]]){let t=e.createShader(o);e.shaderSource(t,i),e.compileShader(t),e.attachShader(a,t)}e.bindAttribLocation(a,0,"at"),e.linkProgram(a);let o=new Map;return{handle:a,use:()=>e.useProgram(a),at:t=>(o.has(t)||o.set(t,e.getUniformLocation(a,t)),o.get(t))}}e.s(["Sea",0,function(){let e=(0,a.useRef)(null);return(0,a.useEffect)(()=>(function(e){let t,a,n=e.getContext("webgl2",{alpha:!1,antialias:!1,depth:!1,powerPreference:"low-power"});if(!n)return()=>{};let p=()=>(e.clientWidth,8.6),x=window.matchMedia("(prefers-reduced-motion: reduce)"),v=null,w=1,g=0,b=r.box,y=[1,1],k=1/0,T=1/0,E=[1/0,1],S=[],R=[0,0,0],A=[],N=-1,D=0,M=0,j=!0,z=-1,L=1.5,C=0,F=0,_=0,I=0,q=0,O=0,$=!1;function B(){var t,a;let i,s,c,h,f,u,d;w=(i=window.devicePixelRatio||1)>2?i/2:i,s=Math.round(e.clientWidth*w),c=Math.round(e.clientHeight*w),f=Math.max(2,Math.round((h=e.clientWidth<700?l:r).cell*w)),(s!==e.width||c!==e.height||f!==g)&&(e.width=s,e.height=c,g=f,b=h.box.map(e=>Math.round(e*w)),y=[Math.ceil(e.width/g),Math.ceil(e.height/g)],n.activeTexture(n.TEXTURE1),n.texImage2D(n.TEXTURE_2D,0,n.RGBA,n.RGBA,n.UNSIGNED_BYTE,(t=b[0],a=b[1],(u=document.createElement("canvas")).width=t*o.G.length,u.height=a,(d=u.getContext("2d")).fillRect(0,0,u.width,a),d.fillStyle="#fff",d.font=`600 ${.95*a}px ${getComputedStyle(document.documentElement).getPropertyValue("--mono")||"monospace"}`,d.textAlign="center",d.textBaseline="middle",[...o.G].forEach((e,o)=>d.fillText(e,(o+.5)*t,.54*a)),u)),n.activeTexture(n.TEXTURE0),n.texImage2D(n.TEXTURE_2D,0,n.RGBA8,y[0],y[1],0,n.RGBA,n.UNSIGNED_BYTE,null),n.bindFramebuffer(n.FRAMEBUFFER,v),n.framebufferTexture2D(n.FRAMEBUFFER,n.COLOR_ATTACHMENT0,n.TEXTURE_2D,n.getParameter(n.TEXTURE_BINDING_2D),0));let m=e=>e?e.getBoundingClientRect().top+window.scrollY:1/0;k=m(document.querySelector('[data-sea="under"]')),T=m(document.querySelector('[data-sea="out"]'));let x=document.querySelector('[data-sea="foot"]');E=[m(x),x?.clientHeight??1];let N=e.clientHeight,D=e.clientWidth/N,M=e.clientWidth<700?18/N:.055;S=[...document.querySelectorAll("[data-sky]")].map(t=>{let a=.73-(m(t)+t.clientHeight-m(t.closest("section")))/N-M,o=e.clientWidth<700?Math.min(.075,a/1.32,.54*D/(.505*p())):Math.min(.3,Math.max(a/1.32,D/(p()+.9)*.85),D/(p()+.9));return o*N<24?0:o}),R=e.clientWidth<700?[D/2-.062,.458,.046]:function(e,t){let a=document.querySelector("[data-sky]"),o=[...a?.children??document.querySelectorAll("[data-quiet]")].map(a=>{let o=a.getBoundingClientRect(),n=o.top+window.scrollY;return[o.left/e-t,1-(n+o.height)/e,o.right/e-t,1-n/e]}),n=S[0]??0,i=(p()/2+.05)*n,s=(2*t*e<700?12:22)/e,r=[...o,[0-i,.27,0+i,.27+1.08*n],[0-i,.27,0-i+.6*n,.27+1.35*n],[0+i,.27,0+i+.82*n,.27+1.2*n]],l=[0,0,0];for(let a=0;a<t;a+=.01)for(let o=.27;o<1;o+=.01){let n=Math.min(.19+s,t-a,1-72/e-o,o-1+.73+s);for(let[e,t,i,s]of r)n=Math.min(n,Math.hypot(Math.max(e-a,0,a-i),Math.max(t-o,0,o-s)));n+.02*(a+o)>l[2]+.02*(l[0]+l[1])&&(l=[a,o,n])}return[l[0],l[1],Math.max(0,l[2]-s)]}(N,D/2),A=[...document.querySelectorAll("[data-quiet]")].map(e=>{let t=e.getBoundingClientRect();return[t.left,t.top+window.scrollY,t.right,t.bottom+window.scrollY]}),P()}function U(o){let i,s,r,l,d,m,$,B,U,P,W;N=0;let H=Math.min(.1,(o-D)/1e3);if(D=o,!j&&C>=1&&o-M<c[F]-4){c[F]<1/0&&G();return}if(j&&C>=1&&((q=Math.max(0,q+(H>.026?1:-.25)))>6&&I<h.length-1&&(I++,q=0),o-M<h[I]))return void G();(_=Math.max(0,_+(H>.045?1:-.5)))>24&&F<c.length-1&&(F++,_=0);let X=Math.min(.1,(o-M)/1e3);M=o,x.matches||(L+=X),j=!1;let Y=z;i=e.clientHeight,r=f(((s=window.scrollY)+i-k)/i),d=r*(1-(l=f((s+i-T)/i))),z=z<0||x.matches?d:z+(d-z)*(1-Math.exp(-(14*X))),5e-4>Math.abs(d-z)&&(z=d),m=k<1/0?f((s-k)/Math.max(1,T-i-k)):0,O||=performance.now(),C<1&&(C=x.matches||s>i/4?1:f(.45+.55*(performance.now()-O)/600)),n.bindFramebuffer(n.FRAMEBUFFER,v),n.viewport(0,0,y[0],y[1]),t.use(),n.uniform2f(t.at("uGrid"),y[0],y[1]),n.uniform1f(t.at("uTime"),L),n.uniform1f(t.at("uLine"),z),n.uniform1f(t.at("uDepth"),u(m<.84?m/.84:1-(m-.84)/.16)),n.uniform1f(t.at("uDawn"),u(f((m-.84)/.16))),$=f((s+i-E[0])/E[1]),B=k<1/0?.16*f(s/k):f(s/i),U=(s+i-E[0])/i+.03-.27,n.uniform1f(t.at("uDrift"),l>0?Math.max(.42*$,U):B),n.uniform1f(t.at("uWord"),S[+(l>0)]??0),n.uniform1f(t.at("uLong"),p()),n.uniform1f(t.at("uShift"),(S[+(l>0)],0)),n.uniform1f(t.at("uNarrow"),+(e.clientWidth<700)),n.uniform3fv(t.at("uMoon"),R),P=A.filter(e=>e[3]-s>-130&&e[1]-s<i+130).slice(0,10),W=new Float32Array(40),P.forEach((e,t)=>W.set([e[0]*w,(i-e[3]+s)*w,e[2]*w,(i-e[1]+s)*w],4*t)),n.uniform4fv(t.at("uQuiet"),W),n.uniform1f(t.at("uCell"),g),n.uniform1f(t.at("uFade"),130*w),n.drawArrays(n.TRIANGLES,0,3),n.bindFramebuffer(n.FRAMEBUFFER,null),n.viewport(0,0,e.width,e.height),a.use(),n.uniform2f(a.at("uGrid"),y[0],y[1]),n.uniform1f(a.at("uCell"),g),n.uniform2f(a.at("uBox"),b[0],b[1]),n.uniform1f(a.at("uCalm"),.7),n.uniform1f(a.at("uLight"),C),n.drawArrays(n.TRIANGLES,0,3),e.style.visibility="visible",((j||=Math.abs(z-Y)>0)||!x.matches&&c[F]<1/0)&&G()}function G(){N||document.hidden||(D=performance.now(),N=requestAnimationFrame(U))}let P=()=>{j=!0,G()},W=e=>{e.preventDefault(),cancelAnimationFrame(N),N=-1},H=new ResizeObserver(B),X=()=>{var r;let l,c,h,f;return r=()=>{N=0,g=0,B(),H.observe(document.body),H.observe(e)},l=e=>e.replaceAll("QUIETS",String(10)).replaceAll("TONES",String(o.A.length)).replaceAll("FACES",String(o.G.length)),c=n.getExtension("KHR_parallel_shader_compile"),t=m(n,l(i)),a=m(n,l(s)),h=[t.handle,a.handle],void(f=()=>{!($||n.isContextLost())&&(c&&!h.every(e=>n.getProgramParameter(e,c.COMPLETION_STATUS_KHR))?requestAnimationFrame(f):h.every(e=>n.getProgramParameter(e,n.LINK_STATUS))&&(function(){let e,i,s;for(let e of(n.bindBuffer(n.ARRAY_BUFFER,n.createBuffer()),n.bufferData(n.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),n.STATIC_DRAW),n.enableVertexAttribArray(0),n.vertexAttribPointer(0,2,n.FLOAT,!1,0,0),[n.TEXTURE2,n.TEXTURE1,n.TEXTURE0]))for(let[t,a]of(n.activeTexture(e),n.bindTexture(n.TEXTURE_2D,n.createTexture()),[[n.TEXTURE_MIN_FILTER,n.NEAREST],[n.TEXTURE_MAG_FILTER,n.NEAREST],[n.TEXTURE_WRAP_S,n.CLAMP_TO_EDGE],[n.TEXTURE_WRAP_T,n.CLAMP_TO_EDGE]]))n.texParameteri(n.TEXTURE_2D,t,a);v=n.createFramebuffer(),n.activeTexture(n.TEXTURE2),n.texImage2D(n.TEXTURE_2D,0,n.RGBA,n.RGBA,n.UNSIGNED_BYTE,((e=document.createElement("canvas")).width=1720,e.height=400,(i=e.getContext("2d")).fillRect(0,0,e.width,e.height),i.fillStyle="#fff",s=getComputedStyle(document.documentElement).getPropertyValue("--mono")||"monospace",i.font=`700 164px ${s}`,i.textAlign="center",i.textBaseline="middle",i.fillText("NOTCHFOLK",e.width/2,108),i.save(),i.translate(e.width/2,308),i.font=`800 164px ${s}`,i.fillText("NOTCHFOLK",0,0),i.restore(),e)),n.activeTexture(n.TEXTURE0),t.use(),n.uniform1i(t.at("uLetters"),2),a.use(),n.uniform1i(a.at("uCells"),0),n.uniform1i(a.at("uType"),1),n.uniform3fv(a.at("uNight"),o.A.flatMap(d)),n.uniform3fv(a.at("uDawn"),o.L.flatMap(d)),n.uniform3fv(a.at("uLamp"),d(o.u))}(),r()))})()};return X(),document.fonts.ready.then(()=>{N>=0&&(g=0,B())}),window.addEventListener("scroll",P,{passive:!0}),document.addEventListener("visibilitychange",P),x.addEventListener("change",P),e.addEventListener("webglcontextlost",W),e.addEventListener("webglcontextrestored",X),()=>{$=!0,cancelAnimationFrame(N),H.disconnect(),window.removeEventListener("scroll",P),document.removeEventListener("visibilitychange",P),x.removeEventListener("change",P),e.removeEventListener("webglcontextlost",W),e.removeEventListener("webglcontextrestored",X)}})(e.current),[]),(0,t.jsx)("div",{"aria-hidden":!0,className:"sea",style:{background:"linear-gradient(#050a14, #0a1a2e 45%, #0f2a46 73%, #0a1829 73.2%, #04070d)"},children:(0,t.jsx)("canvas",{ref:e,style:{visibility:"hidden"}})})}],97904)},60921,e=>{"use strict";var t=e.i(87420),a=e.i(67356);function o({lead:e,dim:n,as:i="h2",className:s=""}){let[r,l]=(0,a.F)({margin:"0px 0px -8% 0px"}),c=0,h=e=>e.split(" ").flatMap((e,a)=>[a?" ":"",(0,t.jsx)("span",{className:"w",style:{"--i":c++},children:e},e+a)]);return(0,t.jsxs)(i,{ref:r,"data-quiet":!0,className:`display words mx-auto w-fit text-center ${l?"in":""} ${s}`,children:[h(e),n&&(0,t.jsxs)(t.Fragment,{children:[" ",(0,t.jsx)("span",{className:"text-tide",children:h(n)})]})]})}e.s(["Headline",0,o,"Opening",0,function({lead:e,dim:a,children:n}){return(0,t.jsxs)("div",{children:[(0,t.jsx)(o,{lead:e,dim:a,className:"max-w-[15em] text-[clamp(2.6rem,6.2vw,5.4rem)]"}),(0,t.jsx)("div",{"data-quiet":!0,className:"mx-auto mt-6 w-fit max-w-[34em] text-pretty text-center text-[17px] leading-[1.6] text-soft sm:text-[18px]",children:n})]})}])},16284,e=>{"use strict";var t=e.i(87420),a=e.i(61893),o=e.i(67436);function n({name:e,size:a=16,style:i,className:s,label:r}){if("notchfolk-claude"===e||"notchfolk-openai"===e||"notchfolk-agy"===e||"notchfolk-mistral"===e||"notchfolk-hermes"===e)return(0,t.jsx)("img",{src:(0,o.f)(`/icons/${e}.${"notchfolk-hermes"===e?"png":"svg"}`),width:a,height:a,alt:r??"",style:{display:"block",objectFit:"contain",...i},className:s});let l=`url(${(0,o.f)(`/icons/${e}.svg`)})`;return(0,t.jsx)("span",{...r?{role:"img","aria-label":r}:{"aria-hidden":!0},className:s,style:{display:"inline-block",flex:"none",width:a,height:a,backgroundColor:"currentColor",WebkitMaskImage:l,maskImage:l,WebkitMaskSize:"contain",maskSize:"contain",WebkitMaskRepeat:"no-repeat",maskRepeat:"no-repeat",WebkitMaskPosition:"center",maskPosition:"center",...i}})}let i=[.45,1,.7,.35],s=["Min","Sen","Sel","Rab","Kam","Jum","Sab"],r=["Jan","Feb","Mar","Apr","Mei","Jun","Jul","Agu","Sep","Okt","Nov","Des"],l=new Date(2026,9,23,9,41,0).getTime(),c=new Map,h=()=>l;e.s(["BUILD_TIME",0,l,"DAYS_ID",0,s,"Icon",0,n,"IconButton",0,function({icon:e,size:a=16,onClick:o,label:i,pad:s=6,round:r=!1,style:l,active:c}){return(0,t.jsx)("button",{type:"button","aria-label":i,title:i,onClick:e=>{e.stopPropagation(),o?.()},className:`notchfolk-btn ${r?"notchfolk-btn-round":""} ${c?"notchfolk-btn-on":""}`,style:{padding:s,...l},children:(0,t.jsx)(n,{name:e,size:a})})},"MusicBars",0,function({playing:e,height:o=14,color:n="#fff"}){let s=(0,a.useRef)([]);return(0,a.useEffect)(()=>{let t=[];return s.current.forEach((a,o)=>{if(!a)return;if(!e){a.style.transition="transform 200ms ease-out, opacity 200ms",a.style.transform=`scaleY(${i[o]})`,a.style.opacity=String(110/255);return}a.style.opacity="1";let n=()=>{let e=180+220*Math.random();a.style.transition=`transform ${e}ms cubic-bezier(0.37, 0, 0.63, 1)`,a.style.transform=`scaleY(${.25+.75*Math.random()})`,t[o]=setTimeout(n,e)};n()}),()=>t.forEach(clearTimeout)},[e]),(0,t.jsx)("span",{style:{display:"inline-flex",gap:2,height:o,alignItems:"center",flex:"none"},children:i.map((e,a)=>(0,t.jsx)("span",{ref:e=>{s.current[a]=e},style:{width:3,height:o,borderRadius:2,background:n,transform:`scaleY(${e})`,display:"block"}},a))})},"Ring",0,function({size:e,value:o,width:n=3,color:i="#fff",track:s=.18,children:r,sweep:l=!1}){let[c,h]=(0,a.useState)(l?0:o);(0,a.useEffect)(()=>{if(!l)return void h(o);let e=setTimeout(()=>h(o),350);return()=>clearTimeout(e)},[o,l]);let f=(e-n)/2,u=2*Math.PI*f;return(0,t.jsxs)("span",{style:{position:"relative",width:e,height:e,display:"inline-flex",alignItems:"center",justifyContent:"center",flex:"none"},children:[(0,t.jsxs)("svg",{width:e,height:e,style:{position:"absolute",inset:0,transform:"rotate(-90deg)"},children:[(0,t.jsx)("circle",{cx:e/2,cy:e/2,r:f,fill:"none",strokeWidth:n,strokeOpacity:s,style:{stroke:i}}),(0,t.jsx)("circle",{cx:e/2,cy:e/2,r:f,fill:"none",strokeWidth:n,strokeLinecap:"round",strokeDasharray:u,strokeDashoffset:u*(1-Math.max(0,Math.min(1,c))),opacity:+(c>0),style:{stroke:i,transition:l?"stroke-dashoffset 1000ms cubic-bezier(0.33, 1, 0.68, 1)":"stroke-dashoffset 300ms ease-out, stroke 200ms"}})]}),r]})},"Slider",0,function({value:e,onChange:o,label:n}){let i=(0,a.useRef)(null),[s,r]=(0,a.useState)(!1),l=e=>{let t=i.current.getBoundingClientRect();o(Math.max(0,Math.min(1,(e-t.left)/t.width)))},c=Math.round(100*e);return(0,t.jsxs)("div",{ref:i,role:"slider",tabIndex:0,"aria-label":n,"aria-valuemin":0,"aria-valuemax":100,"aria-valuenow":c,className:`notchfolk-slider ${s?"drag":""}`,onClick:e=>e.stopPropagation(),onKeyDown:t=>{let a={ArrowLeft:-.05,ArrowRight:.05}[t.key];a&&(t.preventDefault(),o(Math.max(0,Math.min(1,e+a))))},onPointerDown:e=>{e.currentTarget.setPointerCapture(e.pointerId),r(!0),l(e.clientX)},onPointerMove:e=>s&&l(e.clientX),onPointerUp:()=>r(!1),onPointerCancel:()=>r(!1),children:[(0,t.jsx)("span",{className:"notchfolk-slider-fill",style:{width:`${100*e}%`}}),(0,t.jsx)("span",{className:"notchfolk-slider-knob",style:{left:`${100*e}%`}})]})},"clock",0,e=>`${String(e.getHours()).padStart(2,"0")}:${String(e.getMinutes()).padStart(2,"0")}`,"dateID",0,e=>`${s[e.getDay()]} ${e.getDate()} ${r[e.getMonth()]}`,"fmt",0,e=>{let t=Math.max(0,Math.floor(e));return`${Math.floor(t/60)}:${String(t%60).padStart(2,"0")}`},"useNow",0,function(e=1e3){let t=function(e){let t=c.get(e);if(t)return t;let a={now:Date.now(),listeners:new Set,read:()=>a.now,subscribe:t=>{if(a.listeners.add(t),!a.timer){let t=()=>{a.now=Date.now(),a.listeners.forEach(e=>e())};a.timer=setInterval(t,e),setTimeout(t,0)}return()=>{a.listeners.delete(t),a.listeners.size||(clearInterval(a.timer),a.timer=void 0)}}};return c.set(e,a),a}(e);return(0,a.useSyncExternalStore)(t.subscribe,t.read,h)}])},1951,e=>{"use strict";var t=e.i(87420),a=e.i(61893),o=e.i(67436),n=e.i(3516);let i="notchfolk-stars",s=null;async function r(){try{let e=JSON.parse(sessionStorage.getItem(i)??"null");if(e&&Date.now()-e.at<36e5)return e.n}catch{}try{let e=await fetch("https://api.github.com/repos/galyarderlabs/notchfolk",{headers:{Accept:"application/vnd.github+json"}});if(!e.ok)return null;let t=(await e.json()).stargazers_count;if("number"!=typeof t)return null;try{sessionStorage.setItem(i,JSON.stringify({n:t,at:Date.now()}))}catch{}return t}catch{return null}}var l=e.i(16284),c=e.i(30940);let h=(0,o.f)("/"),f=[{key:"new",label:"Look",href:`${h}#new`},{key:"features",label:"Features",href:`${h}#features`},{key:"assistant",label:"Assistant",href:`${h}#assistant`},{key:"pages",label:"Pages",href:`${h}#pages`},{key:"install",label:"Install",href:`${h}#install`},{key:"changelog",label:"Changelog",href:n.l.changelog}];function u(){return(0,t.jsxs)("a",{href:`${h}#`,className:"flex items-center gap-2.5 text-[18px] font-semibold tracking-[-0.045em] text-foam",children:[(0,t.jsx)("img",{src:(0,o.f)("/logo.png"),width:28,height:28,alt:""}),"Notchfolk"]})}function d(){let e=function(){let[e,t]=(0,a.useState)(n.J);return(0,a.useEffect)(()=>{let e=!0;return(s??=r()).then(a=>e&&null!==a&&t(a)),()=>{e=!1}},[]),e}();return(0,t.jsxs)("a",{href:n.x,title:"Star Notchfolk on GitHub",className:"btn btn-light !gap-2.5 !px-3 !py-2 !text-[13px]","aria-label":`Star Notchfolk on GitHub, ${e} stars`,children:[(0,t.jsx)(c.$,{size:17}),(0,t.jsx)("span",{className:"max-[359px]:hidden",children:"Star"}),(0,t.jsx)("span",{"aria-hidden":!0,className:"min-w-[calc(4ch+10px)] border-l border-abyss/25 pl-2.5 text-center",children:e<1e3?String(e):`${(e/1e3).toFixed(+(e<1e4)).replace(/\.0$/,"")}k`})]})}function m({here:e}){let o=(0,a.useRef)(null),i=()=>o.current.close();return(0,a.useEffect)(()=>{let e=window.matchMedia("(min-width: 900px)");return e.addEventListener("change",i),()=>e.removeEventListener("change",i)},[]),(0,t.jsxs)(t.Fragment,{children:[(0,t.jsx)("button",{type:"button","aria-label":"Menu","aria-haspopup":"dialog",onClick:()=>o.current.showModal(),className:"btn btn-dark !h-[38px] !w-[42px] !p-0 min-[900px]:hidden",children:(0,t.jsx)(p,{})}),(0,t.jsx)("dialog",{ref:o,"aria-label":"Menu",className:"sheet",onClick:e=>e.target===e.currentTarget&&i(),children:(0,t.jsxs)("div",{className:"max-h-[calc(100dvh-26px)] overflow-y-auto",children:[(0,t.jsxs)("div",{className:"flex h-16 items-center justify-between px-[clamp(18px,4vw,40px)]",children:[(0,t.jsx)(u,{}),(0,t.jsxs)("div",{className:"flex items-center gap-2",children:[(0,t.jsx)(d,{}),(0,t.jsx)("button",{type:"button","aria-label":"Close",onClick:i,className:"btn btn-dark !h-[38px] !w-[42px] !p-0",children:(0,t.jsx)(l.Icon,{name:"notchfolk-close-symbolic",size:13})})]})]}),(0,t.jsx)("ul",{className:"grid px-[clamp(18px,4vw,40px)] pt-2 sm:grid-cols-2 sm:gap-x-10",children:f.map((a,o)=>(0,t.jsx)("li",{className:"border-t border-line",children:(0,t.jsxs)("a",{href:a.href,onClick:i,"aria-current":e===a.key?"true":void 0,className:"flex items-baseline gap-4 py-3.5 text-[24px] font-semibold tracking-[-0.035em] text-foam aria-[current]:text-lamp",children:[(0,t.jsxs)("span",{"aria-hidden":!0,className:"font-mono text-[12px] font-medium tracking-normal text-faint",children:["0",o+1]})," ",a.label]})},a.key))}),(0,t.jsxs)("div",{className:"flex flex-wrap gap-2 border-t border-line px-[clamp(18px,4vw,40px)] pt-5",children:[(0,t.jsx)("a",{href:`${h}#install`,onClick:i,className:"btn btn-light grow",children:"Get Notchfolk free"}),(0,t.jsxs)("a",{href:n.G,className:"btn btn-dark grow",children:[(0,t.jsx)(l.Icon,{name:"notchfolk-coffee-symbolic",size:15})," Buy me a coffee"]})]})]})})]})}function p(){return(0,t.jsx)("svg",{width:"18",height:"15",viewBox:"0 0 6 5",shapeRendering:"crispEdges",fill:"currentColor","aria-hidden":!0,children:(0,t.jsx)("path",{d:"M0 0h6v1H0zM0 2h6v1H0zM0 4h6v1H0z"})})}e.s(["Nav",0,function({here:e}){let o=function(){let[e,t]=(0,a.useState)(null);return(0,a.useEffect)(()=>{let e=new IntersectionObserver(e=>{for(let{isIntersecting:a,target:o}of e)t(e=>a?o.id:e===o.id?null:e)},{rootMargin:"-45% 0px -55% 0px"});for(let{key:t}of f){let a=document.getElementById(t);a&&e.observe(a)}return()=>e.disconnect()},[]),e}(),n=e??o,[i,s]=(0,a.useState)(null),r=(0,a.useRef)(null);return(0,a.useEffect)(()=>{let e=()=>{let e=r.current.children[f.findIndex(e=>e.key===n)];s(t=>e?e.offsetLeft+e.offsetWidth/2:t)};e();let t=new ResizeObserver(e);return t.observe(r.current),()=>t.disconnect()},[n]),(0,t.jsx)("header",{className:"bar",children:(0,t.jsxs)("div",{className:"wrap bar-row relative flex h-16 items-center justify-between",children:[(0,t.jsx)("span",{"aria-hidden":!0,className:"px bar-glass -z-10"}),(0,t.jsx)(u,{}),(0,t.jsxs)("nav",{"aria-label":"Notchfolk",className:"absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 max-[899px]:hidden",children:[(0,t.jsx)("ul",{ref:r,className:"relative flex",children:f.map(a=>(0,t.jsx)("li",{children:(0,t.jsx)("a",{href:a.href,"aria-current":n===a.key?e?"page":"true":void 0,className:"pick !px-3 !py-2 !text-foam",children:a.label})},a.key))}),(0,t.jsx)("span",{"aria-hidden":!0,className:"bar-mark",style:{"--x":`${i??0}px`,opacity:n&&null!==i?1:0}})]}),(0,t.jsxs)("div",{className:"flex items-center gap-2",children:[(0,t.jsx)(d,{}),(0,t.jsx)(m,{here:n})]})]})})}],1951)},67436,e=>{"use strict";e.i(59378),e.s(["f",0,function(e){return`/notchfolk${e}`}])},29918,(e,t,a)=>{t.exports={version:"1.13.0",date:"30 Dec 2026",tag:"v1.13.0",linux:{version:"1.13.0",date:"30 Dec 2026",tag:"v1.13.0",tarball:"https://github.com/galyarderlabs/notchfolk/releases/download/v1.13.0/notchfolk-1.13.0-x86_64-linux.tar.gz",deb:"https://github.com/galyarderlabs/notchfolk/releases/download/v1.13.0/notchfolk_1.13.0_amd64.deb",rpm:"https://github.com/galyarderlabs/notchfolk/releases/download/v1.13.0/notchfolk-1.13.0-1.x86_64.rpm"},stars:10}},11981,e=>{"use strict";e.s(["L",0,["#0b0a1a","#241a3a","#4b2752","#8a3a5c","#d05a55","#f28d5b","#fbc98a","#fff6e2"],"G",0," .,:;-~=+*o%#&@","u",0,"#ffc46b","A",0,["#04070d","#081423","#0d2540","#143c5f","#1f6088","#3f93b4","#8fcbd8","#f1fbf7"]])},3516,e=>{"use strict";e.i(59378);var t=e.i(29918);let a="https://github.com/galyarderlabs/notchfolk",o=t.default,n=o.stars,i={version:o.version,date:o.date,href:`${a}/releases/tag/${o.tag}`,download:`${a}/releases/tag/${o.tag}`,linux:o.linux,changelog:"/notchfolk/changelog/"};e.s(["Z",0,"curl -fsSL https://raw.githubusercontent.com/galyarderlabs/notchfolk/main/get.sh | bash","l",0,i,"x",0,a,"J",0,n,"G",0,"https://github.com/sponsors/galyarderlabs"])},67356,e=>{"use strict";var t=e.i(61893);e.s(["E",0,function(e=.25){let a=(0,t.useRef)(null),[o,n]=(0,t.useState)(!1);return(0,t.useEffect)(()=>{let t=new IntersectionObserver(([e])=>n(e.isIntersecting),{threshold:e});return t.observe(a.current),()=>t.disconnect()},[e]),[a,o]},"F",0,function({margin:e="0px 0px -12% 0px",threshold:a=0}={}){let o=(0,t.useRef)(null),[n,i]=(0,t.useState)(!1);return(0,t.useEffect)(()=>{let t=o.current;if(!t)return;if(t.getBoundingClientRect().top<window.innerHeight)return void i(!0);let n=new IntersectionObserver(([e])=>{(e.isIntersecting||e.boundingClientRect.top<0)&&(i(!0),n.disconnect())},{rootMargin:e,threshold:a});return n.observe(t),()=>n.disconnect()},[e,a]),[o,n]}])}]);