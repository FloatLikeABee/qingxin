import { describe, expect, it } from 'vitest';
import { createGarden } from '../garden/sim';
import { serializeGarden } from '../garden/persist';
import { cookStep, createCook } from './sim';

describe('烹饪', () => {
	it('finishes a pot without touching the garden save', () => {
		const garden = createGarden({ seed: 1, autoBugs: false });
		const before = JSON.stringify(serializeGarden(garden));
		const cook = createCook();
		cookStep(cook, '下锅');
		expect(cook.notice).toBe('淡了点，再来。');
		expect(cook.done).toBe(false);
		cookStep(cook, '洗');
		cookStep(cook, '下锅');
		cookStep(cook, '出锅');
		expect(cook.done).toBe(true);
		expect(JSON.stringify(serializeGarden(garden))).toBe(before);
	});
});
