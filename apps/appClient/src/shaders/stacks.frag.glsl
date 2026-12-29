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
  vec2 muv = (wuv + uMotifShift) * uMotifScale;
  vec3 col = uBaseColor;

  if (uIsFloor > 0.5) {
    vec2 seam = abs(fract(wuv / (uGridScale * 2.0) - 0.5) - 0.5) / fwidth(wuv / (uGridScale * 2.0));
    float seamLine = 1.0 - min(min(seam.x, seam.y), 1.0);
    col = mix(col, uGridColor, seamLine * 0.4);
  } else if (uIsCover > 0.5) {
    if (n.y < 0.5) {
      col = mix(uBaseColor, vec3(0.88, 0.89, 0.9), 0.72);
      vec2 cell = fract(muv / 2.6) - 0.5;
      float plusMask = max(
        step(abs(cell.x), 0.08) * step(abs(cell.y), 0.28),
        step(abs(cell.y), 0.08) * step(abs(cell.x), 0.28)
      );
      col = mix(col, vec3(0.93, 0.26, 0.26), plusMask);
    } else {
      col = mix(uBaseColor, vec3(0.88, 0.89, 0.9), 0.55);
      vec2 rim = abs(vUv - 0.5);
      col = mix(col, vec3(0.08, 0.08, 0.09), step(0.46, max(rim.x, rim.y)) * 0.65);
    }
  } else if (n.y < 0.5) {
    // lab sterile walls with diagonal corner wedges and hairline frames
    col = vec3(0.81, 0.83, 0.85);
    float diag = step(0.85, fract((wuv.x - vWorldPos.y * 0.8) * 0.07));
    col = mix(col, vec3(0.09, 0.09, 0.11), diag);
    vec2 frame = abs(fract(vec2(wuv.x / 8.0, vWorldPos.y / 4.5)) - 0.5);
    float frameLine = step(0.47, max(frame.x, frame.y));
    col = mix(col, vec3(0.09, 0.09, 0.11), frameLine * 0.7);
    if (vWorldPos.y < 0.45) {
      col = uAccentColor;
    }
  }

  vec3 lightDir = normalize(vec3(0.45, 0.85, 0.35));
  float diff = clamp(dot(normalize(vWorldNormal), lightDir), 0.0, 1.0);
  gl_FragColor = vec4(col * (0.84 + diff * 0.18), 1.0);
}
