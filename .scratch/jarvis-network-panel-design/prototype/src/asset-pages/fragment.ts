/**
 * The asset prototype's URL fragment: `#state=<name>&view=<name>&theme=dark|light&reduced=0|1&tier=high|low`.
 * Every part is optional; a name the asset does not have falls back to its default.
 */
import type { EffectsTier, Theme } from '../contract.ts';
import { look } from '../look/index.ts';
import type { AssetRecord } from '../registry.ts';

export interface PageSettings {
  state: string;
  view: string;
  theme: Theme;
  reduced: boolean;
  tier: EffectsTier;
}

export function readFragment(hash: string, record: AssetRecord, reader: { prefersReduced: boolean }): PageSettings {
  const asked = new URLSearchParams(hash.replace(/^#/, ''));
  const preview = record.states.find((each) => each.name === asked.get('state')) ?? record.states[0];
  const view = record.views.find((each) => each.name === asked.get('view')) ?? record.views[0];
  const theme = asked.get('theme');
  const tier = asked.get('tier');
  const reduced = asked.get('reduced');
  return {
    state: preview?.name ?? '',
    view: view?.name ?? '',
    theme: theme === 'dark' || theme === 'light' ? theme : (preview?.theme ?? record.props?.theme ?? look.defaults.theme),
    reduced: reduced === '1' ? true : reduced === '0' ? false : reader.prefersReduced || look.defaults.reduced,
    tier: tier === 'high' || tier === 'low' ? tier : look.defaults.tier,
  };
}

export function writeFragment(settings: PageSettings): string {
  const { state, view, theme, reduced, tier } = settings;
  return `#${new URLSearchParams({ state, view, theme, reduced: reduced ? '1' : '0', tier })}`;
}
