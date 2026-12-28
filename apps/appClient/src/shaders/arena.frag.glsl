uniform vec3 uBaseColor;
uniform vec3 uGridColor;
uniform vec3 uAccentColor;
uniform float uGridScale;
uniform float uIsFloor;
uniform float uIsCover;
uniform float uPattern;

varying vec3 vWorldPos;
varying vec3 vWorldNormal;
varying vec2 vUv;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

void main() {
  vec3 n = abs(vWorldNormal);
  vec2 wuv;
  if (n.y > 0.5) {
    wuv = vWorldPos.xz;
  } else if (n.x > 0.5) {
    wuv = vWorldPos.zy;
  } else {
    wuv = vWorldPos.xy;
  }

  float grain = (hash(floor(wuv * 8.0)) - 0.5) * 0.035;
  vec3 col = uBaseColor + grain;

  if (uPattern < 0.5) {
    vec2 minorUv = abs(fract(wuv / uGridScale - 0.5) - 0.5) / fwidth(wuv / uGridScale);
    float minorLine = 1.0 - min(min(minorUv.x, minorUv.y), 1.0);
    vec2 majorUv = abs(fract(wuv / (uGridScale * 4.0) - 0.5) - 0.5) / fwidth(wuv / (uGridScale * 4.0));
    float majorLine = 1.0 - min(min(majorUv.x, majorUv.y), 1.0);
    col = mix(col, uGridColor, minorLine * 0.35);
    col = mix(col, uAccentColor, majorLine * (uIsFloor > 0.5 ? 0.35 : 0.45));
  } else if (uPattern < 1.5) {
    float diag = abs(fract((wuv.x + wuv.y) / (uGridScale * 2.5) - 0.5) - 0.5);
    float chevron = 1.0 - smoothstep(0.0, 0.04, diag);
    vec2 cell = floor(wuv / (uGridScale * 2.0));
    float tile = mod(cell.x + cell.y, 2.0);
    col = mix(col, uGridColor, tile * 0.2);
    col = mix(col, uAccentColor, chevron * 0.3);
  } else if (uPattern < 2.5) {
    float rib = sin(wuv.x * 6.0) * 0.5 + 0.5;
    float seamY = 1.0 - smoothstep(0.0, 0.05, abs(fract(wuv.y / (uGridScale * 2.0) - 0.5) - 0.5));
    col += (rib - 0.5) * 0.09;
    col = mix(col, uGridColor, seamY * 0.45);
  } else {
    vec2 c = abs(wuv) / (uGridScale * 3.0);
    float ring = 1.0 - smoothstep(0.0, 0.06, abs(fract(max(c.x, c.y) - 0.5) - 0.5));
    float dotGrid = step(0.92, fract(wuv.x / uGridScale)) * step(0.92, fract(wuv.y / uGridScale));
    col = mix(col, uGridColor, dotGrid * 0.5);
    col = mix(col, uAccentColor, ring * 0.35);
  }

  // yellow hazard stripe band on perimeter walls only
  if (uIsFloor < 0.5 && uIsCover < 0.5 && n.y < 0.5) {
    float band = step(0.55, vWorldPos.y) * step(vWorldPos.y, 1.35);
    float stripe = step(0.5, fract((wuv.x + wuv.y) * 0.9));
    vec3 hazardYellow = vec3(0.83, 1.0, 0.0);
    col = mix(col, hazardYellow, band * stripe * 0.9);
  }

  // uniform world space repeating red plus pattern on interior cover sides
  if (uIsCover > 0.5 && n.y < 0.5) {
    vec2 cell = fract(wuv / 2.0) - 0.5;
    float armV = step(abs(cell.x), 0.08) * step(abs(cell.y), 0.28);
    float armH = step(abs(cell.y), 0.08) * step(abs(cell.x), 0.28);
    float plusMask = max(armV, armH);
    vec3 redPlus = vec3(0.94, 0.27, 0.27);
    col = mix(col, redPlus, plusMask * 0.92);
  }

  vec3 lightDir = normalize(vec3(0.45, 0.85, 0.35));
  float diff = clamp(dot(normalize(vWorldNormal), lightDir), 0.0, 1.0);
  float shade = 0.82 + diff * 0.28;
  col *= shade;

  gl_FragColor = vec4(col, 1.0);
}
