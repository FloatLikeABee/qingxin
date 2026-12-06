import { describe, expect, it } from 'vitest';
import { GAMES, getGame } from './catalog';
import {
	ENTRANCE_ABOUT_MAX,
	ENTRANCE_BACK_CLASS,
	ENTRANCE_BACK_HREF,
	ENTRANCE_BACK_LABEL,
	ENTRANCE_BACK_VISIBLE,
	entranceAboutFits
} from './entrance';

describe('game entrance', () => {
	it('styles the catalog return as a glassy control, not a text link', () => {
		expect(ENTRANCE_BACK_HREF).toBe('/modules/games');
		expect(ENTRANCE_BACK_LABEL).toBe('← 返回目录');
		expect(ENTRANCE_BACK_LABEL).toContain(ENTRANCE_BACK_VISIBLE);
		expect(ENTRANCE_BACK_CLASS).toContain('qx-dock-glass');
		expect(ENTRANCE_BACK_CLASS).toContain('qx-back');
		expect(ENTRANCE_BACK_CLASS).not.toContain('underline');
		expect(ENTRANCE_BACK_CLASS).not.toContain('qx-link');
	});

	it('keeps every entrance blurb inside the one-screen budget', () => {
		expect(ENTRANCE_ABOUT_MAX).toBeLessThanOrEqual(140);
		for (const game of GAMES) {
			expect(entranceAboutFits(game.about), game.id).toBe(true);
		}
		expect(getGame('window-garden')?.about).toContain(
			'番茄、黄瓜、茄子、辣椒、胡萝卜、萝卜、白菜、生菜、菠菜、小葱'
		);
		expect(getGame('annual-report')?.about.length).toBeLessThan(160);
		expect(getGame('story-clinic')?.about.length).toBeLessThan(160);
		expect(getGame('home-kitchen')?.about.length).toBeLessThan(130);
		expect(getGame('operation')?.about.length).toBeLessThan(140);
	});
});
