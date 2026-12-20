export interface Settings { quality: 'low' | 'mid' | 'high'; zoom: number; music: number; sfx: number; shake: boolean; grid: boolean; chat: boolean; fastBattle: boolean }
const KEY = 'tcr.settings';
export const settings: Settings = { quality: 'high', zoom: 0, music: 0.4, sfx: 0.6, shake: true, grid: false, chat: true, fastBattle: false, ...JSON.parse(localStorage.getItem(KEY) || '{}') };
export function saveSettings() { localStorage.setItem(KEY, JSON.stringify(settings)); }
