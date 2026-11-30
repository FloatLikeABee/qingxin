import { describe, expect, it } from 'vitest';
import { createWalk, holdWalk, stepWalk } from './sim';

describe('云上散步', () => {
	it('steps whole pixels and standing still does not end it', () => {
		const walk = createWalk();
		const start = walk.x;
		stepWalk(walk);
		expect(walk.x - start).toBe(4);
		expect(Number.isInteger(walk.x)).toBe(true);
		holdWalk(walk);
		expect(walk.over).toBe(false);
		expect(walk.x).toBe(start + 4);
	});
});
