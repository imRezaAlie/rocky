export const en = {
  name:'English', dir:'ltr' as 'ltr'|'rtl',
  ui:{
    intro:'All processing is local. Sound and reminders are off by default.', language:'Language', languageHint:'Menus and messages update immediately. Reload the plugin to refresh Command Palette labels.',
    enabled:'Show Rocky', autoReact:'Automatic reactions', size:'Size (pixels)', speed:'Animation speed', frequency:'Routine reaction frequency (%)', frequencyHint:'Reading, writing and search only; celebrations and errors are retained.',
    idleMinutes:'Sleep after (minutes)', reminderMinutes:'Periodic reminder (minutes)', reminderHint:'0 = off. While active only; a break/task-check reminder.',
    sound:'Dog sounds', soundHint:'Short offline dog-like sound effects; no continuous audio.', volume:'Sound volume (%)', preview:'Preview bark', play:'Play',
    bubbles:'Speech bubbles', typing:'Typewriter effect', reducedMotion:'Reduced motion', resetPosition:'Reset position', bottomRight:'Bottom right',
    dogLabel:'Rocky; click for menu, drag to move', close:'Close message', toggle:'Show or hide', ask:'Ask Rocky', askCommand:'Ask Rocky (offline help)', tip:'Show a tip', reminder:'Reminder', animation:'Play animation',
    askHint:'Rocky gives local Obsidian help; it does not read notes to answer questions.', placeholder:'How do I make a checklist?', question:'Question', submit:'Ask',
    assetError:'Rocky: a sprite or sprites.json is missing or invalid.', loadError:'Rocky Assistant: settings could not be loaded; defaults used.', saveError:'Rocky Assistant: could not save settings.', soundError:'Rocky: sound could not play. Check the audio files and try again.'
  },
  states:{idle:'Idle',greeting:'Greeting',thinking:'Thinking',reading:'Reading',writing:'Writing',searching:'Searching',happy:'Happy',celebrating:'Celebrating',confused:'Confused',sad:'Sad',sleeping:'Sleeping',reminder:'Reminder',error:'Error',goodbye:'Goodbye'},
  messages:{
    greeting:'Hi! I’m Rocky. Ready to keep you company while you work.', created:'A fresh note! Nice!', completed:'Great job! Another task completed.',
    reminder:'Time for a short break or a look at your remaining tasks.', error:'Oops! Rocky hit a problem. Check the plugin files and settings.', goodbye:'See you later! Bring me back with Rocky Assistant: Show or hide.',
    tip:'Use - [ ] to make a task in a note. Check it off and we’ll celebrate!', search:'Open the Search pane and enter a phrase to search your vault.', link:'Use [[note name]] to link notes together.', note:'Use Create new note or the new-note button in File Explorer.',
    fallback:'I’m an offline assistant with local help. Ask about tasks, search, creating notes, or links.', thinking:'Hmm… thinking.'
  },
  intents:{tip:/\b(task|checklist|checkbox|to.?do)s?\b/i,search:/\b(search|find)\b/i,link:/\b(backlink|link)s?\b/i,note:/\b(note|create)s?\b/i}
};
export type Locale=typeof en;
export type UIKey=keyof Locale['ui'];
export type MessageKey=keyof Locale['messages'];
