/* Rocky Assistant 1.1.1 - generated from TypeScript. See source and README. */
'use strict';
const __rockyModules={
"animation-controller":function(module,exports,require){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AnimationController = void 0;
const obsidian_1 = require("obsidian");
const state_machine_1 = require("./state-machine");
const FPS = [10, 12, 12, 12, 12, 12, 14, 16, 12, 10, 8, 12, 12, 12];
const FRAMES = [32, 24, 28, 28, 24, 28, 24, 32, 24, 28, 32, 24, 24, 32];
const defaults = () => Object.fromEntries(state_machine_1.STATES.map((s, i) => [s, { file: `${s}.png`, frames: FRAMES[i], frameWidth: 96, frameHeight: 96, fps: FPS[i] }]));
/** Single low-frequency animation timer; no requestAnimationFrame or permanent 60 Hz loop. */
class AnimationController {
    constructor(canvas, adapter, folder, settings, changed, gone, assetFailure) {
        this.canvas = canvas;
        this.adapter = adapter;
        this.folder = folder;
        this.settings = settings;
        this.changed = changed;
        this.gone = gone;
        this.assetFailure = assetFailure;
        this.fsm = new state_machine_1.RockyFSM();
        this.specs = defaults();
        this.images = new Map();
        this.pending = new Map();
        this.urls = new Set();
        this.frame = 0;
        this.frameAt = 0;
        this.paused = false;
        this.disposed = false;
        this.goodbyeSent = false;
        this.ctx = canvas.getContext('2d');
    }
    get state() { return this.fsm.state; }
    async initialize() {
        try {
            const raw = JSON.parse(await this.adapter.read((0, obsidian_1.normalizePath)(`${this.folder}/sprites.json`)));
            if (!raw || typeof raw !== 'object')
                throw Error('Invalid sprites.json');
            for (const s of state_machine_1.STATES) {
                const r = raw[s];
                if (!r)
                    continue;
                if (typeof r.file !== 'string' || !/^[-_a-zA-Z0-9]+\.png$/.test(r.file) || !Number.isInteger(r.frames) || r.frames < 1 || r.frames > 120 || !Number.isInteger(r.frameWidth) || r.frameWidth < 8 || r.frameWidth > 512 || !Number.isInteger(r.frameHeight) || r.frameHeight < 8 || r.frameHeight > 512 || typeof r.fps !== 'number' || !Number.isFinite(r.fps) || r.fps < 1 || r.fps > 30 || r.frames * r.frameWidth > 16384)
                    throw Error(`Invalid sprite: ${s}`);
                if (r.frameMs !== undefined && (!Array.isArray(r.frameMs) || r.frameMs.length !== r.frames || !r.frameMs.every(v => typeof v === 'number' && Number.isFinite(v) && v >= 25 && v <= 5000)))
                    throw Error(`Invalid frame timing: ${s}`);
                this.specs[s] = r;
            }
        }
        catch (e) {
            if (!this.disposed)
                this.assetFailure(e);
        }
        if (this.disposed)
            return;
        await this.load('idle');
        if (this.disposed)
            return;
        this.draw();
    }
    load(s) {
        if (this.images.has(s))
            return Promise.resolve();
        const old = this.pending.get(s);
        if (old)
            return old;
        const p = (async () => {
            let url;
            try {
                const bytes = await this.adapter.readBinary((0, obsidian_1.normalizePath)(`${this.folder}/${this.specs[s].file}`));
                if (this.disposed)
                    return;
                url = URL.createObjectURL(new Blob([bytes], { type: 'image/png' }));
                this.urls.add(url);
                const image = new Image();
                image.src = url;
                await image.decode();
                if (this.disposed)
                    return;
                const spec = this.specs[s];
                if (image.naturalWidth !== spec.frames * spec.frameWidth || image.naturalHeight !== spec.frameHeight)
                    throw Error(`Sprite dimensions: ${s}`);
                this.images.set(s, image);
                if (this.state === s)
                    this.draw();
            }
            catch (e) {
                if (!this.disposed)
                    this.assetFailure(e);
            }
            finally {
                if (url) {
                    URL.revokeObjectURL(url);
                    this.urls.delete(url);
                }
            }
        })();
        // Keep failed attempts cached until reload, avoiding repeated disk reads/errors.
        this.pending.set(s, p);
        return p;
    }
    request(s, options = {}) {
        if (this.disposed)
            return false;
        const previous = this.state;
        const now = performance.now();
        // Finish the complete authored cycle even at slower animation speeds.
        const policy = state_machine_1.STATE_SPEC[s], spec = this.specs[s];
        const cycle = (spec.frameMs?.reduce((a, b) => a + b, 0) ?? spec.frames * 1000 / spec.fps) / this.settings().speed;
        const duration = options.duration ?? (policy.duration === 0 ? 0 : policy.loop ? Math.max(policy.duration, cycle) : cycle + 100);
        if (!this.fsm.request(s, now, { ...options, duration }))
            return false;
        if (s !== previous || options.force) {
            this.frame = 0;
            this.frameAt = now;
            this.goodbyeSent = false;
            this.changed(s);
            this.draw();
            void this.load(s);
        }
        this.schedule();
        return true;
    }
    refresh() { this.draw(); this.schedule(); }
    setPaused(v) { if (v === this.paused)
        return; this.paused = v; this.clear(); if (!v) {
        this.frameAt = performance.now();
        this.tick();
    } }
    reduced() { return this.settings().reducedMotion || window.matchMedia('(prefers-reduced-motion: reduce)').matches; }
    interval() { const spec = this.specs[this.state]; return (spec.frameMs?.[this.frame] ?? 1000 / spec.fps) / this.settings().speed; }
    clear() { if (this.timer !== undefined) {
        window.clearTimeout(this.timer);
        this.timer = undefined;
    } }
    schedule() {
        this.clear();
        if (this.disposed || this.paused || this.goodbyeSent)
            return;
        const now = performance.now();
        const remaining = this.fsm.deadline - now;
        const spec = this.specs[this.state];
        const animated = this.state === 'goodbye' || (!this.reduced() && (state_machine_1.STATE_SPEC[this.state].loop || this.frame < spec.frames - 1));
        const wait = Math.min(remaining, animated ? Math.max(1, this.frameAt + this.interval() - now) : Infinity);
        if (Number.isFinite(wait))
            this.timer = window.setTimeout(() => this.tick(), Math.max(1, wait));
    }
    tick() {
        this.timer = undefined;
        if (this.disposed || this.paused)
            return;
        const now = performance.now();
        if (this.fsm.expire(now)) {
            this.frame = 0;
            this.frameAt = now;
            this.changed('idle');
            this.draw();
            void this.load('idle');
        }
        else if (now >= this.frameAt + this.interval()) {
            const s = this.state;
            const spec = this.specs[s];
            this.frameAt = now;
            if (s === 'goodbye' && (this.reduced() || this.frame >= spec.frames - 1)) {
                this.goodbyeSent = true;
                this.gone();
                return;
            }
            if (!this.reduced()) {
                this.frame = state_machine_1.STATE_SPEC[s].loop ? (this.frame + 1) % spec.frames : Math.min(this.frame + 1, spec.frames - 1);
                this.draw();
            }
        }
        this.schedule();
    }
    draw() {
        const actual = this.images.has(this.state) ? this.state : 'idle';
        const spec = this.specs[actual];
        const image = this.images.get(actual);
        if (this.canvas.width !== spec.frameWidth)
            this.canvas.width = spec.frameWidth;
        if (this.canvas.height !== spec.frameHeight)
            this.canvas.height = spec.frameHeight;
        const ctx = this.ctx;
        if (!ctx)
            return;
        ctx.imageSmoothingEnabled = false;
        ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        if (image) {
            const i = actual === this.state && !this.reduced() ? this.frame % spec.frames : 0;
            ctx.drawImage(image, i * spec.frameWidth, 0, spec.frameWidth, spec.frameHeight, 0, 0, spec.frameWidth, spec.frameHeight);
        }
        else { // emergency local silhouette, never leaves an invisible click target
            ctx.fillStyle = '#f7c74c';
            ctx.fillRect(24, 30, 42, 44);
            ctx.fillStyle = '#24201b';
            ctx.fillRect(16, 35, 18, 8);
            ctx.fillRect(53, 22, 13, 32);
            ctx.fillRect(33, 33, 5, 5);
            ctx.fillStyle = '#d53532';
            ctx.fillRect(24, 53, 36, 5);
        }
    }
    dispose() { this.disposed = true; this.clear(); for (const u of this.urls)
        URL.revokeObjectURL(u); this.urls.clear(); this.images.clear(); this.pending.clear(); }
}
exports.AnimationController = AnimationController;

},
"event-manager":function(module,exports,require){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.EventManager = void 0;
const obsidian_1 = require("obsidian");
const tasks_1 = require("./tasks");
/** Event listeners owned by the plugin. No polling of note contents. */
class EventManager {
    constructor(plugin) {
        this.plugin = plugin;
        this.lastActivity = Date.now();
        this.lastMove = 0;
        this.lastReminder = Date.now();
        this.routineAt = new Map();
        this.baseline = new Map();
        this.revisions = new Map();
        this.disposed = false;
        this.activePath = null;
        this.ready = false;
    }
    start() {
        const p = this.plugin;
        const { workspace: w, vault: v, metadataCache: m } = p.app;
        this.activePath = w.getActiveFile()?.path ?? null;
        this.ready = true;
        if (w.getActiveFile())
            void this.seed(w.getActiveFile());
        p.registerEvent(w.on('file-open', f => { const next = f?.path ?? null; if (next !== this.activePath && next) {
            this.baseline.delete(next);
            this.revisions.delete(next);
        } this.activePath = next; if (f?.extension === 'md') {
            void this.seed(f);
            this.activity();
            this.routine('reading', 800);
        } }));
        p.registerEvent(w.on('editor-change', (_editor, info) => {
            if (!info.file || info.file.path !== this.activePath)
                return;
            this.activity();
            this.routine('writing', 650);
        }));
        p.registerEvent(w.on('active-leaf-change', leaf => { if (leaf?.getViewState().type === 'search') {
            this.activity();
            this.routine('searching', 1000);
        } }));
        p.registerEvent(v.on('create', file => { if (this.ready && file instanceof obsidian_1.TFile && file.extension === 'md') {
            this.activity();
            if (p.canAutoReact())
                p.react('happy', p.message('created'));
        } }));
        p.registerEvent(v.on('rename', (file, old) => { this.baseline.delete(old); this.revisions.delete(old); if (file instanceof obsidian_1.TFile && this.activePath === old) {
            this.activePath = file.path;
            void this.seed(file);
        } }));
        p.registerEvent(v.on('delete', file => { this.baseline.delete(file.path); this.revisions.delete(file.path); }));
        p.registerEvent(m.on('changed', (file, data) => {
            if (file.extension !== 'md' || file.path !== this.activePath)
                return;
            this.observe(file.path, data);
        }));
        p.registerDomEvent(document, 'pointerdown', () => this.activity(), { capture: true, passive: true });
        p.registerDomEvent(document, 'keydown', () => this.activity(), { capture: true });
        p.registerDomEvent(document, 'wheel', () => this.activity(), { capture: true, passive: true });
        p.registerDomEvent(document, 'pointermove', () => { const now = Date.now(); if (now - this.lastMove >= 1000) {
            this.lastMove = now;
            this.activity();
        } }, { capture: true, passive: true });
        // Core Search does not expose a public query-change event. Scope the fallback to its own leaf.
        p.registerDomEvent(document, 'input', e => { if (this.isSearchTarget(e.target)) {
            this.activity();
            this.routine('searching', 600);
        } }, { capture: true });
        p.registerDomEvent(document, 'focusin', e => { if (this.isSearchTarget(e.target)) {
            this.activity();
            this.routine('searching', 1000);
        } }, { capture: true });
        p.registerDomEvent(document, 'visibilitychange', () => { p.syncVisibility(); if (!document.hidden)
            this.activity(); });
        p.registerInterval(window.setInterval(() => this.checkIdle(), 5000));
        p.registerEvent(w.on('quit', () => { p.beforeQuit(); }));
    }
    isSearchTarget(target) {
        if (!(target instanceof HTMLElement) || !target.matches('input,textarea,[contenteditable="true"]'))
            return false;
        return !!target.closest('.workspace-leaf-content[data-type="search"]') || this.plugin.app.workspace.getLeavesOfType('search').some(l => l.view.containerEl.contains(target));
    }
    activity() { this.lastActivity = Date.now(); if (this.plugin.canAutoReact() && this.plugin.currentState === 'sleeping') {
        this.lastReminder = Date.now();
        this.plugin.react('idle');
    } }
    resetTimers() { this.lastActivity = Date.now(); this.lastReminder = Date.now(); }
    routine(s, throttle) {
        if (!this.plugin.canAutoReact())
            return;
        const now = Date.now();
        const prev = this.routineAt.get(s) ?? 0;
        if (now - prev < throttle)
            return;
        this.routineAt.set(s, now);
        if (Math.random() * 100 >= this.plugin.settings.frequency)
            return;
        this.plugin.react(s);
    }
    async seed(file) {
        if (file.extension !== 'md' || this.baseline.has(file.path))
            return;
        const path = file.path;
        const revision = this.revisions.get(path) ?? 0;
        try {
            const text = await this.plugin.app.vault.cachedRead(file);
            if (!this.disposed && this.activePath === path && (this.revisions.get(path) ?? 0) === revision && !this.baseline.has(path))
                this.store(path, (0, tasks_1.snapshotTasks)(text));
        }
        catch (e) {
            if (!this.disposed)
                this.plugin.reportError(e);
        }
    }
    store(path, data) {
        this.baseline.delete(path);
        this.baseline.set(path, data);
        // Limit retention; data remains only in memory and is discarded on unload.
        if (this.baseline.size > 12) {
            const oldest = this.baseline.keys().next().value;
            if (oldest !== undefined) {
                this.baseline.delete(oldest);
                this.revisions.delete(oldest);
            }
        }
    }
    observe(path, text) {
        this.revisions.set(path, (this.revisions.get(path) ?? 0) + 1);
        const after = (0, tasks_1.snapshotTasks)(text);
        const before = this.baseline.get(path);
        this.store(path, after);
        if (before && (0, tasks_1.completedTasks)(before, after) > 0 && this.plugin.canAutoReact()) {
            this.activity();
            this.plugin.react('celebrating', this.plugin.message('completed'));
        }
    }
    checkIdle() {
        const p = this.plugin;
        if (!p.canAutoReact() || document.hidden)
            return;
        const now = Date.now(), s = p.settings;
        if (now - this.lastActivity >= s.idleMinutes * 60000) {
            if (p.currentState !== 'sleeping')
                p.react('sleeping');
            return;
        }
        if (s.reminderMinutes > 0 && now - this.lastReminder >= s.reminderMinutes * 60000) {
            this.lastReminder = now;
            p.react('reminder', p.message('reminder'));
        }
    }
    dispose() { this.disposed = true; this.ready = false; this.baseline.clear(); this.revisions.clear(); }
}
exports.EventManager = EventManager;

},
"i18n":function(module,exports,require){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.LOCALES = void 0;
exports.normalizeLanguage = normalizeLanguage;
exports.locale = locale;
exports.languages = languages;
exports.translate = translate;
const en_1 = require("./locales/en");
const fa_1 = require("./locales/fa");
// Add a locale here; TypeScript checks every UI, state and message key.
exports.LOCALES = { en: en_1.en, fa: fa_1.fa };
function normalizeLanguage(value) { return typeof value === 'string' && Object.prototype.hasOwnProperty.call(exports.LOCALES, value) ? value : 'en'; }
function locale(language) { return exports.LOCALES[normalizeLanguage(language)]; }
function languages() { return Object.entries(exports.LOCALES).map(([id, pack]) => ({ id: id, name: pack.name, dir: pack.dir })); }
function translate(language, key) { return locale(language).ui[key] ?? en_1.en.ui[key]; }

},
"locales/en":function(module,exports,require){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.en = void 0;
exports.en = {
    name: 'English', dir: 'ltr',
    ui: {
        intro: 'All processing is local. Sound and reminders are off by default.', language: 'Language', languageHint: 'Menus and messages update immediately. Reload the plugin to refresh Command Palette labels.',
        enabled: 'Show Rocky', autoReact: 'Automatic reactions', size: 'Size (pixels)', speed: 'Animation speed', frequency: 'Routine reaction frequency (%)', frequencyHint: 'Reading, writing and search only; celebrations and errors are retained.',
        idleMinutes: 'Sleep after (minutes)', reminderMinutes: 'Periodic reminder (minutes)', reminderHint: '0 = off. While active only; a break/task-check reminder.',
        sound: 'Dog sounds', soundHint: 'Short offline dog-like sound effects; no continuous audio.', volume: 'Sound volume (%)', preview: 'Preview bark', play: 'Play',
        bubbles: 'Speech bubbles', typing: 'Typewriter effect', reducedMotion: 'Reduced motion', resetPosition: 'Reset position', bottomRight: 'Bottom right',
        dogLabel: 'Rocky; click for menu, drag to move', close: 'Close message', toggle: 'Show or hide', ask: 'Ask Rocky', askCommand: 'Ask Rocky (offline help)', tip: 'Show a tip', reminder: 'Reminder', animation: 'Play animation',
        askHint: 'Rocky gives local Obsidian help; it does not read notes to answer questions.', placeholder: 'How do I make a checklist?', question: 'Question', submit: 'Ask',
        assetError: 'Rocky: a sprite or sprites.json is missing or invalid.', loadError: 'Rocky Assistant: settings could not be loaded; defaults used.', saveError: 'Rocky Assistant: could not save settings.', soundError: 'Rocky: sound could not play. Check the audio files and try again.'
    },
    states: { idle: 'Idle', greeting: 'Greeting', thinking: 'Thinking', reading: 'Reading', writing: 'Writing', searching: 'Searching', happy: 'Happy', celebrating: 'Celebrating', confused: 'Confused', sad: 'Sad', sleeping: 'Sleeping', reminder: 'Reminder', error: 'Error', goodbye: 'Goodbye' },
    messages: {
        greeting: 'Hi! I’m Rocky. Ready to keep you company while you work.', created: 'A fresh note! Nice!', completed: 'Great job! Another task completed.',
        reminder: 'Time for a short break or a look at your remaining tasks.', error: 'Oops! Rocky hit a problem. Check the plugin files and settings.', goodbye: 'See you later! Bring me back with Rocky Assistant: Show or hide.',
        tip: 'Use - [ ] to make a task in a note. Check it off and we’ll celebrate!', search: 'Open the Search pane and enter a phrase to search your vault.', link: 'Use [[note name]] to link notes together.', note: 'Use Create new note or the new-note button in File Explorer.',
        fallback: 'I’m an offline assistant with local help. Ask about tasks, search, creating notes, or links.', thinking: 'Hmm… thinking.'
    },
    intents: { tip: /\b(task|checklist|checkbox|to.?do)s?\b/i, search: /\b(search|find)\b/i, link: /\b(backlink|link)s?\b/i, note: /\b(note|create)s?\b/i }
};

},
"locales/fa":function(module,exports,require){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.fa = void 0;
exports.fa = {
    name: 'فارسی', dir: 'rtl',
    ui: {
        intro: 'تمام پردازش‌ها محلی هستند. صدا و یادآوری پیش‌فرض خاموش‌اند.', language: 'زبان', languageHint: 'منو و پیام‌ها فوری تغییر می‌کنند. برای تغییر عنوان فرمان‌ها، افزونه را دوباره بارگذاری کنید.',
        enabled: 'نمایش راکی', autoReact: 'واکنش خودکار', size: 'اندازه (پیکسل)', speed: 'سرعت انیمیشن', frequency: 'فراوانی واکنش‌های معمولی (%)', frequencyHint: 'فقط واکنش‌های مطالعه، نوشتن و جست‌وجو؛ جشن و خطا حذف نمی‌شوند.',
        idleMinutes: 'زمان خواب (دقیقه)', reminderMinutes: 'یادآوری دوره‌ای (دقیقه)', reminderHint: 'صفر = خاموش. فقط هنگام فعالیت؛ یادآوری استراحت یا بررسی تسک‌ها.',
        sound: 'صدای سگ', soundHint: 'افکت‌های کوتاه و آفلاین شبیه صدای سگ؛ بدون صدای مداوم.', volume: 'بلندی صدا (%)', preview: 'آزمایش صدای پارس', play: 'پخش',
        bubbles: 'حباب گفتگو', typing: 'تایپ تدریجی', reducedMotion: 'حرکت کمتر', resetPosition: 'بازنشانی موقعیت', bottomRight: 'پایین راست',
        dogLabel: 'راکی؛ برای منو کلیک کن، برای جابه‌جایی بکش', close: 'بستن پیام', toggle: 'نمایش یا پنهان کردن', ask: 'از راکی بپرس', askCommand: 'از راکی بپرس (راهنمای آفلاین)', tip: 'پیشنهاد کوتاه', reminder: 'یادآوری', animation: 'پخش انیمیشن',
        askHint: 'راکی فقط راهنمای محلی Obsidian است؛ محتوای یادداشت‌ها را برای پاسخ نمی‌خواند.', placeholder: 'مثلاً چطور چک‌لیست بسازم؟', question: 'سؤال', submit: 'بپرس',
        assetError: 'راکی: یک فایل اسپرایت یا sprites.json نامعتبر است.', loadError: 'راکی: تنظیمات بارگذاری نشد؛ از پیش‌فرض استفاده می‌شود.', saveError: 'راکی: ذخیره تنظیمات انجام نشد.', soundError: 'راکی: صدا پخش نشد. فایل‌های صوتی را بررسی و دوباره تلاش کنید.'
    },
    states: { idle: 'آرام', greeting: 'خوشامدگویی', thinking: 'فکر کردن', reading: 'مطالعه', writing: 'نوشتن', searching: 'جست‌وجو', happy: 'خوشحال', celebrating: 'جشن', confused: 'سردرگم', sad: 'غمگین', sleeping: 'خواب', reminder: 'یادآوری', error: 'خطا', goodbye: 'خداحافظی' },
    messages: {
        greeting: 'سلام! من راکی هستم. آماده‌ام کنار یادداشت‌هایت باشم.', created: 'یک یادداشت تازه! چه عالی!', completed: 'آفرین! یک کار دیگر انجام شد.', reminder: 'وقت یک استراحت کوتاه یا بررسی کارهای باقی‌مانده است.', error: 'اوه! مشکلی در راکی پیش آمد. فایل‌ها و تنظیمات افزونه را بررسی کن.', goodbye: 'فعلاً خداحافظ! با فرمان نمایش یا پنهان کردن Rocky Assistant دوباره من را صدا کن.', tip: 'برای ساخت چک‌لیست از ‎- [ ]‎ در یادداشت استفاده کن. با کلیک روی تیک، جشن می‌گیریم!', search: 'برای جست‌وجوی محتوای Vault، پنل Search را باز کن و عبارت را بنویس.', link: 'برای پیوند دادن یادداشت‌ها از [[نام یادداشت]] استفاده کن.', note: 'از فرمان Create new note یا دکمه ساخت یادداشت در File Explorer استفاده کن.', fallback: 'من دستیار آفلاین با پاسخ‌های محلی هستم؛ درباره چک‌لیست، جست‌وجو، ساخت یادداشت یا لینک بپرس.', thinking: 'هوم... دارم فکر می‌کنم.'
    },
    intents: { tip: /تسک|کارهای|چک[\s‌-]*لیست|وظیفه|تیک/, search: /جست[\s‌-]*وجو|جستجو|پیدا/, link: /پیوند|لینک/, note: /یادداشت|ساخت/ }
};

},
"main":function(module,exports,require){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const obsidian_1 = require("obsidian");
const animation_controller_1 = require("./animation-controller");
const event_manager_1 = require("./event-manager");
const settings_1 = require("./settings");
const state_machine_1 = require("./state-machine");
const messages_1 = require("./messages");
const i18n_1 = require("./i18n");
const sound_controller_1 = require("./sound-controller");
class RockyAssistant extends obsidian_1.Plugin {
    constructor() {
        super(...arguments);
        this.settings = (0, settings_1.normalizeSettings)(null);
        this.root = null;
        this.dog = null;
        this.bubble = null;
        this.text = null;
        this.closeButton = null;
        this.live = null;
        this.animation = null;
        this.events = null;
        this.menu = null;
        this.question = null;
        this.sounds = null;
        this.uiLanguage = null;
        this.saveChain = Promise.resolve();
        this.disposed = false;
        this.temporaryHidden = false;
        this.assetWarned = false;
        this.drag = null;
        this.ignoreClickUntil = 0;
    }
    get currentState() { return this.animation?.state ?? 'idle'; }
    tr(key) { return (0, i18n_1.translate)(this.settings.language, key); }
    message(k) { return (0, i18n_1.locale)(this.settings.language).messages[k]; }
    async onload() {
        try {
            this.settings = (0, settings_1.normalizeSettings)(await this.loadData());
        }
        catch {
            new obsidian_1.Notice(this.tr('loadError'));
        }
        if (this.disposed)
            return;
        this.addSettingTab(new settings_1.RockySettingTab(this.app, this));
        this.addRibbonIcon('dog', 'Rocky Assistant', () => this.toggle());
        this.addCommand({ id: 'toggle', name: this.tr('toggle'), callback: () => this.toggle() });
        this.addCommand({ id: 'ask', name: this.tr('askCommand'), callback: () => this.ask() });
        this.addCommand({ id: 'tip', name: this.tr('tip'), callback: () => this.manual('thinking', this.message('tip')) });
        this.addCommand({ id: 'reset-position', name: this.tr('resetPosition'), callback: () => { this.settings.position = null; void this.applySettings(); } });
        for (const s of state_machine_1.STATES)
            this.addCommand({ id: `animate-${s}`, name: `${this.tr('animation')}: ${(0, i18n_1.locale)(this.settings.language).states[s]}`, callback: () => this.manual(s) });
        this.addCommand({ id: 'preview-sound', name: this.tr('preview'), callback: () => { void this.previewSound(); } });
        // Stable bilingual command names remain searchable regardless of the current language.
        this.addCommand({ id: 'language-en', name: 'Switch language to English / تغییر زبان به انگلیسی', callback: () => { this.settings.language = 'en'; void this.applySettings(); } });
        this.addCommand({ id: 'language-fa', name: 'Switch language to Persian / تغییر زبان به فارسی', callback: () => { this.settings.language = 'fa'; void this.applySettings(); } });
        this.app.workspace.onLayoutReady(() => { if (!this.disposed)
            void this.mount(); });
    }
    async mount() {
        if (this.root || this.disposed)
            return;
        const root = document.createElement('div');
        root.className = 'rocky-assistant';
        root.setAttribute('data-rocky-assistant', '');
        const dog = document.createElement('button');
        dog.type = 'button';
        dog.className = 'rocky-dog';
        dog.setAttribute('aria-haspopup', 'menu');
        const canvas = document.createElement('canvas');
        canvas.width = 96;
        canvas.height = 96;
        canvas.setAttribute('aria-hidden', 'true');
        dog.append(canvas);
        const bubble = document.createElement('div');
        bubble.className = 'rocky-bubble';
        bubble.hidden = true;
        const close = document.createElement('button');
        close.type = 'button';
        close.className = 'rocky-bubble-close';
        close.textContent = '×';
        const text = document.createElement('div');
        text.className = 'rocky-bubble-text';
        text.dir = 'auto';
        bubble.append(text, close);
        const live = document.createElement('div');
        live.className = 'rocky-sr-only';
        live.setAttribute('role', 'status');
        live.setAttribute('aria-live', 'polite');
        root.append(dog, bubble, live);
        document.body.append(root);
        Object.assign(this, { root, dog, bubble, text, live, closeButton: close });
        this.registerDomEvent(close, 'click', e => { e.stopPropagation(); this.hideBubble(); });
        this.registerDomEvent(dog, 'click', e => { if (e.detail !== 0 && Date.now() < this.ignoreClickUntil)
            return; this.openMenu(e.clientX, e.clientY, e.detail === 0); });
        this.registerDomEvent(dog, 'contextmenu', e => { e.preventDefault(); this.openMenu(e.clientX, e.clientY); });
        this.registerDomEvent(dog, 'pointerdown', e => this.dragStart(e));
        this.registerDomEvent(dog, 'pointermove', e => this.dragMove(e));
        this.registerDomEvent(dog, 'pointerup', e => this.dragEnd(e, true));
        this.registerDomEvent(dog, 'pointercancel', e => this.dragEnd(e, false));
        this.registerDomEvent(dog, 'lostpointercapture', e => this.dragEnd(e, false));
        this.registerDomEvent(window, 'resize', () => { this.position(); this.positionBubble(); });
        this.registerDomEvent(window, 'blur', () => { if (this.drag)
            this.cancelDrag(); });
        const base = (0, obsidian_1.normalizePath)(`${this.manifest.dir ?? `${this.app.vault.configDir}/plugins/${this.manifest.id}`}/assets`);
        const folder = (0, obsidian_1.normalizePath)(`${base}/animations`);
        this.sounds = new sound_controller_1.SoundController(this.app.vault.adapter, (0, obsidian_1.normalizePath)(`${base}/sounds`), () => this.settings);
        this.registerDomEvent(document, 'pointerdown', () => this.sounds?.unlock(), { capture: true, passive: true });
        this.registerDomEvent(document, 'keydown', () => this.sounds?.unlock(), { capture: true });
        this.animation = new animation_controller_1.AnimationController(canvas, this.app.vault.adapter, folder, () => this.settings, s => this.stateChanged(s), () => this.finishGoodbye(), e => this.assetError(e));
        this.updateUI();
        this.syncVisibility();
        await this.animation.initialize();
        if (this.disposed)
            return;
        this.events = new event_manager_1.EventManager(this);
        this.events.start();
        if (this.settings.enabled && !this.assetWarned)
            this.react('greeting', this.message('greeting'), true);
        else
            this.animation.refresh();
    }
    canAutoReact() { return !!this.root && !this.disposed && this.settings.enabled && this.settings.autoReact && !this.temporaryHidden && !document.hidden && this.currentState !== 'goodbye'; }
    syncVisibility() { if (this.root)
        this.root.hidden = !this.settings.enabled || this.temporaryHidden; this.animation?.setPaused(!this.settings.enabled || this.temporaryHidden || document.hidden); if (this.root?.hidden)
        this.hideBubble(); if (this.root?.hidden || document.hidden)
        this.sounds?.stop(); }
    updateUI() {
        if (!this.root || !this.dog)
            return;
        if (this.uiLanguage !== this.settings.language) {
            this.hideBubble();
            this.menu?.hide();
            this.question?.close();
            this.uiLanguage = this.settings.language;
        }
        this.root.dir = (0, i18n_1.locale)(this.settings.language).dir;
        this.root.lang = this.settings.language;
        this.root.style.setProperty('--rocky-size', `${this.actualSize()}px`);
        this.dog.setAttribute('aria-label', this.tr('dogLabel'));
        if (this.closeButton)
            this.closeButton.setAttribute('aria-label', this.tr('close'));
        this.stateChanged(this.currentState);
        this.position();
        this.positionBubble();
        this.syncVisibility();
        if (!this.settings.bubbles)
            this.hideBubble();
    }
    actualSize() { return Math.max(48, Math.min(this.settings.size, window.innerWidth - 24, window.innerHeight - 24)); }
    bounds() { const size = this.actualSize(); return { size, min: 12, x: Math.max(0, window.innerWidth - size - 24), y: Math.max(0, window.innerHeight - size - 24) }; }
    position() { if (!this.root)
        return; const b = this.bounds(); this.root.style.setProperty('--rocky-size', `${b.size}px`); const p = this.settings.position ?? { x: 1, y: 1 }; this.root.style.left = `${b.min + p.x * b.x}px`; this.root.style.top = `${b.min + p.y * b.y}px`; }
    positionBubble() {
        if (!this.bubble || !this.root || this.bubble.hidden)
            return;
        const r = this.root.getBoundingClientRect(), b = this.bubble, w = b.offsetWidth;
        const left = Math.max(8 - r.left, Math.min((r.width - w) / 2, window.innerWidth - 8 - r.left - w));
        b.style.left = `${left}px`;
        b.style.setProperty('--rocky-arrow-x', `${Math.max(18, Math.min(w - 18, r.width / 2 - left))}px`);
        const above = r.top - 10;
        const below = window.innerHeight - r.bottom - 10;
        const useAbove = above >= Math.min(b.scrollHeight + 16, 100) || above >= below;
        b.dataset.side = useAbove ? 'above' : 'below';
        b.style.setProperty('--rocky-bubble-space', `${Math.max(42, (useAbove ? above : below) - 8)}px`);
    }
    dragStart(e) { if (e.button !== 0 || !e.isPrimary || !this.root || !this.dog)
        return; const r = this.root.getBoundingClientRect(); this.drag = { id: e.pointerId, startX: e.clientX, startY: e.clientY, left: r.left, top: r.top, moved: false }; this.dog.setPointerCapture(e.pointerId); }
    dragMove(e) {
        const d = this.drag;
        if (!d || d.id !== e.pointerId || !this.root)
            return;
        const dx = e.clientX - d.startX, dy = e.clientY - d.startY;
        if (!d.moved && Math.hypot(dx, dy) < 5)
            return;
        d.moved = true;
        this.root.classList.add('rocky-dragging');
        const b = this.bounds();
        this.root.style.left = `${Math.min(b.min + b.x, Math.max(b.min, d.left + dx))}px`;
        this.root.style.top = `${Math.min(b.min + b.y, Math.max(b.min, d.top + dy))}px`;
        this.positionBubble();
    }
    dragEnd(e, save) { const d = this.drag; if (!d || d.id !== e.pointerId)
        return; this.drag = null; this.root?.classList.remove('rocky-dragging'); if (this.dog?.hasPointerCapture(e.pointerId))
        this.dog.releasePointerCapture(e.pointerId); if (!d.moved)
        return; this.ignoreClickUntil = Date.now() + 350; if (save && this.root) {
        const b = this.bounds();
        const r = this.root.getBoundingClientRect();
        this.settings.position = { x: b.x ? Math.max(0, Math.min(1, (r.left - b.min) / b.x)) : 1, y: b.y ? Math.max(0, Math.min(1, (r.top - b.min) / b.y)) : 1 };
        void this.saveSettings();
    }
    else
        this.position(); this.positionBubble(); }
    cancelDrag() { const d = this.drag; this.drag = null; if (d && this.dog?.hasPointerCapture(d.id))
        this.dog.releasePointerCapture(d.id); this.root?.classList.remove('rocky-dragging'); this.position(); this.positionBubble(); }
    stateChanged(s) { if (this.root)
        this.root.dataset.state = s; if (this.dog)
        this.dog.title = `Rocky · ${(0, i18n_1.locale)(this.settings.language).states[s]}`; }
    react(s, text, force = false) {
        if (!this.animation || !this.settings.enabled || this.temporaryHidden || this.disposed)
            return false;
        const prev = this.currentState;
        const accepted = this.animation.request(s, { force });
        if (accepted) {
            if (text)
                this.showBubble(text, s === 'goodbye' ? 2200 : 6500);
            else if (s === 'sleeping')
                this.hideBubble();
            if (prev !== s || force) {
                this.sounds?.stop();
                this.sounds?.react(s, force);
            }
        }
        return accepted;
    }
    ensureVisible() { if (!this.settings.enabled) {
        this.settings.enabled = true;
        void this.saveSettings();
    } this.temporaryHidden = false; this.syncVisibility(); this.events?.resetTimers(); }
    manual(s, text) {
        if (!this.animation)
            return;
        this.clearAnswer();
        this.ensureVisible();
        const defaults = { greeting: 'greeting', thinking: 'thinking', happy: 'created', celebrating: 'completed', reminder: 'reminder', error: 'error', goodbye: 'goodbye' };
        this.react(s, text ?? (defaults[s] ? this.message(defaults[s]) : undefined), true);
    }
    toggle() { if (!this.root)
        return; if (!this.settings.enabled || this.temporaryHidden || this.currentState === 'goodbye')
        this.manual('greeting');
    else
        this.manual('goodbye'); }
    finishGoodbye() { this.temporaryHidden = true; this.syncVisibility(); }
    beforeQuit() { if (this.settings.enabled && !this.temporaryHidden)
        this.react('goodbye', undefined, true); }
    openMenu(x, y, keyboard = false) {
        if (!this.root || !this.settings.enabled)
            return;
        this.menu?.hide();
        const menu = new obsidian_1.Menu();
        this.menu = menu;
        const add = (key, icon, fn) => menu.addItem(item => item.setTitle(this.tr(key)).setIcon(icon).onClick(fn));
        add('ask', 'message-circle', () => this.ask());
        add('tip', 'lightbulb', () => this.manual('thinking', this.message('tip')));
        add('reminder', 'bell', () => this.manual('reminder'));
        add('close', 'x', () => this.hideBubble());
        menu.addSeparator();
        for (const s of state_machine_1.STATES)
            menu.addItem(item => item.setTitle(`${(0, i18n_1.locale)(this.settings.language).states[s]}${s === this.currentState ? ' ✓' : ''}`).onClick(() => this.manual(s)));
        menu.addSeparator();
        add('preview', 'volume-2', () => { void this.previewSound(); });
        add('resetPosition', 'move', () => { this.settings.position = null; void this.applySettings(); });
        if (keyboard) {
            const r = this.root.getBoundingClientRect();
            x = r.left + r.width / 2;
            y = r.top;
        }
        menu.showAtPosition({ x, y });
    }
    ask() { if (!this.animation)
        return; this.ensureVisible(); if (this.currentState === 'goodbye')
        this.react('idle', undefined, true); this.question?.close(); this.question = new QuestionModal(this.app, this.settings.language, q => this.answer(q), () => { this.question = null; }); this.question.open(); }
    answer(q) { this.clearAnswer(); this.manual('thinking', this.message('thinking')); this.answerTimer = window.setTimeout(() => { this.answerTimer = undefined; if (this.disposed || this.temporaryHidden || !this.settings.enabled)
        return; const answer = (0, messages_1.localAnswer)(q); this.react(answer === 'fallback' ? 'confused' : 'idle', this.message(answer), true); }, 1100); }
    clearAnswer() { if (this.answerTimer !== undefined) {
        window.clearTimeout(this.answerTimer);
        this.answerTimer = undefined;
    } }
    showBubble(message, ms) {
        if (!this.settings.bubbles || !this.bubble || !this.text || !this.live || this.root?.hidden)
            return;
        this.hideBubble();
        const full = message.slice(0, 500);
        this.bubble.hidden = false;
        this.live.textContent = full;
        const chars = Array.from(full);
        let i = 0;
        const reduce = this.settings.reducedMotion || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        // Reserve final height during typewriter animation, preventing excessive repositioning.
        this.text.textContent = full;
        this.positionBubble();
        if (this.settings.typing && !reduce) {
            this.text.style.minHeight = `${this.text.offsetHeight}px`;
            this.text.textContent = '';
            const tick = () => { if (!this.text || this.disposed)
                return; this.text.textContent = chars.slice(0, ++i).join(''); if (i < chars.length)
                this.typeTimer = window.setTimeout(tick, 24);
            else
                this.typeTimer = undefined; };
            tick();
        }
        const typingTime = this.settings.typing && !reduce ? chars.length * 24 : 0;
        this.bubbleTimer = window.setTimeout(() => this.hideBubble(), Math.max(ms, typingTime + 2800));
    }
    hideBubble() { if (this.typeTimer !== undefined)
        window.clearTimeout(this.typeTimer); if (this.bubbleTimer !== undefined)
        window.clearTimeout(this.bubbleTimer); this.typeTimer = this.bubbleTimer = undefined; if (this.bubble)
        this.bubble.hidden = true; if (this.text) {
        this.text.textContent = '';
        this.text.style.minHeight = '';
    } if (this.live)
        this.live.textContent = ''; }
    async previewSound() { if (!this.sounds)
        return; const ok = await this.sounds.play('bark', true); if (!ok && !this.disposed)
        new obsidian_1.Notice(this.tr('soundError')); }
    assetError(_e) { if (this.assetWarned || this.disposed)
        return; this.assetWarned = true; new obsidian_1.Notice(this.tr('assetError')); this.reportError(_e); }
    reportError(_e) { if (!this.disposed) {
        if (this.settings.enabled && !this.temporaryHidden)
            this.react('error', this.message('error'));
    } }
    saveSettings() { const copy = JSON.parse(JSON.stringify(this.settings)); this.saveChain = this.saveChain.catch(() => { }).then(() => this.saveData(copy)).catch(() => { if (!this.disposed)
        new obsidian_1.Notice(this.tr('saveError')); }); return this.saveChain; }
    async applySettings() { this.settings = (0, settings_1.normalizeSettings)(this.settings); if (!this.settings.enabled) {
        this.clearAnswer();
        this.question?.close();
        this.menu?.hide();
    } this.updateUI(); this.sounds?.refresh(); this.animation?.refresh(); this.events?.resetTimers(); await this.saveSettings(); }
    onunload() { this.disposed = true; this.events?.dispose(); this.animation?.dispose(); this.clearAnswer(); this.hideBubble(); this.menu?.hide(); this.question?.close(); this.root?.remove(); this.root = null; this.sounds?.dispose(); this.sounds = null; }
}
exports.default = RockyAssistant;
class QuestionModal extends obsidian_1.Modal {
    constructor(app, language, submit, closed) {
        super(app);
        this.language = language;
        this.submit = submit;
        this.closed = closed;
    }
    onOpen() {
        const c = this.contentEl;
        const pack = (0, i18n_1.locale)(this.language), t = pack.ui;
        c.dir = pack.dir;
        c.lang = this.language;
        c.empty();
        c.createEl('h2', { text: t.ask });
        c.createEl('p', { text: t.askHint });
        const form = c.createEl('form');
        form.className = 'rocky-question-form';
        const input = form.createEl('input', { attr: { type: 'text', placeholder: t.placeholder, maxlength: '250', dir: 'auto', 'aria-label': t.question } });
        const button = form.createEl('button', { text: t.submit, attr: { type: 'submit' } });
        button.classList.add('mod-cta');
        form.addEventListener('submit', e => { e.preventDefault(); const q = input.value.trim(); if (q) {
            this.close();
            this.submit(q);
        } });
        input.focus();
    }
    onClose() { this.contentEl.empty(); this.closed(); }
}

},
"messages":function(module,exports,require){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.localAnswer = localAnswer;
const i18n_1 = require("./i18n");
/** Offline rules recognize all installed languages regardless of interface language. */
function localAnswer(q) {
    const s = q.toLowerCase().replace(/ي/g, 'ی').replace(/ك/g, 'ک');
    for (const key of ['tip', 'search', 'link', 'note']) {
        if (Object.values(i18n_1.LOCALES).some(pack => pack.intents[key].test(s)))
            return key;
    }
    return 'fallback';
}

},
"settings":function(module,exports,require){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.RockySettingTab = exports.DEFAULT_SETTINGS = void 0;
exports.normalizeSettings = normalizeSettings;
const obsidian_1 = require("obsidian");
const i18n_1 = require("./i18n");
exports.DEFAULT_SETTINGS = { enabled: true, size: 144, speed: 1, frequency: 100, sound: false, volume: 40, language: 'en', position: null, idleMinutes: 5, reminderMinutes: 0, typing: true, bubbles: true, autoReact: true, reducedMotion: false };
const clamp = (v, min, max, fallback) => typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback;
function normalizeSettings(raw) {
    const r = raw && typeof raw === 'object' ? raw : {};
    const d = { ...exports.DEFAULT_SETTINGS };
    for (const k of ['enabled', 'sound', 'typing', 'bubbles', 'autoReact', 'reducedMotion'])
        if (typeof r[k] === 'boolean')
            d[k] = r[k];
    d.size = clamp(r.size, 72, 240, d.size);
    d.speed = clamp(r.speed, .5, 2, d.speed);
    d.frequency = clamp(r.frequency, 0, 100, d.frequency);
    d.volume = clamp(r.volume, 0, 100, d.volume);
    d.idleMinutes = clamp(r.idleMinutes, 1, 60, d.idleMinutes);
    d.reminderMinutes = clamp(r.reminderMinutes, 0, 120, d.reminderMinutes);
    d.language = (0, i18n_1.normalizeLanguage)(r.language);
    if (r.position && Number.isFinite(r.position.x) && Number.isFinite(r.position.y))
        d.position = { x: clamp(r.position.x, 0, 1, 1), y: clamp(r.position.y, 0, 1, 1) };
    return d;
}
class RockySettingTab extends obsidian_1.PluginSettingTab {
    constructor(app, rocky) {
        super(app, rocky);
        this.rocky = rocky;
    }
    display() {
        const { containerEl: c } = this;
        c.empty();
        const pack = (0, i18n_1.locale)(this.rocky.settings.language);
        const t = (k) => pack.ui[k];
        c.dir = pack.dir;
        c.lang = this.rocky.settings.language;
        c.createEl('h2', { text: 'Rocky Assistant' });
        c.createEl('p', { text: t('intro') });
        const change = async (k, v) => { this.rocky.settings[k] = v; await this.rocky.applySettings(); };
        const toggle = (k, desc) => { const s = new obsidian_1.Setting(c).setName(t(k)); if (desc)
            s.setDesc(t(desc)); s.addToggle(x => x.setValue(this.rocky.settings[k]).onChange(v => change(k, v))); };
        const slider = (k, min, max, step, desc) => { const s = new obsidian_1.Setting(c).setName(t(k)); if (desc)
            s.setDesc(t(desc)); s.addSlider(x => x.setLimits(min, max, step).setValue(this.rocky.settings[k]).setDynamicTooltip().onChange(v => change(k, v))); };
        new obsidian_1.Setting(c).setName(t('language')).setDesc(t('languageHint')).addDropdown(x => { for (const l of (0, i18n_1.languages)())
            x.addOption(l.id, l.name); x.setValue(this.rocky.settings.language).onChange(async (v) => { await change('language', (0, i18n_1.normalizeLanguage)(v)); this.display(); }); });
        toggle('enabled');
        toggle('autoReact');
        slider('size', 72, 240, 12);
        slider('speed', .5, 2, .25);
        slider('frequency', 0, 100, 10, 'frequencyHint');
        slider('idleMinutes', 1, 60, 1);
        slider('reminderMinutes', 0, 120, 5, 'reminderHint');
        toggle('sound', 'soundHint');
        slider('volume', 0, 100, 5);
        new obsidian_1.Setting(c).setName(t('preview')).addButton(x => x.setButtonText(t('play')).onClick(() => this.rocky.previewSound()));
        toggle('bubbles');
        toggle('typing');
        toggle('reducedMotion');
        new obsidian_1.Setting(c).setName(t('resetPosition')).addButton(x => x.setButtonText(t('bottomRight')).onClick(() => change('position', null)));
    }
    hide() { this.containerEl.removeAttribute('dir'); this.containerEl.removeAttribute('lang'); }
}
exports.RockySettingTab = RockySettingTab;

},
"sound-controller":function(module,exports,require){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SoundController = exports.STATE_SOUND = exports.SOUND_FILES = void 0;
const obsidian_1 = require("obsidian");
exports.SOUND_FILES = ['bark', 'happy', 'celebrate', 'whine', 'snore', 'yip', 'pant'];
exports.STATE_SOUND = { greeting: 'bark', happy: 'happy', celebrating: 'celebrate', confused: 'yip', sad: 'whine', sleeping: 'snore', reminder: 'bark', error: 'yip', goodbye: 'pant' };
/** Short local clips; one active source, lazy decoding, no continuous audio. */
class SoundController {
    constructor(adapter, folder, settings) {
        this.adapter = adapter;
        this.folder = folder;
        this.settings = settings;
        this.ctx = null;
        this.buffers = new Map();
        this.source = null;
        this.gain = null;
        this.disposed = false;
        this.generation = 0;
        this.lastPlayed = -Infinity;
    }
    context() { if (this.disposed)
        return null; try {
        if (!this.ctx && window.AudioContext)
            this.ctx = new window.AudioContext();
        return this.ctx;
    }
    catch {
        return null;
    } }
    unlock() { if (!this.settings().sound || this.disposed || document.hidden)
        return; const c = this.context(); if (c?.state === 'suspended')
        void c.resume().catch(() => { }); }
    buffer(c, name) { let p = this.buffers.get(name); if (!p) {
        p = this.adapter.readBinary((0, obsidian_1.normalizePath)(`${this.folder}/${name}.wav`)).then(b => c.decodeAudioData(b)).catch(e => { this.buffers.delete(name); throw e; });
        this.buffers.set(name, p);
    } return p; }
    react(s, force = false) { const name = exports.STATE_SOUND[s]; if (!name || !this.settings().sound || document.hidden || (!force && Date.now() - this.lastPlayed < 900))
        return; void this.play(name, false); }
    async play(name, preview = false) {
        if (this.disposed || document.hidden || (!preview && !this.settings().sound))
            return false;
        const c = this.context();
        if (!c)
            return false;
        const token = ++this.generation;
        try {
            if (c.state === 'suspended') {
                // Automatic events must not queue a surprise sound until the next gesture.
                if (!preview)
                    return false;
                let timeout;
                try {
                    await Promise.race([c.resume(), new Promise((_, reject) => { timeout = window.setTimeout(() => reject(Error('audio blocked')), 600); })]);
                }
                finally {
                    if (timeout !== undefined)
                        window.clearTimeout(timeout);
                }
            }
            const b = await this.buffer(c, name);
            if (token !== this.generation || this.disposed || document.hidden || (!preview && !this.settings().sound) || c.state !== 'running')
                return false;
            this.stopSource();
            const source = c.createBufferSource(), gain = c.createGain();
            source.buffer = b;
            gain.gain.value = this.settings().volume / 100;
            source.connect(gain);
            gain.connect(c.destination);
            this.source = source;
            this.gain = gain;
            source.onended = () => { source.disconnect(); gain.disconnect(); if (this.source === source) {
                this.source = null;
                this.gain = null;
            } };
            source.start();
            this.lastPlayed = Date.now();
            return true;
        }
        catch {
            return false;
        }
    }
    stopSource() { const s = this.source, g = this.gain; this.source = null; this.gain = null; if (s) {
        try {
            s.stop();
        }
        catch { }
        s.disconnect();
    } g?.disconnect(); }
    refresh() { if (!this.settings().sound || !this.settings().enabled || document.hidden)
        this.stop();
    else if (this.gain && this.ctx)
        this.gain.gain.setTargetAtTime(this.settings().volume / 100, this.ctx.currentTime, .025); }
    stop() { this.generation++; this.stopSource(); }
    dispose() { this.disposed = true; this.stop(); this.buffers.clear(); if (this.ctx)
        void this.ctx.close().catch(() => { }); this.ctx = null; }
}
exports.SoundController = SoundController;

},
"state-machine":function(module,exports,require){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.RockyFSM = exports.STATE_SPEC = exports.STATES = void 0;
exports.STATES = ['idle', 'greeting', 'thinking', 'reading', 'writing', 'searching', 'happy', 'celebrating', 'confused', 'sad', 'sleeping', 'reminder', 'error', 'goodbye'];
exports.STATE_SPEC = {
    idle: { priority: 0, duration: 0, loop: true }, greeting: { priority: 60, duration: 2400, loop: false },
    thinking: { priority: 45, duration: 2500, loop: true }, reading: { priority: 20, duration: 4200, loop: true },
    writing: { priority: 30, duration: 1800, loop: true }, searching: { priority: 35, duration: 2200, loop: true },
    happy: { priority: 65, duration: 2200, loop: false }, celebrating: { priority: 80, duration: 2600, loop: false },
    confused: { priority: 55, duration: 2200, loop: false }, sad: { priority: 55, duration: 2600, loop: false },
    sleeping: { priority: 10, duration: 0, loop: true }, reminder: { priority: 70, duration: 2800, loop: false },
    error: { priority: 90, duration: 2600, loop: false }, goodbye: { priority: 100, duration: 0, loop: false },
};
/** Pure transition policy; animation clock belongs to AnimationController. */
class RockyFSM {
    constructor() {
        this.state = 'idle';
        this.deadline = Infinity;
    }
    request(next, now, options = {}) {
        if (!options.force && this.state === 'goodbye')
            return false;
        if (!options.force && this.state !== 'sleeping' && now < this.deadline && exports.STATE_SPEC[next].priority < exports.STATE_SPEC[this.state].priority)
            return false;
        const duration = options.duration ?? exports.STATE_SPEC[next].duration;
        this.state = next;
        this.deadline = duration > 0 ? now + duration : Infinity;
        return true;
    }
    expire(now) {
        if (now < this.deadline)
            return false;
        return this.request('idle', now, { force: true });
    }
}
exports.RockyFSM = RockyFSM;

},
"tasks":function(module,exports,require){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.snapshotTasks = snapshotTasks;
exports.completedTasks = completedTasks;
/** Only inspect Markdown task lines, never persist their text. Ignore fenced code. */
function snapshotTasks(text) {
    const out = new Map();
    let fence = null;
    const lines = text.split(/\r?\n/);
    let start = 0;
    if (lines[0]?.replace(/^\uFEFF/, '').trim() === '---') {
        const end = lines.findIndex((l, i) => i > 0 && /^(---|\.\.\.)$/.test(l.trim()));
        if (end > 0)
            start = end + 1;
    }
    for (const line of lines.slice(start)) {
        const stripped = line.replace(/^\s*(?:>\s*)+/, '');
        const f = stripped.match(/^\s*(`{3,}|~{3,})(.*)$/);
        if (f) {
            if (!fence)
                fence = { char: f[1][0], length: f[1].length };
            else if (f[1][0] === fence.char && f[1].length >= fence.length && !f[2].trim())
                fence = null;
            continue;
        }
        if (fence)
            continue;
        const m = stripped.match(/^\s*(?:[-+*]|\d+[.)])\s+\[([ xX])\](?:\s+(.*)|\s*)$/);
        if (!m)
            continue;
        const key = (m[2] ?? '').trim().replace(/\s+/g, ' ');
        const c = out.get(key) ?? { open: 0, done: 0 };
        if (m[1] === ' ')
            c.open++;
        else
            c.done++;
        out.set(key, c);
    }
    return out;
}
function completedTasks(before, after) {
    let n = 0;
    for (const [key, b] of before) {
        const a = after.get(key);
        if (a)
            n += Math.max(0, Math.min(b.open - a.open, a.done - b.done));
    }
    return n;
}

}
};
const __rockyCache=Object.create(null);
const __rockyRequire=(id)=>{if(!id.startsWith('./'))return require(id);const key=id.slice(2).replace(/\.js$/,'');if(!Object.prototype.hasOwnProperty.call(__rockyModules,key))throw Error('Unknown Rocky module: '+id);if(__rockyCache[key])return __rockyCache[key].exports;const m={exports:{}};__rockyCache[key]=m;__rockyModules[key](m,m.exports,__rockyRequire);return m.exports;};
module.exports=__rockyRequire('./main').default;
