import { TFile } from 'obsidian';
import type RockyAssistant from './main';
import { snapshotTasks, completedTasks, TaskCounts } from './tasks';
import type { RockyState } from './state-machine';
/** Event listeners owned by the plugin. No polling of note contents. */
export class EventManager {
  private lastActivity=Date.now();private lastMove=0;private lastReminder=Date.now();private routineAt=new Map<RockyState,number>();
  private baseline=new Map<string,TaskCounts>();private revisions=new Map<string,number>();private disposed=false;
  private activePath:string|null=null;private ready=false;
  constructor(private plugin:RockyAssistant){}
  start():void{
    const p=this.plugin;const {workspace:w,vault:v,metadataCache:m}=p.app;
    this.activePath=w.getActiveFile()?.path??null;this.ready=true;
    if(w.getActiveFile())void this.seed(w.getActiveFile()!);
    p.registerEvent(w.on('file-open',f=>{const next=f?.path??null;if(next!==this.activePath&&next){this.baseline.delete(next);this.revisions.delete(next);}this.activePath=next;if(f?.extension==='md'){void this.seed(f);this.activity();this.routine('reading',800);}}));
    p.registerEvent(w.on('editor-change',(_editor,info)=>{
      if(!info.file||info.file.path!==this.activePath)return;this.activity();
      this.routine('writing',650);
    }));
    p.registerEvent(w.on('active-leaf-change',leaf=>{if(leaf?.getViewState().type==='search'){this.activity();this.routine('searching',1000);}}));
    p.registerEvent(v.on('create',file=>{if(this.ready&&file instanceof TFile&&file.extension==='md'){this.activity();if(p.canAutoReact())p.react('happy',p.message('created'));}}));
    p.registerEvent(v.on('rename',(file,old)=>{this.baseline.delete(old);this.revisions.delete(old);if(file instanceof TFile&&this.activePath===old){this.activePath=file.path;void this.seed(file);}}));
    p.registerEvent(v.on('delete',file=>{this.baseline.delete(file.path);this.revisions.delete(file.path);}));
    p.registerEvent(m.on('changed',(file,data)=>{
      if(file.extension!=='md'||file.path!==this.activePath)return;this.observe(file.path,data);
    }));
    p.registerDomEvent(document,'pointerdown',()=>this.activity(),{capture:true,passive:true});
    p.registerDomEvent(document,'keydown',()=>this.activity(),{capture:true});
    p.registerDomEvent(document,'wheel',()=>this.activity(),{capture:true,passive:true});
    p.registerDomEvent(document,'pointermove',()=>{const now=Date.now();if(now-this.lastMove>=1000){this.lastMove=now;this.activity();}},{capture:true,passive:true});
    // Core Search does not expose a public query-change event. Scope the fallback to its own leaf.
    p.registerDomEvent(document,'input',e=>{if(this.isSearchTarget(e.target)){this.activity();this.routine('searching',600);}},{capture:true});
    p.registerDomEvent(document,'focusin',e=>{if(this.isSearchTarget(e.target)){this.activity();this.routine('searching',1000);}},{capture:true});
    p.registerDomEvent(document,'visibilitychange',()=>{p.syncVisibility();if(!document.hidden)this.activity();});
    p.registerInterval(window.setInterval(()=>this.checkIdle(),5000));
    p.registerEvent(w.on('quit',()=>{p.beforeQuit();}));
  }
  private isSearchTarget(target:EventTarget|null):boolean{
    if(!(target instanceof HTMLElement)||!target.matches('input,textarea,[contenteditable="true"]'))return false;
    return !!target.closest('.workspace-leaf-content[data-type="search"]')||this.plugin.app.workspace.getLeavesOfType('search').some(l=>l.view.containerEl.contains(target));
  }
  activity():void{this.lastActivity=Date.now();if(this.plugin.canAutoReact()&&this.plugin.currentState==='sleeping'){this.lastReminder=Date.now();this.plugin.react('idle');}}
  resetTimers():void{this.lastActivity=Date.now();this.lastReminder=Date.now();}
  private routine(s:RockyState,throttle:number):void{
    if(!this.plugin.canAutoReact())return;const now=Date.now();const prev=this.routineAt.get(s)??0;
    if(now-prev<throttle)return;this.routineAt.set(s,now);
    if(Math.random()*100>=this.plugin.settings.frequency)return;this.plugin.react(s);
  }
  private async seed(file:TFile):Promise<void>{
    if(file.extension!=='md'||this.baseline.has(file.path))return;
    const path=file.path;const revision=this.revisions.get(path)??0;
    try{const text=await this.plugin.app.vault.cachedRead(file);if(!this.disposed&&this.activePath===path&&(this.revisions.get(path)??0)===revision&&!this.baseline.has(path))this.store(path,snapshotTasks(text));}
    catch(e){if(!this.disposed)this.plugin.reportError(e);}
  }
  private store(path:string,data:TaskCounts):void{
    this.baseline.delete(path);this.baseline.set(path,data);
    // Limit retention; data remains only in memory and is discarded on unload.
    if(this.baseline.size>12){const oldest=this.baseline.keys().next().value;if(oldest!==undefined){this.baseline.delete(oldest);this.revisions.delete(oldest);}}
  }
  private observe(path:string,text:string):void{
    this.revisions.set(path,(this.revisions.get(path)??0)+1);const after=snapshotTasks(text);const before=this.baseline.get(path);this.store(path,after);
    if(before&&completedTasks(before,after)>0&&this.plugin.canAutoReact()){this.activity();this.plugin.react('celebrating',this.plugin.message('completed'));}
  }
  private checkIdle():void{
    const p=this.plugin;if(!p.canAutoReact()||document.hidden)return;const now=Date.now(),s=p.settings;
    if(now-this.lastActivity>=s.idleMinutes*60000){if(p.currentState!=='sleeping')p.react('sleeping');return;}
    if(s.reminderMinutes>0&&now-this.lastReminder>=s.reminderMinutes*60000){this.lastReminder=now;p.react('reminder',p.message('reminder'));}
  }
  dispose():void{this.disposed=true;this.ready=false;this.baseline.clear();this.revisions.clear();}
}
