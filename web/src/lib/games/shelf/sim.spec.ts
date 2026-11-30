import { describe, expect, it } from 'vitest';
import { chooseSeal, createRound, SEALS } from './sim';

describe('记忆货架', () => {
	it('lifts a wrong seal and keeps the round going', () => {
		const round = createRound(0);
		expect(new Set(SEALS).size).toBe(SEALS.length);
		const wrong = SEALS.find((id) => id !== round.gap) ?? 'cucumber';
		chooseSeal(round, wrong);
		expect(round.placed).toBeNull();
		expect(round.over).toBe(false);
		expect(round.notice).toBe('不是这格。');
		chooseSeal(round, round.gap);
		expect(round.placed).toBe(round.gap);
	});
});
