import { App, PluginSettingTab, Setting } from 'obsidian';
import type RockyAssistant from './main';
import { type Language, type UIKey, normalizeLanguage, languages, locale } from './i18n';
export interface RockySettings {
  enabled:boolean; size:number; speed:number; frequency:number; sound:boolean; volume:number; language:Language;
  position:{x:number;y:number}|null; idleMinutes:number; reminderMinutes:number;
  typing:boolean; bubbles:boolean; autoReact:boolean; reducedMotion:boolean;
}
export const DEFAULT_SETTINGS:RockySettings={enabled:true,size:144,speed:1,frequency:100,sound:false,volume:40,language:'en',position:null,idleMinutes:5,reminderMinutes:0,typing:true,bubbles:true,autoReact:true,reducedMotion:false};
const clamp=(v:unknown,min:number,max:number,fallback:number)=>typeof v==='number'&&Number.isFinite(v)?Math.min(max,Math.max(min,v)):fallback;
export function normalizeSettings(raw:unknown):RockySettings {
  const r=raw && typeof raw==='object'?raw as Partial<RockySettings>:{}; const d={...DEFAULT_SETTINGS};
  for(const k of ['enabled','sound','typing','bubbles','autoReact','reducedMotion'] as const) if(typeof r[k]==='boolean') d[k]=r[k]!;
  d.size=clamp(r.size,72,240,d.size); d.speed=clamp(r.speed,.5,2,d.speed); d.frequency=clamp(r.frequency,0,100,d.frequency);d.volume=clamp(r.volume,0,100,d.volume);
  d.idleMinutes=clamp(r.idleMinutes,1,60,d.idleMinutes); d.reminderMinutes=clamp(r.reminderMinutes,0,120,d.reminderMinutes);
  d.language=normalizeLanguage(r.language);
  if(r.position && Number.isFinite(r.position.x)&&Number.isFinite(r.position.y)) d.position={x:clamp(r.position.x,0,1,1),y:clamp(r.position.y,0,1,1)};
  return d;
}
export class RockySettingTab extends PluginSettingTab {
  constructor(app:App,private rocky:RockyAssistant){super(app,rocky);}
  display():void {
    const {containerEl:c}=this; c.empty();const pack=locale(this.rocky.settings.language);const t=(k:UIKey)=>pack.ui[k];c.dir=pack.dir;c.lang=this.rocky.settings.language;
    c.createEl('h2',{text:'Rocky Assistant'});c.createEl('p',{text:t('intro')});
    const change=async<K extends keyof RockySettings>(k:K,v:RockySettings[K])=>{this.rocky.settings[k]=v; await this.rocky.applySettings();};
    const toggle=(k:'enabled'|'sound'|'typing'|'bubbles'|'autoReact'|'reducedMotion',desc?:UIKey)=>{const s=new Setting(c).setName(t(k));if(desc)s.setDesc(t(desc));s.addToggle(x=>x.setValue(this.rocky.settings[k]).onChange(v=>change(k,v)));};
    const slider=(k:'size'|'speed'|'frequency'|'idleMinutes'|'reminderMinutes'|'volume',min:number,max:number,step:number,desc?:UIKey)=>{const s=new Setting(c).setName(t(k));if(desc)s.setDesc(t(desc));s.addSlider(x=>x.setLimits(min,max,step).setValue(this.rocky.settings[k]).setDynamicTooltip().onChange(v=>change(k,v)));};
    new Setting(c).setName(t('language')).setDesc(t('languageHint')).addDropdown(x=>{for(const l of languages())x.addOption(l.id,l.name);x.setValue(this.rocky.settings.language).onChange(async v=>{await change('language',normalizeLanguage(v));this.display();});});
    toggle('enabled');toggle('autoReact');slider('size',72,240,12);slider('speed',.5,2,.25);slider('frequency',0,100,10,'frequencyHint');slider('idleMinutes',1,60,1);slider('reminderMinutes',0,120,5,'reminderHint');
    toggle('sound','soundHint');slider('volume',0,100,5);new Setting(c).setName(t('preview')).addButton(x=>x.setButtonText(t('play')).onClick(()=>this.rocky.previewSound()));
    toggle('bubbles');toggle('typing');toggle('reducedMotion');new Setting(c).setName(t('resetPosition')).addButton(x=>x.setButtonText(t('bottomRight')).onClick(()=>change('position',null)));
  }
  hide():void{this.containerEl.removeAttribute('dir');this.containerEl.removeAttribute('lang');}
}
