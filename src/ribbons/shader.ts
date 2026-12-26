/** Ribbons per side. Must match the array sizes in the fragment shader. */
export const COUNT = 22

export const vertex = `#version 300 es
in vec2 position;
void main() { gl_Position = vec4(position, 0.0, 1.0); }`

/**
 * Every ribbon is a long strip hinged on the screen edge. Ribbons arrive sorted
 * front to back, so a pixel can stop as soon as it is fully covered.
 * All distances are in CSS pixels, y pointing down.
 */
export const fragment = `#version 300 es
precision highp float;

#define COUNT ${COUNT}

uniform vec2  uSize;
uniform float uDpr;
uniform float uTime;
uniform float uHalfWidth;
uniform float uMaxReach;
uniform float uSpan;                  // spectrum loops per pixel, measured back from the tip
uniform float uMeet;                  // 0 to 1, crisp tips where the two sides meet
uniform float uLogo;                  // 0 to 1, keep colours light behind the logo
uniform vec3  uPointer;               // x, y, strength
uniform vec4  uShape[COUNT * 2];      // hinge y, cos, sin, length
uniform vec3  uTone[COUNT * 2];       // colour phase, shine, lift

out vec4 outColor;

float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

// Closed loop, so any amount of phase shift stays continuous.
vec3 spectrum(float x) {
  const int N = 10;
  vec3 c[N] = vec3[N](
    vec3(0.49, 0.96, 0.63),  // mint
    vec3(0.41, 0.92, 0.86),  // aqua
    vec3(0.36, 0.78, 0.93),  // sky
    vec3(0.29, 0.59, 0.92),  // azure
    vec3(0.24, 0.38, 0.88),  // blue
    vec3(0.21, 0.19, 0.70),  // deep blue
    vec3(0.24, 0.06, 0.56),  // indigo
    vec3(0.36, 0.21, 0.78),  // violet
    vec3(0.55, 0.49, 0.87),  // lilac
    vec3(0.79, 0.76, 0.93)   // lavender
  );
  float f = fract(x) * float(N);
  int i = int(f) % N;
  return mix(c[i], c[(i + 1) % N], smoothstep(0.0, 1.0, fract(f)));
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, uSize.y * uDpr - gl_FragCoord.y) / uDpr;
  float grain = hash(gl_FragCoord.xy + floor(uTime * 14.0) * 17.0) - 0.5;

  int side = 0;
  vec2 pointer = uPointer.xy;
  if (p.x > uSize.x * 0.5) {
    side = COUNT;
    p.x = uSize.x - p.x;
    pointer.x = uSize.x - pointer.x;
  }

  vec3 color = vec3(0.0);
  float open = 1.0;       // how much of the pixel is still uncovered
  float shade = 1.0;      // shadow cast by ribbons already drawn in front
  float pageShade = 1.0;  // the same for lifted ribbons over the white page

  // Feathered tips everywhere, crisp ones only beside the centre line
  float crisp = uMeet * smoothstep(0.38, 0.47, p.x / uSize.x);

  if (p.x < uMaxReach) {
    for (int i = 0; i < COUNT; i++) {
      vec3 tone = uTone[side + i];
      vec4 r = uShape[side + i];
      if (r.w < 4.0) continue;  // fully retracted
      float lift = tone.z;
      float up = clamp(lift, 0.0, 1.2);
      // Lifted ribbons come closer, so they grow, but keep their place in the stack
      float halfWidth = uHalfWidth * (1.0 + 0.34 * lift);
      vec2 d = p - vec2(-12.0, r.x);
      // The dark logo sits on the ribbons in the hero. Those passing near it, and
      // their mirror images, run a slower gradient that stays in the lighter blues.
      float toLogo = abs(r.y * (50.0 - r.x) - r.z * 142.0);
      float ease = 1.0 - 0.56 * uLogo * (1.0 - smoothstep(50.0, 260.0, toLogo));
      float along = dot(d, r.yz);
      float across = r.y * d.y - r.z * d.x;
      float gap = abs(across) - halfWidth;
      float blur = 26.0 + 40.0 * up;
      if (gap > blur) continue;

      // 0 at the tip, about 1 at the hinge
      float s = 1.0 - along / r.w - across * 0.0007 * (1.0 - crisp);
      float tip = smoothstep(0.0, mix(0.17, 0.008, crisp), s + grain * mix(0.07, 0.004, crisp));
      float cover = smoothstep(0.6, -0.6, gap) * tip;

      if (cover > 0.0) {
        vec3 c = spectrum(max(s, 0.0) * r.w * uSpan * ease + tone.x + grain * 0.012);

        // Satin sheen across the ribbon, and a glint that travels its length
        float v = across / halfWidth;
        c += 0.07 * exp(-pow((v + 0.35) * 2.6, 2.0));
        c *= 1.0 - 0.05 * smoothstep(0.1, 1.0, abs(v));
        float run = fract(uTime * 0.085 + float(i) * 0.173 + r.x * 0.0004) * 2.4 - 0.7;
        float glint = exp(-pow((s - run + v * 0.10) * 15.0, 2.0));
        c = mix(c, vec3(0.80, 0.80, 1.0), glint * (0.26 + 0.40 * tone.y));

        // Lifted ribbons catch more light, brightest along the upper edge
        c += up * (0.05 + 0.16 * smoothstep(-0.55, -1.0, v));

        // Light pooled under the cursor
        vec2 q = p - pointer;
        c = mix(c, vec3(1.0), 0.30 * uPointer.z * exp(-dot(q, q) / 16000.0));

        color += c * shade * cover * open;
        open *= 1.0 - cover;
        if (open < 0.01) break;
      }
      float shadow = tip * smoothstep(blur, 0.0, max(gap, 0.0));
      shade *= 1.0 - (0.13 + 0.17 * up) * shadow;
      pageShade *= 1.0 - 0.10 * up * shadow;
    }
  }

  float ink = 1.0 - open;
  color += grain * 0.15 * ink;
  color += vec3(1.0 + grain * 0.022) * pageShade * open;
  outColor = vec4(clamp(color, 0.0, 1.0), 1.0);
}`
