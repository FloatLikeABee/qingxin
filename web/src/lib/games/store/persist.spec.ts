import { describe, expect, it } from 'vitest';
import { SKUS } from './goods';
import {
	applyStoreSave,
	readStoreSave,
	STORE_SAVE_KEY,
	STORE_SCHEMA,
	writeDayResult,
	writeStoreSave
} from './persist';
import { createSim, orderCrate } from './sim';

function memory(initial?: Record<string, string>) {
	const data = new Map<string, string>(Object.entries(initial ?? {}));
	return {
		getItem: (key: string) => data.get(key) ?? null,
		setItem: (key: string, value: string) => {
			data.set(key, value);
		}
	};
}

describe('store save', () => {
	it('keeps qingxin.games.convenient-store after the longer shift', () => {
		expect(STORE_SAVE_KEY).toBe('qingxin.games.convenient-store');
		expect(STORE_SCHEMA).toBe(2);
	});

	it('keeps the best day only', () => {
		const storage = memory();
		expect(readStoreSave(storage)).toEqual({
			schema: 2,
			bestRevenue: 0,
			bestSatisfaction: 0,
			shift: null
		});
		writeDayResult(
			{
				revenue: 40,
				leftoverUnits: 8,
				leftoverStorage: 4,
				satisfaction: 0.5,
				cash: 90,
				happy: 2,
				unhappy: 2
			},
			storage
		);
		const best = writeDayResult(
			{
				revenue: 22,
				leftoverUnits: 3,
				leftoverStorage: 1,
				satisfaction: 0.8,
				cash: 70,
				happy: 4,
				unhappy: 1
			},
			storage
		);
		expect(best.bestRevenue).toBe(40);
		expect(best.bestSatisfaction).toBe(0.8);
		expect(best.shift).toBeNull();
		expect(storage.getItem(STORE_SAVE_KEY)).toContain('40');
	});

	it('migrates a best-only save without zeroing a fresh till or the original five', () => {
		const storage = memory({
			'qingxin.theme': 'dark',
			[STORE_SAVE_KEY]: JSON.stringify({ bestRevenue: 18, bestSatisfaction: 0.4 })
		});
		const save = readStoreSave(storage);
		expect(save.bestRevenue).toBe(18);
		expect(save.bestSatisfaction).toBe(0.4);
		expect(save.shift).toBeNull();
		const sim = applyStoreSave(save);
		expect(sim.cash).toBe(100);
		expect(sim.storage.water).toBe(10);
		expect(sim.storage.bread).toBe(8);
		expect(sim.storage.milk).toBe(8);
		expect(sim.storage.snacks).toBe(10);
		expect(sim.storage.bento).toBe(6);
		expect(SKUS).toHaveLength(10);
		expect(storage.getItem('qingxin.theme')).toBe('dark');
	});

	it('keeps cash, the shift, and the original five when new products are absent', () => {
		const storage = memory({
			'qingxin.games.home-kitchen': '{"schema":1}',
			[STORE_SAVE_KEY]: JSON.stringify({
				schema: 1,
				bestRevenue: 22,
				bestSatisfaction: 0.7,
				cash: 64,
				tick: 450,
				paused: true,
				storage: { water: 9, bread: 4, milk: 2, snacks: 7, bento: 3 },
				shelves: [
					{ sku: 'water', stock: 6 },
					{ sku: 'bread', stock: 1 },
					{ sku: 'milk', stock: 0 },
					{ sku: 'snacks', stock: 5 },
					{ sku: 'bento', stock: 2 }
				]
			})
		});
		const save = readStoreSave(storage);
		expect(save.bestRevenue).toBe(22);
		expect(save.shift?.cash).toBe(64);
		expect(save.shift?.tick).toBe(450);
		expect(save.shift?.paused).toBe(true);
		expect(save.shift?.storage.water).toBe(9);
		expect(save.shift?.storage.bread).toBe(4);
		expect(save.shift?.storage.milk).toBe(2);
		expect(save.shift?.storage.snacks).toBe(7);
		expect(save.shift?.storage.bento).toBe(3);
		expect(save.shift?.storage.noodles).toBe(0);
		expect(save.shift?.storage.soda).toBe(0);
		expect(save.shift?.storage.coffee).toBe(0);
		expect(save.shift?.storage.icecream).toBe(0);
		expect(save.shift?.storage.chocolate).toBe(0);
		const sim = applyStoreSave(save);
		expect(sim.cash).toBe(64);
		expect(sim.tick).toBe(450);
		expect(sim.paused).toBe(true);
		expect(sim.shelves.find((shelf) => shelf.sku === 'water')?.stock).toBe(6);
		expect(sim.shelves.find((shelf) => shelf.sku === 'bento')?.stock).toBe(2);
		expect(sim.shelves.find((shelf) => shelf.sku === 'noodles')?.stock).toBe(0);
		expect(sim.storage.milk).toBe(2);
		writeStoreSave(save, storage);
		expect(storage.getItem('qingxin.games.home-kitchen')).toBe('{"schema":1}');
		const again = readStoreSave(storage);
		expect(again.shift?.storage.water).toBe(9);
		expect(again.shift?.cash).toBe(64);
		expect(again.bestRevenue).toBe(22);
	});

	it('round-trips an open shift with a truck still on the way', () => {
		const sim = createSim({ seed: 4, autoSpawn: false, cash: 80, shelfFill: 2 });
		expect(orderCrate(sim, 'coffee')).toBe(true);
		const save = {
			schema: 2,
			bestRevenue: 11,
			bestSatisfaction: 0.3,
			shift: {
				cash: sim.cash,
				tick: sim.tick,
				paused: false,
				over: false,
				storage: sim.storage,
				shelves: sim.shelves.map((shelf) => ({ sku: shelf.sku, stock: shelf.stock })),
				orders: sim.orders.map((order) => ({
					sku: order.sku,
					amount: order.amount,
					arrivesIn: order.arrivesAt - sim.tick
				})),
				stats: sim.stats,
				truckLeft: 0
			}
		};
		const storage = memory();
		writeStoreSave(save, storage);
		const loaded = applyStoreSave(readStoreSave(storage));
		expect(loaded.cash).toBe(sim.cash);
		expect(loaded.orders[0]?.sku).toBe('coffee');
		expect(loaded.storage.coffee).toBe(sim.storage.coffee);
	});
});
