import * as THREE from 'three'

/** Additive foil layer: a lilac→lime band that slides across the card as it turns. */
export function makeHoloMaterial(strength = 0.55) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uStrength: { value: strength } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vN;
      varying vec3 vV;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vN = normalize(normalMatrix * normal);
        vV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uStrength;
      varying vec2 vUv;
      varying vec3 vN;
      varying vec3 vV;
      void main() {
        float facing = clamp(dot(vN, vV), 0.0, 1.0);
        float t = vUv.x * 0.9 - vUv.y * 0.55 + vN.x * 1.6 - vN.y * 0.9 + uTime * 0.04;
        float d = fract(t * 0.5) - 0.5;
        float band = exp(-d * d * 60.0);
        float band2 = exp(-(d + 0.08) * (d + 0.08) * 220.0);
        vec3 lilac = vec3(0.66, 0.55, 1.0);
        vec3 lime = vec3(0.83, 1.0, 0.23);
        vec3 col = mix(lilac, lime, smoothstep(-0.12, 0.12, d)) * band + vec3(1.0) * band2 * 0.25;
        float fres = pow(1.0 - facing, 3.0) * 0.35;
        gl_FragColor = vec4(col * uStrength + vec3(fres) * 0.3, 1.0);
      }
    `,
  })
}
