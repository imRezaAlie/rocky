/** Minimal compile-only API declarations for disconnected environments.
 * NOT shipped in runtime; normal npm build uses the real obsidian package.
 */
interface HTMLElement {
    empty():void;
    createDiv(options?:{text?:string;cls?:string;attr?:Record<string,string>}):HTMLDivElement;
    createSpan(options?:{text?:string;cls?:string;attr?:Record<string,string>}):HTMLSpanElement;
    setCssStyles(styles:Partial<CSSStyleDeclaration>):void;
    createEl<K extends keyof HTMLElementTagNameMap>(tag:K, options?:{text?:string;cls?:string;attr?:Record<string,string>}):HTMLElementTagNameMap[K];
}
declare module 'obsidian' {
  export function requireApiVersion(version:string):boolean;
  export interface EventRef{}
  export class TAbstractFile {path:string;}
  export class TFile extends TAbstractFile {extension:string;}
  export interface DataAdapter {read(path:string):Promise<string>;readBinary(path:string):Promise<ArrayBuffer>;}
  export class Vault {configDir:string;adapter:DataAdapter;cachedRead(file:TFile):Promise<string>;
    on(name:'create'|'delete',fn:(file:TAbstractFile)=>void):EventRef;
    on(name:'rename',fn:(file:TAbstractFile,oldPath:string)=>void):EventRef;}
  export class MetadataCache {on(name:'changed',fn:(file:TFile,data:string,cache:unknown)=>void):EventRef;}
  export class Editor{}
  export class View{containerEl:HTMLElement;}
  export class MarkdownView extends View{file:TFile|null;}
  export class WorkspaceLeaf{view:View;getViewState():{type:string};}
  export class Workspace {getActiveFile():TFile|null;getLeavesOfType(type:string):WorkspaceLeaf[];onLayoutReady(fn:()=>void):void;
    on(name:'file-open',fn:(file:TFile|null)=>void):EventRef;
    on(name:'editor-change',fn:(editor:Editor,info:{file:TFile|null})=>void):EventRef;
    on(name:'active-leaf-change',fn:(leaf:WorkspaceLeaf|null)=>void):EventRef;
    on(name:'quit',fn:()=>void):EventRef;}
  export class App{workspace:Workspace;vault:Vault;metadataCache:MetadataCache;}
  export class Plugin {app:App;manifest:{id:string;dir?:string};loadData():Promise<unknown>;saveData(data:unknown):Promise<void>;
    addSettingTab(tab:PluginSettingTab):void;addRibbonIcon(icon:string,title:string,callback:(e:MouseEvent)=>void):HTMLElement;
    addCommand(command:{id:string;name:string;callback:()=>void}):unknown;
    registerEvent(ref:EventRef):void;registerInterval(id:number):void;
    registerDomEvent<K extends keyof DocumentEventMap>(el:Document,type:K,cb:(e:DocumentEventMap[K])=>void,options?:boolean|AddEventListenerOptions):void;
    registerDomEvent<K extends keyof WindowEventMap>(el:Window,type:K,cb:(e:WindowEventMap[K])=>void,options?:boolean|AddEventListenerOptions):void;
    registerDomEvent<K extends keyof HTMLElementEventMap>(el:HTMLElement,type:K,cb:(e:HTMLElementEventMap[K])=>void,options?:boolean|AddEventListenerOptions):void;}
  export interface SettingDefinitionItem {
    name:string;
    desc?:string;
    render:(setting:Setting)=>void;
  }
  export class PluginSettingTab{containerEl:HTMLElement;constructor(app:App,plugin:Plugin);display():void;update():void;getSettingDefinitions():SettingDefinitionItem[];}
  class ToggleComponent{setValue(v:boolean):this;onChange(cb:(v:boolean)=>unknown):this;}
  class SliderComponent{setLimits(min:number,max:number,step:number):this;setValue(v:number):this;setDynamicTooltip():this;onChange(cb:(v:number)=>unknown):this;}
  class DropdownComponent{addOption(v:string,label:string):this;setValue(v:string):this;onChange(cb:(v:string)=>unknown):this;}
  class ButtonComponent{setButtonText(v:string):this;onClick(cb:()=>unknown):this;}
  export class Setting{settingEl:HTMLElement;controlEl:HTMLElement;constructor(el:HTMLElement);setHeading():this;setName(name:string):this;setDesc(desc:string):this;addToggle(cb:(c:ToggleComponent)=>unknown):this;addSlider(cb:(c:SliderComponent)=>unknown):this;addDropdown(cb:(c:DropdownComponent)=>unknown):this;addButton(cb:(c:ButtonComponent)=>unknown):this;}
  class MenuItem{setTitle(t:string):this;setIcon(i:string):this;onClick(cb:()=>unknown):this;}
  export class Menu{addItem(cb:(i:MenuItem)=>unknown):this;addSeparator():this;showAtPosition(p:{x:number;y:number}):this;hide():this;}
  export class Modal{constructor(app:App);contentEl:HTMLElement;open():void;close():void;}
  export class Notice{constructor(message:string);}
  export function normalizePath(path:string):string;
}
