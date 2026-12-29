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

  // subtle concrete grain
  float grain = (hash(floor(wuv * 8.0)) - 0.5) * 0.025;
  vec3 col = uBaseColor + grain;

  // crisp base hairline grid on all surfaces
  vec2 minorUv = abs(fract(muv / uGridScale - 0.5) - 0.5) / fwidth(muv / uGridScale);
  float minorLine = 1.0 - min(min(minorUv.x, minorUv.y), 1.0);
  col = mix(col, uGridColor, minorLine * 0.35);

  if (uIsFloor > 0.5) {
    // keep floor clean concrete plus grid only
  } else if (uIsCover > 0.5) {
    // interior cover boxes: red plus marks on vertical sides only
    if (n.y < 0.5) {
      vec2 cell = fract(muv / 2.4) - 0.5;
      float armV = step(abs(cell.x), 0.075) * step(abs(cell.y), 0.27);
      float armH = step(abs(cell.y), 0.075) * step(abs(cell.x), 0.27);
      float plusMask = max(armV, armH);
      vec3 redPlus = vec3(0.94, 0.27, 0.27);
      col = mix(col, redPlus, plusMask * 0.92);
    } else {
      // faint accent edge rim on box tops
      vec2 topCell = abs(fract(muv * 0.25 - 0.5) - 0.5);
      float topTrim = 1.0 - smoothstep(0.45, 0.49, max(topCell.x, topCell.y));
      col = mix(col, uAccentColor, topTrim * 0.14);
    }
  } else if (n.y < 0.5) {
    // perimeter walls: three non overlapping horizontal zones
    if (vWorldPos.y < 0.95) {
      // bottom zone: acid lime diagonal hazard stripe band
      float stripe = step(0.5, fract((muv.x + muv.y) * 0.85));
      col = mix(vec3(0.07, 0.07, 0.08), uAccentColor, stripe);
    } else if (vWorldPos.y >= 2.8) {
      // top zone: clean halftone dot matrix band
      vec2 dotCell = fract(muv * 0.55) - 0.5;
      float dotMask = 1.0 - smoothstep(0.11, 0.15, length(dotCell));
      col = mix(col, uAccentColor, dotMask * 0.55);
    }
    // middle zone stays clean brutalist concrete with hairline grid
  }

  // crisp directional shading for clear silhouette readability
  vec3 lightDir = normalize(vec3(0.45, 0.85, 0.35));
  float diff = clamp(dot(normalize(vWorldNormal), lightDir), 0.0, 1.0);
  float shade = 0.82 + diff * 0.22;
  col *= shade;

  gl_FragColor = vec4(col, 1.0);
}
