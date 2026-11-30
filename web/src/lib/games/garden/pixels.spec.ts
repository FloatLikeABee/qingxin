import { describe, expect, it } from 'vitest';
import { createGarden, plantSeed } from './sim';
import { paintGarden, potAt, potCell } from './pixels';

describe('garden pixel picture', () => {
	it('maps every pot cell, including the last', () => {
		expect(potAt(potCell(0).x + 4, potCell(0).y + 4)).toBe(0);
		expect(potAt(potCell(1).x + 4, potCell(1).y + 4)).toBe(1);
		expect(potAt(potCell(11).x + 4, potCell(11).y + 4)).toBe(11);
		expect(potAt(-1, 0)).toBeNull();
	});

	it('changes the pot pixels when the stage changes', () => {
		const garden = createGarden({ seed: 1, autoBugs: false });
		const before = paintGarden(garden, 0);
		plantSeed(garden, 1, 'lettuce');
		garden.beds[1]!.stage = 'ripe';
		const after = paintGarden(garden, 0);
		expect(after.join()).not.toBe(before.join());
	});
});
