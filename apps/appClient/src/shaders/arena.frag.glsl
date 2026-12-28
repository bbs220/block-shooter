uniform vec3 uBaseColor;
uniform vec3 uGridColor;
uniform vec3 uAccentColor;
uniform float uGridScale;
uniform float uIsFloor;

varying vec3 vWorldPos;
varying vec3 vWorldNormal;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

void main() {
  vec3 n = abs(vWorldNormal);
  vec2 uv;
  if (n.y > 0.5) {
    uv = vWorldPos.xz;
  } else if (n.x > 0.5) {
    uv = vWorldPos.zy;
  } else {
    uv = vWorldPos.xy;
  }

  vec2 minorUv = abs(fract(uv / uGridScale - 0.5) - 0.5) / fwidth(uv / uGridScale);
  float minorLine = 1.0 - min(min(minorUv.x, minorUv.y), 1.0);

  vec2 majorUv = abs(fract(uv / (uGridScale * 4.0) - 0.5) - 0.5) / fwidth(uv / (uGridScale * 4.0));
  float majorLine = 1.0 - min(min(majorUv.x, majorUv.y), 1.0);

  float grain = (hash(floor(uv * 8.0)) - 0.5) * 0.035;

  // directional readability without needing heavy lights
  vec3 lightDir = normalize(vec3(0.45, 0.85, 0.35));
  float diff = clamp(dot(normalize(vWorldNormal), lightDir), 0.0, 1.0);
  float shade = 0.68 + diff * 0.32;

  vec3 col = uBaseColor + grain;
  col = mix(col, uGridColor, minorLine * 0.25);
  col = mix(col, uAccentColor, majorLine * (uIsFloor > 0.5 ? 0.32 : 0.45));

  // subtle accent band along the top rim of walls
  if (uIsFloor < 0.5 && vWorldNormal.y > 0.5) {
    col = mix(col, uAccentColor, 0.14);
  }

  col *= shade;
  gl_FragColor = vec4(col, 1.0);
}
