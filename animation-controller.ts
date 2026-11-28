import type { AssetSource } from './embedded-assets';
import { RockyFSM, RockyState, STATE_SPEC, STATES, RequestOptions } from './state-machine';
import type { RockySettings } from './settings';
export interface SpriteSpec { file:string; frames:number; frameWidth:number; frameHeight:number; fps:number; frameMs?:number[]; }
const FPS=[10,12,12,12,12,12,14,16,12,10,8,12,12,12];
const FRAMES=[32,24,28,28,24,28,24,32,24,28,32,24,24,32];
const defaults=():Record<RockyState,SpriteSpec>=>Object.fromEntries(STATES.map((s,i)=>[s,{file:`${s}.png`,frames:FRAMES[i],frameWidth:96,frameHeight:96,fps:FPS[i]}])) as Record<RockyState,SpriteSpec>;
/** Single low-frequency animation timer; no requestAnimationFrame or permanent 60 Hz loop. */
export class AnimationController {
  readonly fsm=new RockyFSM(); private specs=defaults(); private images=new Map<RockyState,HTMLImageElement>();
  private pending=new Map<RockyState,Promise<void>>(); private urls=new Set<string>(); private timer:number|undefined;
  private frame=0; private frameAt=0; private paused=false; private disposed=false; private goodbyeSent=false;
  private ctx:CanvasRenderingContext2D|null;
  constructor(private canvas:HTMLCanvasElement,private adapter:AssetSource,private folder:string,
    private settings:()=>RockySettings,private changed:(s:RockyState)=>void,private gone:()=>void,private assetFailure:(e:unknown)=>void){
    this.ctx=canvas.getContext('2d');
  }
  get state(){return this.fsm.state;}
  async initialize():Promise<void>{
    try{
      const raw:unknown=JSON.parse(await this.adapter.read(`${this.folder}/sprites.json`));
      if(!raw||typeof raw!=='object') throw Error('Invalid sprites.json');
      for(const s of STATES){
        const r=(raw as Record<string,Partial<SpriteSpec>>)[s]; if(!r)continue;
        if(typeof r.file!=='string'||!/^[-_a-zA-Z0-9]+\.png$/.test(r.file)||!Number.isInteger(r.frames)||r.frames!<1||r.frames!>120||!Number.isInteger(r.frameWidth)||r.frameWidth!<8||r.frameWidth!>512||!Number.isInteger(r.frameHeight)||r.frameHeight!<8||r.frameHeight!>512||typeof r.fps!=='number'||!Number.isFinite(r.fps)||r.fps<1||r.fps>30||r.frames!*r.frameWidth!>16384) throw Error(`Invalid sprite: ${s}`);
        if(r.frameMs!==undefined&&(!Array.isArray(r.frameMs)||r.frameMs.length!==r.frames||!r.frameMs.every(v=>typeof v==='number'&&Number.isFinite(v)&&v>=25&&v<=5000)))throw Error(`Invalid frame timing: ${s}`);
        this.specs[s]=r as SpriteSpec;
      }
    }catch(e){if(!this.disposed)this.assetFailure(e);}
    if(this.disposed)return;
    await this.load('idle'); if(this.disposed)return; this.draw();
  }
  private load(s:RockyState):Promise<void>{
    if(this.images.has(s))return Promise.resolve(); const old=this.pending.get(s);if(old)return old;
    const p=(async()=>{
      let url:string|undefined;
      try{
        const bytes=await this.adapter.readBinary(`${this.folder}/${this.specs[s].file}`); if(this.disposed)return;
        url=URL.createObjectURL(new Blob([bytes],{type:'image/png'}));this.urls.add(url);
        const image=new Image(); image.src=url; await image.decode(); if(this.disposed)return;
        const spec=this.specs[s];if(image.naturalWidth!==spec.frames*spec.frameWidth||image.naturalHeight!==spec.frameHeight)throw Error(`Sprite dimensions: ${s}`);
        this.images.set(s,image); if(this.state===s)this.draw();
      }catch(e){if(!this.disposed)this.assetFailure(e);}
      finally{if(url){URL.revokeObjectURL(url);this.urls.delete(url);}}
    })();
    // Keep failed attempts cached until reload, avoiding repeated disk reads/errors.
    this.pending.set(s,p); return p;
  }
  request(s:RockyState,options:RequestOptions={}):boolean{
    if(this.disposed)return false; const previous=this.state; const now=performance.now();
    // Finish the complete authored cycle even at slower animation speeds.
    const policy=STATE_SPEC[s],spec=this.specs[s];const cycle=(spec.frameMs?.reduce((a,b)=>a+b,0)??spec.frames*1000/spec.fps)/this.settings().speed;
    const duration=options.duration??(policy.duration===0?0:policy.loop?Math.max(policy.duration,cycle):cycle+100);
    if(!this.fsm.request(s,now,{...options,duration}))return false;
    if(s!==previous||options.force){this.frame=0;this.frameAt=now;this.goodbyeSent=false;this.changed(s);this.draw();void this.load(s);}
    this.schedule();return true;
  }
  refresh():void{this.draw();this.schedule();}
  setPaused(v:boolean):void{if(v===this.paused)return;this.paused=v;this.clear();if(!v){this.frameAt=performance.now();this.tick();}}
  private reduced():boolean{return this.settings().reducedMotion||window.matchMedia('(prefers-reduced-motion: reduce)').matches;}
  private interval():number{const spec=this.specs[this.state];return (spec.frameMs?.[this.frame]??1000/spec.fps)/this.settings().speed;}
  private clear():void{if(this.timer!==undefined){window.clearTimeout(this.timer);this.timer=undefined;}}
  private schedule():void{
    this.clear();if(this.disposed||this.paused||this.goodbyeSent)return;
    const now=performance.now(); const remaining=this.fsm.deadline-now;
    const spec=this.specs[this.state];const animated=this.state==='goodbye'||(!this.reduced()&&(STATE_SPEC[this.state].loop||this.frame<spec.frames-1));
    const wait=Math.min(remaining,animated?Math.max(1,this.frameAt+this.interval()-now):Infinity);
    if(Number.isFinite(wait))this.timer=window.setTimeout(()=>this.tick(),Math.max(1,wait));
  }
  private tick():void{
    this.timer=undefined;if(this.disposed||this.paused)return;const now=performance.now();
    if(this.fsm.expire(now)){this.frame=0;this.frameAt=now;this.changed('idle');this.draw();void this.load('idle');}
    else if(now>=this.frameAt+this.interval()){
      const s=this.state;const spec=this.specs[s]; this.frameAt=now;
      if(s==='goodbye'&&(this.reduced()||this.frame>=spec.frames-1)){
        this.goodbyeSent=true;this.gone();return;
      }
      if(!this.reduced()){this.frame=STATE_SPEC[s].loop?(this.frame+1)%spec.frames:Math.min(this.frame+1,spec.frames-1);this.draw();}
    }
    this.schedule();
  }
  private draw():void{
    const actual=this.images.has(this.state)?this.state:'idle';const spec=this.specs[actual]; const image=this.images.get(actual);
    if(this.canvas.width!==spec.frameWidth)this.canvas.width=spec.frameWidth;if(this.canvas.height!==spec.frameHeight)this.canvas.height=spec.frameHeight;
    const ctx=this.ctx;if(!ctx)return;ctx.imageSmoothingEnabled=false;ctx.clearRect(0,0,this.canvas.width,this.canvas.height);
    if(image){const i=actual===this.state&&!this.reduced()?this.frame%spec.frames:0;ctx.drawImage(image,i*spec.frameWidth,0,spec.frameWidth,spec.frameHeight,0,0,spec.frameWidth,spec.frameHeight);}
    else { // emergency local silhouette, never leaves an invisible click target
      ctx.fillStyle='#f7c74c';ctx.fillRect(24,30,42,44);ctx.fillStyle='#24201b';ctx.fillRect(16,35,18,8);ctx.fillRect(53,22,13,32);ctx.fillRect(33,33,5,5);ctx.fillStyle='#d53532';ctx.fillRect(24,53,36,5);
    }
  }
  dispose():void{this.disposed=true;this.clear();for(const u of this.urls)URL.revokeObjectURL(u);this.urls.clear();this.images.clear();this.pending.clear();}
}
