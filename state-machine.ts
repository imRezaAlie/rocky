export const STATES = ['idle','greeting','thinking','reading','writing','searching','happy','celebrating','confused','sad','sleeping','reminder','error','goodbye'] as const;
export type RockyState = typeof STATES[number];
export interface StateSpec { priority: number; duration: number; loop: boolean; }
export const STATE_SPEC: Record<RockyState,StateSpec> = {
  idle:{priority:0,duration:0,loop:true}, greeting:{priority:60,duration:2400,loop:false},
  thinking:{priority:45,duration:2500,loop:true}, reading:{priority:20,duration:4200,loop:true},
  writing:{priority:30,duration:1800,loop:true}, searching:{priority:35,duration:2200,loop:true},
  happy:{priority:65,duration:2200,loop:false}, celebrating:{priority:80,duration:2600,loop:false},
  confused:{priority:55,duration:2200,loop:false}, sad:{priority:55,duration:2600,loop:false},
  sleeping:{priority:10,duration:0,loop:true}, reminder:{priority:70,duration:2800,loop:false},
  error:{priority:90,duration:2600,loop:false}, goodbye:{priority:100,duration:0,loop:false},
};
export interface RequestOptions { force?: boolean; duration?: number; }
/** Pure transition policy; animation clock belongs to AnimationController. */
export class RockyFSM {
  state:RockyState='idle'; deadline=Infinity;
  request(next:RockyState, now:number, options:RequestOptions={}):boolean {
    if(!options.force && this.state==='goodbye') return false;
    if(!options.force && this.state!=='sleeping' && now<this.deadline && STATE_SPEC[next].priority<STATE_SPEC[this.state].priority) return false;
    const duration=options.duration??STATE_SPEC[next].duration;
    this.state=next; this.deadline=duration>0?now+duration:Infinity; return true;
  }
  expire(now:number):boolean {
    if(now<this.deadline) return false;
    return this.request('idle',now,{force:true});
  }
}
