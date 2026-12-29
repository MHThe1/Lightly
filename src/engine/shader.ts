import { BRIGHTNESS_POWER, FADE } from '../model/curve';
import { SCALARS } from '../model/settings';

const glsl = (n: number) => n.toFixed(4);

export const VERTEX = `#version 300 es
in vec2 a; uniform float flip; out vec2 at;
void main(){ at = vec2(a.x*.5+.5, .5 - a.y*.5*flip); gl_Position = vec4(a,0.,1.); }`;

export const BLUR = `#version 300 es
precision highp float; in vec2 at; out vec4 o; uniform sampler2D T; uniform vec2 dir;
void main(){ vec3 s=vec3(0.); float w=0.;
  for(int i=-14;i<=14;i++){ float f=float(i), g=exp(-f*f/72.); s+=texture(T,at+dir*f).rgb*g; w+=g; }
  o=vec4(s/w,1.); }`;

/** All adjustments in one pass, in the order a darkroom would do them: light, presence, tone, colour, finish. */
export const ADJUST = `#version 300 es
precision highp float;
in vec2 at; out vec4 o;
uniform sampler2D T, B, C;      // photo, wide blur of the photo, tone curve
uniform mat3 M;                 // position in the output -> position in the photo
uniform vec4 region;            // the part of the photo that T holds
uniform vec4 tile;              // the part of the output being drawn
uniform vec4 frame;             // where the crop sits in the output
uniform vec2 size;              // size of the finished picture in pixels
uniform vec3 backdrop;
uniform float detail;           // pixels in T for each pixel of the original
uniform float u[${SCALARS.length}];
uniform vec4 mixer[8];          // hue, saturation, luminance, black and white
uniform vec4 gS, gM, gH, gG;    // wheels: tint and brightness
uniform vec2 gBlend;
${SCALARS.map((n, i) => `#define ${n}_ u[${i}]`).join('\n')}
const vec3 W = vec3(.2126,.7152,.0722);
float luma(vec3 c){ return dot(c,W); }
float chroma(vec3 c){ return max(c.r,max(c.g,c.b))-min(c.r,min(c.g,c.b)); }
float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
vec3 toHsl(vec3 c){ float mx=max(c.r,max(c.g,c.b)), mn=min(c.r,min(c.g,c.b)), d=mx-mn, l=(mx+mn)*.5, h=0., s=0.;
  if(d>1e-4){ s=d/(1.-abs(2.*l-1.)+1e-4);
    h = mx==c.r ? mod((c.g-c.b)/d,6.) : mx==c.g ? (c.b-c.r)/d+2. : (c.r-c.g)/d+4.; }
  return vec3(h*60.,clamp(s,0.,1.),l); }
vec3 toRgb(vec3 h){ vec3 k=clamp(abs(mod(h.x/60.+vec3(0.,4.,2.),6.)-3.)-1.,0.,1.);
  return h.z+h.y*(k-.5)*(1.-abs(2.*h.z-1.)); }

void main(){
  vec2 v=tile.xy+at*tile.zw, full=(M*vec3(v,1.)).xy;
  vec2 off=abs(full-.5)-.5; if(max(off.x,off.y)>.0008){ o=vec4(backdrop,1.); return; }
  vec2 uv=(full-region.xy)/region.zw;
  vec3 c=texture(T,uv).rgb;
  vec2 px=detail/vec2(textureSize(T,0));

  // detail
  if(sharpen_>0.||denoise_>0.||colorDenoise_>0.||texture_!=0.){
    vec3 n1=c*4., n2=vec3(0.), bi=c; float bw=1.;
    for(int i=0;i<8;i++){ float a=float(i)*.7853982; vec2 d=vec2(cos(a),sin(a));
      vec3 s=texture(T,uv+d*px*1.1*sharpenRadius_).rgb, t=texture(T,uv+d*px*3.6).rgb;
      n1+=s; n2+=t;
      float w1=exp(-dot(s-c,s-c)*60.), w2=exp(-dot(t-c,t-c)*60.)*.7; bi+=s*w1+t*w2; bw+=w1+w2; }
    n1/=12.; n2/=8.;
    vec3 base=mix(c,bi/bw,denoise_);
    base=luma(base)+mix(base-luma(base),n2-luma(n2),colorDenoise_*.85);
    c=clamp(base+luma(c-n1)*sharpen_*1.8*(1.-denoise_*.6)+(luma(c)-luma(n2))*texture_*1.1,0.,1.);
  }

  // white balance, exposure, highlights and shadows, in linear light
  vec3 lin=pow(c,vec3(2.2)), blin=pow(texture(B,full).rgb,vec3(2.2));
  vec3 g=vec3(exp2(temp_*.55+tint_*.12),exp2(-tint_*.38),exp2(-temp_*.7+tint_*.12)); g/=dot(g,W);
  lin*=g*exp2(exposure_); blin*=g*exp2(exposure_);
  float Lb=pow(clamp(luma(blin),0.,1.),1./2.2);
  float lift=shadows_*1.7*pow(1.-Lb,2.2)*smoothstep(-.12,.2,Lb)+highlights_*1.35*smoothstep(.35,1.,Lb);
  lin*=exp2(lift);
  float up=clamp(exposure_+lift,0.,1.);
  lin=mix(lin,mix(lin,.72+.28*(1.-exp(-(lin-.72)/.28)),step(.72,lin)),up);
  c=pow(max(lin,0.),vec3(1./2.2));
  float around=Lb*exp2(lift/2.2);

  // presence
  float L=luma(c);
  c+=(L-around)*clarity_*.75*clamp(4.*L*(1.-L)+.15,0.,1.);
  if(dehaze_>0.){ vec3 bg=pow(clamp(blin,0.,1.),vec3(1./2.2)); float mn=min(bg.r,min(bg.g,bg.b));
    float t=max(1.-dehaze_*.7*mn,.3); c=(c-.94)/t+.94; c=mix(vec3(luma(c)),c,1.+dehaze_*.18); }
  else c=mix(c,vec3(.86,.87,.88),-dehaze_*(.18+.4*Lb));
  c=clamp(c,0.,1.);

  // tone
  c=pow(c,vec3(exp2(-brightness_*${glsl(BRIGHTNESS_POWER)})));
  c+=blacks_*.17*pow(1.-c,vec3(4.))+whites_*.2*c*c*c;
  c=clamp(c,0.,1.);
  c=contrast_>0.?mix(c,c*c*(3.-2.*c),contrast_*1.15):mix(c,.24+c*.5,-contrast_*.9);
  c=(clamp(c,0.,1.)*255.+.5)/256.;
  c=vec3(texture(C,vec2(c.r,.5)).r,texture(C,vec2(c.g,.5)).g,texture(C,vec2(c.b,.5)).b);

  // colour mixer
  float ch=chroma(c), h0=toHsl(c).x, ctr[9]=float[9](0.,30.,60.,120.,180.,225.,275.,320.,360.);
  vec4 adj=vec4(0.);
  for(int i=0;i<8;i++) if(h0>=ctr[i]&&h0<ctr[i+1]) adj=mix(mixer[i],mixer[(i+1)%8],smoothstep(0.,1.,(h0-ctr[i])/(ctr[i+1]-ctr[i])));
  adj*=smoothstep(.015,.14,ch);
  if(adj.xyz!=vec3(0.)){ vec3 h=toHsl(c); h.x=mod(h.x+adj.x*32.+360.,360.); h.y=clamp(h.y*(1.+adj.y),0.,1.);
    h.z=clamp(h.z+adj.z*.42*min(1.,ch*1.8)*(adj.z>0.?1.-h.z:h.z)*1.7,0.,1.); c=toRgb(h); }

  // vibrance, saturation, black and white
  c=mix(vec3(luma(c)),c,max(0.,1.+vibrance_*(1.-chroma(c))*.85));
  c=mix(vec3(luma(c)),c,max(0.,1.+saturation_));
  c=clamp(c,0.,1.);
  L=luma(c);
  c=mix(c,vec3(clamp(L+adj.w*.7*min(1.,ch*1.8)*(adj.w>0.?1.-L:L),0.,1.)),mono_);

  // colour grading, fade
  L=luma(c);
  float lean=pow(L,exp2(-gBlend.y*1.5)), e=mix(3.4,.9,gBlend.x);
  float wS=pow(1.-lean,e), wH=pow(lean,e), wM=4.*lean*(1.-lean)*.7;
  vec4 t=gS*wS+gM*wM+gH*wH+gG*.8;
  c=clamp(c+t.rgb*.42+t.a*.22,0.,1.);
  c=mix(c,c*${glsl(FADE.scale)}+${glsl(FADE.lift)},fade_);

  // vignette, grain
  vec2 q=((v-frame.xy)/frame.zw-.5)*2.; float d=length(q*mix(vec2(1.),size/max(size.x,size.y),.35))*.78;
  float from=vignetteMid_*.6, vg=smoothstep(from,from+.15+vignetteFeather_*1.3,d);
  c=vignette_<0.?c*(1.+vignette_*vg*.92):mix(c,vec3(1.),vignette_*vg*.75);
  if(grain_>0.){ float big=max(size.x,size.y), s=max(1.,big/1300.)*(.5+grainSize_*2.);
    vec2 gp=v*size/s; L=luma(c);
    float soft=(noise(gp)+noise(gp*1.9+17.))*.5-.5, rough=(hash(floor(gp*1.3))-.5)*.8;
    c+=mix(soft,rough,grainRough_*.6)*grain_*.46*clamp(big/900.,.4,1.)*(1.-.65*abs(2.*L-1.)); }
  o=vec4(clamp(c,0.,1.),1.);
}`;
