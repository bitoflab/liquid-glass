// GLSL for the glass. One draw per glass element: a full-rect quad.
//
// Model (all lengths in CSS px unless the name says otherwise):
//   - The shape is a rounded rectangle (signed distance d, negative inside),
//     optionally with a tail (a popover arrow) merged in with a smooth union,
//     so the tail grows out of the body like liquid.
//   - Inside the rim band (width uBezel) the glass bends light: the sample
//     point moves inward along the surface normal. The push grows faster than
//     the distance to the edge, so content near the edge is compressed and,
//     at strong settings, mirrored, as on a thick convex rim.
//   - The body blurs the backdrop (mip level + a ring of taps), lifts its
//     saturation and brightness, and mixes in a tint.
//   - A group (glass that merges) draws up to 8 rounded boxes as one shape:
//     a smooth union, so boxes closer than uMerge / 2 melt together like liquid.
//   - A dim layer (a scrim between the page and a modal) darkens the backdrop
//     first, because the backdrop raster does not contain the scrim.
//   - Glass inside glass first applies the outer glass's look to the
//     backdrop (what the outer glass shows), then its own.
//   - Light: a thin specular line on the rim, strongest where the normal faces
//     the light or directly away from it, plus a broad soft glow along the rim.

export const VERTEX = /* glsl */ `#version 300 es
in vec2 aPos;
out vec2 vUv;
void main() {
  vUv = vec2(aPos.x * 0.5 + 0.5, 0.5 - aPos.y * 0.5);
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`

export const FRAGMENT = /* glsl */ `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;

uniform sampler2D uTex;
uniform vec2 uTexSize;     // backdrop texture, texels
uniform float uTexScale;   // texels per CSS px
uniform vec2 uSize;        // glass layout size (the box, without the tail)
uniform vec4 uPad;         // canvas area outside the box: left, top, right, bottom
uniform float uRadius;
uniform vec4 uTail;        // x along the edge, side (-1 top, 1 bottom, 0 none), base width, length
uniform vec2 uOrigin;      // backdrop position of the box's top-left corner
uniform vec2 uRectScale;   // on-screen size / layout size (CSS transforms)
uniform float uPx;         // one device pixel, in CSS px
uniform float uBlur;
uniform float uRefract;
uniform float uBezel;
uniform float uDispersion;
uniform float uSaturation;
uniform float uLift;       // brightness lift, -1..1
uniform vec4 uTint;        // straight alpha
uniform float uSpecular;
uniform vec2 uLight;       // unit vector, screen space (y down)
uniform float uMagnify;
uniform vec4 uDim;         // a scrim over the backdrop, straight alpha
// A merging group: boxes in box-centred coordinates (centre x, y, half w, h).
uniform int uCount;        // 0 = one box of size uSize
uniform vec4 uBoxes[8];
uniform float uRadii[8];
uniform float uMerge;      // smooth-union size, CSS px: boxes closer than uMerge / 2 melt
uniform vec4 uBoxTint[8];  // a member's own tint (a prominent button), straight alpha
// The outer glass, for glass inside glass (uOuter = 1).
uniform float uOuter;
uniform float uOuterBlur;
uniform float uOuterSaturation;
uniform float uOuterLift;
uniform vec4 uOuterTint;

float sdBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

// Exact distance to a triangle (Inigo Quilez).
float sdTriangle(vec2 p, vec2 p0, vec2 p1, vec2 p2) {
  vec2 e0 = p1 - p0, e1 = p2 - p1, e2 = p0 - p2;
  vec2 v0 = p - p0, v1 = p - p1, v2 = p - p2;
  vec2 pq0 = v0 - e0 * clamp(dot(v0, e0) / dot(e0, e0), 0.0, 1.0);
  vec2 pq1 = v1 - e1 * clamp(dot(v1, e1) / dot(e1, e1), 0.0, 1.0);
  vec2 pq2 = v2 - e2 * clamp(dot(v2, e2) / dot(e2, e2), 0.0, 1.0);
  float s = sign(e0.x * e2.y - e0.y * e2.x);
  vec2 d = min(min(vec2(dot(pq0, pq0), s * (v0.x * e0.y - v0.y * e0.x)),
                   vec2(dot(pq1, pq1), s * (v1.x * e1.y - v1.y * e1.x))),
                   vec2(dot(pq2, pq2), s * (v2.x * e2.y - v2.y * e2.x)));
  return -sqrt(d.x) * sign(d.y);
}

float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

// The shape, in box-centred coordinates.
float shape(vec2 p) {
  if (uCount > 0) {
    float d = 1e5;
    for (int i = 0; i < 8; i++) {
      if (i >= uCount) break;
      vec4 b = uBoxes[i];
      float bi = sdBox(p - b.xy, b.zw, min(uRadii[i], min(b.z, b.w)));
      d = i == 0 ? bi : smin(d, bi, uMerge);
    }
    return d;
  }
  vec2 half_ = uSize * 0.5;
  float d = sdBox(p, half_, min(uRadius, min(half_.x, half_.y)));
  if (uTail.y != 0.0) {
    float side = uTail.y;
    float x = uTail.x - half_.x;
    float edge = side * half_.y;
    // The base sits a little inside the box, so the union has a neck to fill.
    vec2 a = vec2(x - uTail.z * 0.5, edge - side * 4.0);
    vec2 b = vec2(x + uTail.z * 0.5, edge - side * 4.0);
    vec2 tip = vec2(x, edge + side * (uTail.w + 1.5));
    float t = sdTriangle(p, a, b, tip) - 1.5;   // rounded tip
    d = smin(d, t, 5.0);
  }
  return d;
}

vec2 toTex(vec2 local) {
  return (uOrigin + local * uRectScale) * uTexScale / uTexSize;
}

vec3 blurred(vec2 local, float blur) {
  vec2 uv = toTex(local);
  if (blur < 0.35) return texture(uTex, uv).rgb;
  float texBlur = blur * uTexScale;
  float lod = max(0.0, log2(texBlur * 0.55));
  vec2 step = vec2(texBlur * 0.62) / uTexSize;
  vec3 sum = textureLod(uTex, uv, lod).rgb * 2.0;
  // Eight taps on a ring, a second ring at half the radius, turned by 22.5 degrees.
  for (int i = 0; i < 8; i++) {
    float a = float(i) * 0.785398;
    vec2 o = vec2(cos(a), sin(a));
    vec2 o2 = vec2(cos(a + 0.392699), sin(a + 0.392699)) * 0.5;
    sum += textureLod(uTex, uv + o * step, lod).rgb;
    sum += textureLod(uTex, uv + o2 * step, lod).rgb;
  }
  return sum / 18.0;
}

vec3 look(vec3 col, float saturation, float lift, vec4 tint) {
  float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
  col = mix(vec3(luma), col, saturation);
  col = lift >= 0.0 ? mix(col, vec3(1.0), lift) : col * (1.0 + lift);
  return mix(col, tint.rgb, tint.a);
}

void main() {
  vec2 half_ = uSize * 0.5;
  vec2 area = uSize + uPad.xy + uPad.zw;
  vec2 p = vUv * area - uPad.xy - half_;
  float d = shape(p);
  float aa = clamp(0.5 - d / uPx, 0.0, 1.0);
  if (aa <= 0.0) { outColor = vec4(0.0); return; }

  // Outward normal of the shape, from the distance field.
  float e = 0.5;
  vec2 n = vec2(shape(p + vec2(e, 0.0)) - shape(p - vec2(e, 0.0)),
                shape(p + vec2(0.0, e)) - shape(p - vec2(0.0, e)));
  n = length(n) > 1e-4 ? normalize(n) : vec2(0.0);

  float bezel = max(uBezel, 1.0);
  float rim = clamp(1.0 + d / bezel, 0.0, 1.0);     // 0 deep inside, 1 on the edge
  float bend = rim * rim * rim * uRefract;

  vec2 body = p / max(uMagnify, 0.01);              // lens zoom toward the centre
  vec2 at = body - n * bend + half_;

  // Inside other glass, the backdrop is already frosted by the outer glass.
  float blur = uOuter > 0.5 ? sqrt(uBlur * uBlur + uOuterBlur * uOuterBlur) : uBlur;
  vec3 col;
  if (uDispersion > 0.0) {
    vec2 spread = n * bend * uDispersion;
    col = vec3(blurred(at - spread, blur).r, blurred(at, blur).g, blurred(at + spread, blur).b);
  } else {
    col = blurred(at, blur);
  }
  col = mix(col, uDim.rgb, uDim.a);
  if (uOuter > 0.5) col = look(col, uOuterSaturation, uOuterLift, uOuterTint);
  col = look(col, uSaturation, uLift, uTint);

  // Group members keep their own tint; across a bridge the tints blend.
  if (uCount > 0) {
    vec4 acc = vec4(0.0);
    float wsum = 0.0;
    for (int i = 0; i < 8; i++) {
      if (i >= uCount) break;
      vec4 b = uBoxes[i];
      float di = sdBox(p - b.xy, b.zw, min(uRadii[i], min(b.z, b.w)));
      float wi = pow(clamp(1.0 - max(di, 0.0) / max(uMerge, 1.0), 0.0, 1.0), 2.0) + 1e-4;
      acc += vec4(uBoxTint[i].rgb * uBoxTint[i].a, uBoxTint[i].a) * wi;
      wsum += wi;
    }
    acc /= wsum;
    if (acc.a > 0.001) col = mix(col, acc.rgb / acc.a, acc.a);
  }

  // Light. The specular line hugs the edge; the glow fills the rim band.
  float facing = dot(n, uLight);
  float line = 1.0 - smoothstep(0.0, 1.4 + uPx, -d);
  float spec = line * (0.25 + 0.75 * pow(abs(facing), 1.6)) * uSpecular;
  float glow = pow(rim, 2.5) * (0.5 + 0.5 * facing) * 0.22 * uSpecular;
  col += vec3(spec + glow);
  // A faint darker inner line opposite the light gives the rim some depth.
  col *= 1.0 - line * max(-facing, 0.0) * 0.08;

  outColor = vec4(clamp(col, 0.0, 1.0) * aa, aa);
}
`
