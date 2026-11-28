const test=require('node:test');const assert=require('node:assert/strict');const Module=require('node:module');const fs=require('node:fs');const path=require('node:path');
// Only the API boundaries used here are mocked; this is not an Obsidian emulator.
class Plugin{};class TFile{constructor(path){this.path=path;this.extension=path.split('.').pop();}}
let supportsModernSettings=true;
const oldLoad=Module._load;Module._load=function(id,...args){if(id==='obsidian')return {Plugin,PluginSettingTab:class{},Modal:class{},TFile,requireApiVersion:version=>{assert.equal(version,'1.13.0');return supportsModernSettings;},normalizePath:s=>s};return oldLoad.call(this,id,...args);};
const {RockyFSM,STATE_SPEC,STATES}=require('../.offline-build/state-machine.js');
const {snapshotTasks,completedTasks}=require('../.offline-build/tasks.js');
const {normalizeSettings}=require('../.offline-build/settings.js');
const {localAnswer}=require('../.offline-build/messages.js');
const {EventManager}=require('../.offline-build/event-manager.js');
const {AnimationController}=require('../.offline-build/animation-controller.js');
const diff=(a,b)=>completedTasks(snapshotTasks(a),snapshotTasks(b));
test('all fourteen states have policies and idle is initial',()=>{assert.equal(STATES.length,14);for(const s of STATES)assert.ok(STATE_SPEC[s]);assert.equal(new RockyFSM().state,'idle');});
test('high-priority celebration interrupts writing and blocks routine events',()=>{const f=new RockyFSM();assert.ok(f.request('writing',0));assert.ok(f.request('celebrating',100));assert.equal(f.request('reading',500),false);assert.equal(f.state,'celebrating');assert.equal(f.expire(2699),false);assert.ok(f.expire(2700));assert.equal(f.state,'idle');});
test('same state extends the deadline; manual force overrides priority',()=>{const f=new RockyFSM();f.request('writing',0);f.request('writing',500);assert.equal(f.deadline,2300);f.request('error',600);assert.ok(f.request('reading',700,{force:true}));assert.equal(f.state,'reading');});
test('sleep wakes and goodbye is terminal unless manually overridden',()=>{const f=new RockyFSM();f.request('sleeping',0);assert.ok(f.request('idle',100));f.request('goodbye',200);assert.equal(f.request('happy',5000),false);assert.ok(f.request('greeting',6000,{force:true}));});
test('one task changed to checked (including uppercase and Persian)',()=>{assert.equal(diff('- [ ] خرید','- [X] خرید'),1);assert.equal(diff('- [ ] a\n- [ ] b','- [x] a\n- [x] b'),2);});
test('adding an already checked task, deleting, or unchecking is not completion',()=>{assert.equal(diff('- [ ] a','- [ ] a\n- [x] b'),0);assert.equal(diff('- [ ] a',''),0);assert.equal(diff('- [x] a','- [ ] a'),0);assert.equal(diff('- [ ] a','- [x] b'),0);});
test('duplicate task titles are counted by multiset, not falsely celebrated',()=>{assert.equal(diff('- [ ] a\n- [ ] a','- [ ] a\n- [x] a'),1);assert.equal(diff('- [ ] a','- [ ] a\n- [x] a'),0);});
test('fenced code and frontmatter are excluded; ordered and quoted tasks work',()=>{assert.equal(diff('```md\n- [ ] fake\n```','```md\n- [x] fake\n```'),0);assert.equal(diff('---\n- [ ] fake\n---','---\n- [x] fake\n---'),0);assert.equal(diff('> 1. [ ] abc','> 1. [x] abc'),1);});
test('settings clamp invalid values and preserve valid values',()=>{const s=normalizeSettings({size:999,speed:-1,frequency:NaN,language:'en',sound:true,position:{x:-4,y:8}});assert.equal(s.size,240);assert.equal(s.speed,.5);assert.equal(s.frequency,100);assert.equal(s.sound,true);assert.equal(s.language,'en');assert.deepEqual(s.position,{x:0,y:1});assert.equal(normalizeSettings(null).language,'en');});
test('offline help resolves Persian, English and unknown questions',()=>{assert.equal(localAnswer('چطور چک لیست بسازم؟'),'tip');assert.equal(localAnswer('search notes'),'search');assert.equal(localAnswer('لینک کردن یادداشت'),'link');assert.equal(localAnswer('unrelated'),'fallback');});
test('release bundle exports an Obsidian Plugin subclass',()=>{const Rocky=require('../main.js');assert.equal(typeof Rocky,'function');assert.ok(Rocky.prototype instanceof Plugin);});
test('all sprite sheets are RGBA PNGs of declared dimensions',()=>{const root=path.join(__dirname,'../assets/animations');const config=JSON.parse(fs.readFileSync(path.join(root,'sprites.json')));assert.deepEqual(Object.keys(config),STATES);for(const s of STATES){const v=config[s],b=fs.readFileSync(path.join(root,v.file));assert.equal(b.subarray(1,4).toString(),'PNG');assert.equal(b.readUInt32BE(16),v.frames*v.frameWidth);assert.equal(b.readUInt32BE(20),v.frameHeight);assert.equal(b[25],6);}});
test('event manager responds to real event contracts in mock host and avoids double celebrations',async()=>{
  const origDocument=global.document,origWindow=global.window;global.document={hidden:false};global.window={setInterval:()=>1};
  try{
    const listener=()=>{const callbacks={};return {on:(name,cb)=>(callbacks[name]=cb,{}),fire:(name,...args)=>callbacks[name]?.(...args)};};
    const w=listener(),v=listener(),m=listener();const file=new TFile('a.md');const events=[];let interval;let current='idle';
    w.getActiveFile=()=>file;w.getLeavesOfType=()=>[];v.cachedRead=async()=>'- [ ] a';
    const plugin={app:{workspace:w,vault:v,metadataCache:m},settings:{frequency:100,idleMinutes:1,reminderMinutes:0},registerEvent(){},registerDomEvent(){},registerInterval(){},canAutoReact:()=>true,get currentState(){return current;},react(s){events.push(s);current=s;return true;},message:k=>k,reportError:e=>{throw e;},syncVisibility(){},beforeQuit(){}};
    const manager=new EventManager(plugin);manager.start();await new Promise(r=>setImmediate(r));w.fire('file-open',file);w.fire('editor-change',{}, {file});w.fire('active-leaf-change',{getViewState:()=>({type:'search'})});m.fire('changed',file,'- [x] a');m.fire('changed',file,'- [x] a');v.fire('create',new TFile('new.md'));assert.deepEqual(events,['reading','writing','searching','celebrating','happy']);manager.dispose();
  }finally{global.document=origDocument;global.window=origWindow;}
});
test('animation controller runs frames, expires, pauses, exits and cleans up',async()=>{
 const saved={window:global.window,Image:global.Image,performance:global.performance};let now=0,next=0,timers=new Map(),states=[],gone=0,draws=0;
 global.performance={now:()=>now};global.window={matchMedia:()=>({matches:false}),setTimeout(fn,ms){const id=++next;timers.set(id,{fn,at:now+ms});return id;},clearTimeout:id=>timers.delete(id)};
 let nextWidth=3072;global.Image=class{naturalWidth=nextWidth;naturalHeight=96;async decode(){}};
 const runTo=end=>{let guard=1000;while(guard--){const item=[...timers].sort((a,b)=>a[1].at-b[1].at)[0];if(!item||item[1].at>end)break;timers.delete(item[0]);now=item[1].at;item[1].fn();}now=end;assert.ok(guard>0);};
 const canvas={width:96,height:96,getContext:()=>({clearRect(){},drawImage(){draws++},fillRect(){}})};const cfg=fs.readFileSync(path.join(__dirname,'../assets/animations/sprites.json'),'utf8');const settings=normalizeSettings(null);
 try{const c=new AnimationController(canvas,{read:async()=>cfg,readBinary:async(file)=>{const spec=Object.values(JSON.parse(cfg)).find(x=>file.endsWith('/'+x.file));nextWidth=spec.frames*spec.frameWidth;return new ArrayBuffer(1);}},'assets',()=>settings,s=>states.push(s),()=>gone++,e=>{throw e;});await c.initialize();c.request('writing');await new Promise(r=>setImmediate(r));runTo(800);assert.ok(draws>1);c.setPaused(true);assert.equal(timers.size,0);runTo(2500);c.setPaused(false);assert.equal(c.state,'idle');c.request('goodbye',{force:true});await new Promise(r=>setImmediate(r));runTo(5500);assert.equal(gone,1);assert.equal(timers.size,0);c.dispose();assert.equal(timers.size,0);assert.deepEqual(states,['writing','idle','goodbye']);}
 finally{Object.assign(global,saved);}
});
const {LOCALES,locale,languages,normalizeLanguage,translate}=require('../.offline-build/i18n.js');
const {SoundController,STATE_SOUND,SOUND_FILES}=require('../.offline-build/sound-controller.js');
test('locale packs have identical complete UI, message, state and intent keys',()=>{
 assert.deepEqual(languages().map(l=>l.id),['en','fa']);assert.equal(locale('fa').dir,'rtl');assert.equal(locale('en').dir,'ltr');assert.equal(normalizeLanguage('xx'),'en');assert.equal(normalizeLanguage('__proto__'),'en');
 for(const l of Object.values(LOCALES)){for(const field of ['ui','messages','states','intents'])assert.deepEqual(Object.keys(l[field]).sort(),Object.keys(LOCALES.en[field]).sort());for(const v of Object.values(l.ui))assert.ok(typeof v==='string'&&v.length>0);assert.deepEqual(Object.keys(l.states).sort(),[...STATES].sort());}
 assert.equal(translate('fa','language'),'زبان');assert.equal(translate('en','language'),'Language');assert.equal(localAnswer('چک‌لیست'),'tip');assert.equal(localAnswer('how to create notes'),'note');
});
test('old settings migrate and sound volume is bounded',()=>{assert.equal(normalizeSettings({language:'en',sound:true}).volume,40);assert.equal(normalizeSettings({volume:999}).volume,100);assert.equal(normalizeSettings({volume:-5}).volume,0);assert.equal(normalizeSettings({sound:false}).sound,false);});
test('animation assets have 24–32 frames with valid idle/sleep timing and one-shot policies',()=>{
 const cfg=JSON.parse(fs.readFileSync(path.join(__dirname,'../assets/animations/sprites.json'),'utf8'));let total=0;
 for(const [s,v] of Object.entries(cfg)){assert.ok(v.frames>=24&&v.frames<=32);total+=v.frames;if(v.frameMs){assert.equal(v.frameMs.length,v.frames);assert.ok(v.frameMs.every(x=>x>=25&&x<=5000));}}
 assert.equal(total,384);assert.ok(cfg.idle.frameMs.some(x=>x>100));assert.ok(cfg.sleeping.frameMs.some(x=>x>125));for(const s of ['greeting','happy','celebrating','sad','confused','reminder','error','goodbye'])assert.equal(STATE_SPEC[s].loop,false);
});
test('all dog effects are non-empty short PCM WAV files and state mappings exist',()=>{
 for(const name of SOUND_FILES){const b=fs.readFileSync(path.join(__dirname,`../assets/sounds/${name}.wav`));assert.equal(b.subarray(0,4).toString(),'RIFF');assert.equal(b.subarray(8,12).toString(),'WAVE');assert.equal(b.readUInt16LE(20),1);assert.equal(b.readUInt16LE(22),1);assert.equal(b.readUInt32LE(24),24000);assert.equal(b.readUInt16LE(34),16);assert.ok(b.length>4000&&b.length<96000);assert.ok(b.subarray(44).some(x=>x!==0));}
 for(const s of Object.keys(STATE_SOUND)){assert.ok(STATES.includes(s));assert.ok(SOUND_FILES.includes(STATE_SOUND[s]));}
});
test('sound is local, cached, respects mute/volume, and stops on dispose',async()=>{
 const old={window:global.window,document:global.document};let reads=0,starts=0,stops=0,closed=0,gainValue=0;
 class FakeAudio{state='running';destination={};currentTime=0;async decodeAudioData(){return {duration:.3};}createBufferSource(){return {connect(){},disconnect(){},start(){starts++;},stop(){stops++;}};}createGain(){const gain={set value(v){gainValue=v;},setTargetAtTime(v){gainValue=v;}};return {gain,connect(){},disconnect(){}};}async close(){closed++;}}
 global.window={AudioContext:FakeAudio};global.document={hidden:false};const settings=normalizeSettings(null);
 try{const c=new SoundController({readBinary:async p=>{assert.equal(p,'assets/sounds/bark.wav');reads++;return new ArrayBuffer(2);}},'assets/sounds',()=>settings);
 assert.equal(await c.play('bark'),false);assert.equal(reads,0);assert.equal(await c.play('bark',true),true);assert.equal(starts,1);assert.equal(gainValue,.4);settings.sound=true;assert.equal(await c.play('bark'),true);assert.equal(reads,1);assert.equal(starts,2);settings.volume=25;c.refresh();assert.equal(gainValue,.25);settings.sound=false;c.refresh();assert.equal(stops,2);global.document.hidden=true;assert.equal(await c.play('bark',true),false);c.dispose();assert.equal(closed,1);assert.equal(await c.play('bark',true),false);
 }finally{Object.assign(global,old);}
});

test('English is the default and fallback; explicit Persian is preserved',()=>{
 assert.equal(normalizeSettings({}).language,'en');assert.equal(normalizeSettings({language:'xx'}).language,'en');assert.equal(normalizeSettings({language:'fa'}).language,'fa');
});
test('stable bilingual language commands save only language changes in existing settings',async()=>{
 const Rocky=require('../main.js');const plugin=new Rocky();const commands=[];let stored={language:'fa',size:192,sound:true,volume:65};
 plugin.app={workspace:{onLayoutReady(){}}};plugin.loadData=async()=>stored;plugin.saveData=async data=>{stored=data;};plugin.addSettingTab=()=>{};plugin.addRibbonIcon=()=>{};plugin.addCommand=c=>commands.push(c);
 await plugin.onload();assert.equal(plugin.settings.language,'fa');const en=commands.find(c=>c.id==='language-en'),fa=commands.find(c=>c.id==='language-fa');assert.ok(en&&fa);assert.match(en.name,/Switch language to English/);en.callback();await plugin.saveChain;assert.equal(stored.language,'en');assert.equal(stored.size,192);assert.equal(stored.sound,true);assert.equal(stored.volume,65);fa.callback();await plugin.saveChain;assert.equal(stored.language,'fa');assert.equal(stored.size,192);
});

// The language dropdown must never invoke a new host API on an older host.
const {RockySettingTab}=require('../.offline-build/settings.js');
function captureLanguageChange(tab, modern){
 const rows=modern?tab.getSettingDefinitions():tab.rows(false);
 const row=rows.find(r=>r.name==='Language');
 assert.ok(row);let callback;const options=[];
 const component={addOption(id,name){options.push([id,name]);return this;},setValue(value){assert.equal(value,'en');return this;},onChange(fn){callback=fn;return this;}};
 const setting={settingEl:{},addDropdown(fn){fn(component);return this;}};
 row.render(setting);assert.equal(setting.settingEl.dir,'ltr');assert.deepEqual(options.map(x=>x[0]),['en','fa']);assert.equal(typeof callback,'function');return callback;
}
test('modern language change uses guarded update and rebuilds translated definitions',async()=>{
 supportsModernSettings=true;let saves=0,updates=0;const rocky={settings:normalizeSettings(null),async applySettings(){saves++;}};
 const tab=new RockySettingTab({},rocky);tab.update=()=>{updates++;};tab.renderLegacy=()=>assert.fail('Unexpected legacy render');
 await captureLanguageChange(tab,true)('fa');assert.equal(saves,1);assert.equal(updates,1);assert.equal(rocky.settings.language,'fa');assert.ok(tab.getSettingDefinitions().some(r=>r.name==='زبان'));
});
test('legacy language change preserves fallback without calling unavailable API',async()=>{
 supportsModernSettings=false;try{let renders=0,saves=0;const rocky={settings:normalizeSettings(null),async applySettings(){saves++;}};
 const tab=new RockySettingTab({},rocky);tab.update=()=>assert.fail('Modern API called on old host');tab.renderLegacy=()=>{renders++;};
 await captureLanguageChange(tab,false)('fa');assert.equal(renders,1);assert.equal(saves,1);assert.equal(rocky.settings.language,'fa');
 // Even if a modern row is invoked unexpectedly on a legacy host, it is safe.
 rocky.settings.language='en';await captureLanguageChange(tab,true)('fa');assert.equal(renders,2);assert.equal(saves,2);
 }finally{supportsModernSettings=true;}
});
test('legacy sliders use createSpan and persist updated values',async()=>{
 const rocky={settings:normalizeSettings(null),async applySettings(){}};const tab=new RockySettingTab({},rocky);
 const row=tab.rows(false).find(r=>r.name===translate('en','size'));assert.ok(row);let cb;let valueEl;const slider={setLimits(){return this;},setValue(){return this;},onChange(fn){cb=fn;return this;}};
 row.render({settingEl:{},controlEl:{createSpan(opts){assert.equal(opts.cls,'rocky-slider-value');valueEl={textContent:opts.text};return valueEl;}},addSlider(fn){fn(slider);}});
 assert.equal(valueEl.textContent,'144');await cb(192);assert.equal(valueEl.textContent,'192');assert.equal(rocky.settings.size,192);
});
test('reported DOM helper patterns are absent and the modern API call is guarded',()=>{
 const main=fs.readFileSync(path.join(__dirname,'../main.ts'),'utf8');const settings=fs.readFileSync(path.join(__dirname,'../settings.ts'),'utf8');
 assert.doesNotMatch(main+settings,/\.createElement\s*\(|\.createEl\s*\(\s*['"](?:div|span)['"]/);
 assert.equal((main.match(/\.createDiv\(/g)||[]).length,4);assert.match(settings,/controlEl\.createSpan\(/);
 assert.match(settings,/if\s*\(requireApiVersion\('1\.13\.0'\)\)\s*\{\s*this\.update\(\);/);
});
test('embedded assets match all original files and return independent binary buffers',async()=>{
 const {embeddedAssets}=require('../.offline-build/embedded-assets.js');
 assert.equal(await embeddedAssets.read('animations/sprites.json'),fs.readFileSync(path.join(__dirname,'../assets/animations/sprites.json'),'utf8'));
 let count=0;for(const folder of ['animations','sounds']){for(const file of fs.readdirSync(path.join(__dirname,'../assets',folder))){if(!/\.(png|wav)$/.test(file))continue;const asset=folder+'/'+file;const a=await embeddedAssets.readBinary(asset),b=await embeddedAssets.readBinary(asset);assert.notEqual(a,b);assert.deepEqual(Buffer.from(a),fs.readFileSync(path.join(__dirname,'../assets',asset)));count++;}}
 assert.equal(count,21);await assert.rejects(embeddedAssets.readBinary('missing.wav'));
});
