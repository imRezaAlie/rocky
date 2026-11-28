import type { AssetSource } from './embedded-assets';
import type { RockyState } from './state-machine';
import type { RockySettings } from './settings';
export const SOUND_FILES=['bark','happy','celebrate','whine','snore','yip','pant'] as const;
export type SoundName=typeof SOUND_FILES[number];
export const STATE_SOUND:Partial<Record<RockyState,SoundName>>={greeting:'bark',happy:'happy',celebrating:'celebrate',confused:'yip',sad:'whine',sleeping:'snore',reminder:'bark',error:'yip',goodbye:'pant'};
/** Short local clips; one active source, lazy decoding, no continuous audio. */
export class SoundController {
  private ctx:AudioContext|null=null;private buffers=new Map<SoundName,Promise<AudioBuffer>>();private source:AudioBufferSourceNode|null=null;private gain:GainNode|null=null;
  private disposed=false;private generation=0;private lastPlayed=-Infinity;
  constructor(private adapter:AssetSource,private folder:string,private settings:()=>RockySettings){}
  private context():AudioContext|null{if(this.disposed)return null;try{if(!this.ctx&&window.AudioContext)this.ctx=new window.AudioContext();return this.ctx;}catch{return null;}}
  unlock():void{if(!this.settings().sound||this.disposed||document.hidden)return;const c=this.context();if(c?.state==='suspended')void c.resume().catch(()=>{});}
  private buffer(c:AudioContext,name:SoundName):Promise<AudioBuffer>{let p=this.buffers.get(name);if(!p){p=this.adapter.readBinary(`${this.folder}/${name}.wav`).then(b=>c.decodeAudioData(b)).catch(e=>{this.buffers.delete(name);throw e;});this.buffers.set(name,p);}return p;}
  react(s:RockyState,force=false):void{const name=STATE_SOUND[s];if(!name||!this.settings().sound||document.hidden||(!force&&Date.now()-this.lastPlayed<900))return;void this.play(name,false);}
  async play(name:SoundName,preview=false):Promise<boolean>{
    if(this.disposed||document.hidden||(!preview&&!this.settings().sound))return false;
    const c=this.context();if(!c)return false;const token=++this.generation;
    try{
      if(c.state==='suspended'){
        // Automatic events must not queue a surprise sound until the next gesture.
        if(!preview)return false;
        let timeout:number|undefined;try{await Promise.race([c.resume(),new Promise<void>((_,reject)=>{timeout=window.setTimeout(()=>reject(Error('audio blocked')),600);})]);}finally{if(timeout!==undefined)window.clearTimeout(timeout);}
      }
      const b=await this.buffer(c,name);
      if(token!==this.generation||this.disposed||document.hidden||(!preview&&!this.settings().sound)||c.state!=='running')return false;
      this.stopSource();const source=c.createBufferSource(),gain=c.createGain();source.buffer=b;gain.gain.value=this.settings().volume/100;
      source.connect(gain);gain.connect(c.destination);this.source=source;this.gain=gain;
      source.onended=()=>{source.disconnect();gain.disconnect();if(this.source===source){this.source=null;this.gain=null;}};
      source.start();this.lastPlayed=Date.now();return true;
    }catch{return false;}
  }
  private stopSource():void{const s=this.source,g=this.gain;this.source=null;this.gain=null;if(s){try{s.stop();}catch{/* The audio source may already be stopped. Continue cleanup. */}s.disconnect();}g?.disconnect();}
  refresh():void{if(!this.settings().sound||!this.settings().enabled||document.hidden)this.stop();else if(this.gain&&this.ctx)this.gain.gain.setTargetAtTime(this.settings().volume/100,this.ctx.currentTime,.025);}
  stop():void{this.generation++;this.stopSource();}
  dispose():void{this.disposed=true;this.stop();this.buffers.clear();if(this.ctx)void this.ctx.close().catch(()=>{});this.ctx=null;}
}
