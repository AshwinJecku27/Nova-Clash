// ---------- painted-realism world shading ----------
// One shader layer shared by every piece of scenery: broad world-space colour drift so no surface is a flat fill,
// moss / snow / sand settling on anything that faces up, darker earth where things meet the ground, and a soft sky rim
// on silhouettes. Hand-painted colour over physically lit shapes: stylized, but it reads as a real place.
const STY_NOISE = `
float styH(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float styN(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(styH(i), styH(i + vec3(1, 0, 0)), f.x), mix(styH(i + vec3(0, 1, 0)), styH(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(styH(i + vec3(0, 0, 1)), styH(i + vec3(1, 0, 1)), f.x), mix(styH(i + vec3(0, 1, 1)), styH(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
`;
R3.styRim = { value: window.THREE ? new THREE.Color('#bcd6ff') : null };
R3.styWarm = { value: window.THREE ? new THREE.Color('#ffd9a0') : null };
// o: cover (hex) + coverK (0..1), ao (ground darkening 0..1), macro (colour drift 0..1), rim (sky rim 0..1), scale (noise scale)
function stylize(m, key, o) {
  o = Object.assign({ cover: '#ffffff', coverK: 0, ao: 0.35, macro: 0.5, rim: 0.35, scale: 1, base: 0 }, o || {});
  o.macro *= 0.5; o.ao *= 0.7; // cartoon: cleaner, flatter colour fields
  const U = { uSC: { value: new THREE.Color(o.cover) }, uSK: { value: new THREE.Vector4(o.coverK, o.ao, o.macro, o.rim) }, uSS: { value: new THREE.Vector2(o.scale, o.base) } };
  m.userData.sty = U;
  const prev = m.onBeforeCompile, pk = m.customProgramCacheKey && m.customProgramCacheKey !== THREE.Material.prototype.customProgramCacheKey ? m.customProgramCacheKey() : '';
  m.customProgramCacheKey = () => pk + '|sty' + key;
  m.onBeforeCompile = (sh, r) => { if (prev) prev(sh, r); Object.assign(sh.uniforms, U); sh.uniforms.uSRim = R3.styRim; sh.uniforms.uSWarm = R3.styWarm;
    sh.vertexShader = 'varying vec3 vSW;\n' + sh.vertexShader.replace('#include <fog_vertex>', `#include <fog_vertex>
  { vec4 sw = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
    sw = instanceMatrix * sw;
#endif
    vSW = (modelMatrix * sw).xyz; }`);
    sh.fragmentShader = 'varying vec3 vSW; uniform vec3 uSC, uSRim, uSWarm; uniform vec4 uSK; uniform vec2 uSS;\n' + STY_NOISE + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
  { vec3 wp = vSW * uSS.x; vec3 wn = normalize(cross(dFdx(vSW), dFdy(vSW)));
    float n1 = styN(wp * 0.32 + vec3(0.0, wp.y * 0.4, 0.0)), n2 = styN(wp * 1.9 + 7.3), n3 = styN(wp * 6.5 + 2.1);
    float mac = n1 * 0.6 + n2 * 0.3 + n3 * 0.1;
    diffuseColor.rgb *= mix(1.0 - 0.2 * uSK.z, 1.0 + 0.16 * uSK.z, mac);
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * uSWarm * 1.12, (n1 - 0.45) * 0.55 * uSK.z);
    float top = smoothstep(0.5, 0.82, wn.y + (n2 - 0.5) * 0.45 + (n3 - 0.5) * 0.15) * uSK.x;
    diffuseColor.rgb = mix(diffuseColor.rgb, uSC * (0.82 + 0.3 * n2), top);
    float ao = mix(1.0 - uSK.y, 1.0, smoothstep(0.0, 0.42, vSW.y - uSS.y + (n3 - 0.5) * 0.06));
    diffuseColor.rgb *= mix(ao, 1.0, top * 0.6); }`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
  { float fr = 1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0); reflectedLight.indirectDiffuse += uSRim * diffuseColor.rgb * pow(fr, 3.0) * uSK.w * 0.9; }`);
  };
  return m;
}
// per-biome cover: what settles on top of rocks and walls
function styCover(mode, th) {
  return { uplink: ['#f4f8fc', 0.95], orbit: [mixHex(th.a, '#f0d8a8', 0.4), 0.7], raid: ['#6a5040', 0.35], rush: [mixHex(th.bush[0], '#a0a060', 0.4), 0.55], duel: [mixHex(th.bush[0], '#90a060', 0.3), 0.5] }[mode] || [mixHex(th.bush[2], '#a8c050', 0.25), 0.85];
}
