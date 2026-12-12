// One set of equations for the WebGL2 vertex path and the WebGPU compute path.
// Each launch record drives one large fragment and a fan of smaller satellites.
export const PARTICLE_COPIES = 10;
export const PARTICLE_GROUPS = 2048;
export const PARTICLE_STRIDE = 16;
export const enum ParticleKind {
  Chip,
  Splat,
  Flake,
  Spark,
  Smoke,
  Dust,
}

// The shader functions only differ in scalar declarations and vector constructors.
export function particleMotion(wgsl: boolean): string {
  const f = wgsl ? 'let' : 'float';
  const v = wgsl ? 'vec4f' : 'vec4';
  const signature = wgsl
    ? 'fn particleMotion(o: vec4f, v: vec4f, s: vec4f, clock: f32, child: f32) -> vec4f'
    : 'vec4 particleMotion(vec4 o, vec4 v, vec4 s, float clock, float child)';
  return `${signature} {
    ${f} age = max(0.0, clock-o.w);
    ${f} k = clamp(age/max(0.001,v.w),0.0,1.0);
    ${f} satellite = step(0.5,child);
    ${f} seed = fract(dot(v.xyz,${wgsl ? 'vec3f' : 'vec3'}(0.71,0.23,0.47))+o.w*0.37);
    ${f} fan = satellite*(fract(child*0.618+seed)-0.5)*1.8;
    ${f} scale = 1.0-satellite*fract(child*0.37+seed)*0.65;
    ${f} travel = (1.0-exp(-max(0.001,s.z)*age))/max(0.001,s.z)*scale;
    ${f} dx = v.x*cos(fan)-v.z*sin(fan);
    ${f} dz = v.x*sin(fan)+v.z*cos(fan);
    ${f} up = v.y*(1.0+satellite*(fract(child*0.73+seed)-0.5));
    ${f} g = max(0.001,s.y);
    ${f} hitSpeed = sqrt(max(0.0,up*up+2.0*g*max(0.0,o.y-0.04)));
    ${f} groundTime = max(0.0,age-(up+hitSpeed)/g);
    ${f} afterBounce = max(0.0,groundTime-0.68*hitSpeed/g);
    ${f} bounce = max(0.0,groundTime*(0.34*hitSpeed-0.5*g*groundTime))
      + max(0.0,afterBounce*(0.10*hitSpeed-0.5*g*afterBounce));
    ${f} y = max(0.04,o.y+up*age-0.5*s.y*age*age)+bounce;
    ${f} puff = step(3.5,s.w);
    ${f} radius = s.x*mix(1.0,0.48,satellite)*mix(min(1.0,(1.0-k)*3.0),1.0+1.4*k,puff);
    ${f} drift = puff*(1.0-step(4.5,s.w))*age;
    return ${v}(o.x+dx*travel+drift*(0.62+0.24*sin(2.3*age+fan)),y,o.z+dz*travel+drift*0.25,radius);
  }`;
}

export function particlePaint(wgsl: boolean): string {
  const f = wgsl ? 'let' : 'float';
  const v = wgsl ? 'vec4f' : 'vec4';
  const signature = wgsl
    ? 'fn particlePaint(uv: vec2f, tint: vec4f, kind: f32) -> vec4f'
    : 'vec4 particlePaint(vec2 uv, vec4 tint, float kind)';
  return `${signature} {
    ${f} edge = abs(uv.x)*0.82 + abs(uv.y);
    ${f} puff = step(3.5,kind);
    ${f} r = length(uv);
    ${f} lip = uv.x*uv.y*(uv.x*uv.x-uv.y*uv.y);
    ${f} rounded = 1.0-smoothstep(0.45,1.0,r+lip*0.48);
    ${f} spark = step(2.5,kind)*(1.0-puff);
    ${f} slime = step(0.5,kind)*(1.0-step(1.5,kind));
    ${f} hard = mix(1.0-step(1.18,edge),1.0-smoothstep(0.81,0.95,r),slime);
    ${f} mask = mix(mix(hard,1.0-smoothstep(0.4,0.97,edge),spark),rounded,puff);
    ${f} rim = 0.76+0.45*smoothstep(-0.5,0.82,uv.y-uv.x*0.4);
    ${f} facet = mix(0.68+0.32*step(uv.x*0.45,uv.y),rim,puff)+spark*0.48;
    return ${v}(tint.rgb*facet,tint.a*mask);
  }`;
}
