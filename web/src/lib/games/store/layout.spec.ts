import { describe, expect, it } from 'vitest';
import { CHECKOUT, ENTRANCE, isWalkable, pathfind, QUEUE, SHELF_SPOTS, standForShelf } from './layout';

describe('store layout', () => {
	it('finds a walkable path from the door to every shelf stand', () => {
		expect(SHELF_SPOTS).toHaveLength(10);
		expect(new Set(SHELF_SPOTS.map((spot) => spot.sku)).size).toBe(10);
		expect(isWalkable(CHECKOUT.x, CHECKOUT.z)).toBe(false);
		expect(isWalkable(QUEUE.x, QUEUE.z)).toBe(true);
		for (const spot of SHELF_SPOTS) {
			expect(isWalkable(spot.x, spot.z)).toBe(false);
			const stand = standForShelf(spot);
			expect(isWalkable(stand.x, stand.z)).toBe(true);
			const path = pathfind(ENTRANCE, stand);
			expect(path.length).toBeGreaterThan(0);
			expect(path.at(-1)).toEqual(stand);
		}
	});
});
