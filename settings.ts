import { App, PluginSettingTab, Setting, requireApiVersion, type SettingDefinitionItem } from 'obsidian';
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
type RockySettingRow = {
  name: string;
  desc?: string;
  render: (setting: Setting) => void;
};

export class RockySettingTab extends PluginSettingTab {
  constructor(app: App, private rocky: RockyAssistant) {
    super(app, rocky);
  }

  private async change<K extends keyof RockySettings>(
    key: K,
    value: RockySettings[K]
  ): Promise<void> {
    this.rocky.settings[key] = value;
    await this.rocky.applySettings();
  }

  private rows(modern: boolean): RockySettingRow[] {
    const language = this.rocky.settings.language;
    const pack = locale(language);
    const t = (key: UIKey) => pack.ui[key];

    const row = (
      name: string,
      render: (setting: Setting) => void,
      desc?: string
    ): RockySettingRow => ({
      name,
      desc,
      render: setting => {
        setting.settingEl.dir = pack.dir;
        setting.settingEl.lang = language;
        render(setting);
      }
    });

    const toggle = (
      key: 'enabled' | 'sound' | 'typing' | 'bubbles' |
           'autoReact' | 'reducedMotion',
      desc?: UIKey
    ) => row(t(key), setting => {
      setting.addToggle(control => control
        .setValue(this.rocky.settings[key])
        .onChange(value => this.change(key, value)));
    }, desc ? t(desc) : undefined);

    const slider = (
      key: 'size' | 'speed' | 'frequency' |
           'idleMinutes' | 'reminderMinutes' | 'volume',
      min: number,
      max: number,
      step: number,
      desc?: UIKey
    ) => row(t(key), setting => {
      setting.addSlider(control => {
        control.setLimits(min, max, step)
          .setValue(this.rocky.settings[key]);

        const valueEl = modern
          ? null
          : setting.controlEl.createSpan({
              cls: 'rocky-slider-value',
              text: String(this.rocky.settings[key])
            });

        control.onChange(async value => {
          if (valueEl) valueEl.textContent = String(value);
          await this.change(key, value);
        });
      });
    }, desc ? t(desc) : undefined);

    return [
      row('Rocky Assistant', setting => {
        setting.setHeading();
      }, t('intro')),

      row(t('language'), setting => {
        setting.addDropdown(control => {
          for (const item of languages()) {
            control.addOption(item.id, item.name);
          }

          control.setValue(this.rocky.settings.language)
            .onChange(async value => {
              await this.change('language', normalizeLanguage(value));

              // Check the runtime API version at the call site for legacy hosts.
              if (modern) {
                if (requireApiVersion('1.13.0')) {
                  this.update();
                  return;
                }
              }
              this.renderLegacy();
            });
        });
      }, t('languageHint')),

      toggle('enabled'),
      toggle('autoReact'),
      slider('size', 72, 240, 12),
      slider('speed', 0.5, 2, 0.25),
      slider('frequency', 0, 100, 10, 'frequencyHint'),
      slider('idleMinutes', 1, 60, 1),
      slider('reminderMinutes', 0, 120, 5, 'reminderHint'),
      toggle('sound', 'soundHint'),
      slider('volume', 0, 100, 5),

      row(t('preview'), setting => {
        setting.addButton(control => control
          .setButtonText(t('play'))
          .onClick(() => this.rocky.previewSound()));
      }),

      toggle('bubbles'),
      toggle('typing'),
      toggle('reducedMotion'),

      row(t('resetPosition'), setting => {
        setting.addButton(control => control
          .setButtonText(t('bottomRight'))
          .onClick(() => this.change('position', null)));
      })
    ];
  }

  // Obsidian 1.13.0+: searchable declarative settings.
  getSettingDefinitions(): SettingDefinitionItem[] {
    return this.rows(true);
  }

  // Compatibility fallback for Obsidian versions below 1.13.0.
  display(): void {
    this.renderLegacy();
  }

  private renderLegacy(): void {
    const container = this.containerEl;
    const language = this.rocky.settings.language;

    container.empty();
    container.dir = locale(language).dir;
    container.lang = language;

    for (const row of this.rows(false)) {
      const setting = new Setting(container).setName(row.name);

      if (row.desc) setting.setDesc(row.desc);

      row.render(setting);
    }
  }

  hide(): void {
    this.containerEl.removeAttribute('dir');
    this.containerEl.removeAttribute('lang');
  }
}
