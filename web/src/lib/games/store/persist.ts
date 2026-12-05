import { emptyStock, isSku, SKUS, type SkuId } from './goods';
import {
	createSim,
	spawnShopper,
	STORE_SHIFT_TICKS,
	type DaySummary,
	type PendingOrder,
	type SimState,
	type SimStats
} from './sim';

export const STORE_SAVE_KEY = 'qingxin.games.convenient-store';
export const STORE_SCHEMA = 2;

export interface StoreShift {
	cash: number;
	tick: number;
	paused: boolean;
	over: boolean;
	storage: Record<SkuId, number>;
	shelves: { sku: SkuId; stock: number }[];
	orders: { sku: SkuId; amount: number; arrivesIn: number }[];
	stats: SimStats;
	truckLeft: number;
}

export interface StoreSave {
	schema: number;
	bestRevenue: number;
	bestSatisfaction: number;
	shift: StoreShift | null;
}

const emptySave = (): StoreSave => ({
	schema: STORE_SCHEMA,
	bestRevenue: 0,
	bestSatisfaction: 0,
	shift: null
});

function asRecord(value: unknown): Record<string, unknown> | null {
	return value && typeof value === 'object' && !Array.isArray(value)
		? (value as Record<string, unknown>)
		: null;
}

function finite(n: unknown): number | null {
	const value = Number(n);
	return Number.isFinite(value) ? value : null;
}

function storageFrom(raw: unknown): Record<SkuId, number> | null {
	const rec = asRecord(raw);
	if (!rec) return null;
	const out = emptyStock();
	let any = false;
	for (const sku of SKUS) {
		if (rec[sku] == null) continue;
		const n = finite(rec[sku]);
		if (n == null) continue;
		out[sku] = Math.max(0, Math.floor(n));
		any = true;
	}
	return any ? out : null;
}

function shelvesFrom(raw: unknown): { sku: SkuId; stock: number }[] | null {
	if (!Array.isArray(raw)) return null;
	const shelves: { sku: SkuId; stock: number }[] = [];
	for (const item of raw) {
		const rec = asRecord(item);
		if (!rec) continue;
		const sku = String(rec.sku);
		if (!isSku(sku)) continue;
		shelves.push({ sku, stock: Math.max(0, Math.floor(finite(rec.stock) ?? 0)) });
	}
	return shelves;
}

function ordersFrom(raw: unknown): StoreShift['orders'] {
	if (!Array.isArray(raw)) return [];
	const orders: StoreShift['orders'] = [];
	for (const item of raw) {
		const rec = asRecord(item);
		if (!rec) continue;
		const sku = String(rec.sku);
		if (!isSku(sku)) continue;
		orders.push({
			sku,
			amount: Math.min(99, Math.max(1, Math.floor(finite(rec.amount) ?? 1))),
			arrivesIn: Math.max(0, Math.floor(finite(rec.arrivesIn) ?? 0))
		});
	}
	return orders;
}

function statsFrom(raw: unknown): SimStats {
	const rec = asRecord(raw);
	return {
		revenue: Math.max(0, finite(rec?.revenue) ?? 0),
		soldUnits: Math.max(0, Math.floor(finite(rec?.soldUnits) ?? 0)),
		customersHappy: Math.max(0, Math.floor(finite(rec?.customersHappy) ?? 0)),
		customersUnhappy: Math.max(0, Math.floor(finite(rec?.customersUnhappy) ?? 0))
	};
}

function shiftFrom(source: Record<string, unknown> | null): StoreShift | null {
	if (!source) return null;
	const storage = storageFrom(source.storage);
	const cash = source.cash == null ? null : Math.max(0, Math.round(finite(source.cash) ?? 0));
	const tick = source.tick == null ? null : Math.max(0, Math.floor(finite(source.tick) ?? 0));
	const shelves = shelvesFrom(source.shelves);
	if (storage == null && cash == null && tick == null && shelves == null) return null;
	const over = source.over === true || (tick ?? 0) >= STORE_SHIFT_TICKS;
	return {
		cash: cash ?? 100,
		tick: Math.min(STORE_SHIFT_TICKS, tick ?? 0),
		paused: source.paused === true && !over,
		over,
		storage: storage ?? emptyStock(),
		shelves: shelves ?? [],
		orders: ordersFrom(source.orders),
		stats: statsFrom(source.stats),
		truckLeft: Math.max(0, Math.floor(finite(source.truckLeft) ?? 0))
	};
}

function bestOf(rec: Record<string, unknown> | null) {
	const satisfaction = finite(rec?.bestSatisfaction) ?? 0;
	return {
		bestRevenue: Math.max(0, finite(rec?.bestRevenue) ?? 0),
		bestSatisfaction: Math.min(1, Math.max(0, satisfaction))
	};
}

export function readStoreSave(
	storage: Pick<Storage, 'getItem'> | undefined = globalThis.localStorage
): StoreSave {
	try {
		const raw = storage?.getItem(STORE_SAVE_KEY);
		if (!raw) return emptySave();
		const rec = asRecord(JSON.parse(raw) as unknown);
		if (!rec) return emptySave();
		const best = bestOf(rec);
		const nested = asRecord(rec.shift);
		const inline =
			rec.cash != null || rec.storage != null || rec.shelves != null || rec.tick != null;
		const shift = shiftFrom(nested ?? (inline ? rec : null));
		return { schema: STORE_SCHEMA, ...best, shift };
	} catch {
		return emptySave();
	}
}

export function captureStoreSave(
	sim: SimState,
	best: { bestRevenue: number; bestSatisfaction: number }
): StoreSave {
	return {
		schema: STORE_SCHEMA,
		bestRevenue: best.bestRevenue,
		bestSatisfaction: best.bestSatisfaction,
		shift: {
			cash: sim.cash,
			tick: sim.tick,
			paused: sim.paused,
			over: sim.over,
			storage: { ...sim.storage },
			shelves: sim.shelves.map((shelf) => ({ sku: shelf.sku, stock: shelf.stock })),
			orders: sim.orders.map((order) => ({
				sku: order.sku,
				amount: order.amount,
				arrivesIn: order.arrivesAt - sim.tick
			})),
			stats: { ...sim.stats },
			truckLeft: Math.max(0, sim.truckUntil - sim.tick)
		}
	};
}

export function writeStoreSave(
	save: StoreSave,
	storage: Pick<Storage, 'setItem'> | undefined = globalThis.localStorage
) {
	try {
		storage?.setItem(STORE_SAVE_KEY, JSON.stringify({ ...save, schema: STORE_SCHEMA }));
	} catch {
		// private mode / quota
	}
}

export function writeDayResult(
	summary: DaySummary,
	storage: Pick<Storage, 'getItem' | 'setItem'> | undefined = globalThis.localStorage
): StoreSave {
	const previous = readStoreSave(storage);
	const next: StoreSave = {
		schema: STORE_SCHEMA,
		bestRevenue: Math.max(previous.bestRevenue, summary.revenue),
		bestSatisfaction: Math.max(previous.bestSatisfaction, summary.satisfaction),
		shift: previous.shift
	};
	writeStoreSave(next, storage);
	return next;
}

export function applyStoreSave(save: StoreSave): SimState {
	if (!save.shift) return createSim();
	const shift = save.shift;
	const sim = createSim({
		cash: shift.cash,
		storage: shift.storage,
		shelfFill: 0,
		autoSpawn: false
	});
	sim.tick = Math.min(sim.dayTicks, Math.max(0, Math.floor(shift.tick)));
	sim.over = shift.over || sim.tick >= sim.dayTicks;
	sim.paused = shift.paused && !sim.over;
	sim.autoSpawn = !sim.over;
	sim.spawnWait = sim.paused ? sim.spawnEvery : 8;
	sim.stats = { ...shift.stats };
	sim.truckUntil = sim.tick + Math.max(0, shift.truckLeft);
	for (const shelf of sim.shelves) {
		const found = shift.shelves.find((item) => item.sku === shelf.sku);
		shelf.stock = found ? Math.min(shelf.capacity, Math.max(0, Math.floor(found.stock))) : 0;
	}
	const orders: PendingOrder[] = [];
	for (const order of shift.orders) {
		if (!isSku(order.sku)) continue;
		orders.push({
			sku: order.sku,
			amount: order.amount,
			arrivesAt: sim.tick + Math.max(0, order.arrivesIn)
		});
	}
	sim.orders = orders;
	if (!sim.over && !sim.paused && sim.shoppers.length === 0) spawnShopper(sim);
	return sim;
}
