/**
 * Lit convenience-store interior.
 * The page theme only restyles the glassy HUD. This room stays a shop with the lights on.
 */
export const STORE_ROOM_LIGHT = {
	mode: 'shop',
	hemiSky: 0xb9d7ff,
	hemiGround: 0xe8d5b5,
	hemi: 0.85,
	sun: 1.35,
	pendant: 1.1,
	window: 0.55,
	exposure: 1.05,
	wood: 0xc48a58,
	cream: 0xf8efe2,
	wall: 0xe7f1fc,
	trim: 0x3b82f6,
	asphalt: 0xb9cbe0,
	background: 0xd5e6f8,
	floorA: '#f6ead6',
	floorB: '#e7f0fb',
	floorLine: 'rgba(59,130,246,0.2)'
} as const;

export type StoreRoomLight = typeof STORE_ROOM_LIGHT;

/** `prefersDark` is the document theme. It does not dim the shop. */
export function storeRoomPalette(_prefersDark: boolean): StoreRoomLight {
	return STORE_ROOM_LIGHT;
}
