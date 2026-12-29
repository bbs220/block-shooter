uniform vec3 uBaseColor;
uniform vec3 uGridColor;
uniform vec3 uAccentColor;
uniform float uGridScale;
uniform float uIsFloor;
uniform float uIsCover;
uniform vec2 uMotifShift;
uniform float uMotifScale;

varying vec3 vWorldPos;
varying vec3 vWorldNormal;
varying vec2 vUv;

void main() {
  vec3 n = abs(vWorldNormal);
  vec2 wuv = n.y > 0.5 ? vWorldPos.xz : (n.x > 0.5 ? vWorldPos.zy : vWorldPos.xy);
  vec3 col = uBaseColor;

  if (uIsFloor > 0.5) {
    // smooth matte floor with crisp diagonal accent seam lines
    vec2 seam = abs(fract(wuv / (uGridScale * 2.5) - 0.5) - 0.5) / fwidth(wuv / (uGridScale * 2.5));
    float seamLine = 1.0 - min(min(seam.x, seam.y), 1.0);
    col = mix(col, uGridColor, seamLine * 0.45);
  } else if (uIsCover > 0.5) {
    if (n.y < 0.5) {
      // dark matte monolith block with vertical twin accent bars
      col = vec3(0.14, 0.12, 0.18);
      float bar = step(0.18, vUv.x) * step(vUv.x, 0.28) + step(0.72, vUv.x) * step(vUv.x, 0.82);
      col = mix(col, uAccentColor, min(bar, 1.0) * 0.9);
    } else {
      col = vec3(0.2, 0.17, 0.25);
      vec2 rim = abs(vUv - 0.5);
      col = mix(col, uAccentColor, step(0.45, max(rim.x, rim.y)) * 0.85);
    }
  } else if (n.y < 0.5) {
    // dark base geometric diamond band and bone white upper crown
    if (vWorldPos.y < 1.35) {
      col = vec3(0.12, 0.1, 0.16);
    } else if (vWorldPos.y < 2.65) {
      vec2 dCell = abs(fract(vec2(wuv.x * 0.45, vWorldPos.y * 0.77)) - 0.5);
      float diamond = step(dCell.x + dCell.y, 0.34);
      col = mix(vec3(0.18, 0.15, 0.23), uAccentColor, diamond * 0.92);
    } else {
      col = vec3(0.9, 0.89, 0.93);
    }
  }

  vec3 lightDir = normalize(vec3(0.45, 0.85, 0.35));
  float diff = clamp(dot(normalize(vWorldNormal), lightDir), 0.0, 1.0);
  gl_FragColor = vec4(col * (0.84 + diff * 0.18), 1.0);
}
