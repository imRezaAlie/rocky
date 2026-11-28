import { App, Menu, Modal, Notice, Plugin } from 'obsidian';
import { embeddedAssets } from './embedded-assets';
import { AnimationController } from './animation-controller';
import { EventManager } from './event-manager';
import { RockySettings, normalizeSettings, RockySettingTab } from './settings';
import { RockyState, STATES } from './state-machine';
import { localAnswer } from './messages';
import { locale, translate, type Language, type UIKey, type MessageKey } from './i18n';
import { SoundController } from './sound-controller';

export default class RockyAssistant extends Plugin {
  settings:RockySettings=normalizeSettings(null);
  private root:HTMLDivElement|null=null;private dog:HTMLButtonElement|null=null;private bubble:HTMLDivElement|null=null;
  private text:HTMLDivElement|null=null;private closeButton:HTMLButtonElement|null=null;private live:HTMLDivElement|null=null;
  private animation:AnimationController|null=null;private events:EventManager|null=null;private menu:Menu|null=null;private question:QuestionModal|null=null;
  private typeTimer:number|undefined;private bubbleTimer:number|undefined;private answerTimer:number|undefined;
  private sounds:SoundController|null=null;private uiLanguage:Language|null=null;private saveChain:Promise<void>=Promise.resolve();private disposed=false;private temporaryHidden=false;private assetWarned=false;
  private drag:{id:number;startX:number;startY:number;left:number;top:number;moved:boolean}|null=null;private ignoreClickUntil=0;
  get currentState():RockyState{return this.animation?.state??'idle';}
  private tr(key:UIKey):string{return translate(this.settings.language,key);}
  message(k:MessageKey):string{return locale(this.settings.language).messages[k];}
  async onload():Promise<void>{
    try{this.settings=normalizeSettings(await this.loadData());}catch{new Notice(this.tr('loadError'));}
    if(this.disposed)return;
    this.addSettingTab(new RockySettingTab(this.app,this));
    this.addRibbonIcon('dog','Rocky Assistant',()=>this.toggle());
    this.addCommand({id:'toggle',name:this.tr('toggle'),callback:()=>this.toggle()});
    this.addCommand({id:'ask',name:this.tr('askCommand'),callback:()=>this.ask()});
    this.addCommand({id:'tip',name:this.tr('tip'),callback:()=>this.manual('thinking',this.message('tip'))});
    this.addCommand({id:'reset-position',name:this.tr('resetPosition'),callback:()=>{this.settings.position=null;void this.applySettings();}});
    for(const s of STATES)this.addCommand({id:`animate-${s}`,name:`${this.tr('animation')}: ${locale(this.settings.language).states[s]}`,callback:()=>this.manual(s)});
    this.addCommand({id:'preview-sound',name:this.tr('preview'),callback:()=>{void this.previewSound();}});
    // Stable bilingual command names remain searchable regardless of the current language.
    this.addCommand({id:'language-en',name:'Switch language to English / تغییر زبان به انگلیسی',callback:()=>{this.settings.language='en';void this.applySettings();}});
    this.addCommand({id:'language-fa',name:'Switch language to Persian / تغییر زبان به فارسی',callback:()=>{this.settings.language='fa';void this.applySettings();}});
    this.app.workspace.onLayoutReady(()=>{if(!this.disposed)void this.mount();});
  }
  private async mount():Promise<void>{
    if(this.root||this.disposed)return;
    const root=document.createElement('div');root.className='rocky-assistant';root.setAttribute('data-rocky-assistant','');
    const dog=document.createElement('button');dog.type='button';dog.className='rocky-dog';dog.setAttribute('aria-haspopup','menu');
    const canvas=document.createElement('canvas');canvas.width=96;canvas.height=96;canvas.setAttribute('aria-hidden','true');dog.append(canvas);
    const bubble=document.createElement('div');bubble.className='rocky-bubble';bubble.hidden=true;
    const close=document.createElement('button');close.type='button';close.className='rocky-bubble-close';close.textContent='×';
    const text=document.createElement('div');text.className='rocky-bubble-text';text.dir='auto';bubble.append(text,close);
    const live=document.createElement('div');live.className='rocky-sr-only';live.setAttribute('role','status');live.setAttribute('aria-live','polite');
    root.append(dog,bubble,live);document.body.append(root);Object.assign(this,{root,dog,bubble,text,live,closeButton:close});
    this.registerDomEvent(close,'click',e=>{e.stopPropagation();this.hideBubble();});
    this.registerDomEvent(dog,'click',e=>{if(e.detail!==0&&Date.now()<this.ignoreClickUntil)return;this.openMenu(e.clientX,e.clientY,e.detail===0);});
    this.registerDomEvent(dog,'contextmenu',e=>{e.preventDefault();this.openMenu(e.clientX,e.clientY);});
    this.registerDomEvent(dog,'pointerdown',e=>this.dragStart(e));this.registerDomEvent(dog,'pointermove',e=>this.dragMove(e));
    this.registerDomEvent(dog,'pointerup',e=>this.dragEnd(e,true));this.registerDomEvent(dog,'pointercancel',e=>this.dragEnd(e,false));
    this.registerDomEvent(dog,'lostpointercapture',e=>this.dragEnd(e,false));
    this.registerDomEvent(window,'resize',()=>{this.position();this.positionBubble();});
    this.registerDomEvent(window,'blur',()=>{if(this.drag)this.cancelDrag();});
    this.sounds=new SoundController(embeddedAssets,'sounds',()=>this.settings);
    this.registerDomEvent(document,'pointerdown',()=>this.sounds?.unlock(),{capture:true,passive:true});
    this.registerDomEvent(document,'keydown',()=>this.sounds?.unlock(),{capture:true});
    this.animation=new AnimationController(canvas,embeddedAssets,'animations',()=>this.settings,s=>this.stateChanged(s),()=>this.finishGoodbye(),e=>this.assetError(e));
    this.updateUI();this.syncVisibility();
    await this.animation.initialize(); if(this.disposed)return;
    this.events=new EventManager(this);this.events.start();
    if(this.settings.enabled&&!this.assetWarned)this.react('greeting',this.message('greeting'),true);
    else this.animation.refresh();
  }
  canAutoReact():boolean{return !!this.root&&!this.disposed&&this.settings.enabled&&this.settings.autoReact&&!this.temporaryHidden&&!document.hidden&&this.currentState!=='goodbye';}
  syncVisibility():void{if(this.root)this.root.hidden=!this.settings.enabled||this.temporaryHidden;this.animation?.setPaused(!this.settings.enabled||this.temporaryHidden||document.hidden);if(this.root?.hidden)this.hideBubble();if(this.root?.hidden||document.hidden)this.sounds?.stop();}
  private updateUI():void{
    if(!this.root||!this.dog)return;
    if(this.uiLanguage!==this.settings.language){this.hideBubble();this.menu?.hide();this.question?.close();this.uiLanguage=this.settings.language;}
    this.root.dir=locale(this.settings.language).dir;this.root.lang=this.settings.language;
    this.root.style.setProperty('--rocky-size',`${this.actualSize()}px`);
    this.dog.setAttribute('aria-label',this.tr('dogLabel'));
    if(this.closeButton)this.closeButton.setAttribute('aria-label',this.tr('close'));
    this.stateChanged(this.currentState);this.position();this.positionBubble();this.syncVisibility();if(!this.settings.bubbles)this.hideBubble();
  }
  private actualSize():number{return Math.max(48,Math.min(this.settings.size,window.innerWidth-24,window.innerHeight-24));}
  private bounds(){const size=this.actualSize();return {size,min:12,x:Math.max(0,window.innerWidth-size-24),y:Math.max(0,window.innerHeight-size-24)};}
  private position():void{if(!this.root)return;const b=this.bounds();this.root.style.setProperty('--rocky-size',`${b.size}px`);const p=this.settings.position??{x:1,y:1};this.root.style.left=`${b.min+p.x*b.x}px`;this.root.style.top=`${b.min+p.y*b.y}px`;}
  private positionBubble():void{
    if(!this.bubble||!this.root||this.bubble.hidden)return;
    const r=this.root.getBoundingClientRect(),b=this.bubble,w=b.offsetWidth;
    const left=Math.max(8-r.left,Math.min((r.width-w)/2,window.innerWidth-8-r.left-w));
    b.style.left=`${left}px`;b.style.setProperty('--rocky-arrow-x',`${Math.max(18,Math.min(w-18,r.width/2-left))}px`);
    const above=r.top-10;const below=window.innerHeight-r.bottom-10;const useAbove=above>=Math.min(b.scrollHeight+16,100)||above>=below;
    b.dataset.side=useAbove?'above':'below';b.style.setProperty('--rocky-bubble-space',`${Math.max(42,(useAbove?above:below)-8)}px`);
  }
  private dragStart(e:PointerEvent):void{if(e.button!==0||!e.isPrimary||!this.root||!this.dog)return;const r=this.root.getBoundingClientRect();this.drag={id:e.pointerId,startX:e.clientX,startY:e.clientY,left:r.left,top:r.top,moved:false};this.dog.setPointerCapture(e.pointerId);}
  private dragMove(e:PointerEvent):void{
    const d=this.drag;if(!d||d.id!==e.pointerId||!this.root)return;const dx=e.clientX-d.startX,dy=e.clientY-d.startY;if(!d.moved&&Math.hypot(dx,dy)<5)return;
    d.moved=true;this.root.classList.add('rocky-dragging');const b=this.bounds();
    this.root.style.left=`${Math.min(b.min+b.x,Math.max(b.min,d.left+dx))}px`;this.root.style.top=`${Math.min(b.min+b.y,Math.max(b.min,d.top+dy))}px`;this.positionBubble();
  }
  private dragEnd(e:PointerEvent,save:boolean):void{const d=this.drag;if(!d||d.id!==e.pointerId)return;this.drag=null;this.root?.classList.remove('rocky-dragging');if(this.dog?.hasPointerCapture(e.pointerId))this.dog.releasePointerCapture(e.pointerId);if(!d.moved)return;this.ignoreClickUntil=Date.now()+350;if(save&&this.root){const b=this.bounds();const r=this.root.getBoundingClientRect();this.settings.position={x:b.x?Math.max(0,Math.min(1,(r.left-b.min)/b.x)):1,y:b.y?Math.max(0,Math.min(1,(r.top-b.min)/b.y)):1};void this.saveSettings();}else this.position();this.positionBubble();}
  private cancelDrag():void{const d=this.drag;this.drag=null;if(d&&this.dog?.hasPointerCapture(d.id))this.dog.releasePointerCapture(d.id);this.root?.classList.remove('rocky-dragging');this.position();this.positionBubble();}
  private stateChanged(s:RockyState):void{if(this.root)this.root.dataset.state=s;if(this.dog)this.dog.title=`Rocky · ${locale(this.settings.language).states[s]}`;}
  react(s:RockyState,text?:string,force=false):boolean{
    if(!this.animation||!this.settings.enabled||this.temporaryHidden||this.disposed)return false;
    const prev=this.currentState;const accepted=this.animation.request(s,{force});
    if(accepted){if(text)this.showBubble(text,s==='goodbye'?2200:6500);else if(s==='sleeping')this.hideBubble();if(prev!==s||force){this.sounds?.stop();this.sounds?.react(s,force);}}
    return accepted;
  }
  private ensureVisible():void{if(!this.settings.enabled){this.settings.enabled=true;void this.saveSettings();}this.temporaryHidden=false;this.syncVisibility();this.events?.resetTimers();}
  private manual(s:RockyState,text?:string):void{
    if(!this.animation)return;this.clearAnswer();this.ensureVisible();
    const defaults:Partial<Record<RockyState,MessageKey>>={greeting:'greeting',thinking:'thinking',happy:'created',celebrating:'completed',reminder:'reminder',error:'error',goodbye:'goodbye'};
    this.react(s,text??(defaults[s]?this.message(defaults[s]!):undefined),true);
  }
  private toggle():void{if(!this.root)return;if(!this.settings.enabled||this.temporaryHidden||this.currentState==='goodbye')this.manual('greeting');else this.manual('goodbye');}
  private finishGoodbye():void{this.temporaryHidden=true;this.syncVisibility();}
  beforeQuit():void{if(this.settings.enabled&&!this.temporaryHidden)this.react('goodbye',undefined,true);}
  private openMenu(x:number,y:number,keyboard=false):void{
    if(!this.root||!this.settings.enabled)return;this.menu?.hide();const menu=new Menu();this.menu=menu;
    const add=(key:UIKey,icon:string,fn:()=>void)=>menu.addItem(item=>item.setTitle(this.tr(key)).setIcon(icon).onClick(fn));
    add('ask','message-circle',()=>this.ask());add('tip','lightbulb',()=>this.manual('thinking',this.message('tip')));
    add('reminder','bell',()=>this.manual('reminder'));add('close','x',()=>this.hideBubble());
    menu.addSeparator();for(const s of STATES)menu.addItem(item=>item.setTitle(`${locale(this.settings.language).states[s]}${s===this.currentState?' ✓':''}`).onClick(()=>this.manual(s)));
    menu.addSeparator();add('preview','volume-2',()=>{void this.previewSound();});add('resetPosition','move',()=>{this.settings.position=null;void this.applySettings();});
    if(keyboard){const r=this.root.getBoundingClientRect();x=r.left+r.width/2;y=r.top;}
    menu.showAtPosition({x,y});
  }
  private ask():void{if(!this.animation)return;this.ensureVisible();if(this.currentState==='goodbye')this.react('idle',undefined,true);this.question?.close();this.question=new QuestionModal(this.app,this.settings.language,q=>this.answer(q),()=>{this.question=null;});this.question.open();}
  private answer(q:string):void{this.clearAnswer();this.manual('thinking',this.message('thinking'));this.answerTimer=window.setTimeout(()=>{this.answerTimer=undefined;if(this.disposed||this.temporaryHidden||!this.settings.enabled)return;const answer=localAnswer(q);this.react(answer==='fallback'?'confused':'idle',this.message(answer),true);},1100);}
  private clearAnswer():void{if(this.answerTimer!==undefined){window.clearTimeout(this.answerTimer);this.answerTimer=undefined;}}
  private showBubble(message:string,ms:number):void{
    if(!this.settings.bubbles||!this.bubble||!this.text||!this.live||this.root?.hidden)return;
    this.hideBubble();const full=message.slice(0,500);this.bubble.hidden=false;this.live.textContent=full;
    const chars=Array.from(full);let i=0;const reduce=this.settings.reducedMotion||window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    // Reserve final height during typewriter animation, preventing excessive repositioning.
    this.text.textContent=full;this.positionBubble();
    if(this.settings.typing&&!reduce){this.text.style.minHeight=`${this.text.offsetHeight}px`;this.text.textContent='';const tick=()=>{if(!this.text||this.disposed)return;this.text.textContent=chars.slice(0,++i).join('');if(i<chars.length)this.typeTimer=window.setTimeout(tick,24);else this.typeTimer=undefined;};tick();}
    const typingTime=this.settings.typing&&!reduce?chars.length*24:0;this.bubbleTimer=window.setTimeout(()=>this.hideBubble(),Math.max(ms,typingTime+2800));
  }
  private hideBubble():void{if(this.typeTimer!==undefined)window.clearTimeout(this.typeTimer);if(this.bubbleTimer!==undefined)window.clearTimeout(this.bubbleTimer);this.typeTimer=this.bubbleTimer=undefined;if(this.bubble)this.bubble.hidden=true;if(this.text){this.text.textContent='';this.text.style.minHeight='';}if(this.live)this.live.textContent='';}
  async previewSound():Promise<void>{if(!this.sounds)return;const ok=await this.sounds.play('bark',true);if(!ok&&!this.disposed)new Notice(this.tr('soundError'));}
  private assetError(_e:unknown):void{if(this.assetWarned||this.disposed)return;this.assetWarned=true;new Notice(this.tr('assetError'));this.reportError(_e);}
  reportError(_e:unknown):void{if(!this.disposed){if(this.settings.enabled&&!this.temporaryHidden)this.react('error',this.message('error'));}}
  private saveSettings():Promise<void>{const copy=JSON.parse(JSON.stringify(this.settings)) as RockySettings;this.saveChain=this.saveChain.catch(()=>{}).then(()=>this.saveData(copy)).catch(()=>{if(!this.disposed)new Notice(this.tr('saveError'));});return this.saveChain;}
  async applySettings():Promise<void>{this.settings=normalizeSettings(this.settings);if(!this.settings.enabled){this.clearAnswer();this.question?.close();this.menu?.hide();}this.updateUI();this.sounds?.refresh();this.animation?.refresh();this.events?.resetTimers();await this.saveSettings();}
  onunload():void{this.disposed=true;this.events?.dispose();this.animation?.dispose();this.clearAnswer();this.hideBubble();this.menu?.hide();this.question?.close();this.root?.remove();this.root=null;this.sounds?.dispose();this.sounds=null;}
}
class QuestionModal extends Modal {
  constructor(app:App,private language:Language,private submit:(q:string)=>void,private closed:()=>void){super(app);}
  onOpen():void{const c=this.contentEl;const pack=locale(this.language),t=pack.ui;c.dir=pack.dir;c.lang=this.language;c.empty();c.createEl('h2',{text:t.ask});c.createEl('p',{text:t.askHint});
    const form=c.createEl('form');form.className='rocky-question-form';const input=form.createEl('input',{attr:{type:'text',placeholder:t.placeholder,maxlength:'250',dir:'auto','aria-label':t.question}});const button=form.createEl('button',{text:t.submit,attr:{type:'submit'}});button.classList.add('mod-cta');
    form.addEventListener('submit',e=>{e.preventDefault();const q=input.value.trim();if(q){this.close();this.submit(q);}});input.focus();}
  onClose():void{this.contentEl.empty();this.closed();}
}
