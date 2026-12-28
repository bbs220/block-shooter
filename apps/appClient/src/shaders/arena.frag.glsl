uniform vec3 uBaseColor;
uniform vec3 uGridColor;
uniform vec3 uAccentColor;
uniform float uGridScale;
uniform float uIsFloor;
uniform float uIsCover;
uniform float uPattern;
uniform vec2 uMotifShift;
uniform float uMotifScale;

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

  vec2 muv = (wuv + uMotifShift) * uMotifScale;

  // subtle industrial surface grain
  float grain = (hash(floor(wuv * 8.0)) - 0.5) * 0.03;
  vec3 col = uBaseColor + grain;

  // crisp base hairline grid
  vec2 minorUv = abs(fract(muv / uGridScale - 0.5) - 0.5) / fwidth(muv / uGridScale);
  float minorLine = 1.0 - min(min(minorUv.x, minorUv.y), 1.0);
  col = mix(col, uGridColor, minorLine * 0.32);

  // halftone dot matrix on walls only shifted per map
  if (uIsFloor < 0.5) {
    vec2 dotCell = fract(muv * 0.5) - 0.5;
    float dotMask = 1.0 - smoothstep(0.11, 0.14, length(dotCell));
    float dotZone = step(0.55, fract((muv.x - muv.y) * 0.08));
    col = mix(col, uAccentColor, dotMask * dotZone * 0.18);
  }

  // diagonal hazard stripe band on perimeter walls with shifted height per map
  if (uIsFloor < 0.5 && uIsCover < 0.5 && n.y < 0.5) {
    float bandY = 0.55 + mod(uMotifShift.y, 1.2);
    float band = step(bandY, vWorldPos.y) * step(vWorldPos.y, bandY + 0.85);
    float stripe = step(0.5, fract((muv.x + muv.y) * 0.9));
    vec3 hazardYellow = vec3(0.83, 1.0, 0.0);
    col = mix(col, hazardYellow, band * stripe * 0.92);
  }

  // uniform world space repeating red plus marks on interior cover box sides
  if (uIsCover > 0.5 && n.y < 0.5) {
    vec2 cell = fract(muv / 2.2) - 0.5;
    float armV = step(abs(cell.x), 0.08) * step(abs(cell.y), 0.28);
    float armH = step(abs(cell.y), 0.08) * step(abs(cell.x), 0.28);
    float plusMask = max(armV, armH);
    vec3 redPlus = vec3(0.94, 0.27, 0.27);
    col = mix(col, redPlus, plusMask * 0.92);
  }

  // accent trim along wall top edges
  if (uIsFloor < 0.5 && n.y > 0.5) {
    vec2 topCell = abs(fract(muv * 0.25 - 0.5) - 0.5);
    float topTrim = 1.0 - smoothstep(0.44, 0.48, max(topCell.x, topCell.y));
    col = mix(col, uAccentColor, topTrim * 0.12);
  }

  // high visibility flat directional shading
  vec3 lightDir = normalize(vec3(0.45, 0.85, 0.35));
  float diff = clamp(dot(normalize(vWorldNormal), lightDir), 0.0, 1.0);
  float shade = 0.84 + diff * 0.24;
  col *= shade;

  gl_FragColor = vec4(col, 1.0);
}
