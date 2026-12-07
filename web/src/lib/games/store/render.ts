import * as THREE from 'three';
import { GOODS, SKUS, type SkuId } from './goods';
import { CHECKOUT, COLS, ENTRANCE, QUEUE, ROWS, SHELF_SPOTS, TILE, worldX, worldZ } from './layout';
import { storeRoomPalette, type StoreRoomLight } from './lighting';
import { truckPhase, truckProgress, type SimState } from './sim';

export interface StoreScene {
	sync(sim: SimState, selectedId: number | null): void;
	render(now: number): void;
	resize(): void;
	dispose(): void;
	pick(clientX: number, clientY: number): number | null;
	orbit(dx: number): void;
}

const CLOTHES = [0x3b82f6, 0xf97316, 0x14b8a6, 0xeab308, 0xc45c6a, 0x1d4ed8, 0x0f766e];

function isDark(): boolean {
	return document.documentElement.classList.contains('dark');
}

function canvasTexture(draw: (ctx: CanvasRenderingContext2D, size: number) => void, size = 512) {
	const canvas = document.createElement('canvas');
	canvas.width = size;
	canvas.height = size;
	const ctx = canvas.getContext('2d');
	if (!ctx) throw new Error('2d');
	draw(ctx, size);
	const texture = new THREE.CanvasTexture(canvas);
	texture.colorSpace = THREE.SRGBColorSpace;
	texture.anisotropy = 4;
	return texture;
}

function floorTexture(room: StoreRoomLight) {
	return canvasTexture((ctx, size) => {
		const a = room.floorA;
		const b = room.floorB;
		const step = size / 8;
		for (let y = 0; y < 8; y++) {
			for (let x = 0; x < 8; x++) {
				ctx.fillStyle = (x + y) % 2 === 0 ? a : b;
				ctx.fillRect(x * step, y * step, step + 1, step + 1);
			}
		}
		ctx.strokeStyle = room.floorLine;
		ctx.lineWidth = 2;
		for (let i = 0; i <= 8; i++) {
			const p = i * step;
			ctx.beginPath();
			ctx.moveTo(p, 0);
			ctx.lineTo(p, size);
			ctx.stroke();
			ctx.beginPath();
			ctx.moveTo(0, p);
			ctx.lineTo(size, p);
			ctx.stroke();
		}
	});
}

function labelTexture(title: string, fill: string, ink = '#fff7ed') {
	return canvasTexture((ctx, size) => {
		ctx.fillStyle = fill;
		ctx.fillRect(0, 0, size, size);
		ctx.fillStyle = ink;
		ctx.font = '700 120px "Noto Sans SC", sans-serif';
		ctx.textAlign = 'center';
		ctx.textBaseline = 'middle';
		ctx.fillText(title, size / 2, size / 2);
	}, 256);
}

function signTexture() {
	return canvasTexture((ctx, size) => {
		ctx.fillStyle = '#2563eb';
		ctx.fillRect(0, 0, size, size);
		ctx.fillStyle = '#93c5fd';
		ctx.fillRect(0, 0, size, 18);
		ctx.fillRect(0, size - 18, size, 18);
		ctx.fillStyle = '#fff7ed';
		ctx.font = '600 92px "Noto Sans SC", sans-serif';
		ctx.textAlign = 'center';
		ctx.textBaseline = 'middle';
		ctx.fillText('轻心便利', size / 2, size / 2 - 10);
		ctx.font = '500 36px Outfit, sans-serif';
		ctx.fillStyle = '#fde68a';
		ctx.fillText('QINGXIN', size / 2, size / 2 + 70);
	}, 512);
}

function mat(color: number, extras: Record<string, unknown> = {}) {
	return new THREE.MeshStandardMaterial({
		color,
		roughness: 0.62,
		metalness: 0.04,
		...extras
	});
}

export function mountStoreScene(canvas: HTMLCanvasElement): StoreScene | null {
	const renderer = new THREE.WebGLRenderer({
		canvas,
		antialias: true,
		alpha: true,
		powerPreference: 'high-performance'
	});
	if (!renderer.getContext()) {
		renderer.dispose();
		return null;
	}
	renderer.outputColorSpace = THREE.SRGBColorSpace;
	renderer.shadowMap.enabled = true;
	renderer.shadowMap.type = THREE.PCFSoftShadowMap;
	renderer.setClearColor(0x000000, 0);
	renderer.toneMapping = THREE.ACESFilmicToneMapping;
	renderer.toneMappingExposure = 1.05;

	const scene = new THREE.Scene();
	const camera = new THREE.OrthographicCamera(-8, 8, 8, -8, 0.1, 90);
	let yaw = Math.PI * 0.36;
	const look = new THREE.Vector3(0, 1.05, 0.15);

	const unitBox = new THREE.BoxGeometry(1, 1, 1);
	const unitSphere = new THREE.SphereGeometry(0.5, 18, 14);
	const unitCyl = new THREE.CylinderGeometry(0.5, 0.5, 1, 14);

	const textures: Array<{ dispose: () => void }> = [];
	const materials: Array<{ dispose: () => void }> = [];
	const keep = (material: ReturnType<typeof mat>) => {
		materials.push(material);
		return material;
	};

	let wood = keep(mat(0xc48a58));
	let cream = keep(mat(0xf8efe2));
	let wall = keep(mat(0xe7f1fc));
	let trim = keep(mat(0x3b82f6));
	let coral = keep(mat(0xf97316));
	let teal = keep(mat(0x14b8a6));
	let gold = keep(mat(0xeab308));
	let counterTop = keep(mat(0xf8fafc));
	let asphalt = keep(mat(0x94a3b8));
	let glass = keep(
		mat(0xbfdbfe, { transparent: true, opacity: 0.38, roughness: 0.12, metalness: 0.2 })
	);
	const skuMats = Object.fromEntries(
		SKUS.map((sku) => {
			const tex = labelTexture(GOODS[sku].name.slice(0, 2), GOODS[sku].color);
			textures.push(tex);
			return [
				sku,
				keep(
					mat(Number.parseInt(GOODS[sku].color.slice(1), 16), {
						map: tex,
						roughness: 0.45
					})
				)
			];
		})
	) as Record<SkuId, ReturnType<typeof mat>>;
	const clothMats = CLOTHES.map((hex) => keep(mat(hex)));
	const skinMat = keep(mat(0xf2c7a4));
	const hairMat = keep(mat(0x1f2937));
	const bagMat = keep(mat(0xf8efe2));
	let floorMat = keep(mat(0xffffff, { roughness: 0.86, metalness: 0 }));

	const hemi = new THREE.HemisphereLight(0xb9d7ff, 0xe8d5b5, 0.85);
	scene.add(hemi);
	const sun = new THREE.DirectionalLight(0xfff6e8, 1.35);
	sun.position.set(8, 14, 7);
	sun.castShadow = true;
	sun.shadow.mapSize.set(1024, 1024);
	sun.shadow.camera.left = -16;
	sun.shadow.camera.right = 16;
	sun.shadow.camera.top = 16;
	sun.shadow.camera.bottom = -16;
	scene.add(sun);
	const pendant = new THREE.PointLight(0xffe7c2, 1.1, 16);
	pendant.position.set(worldX(4), 3.2, worldZ(4));
	scene.add(pendant);
	const windowLight = new THREE.PointLight(0x93c5fd, 0.55, 12);
	windowLight.position.set(worldX(5), 2.4, worldZ(8));
	scene.add(windowLight);

	const root = new THREE.Group();
	scene.add(root);
	const stockGroups: Array<ReturnType<typeof THREE.Group>> = [];
	const crateGroups: Array<ReturnType<typeof THREE.Group>> = [];
	const shelfPickables: Array<ReturnType<typeof THREE.Mesh>> = [];
	const glowPads: Array<ReturnType<typeof THREE.Mesh>> = [];
	const shopperMap = new Map<number, ReturnType<typeof THREE.Group>>();
	const shoppersRoot = new THREE.Group();
	root.add(shoppersRoot);

	function addBox(
		parent: { add: (child: unknown) => void },
		material: unknown,
		x: number,
		y: number,
		z: number,
		sx: number,
		sy: number,
		sz: number,
		user?: Record<string, unknown>
	) {
		const mesh = new THREE.Mesh(unitBox, material);
		mesh.position.set(x, y, z);
		mesh.scale.set(sx, sy, sz);
		mesh.castShadow = true;
		mesh.receiveShadow = true;
		if (user) Object.assign(mesh.userData, user);
		parent.add(mesh);
		return mesh;
	}

	let floorMesh: ReturnType<typeof THREE.Mesh> | null = null;
	let signMesh: ReturnType<typeof THREE.Mesh> | null = null;
	let floorTex: ReturnType<typeof THREE.CanvasTexture> | null = null;
	const signTex = signTexture();
	textures.push(signTex);
	const signMat = keep(mat(0xffffff, { map: signTex, roughness: 0.45 }));

	let truck: ReturnType<typeof THREE.Group> | null = null;

	function paintFloor(room: StoreRoomLight) {
		if (floorTex) {
			floorTex.dispose();
			textures.splice(textures.indexOf(floorTex), 1);
		}
		floorTex = floorTexture(room);
		floorTex.wrapS = THREE.RepeatWrapping;
		floorTex.wrapT = THREE.RepeatWrapping;
		floorTex.repeat.set(COLS / 2, ROWS / 2);
		textures.push(floorTex);
		floorMat.map = floorTex;
		floorMat.needsUpdate = true;
		if (floorMesh) return;
		floorMesh = addBox(root, floorMat, 0, -0.04, 0, COLS * TILE + 0.4, 0.08, ROWS * TILE + 0.4);
	}

	function applyPalette() {
		const room = storeRoomPalette(isDark());
		hemi.color.set(room.hemiSky);
		hemi.groundColor.set(room.hemiGround);
		hemi.intensity = room.hemi;
		wood.color.set(room.wood);
		cream.color.set(room.cream);
		wall.color.set(room.wall);
		trim.color.set(room.trim);
		asphalt.color.set(room.asphalt);
		scene.background = new THREE.Color(room.background);
		sun.intensity = room.sun;
		pendant.intensity = room.pendant;
		windowLight.intensity = room.window;
		renderer.toneMappingExposure = room.exposure;
		canvas.dataset.roomLight = room.mode;
		canvas.dataset.sun = String(room.sun);
		paintFloor(room);
	}

	function buildStatic() {
		addBox(root, asphalt, 0, -0.16, 0.6, 42, 0.1, 42);
		const wallH = 2.55;
		const thick = 0.18;
		const halfW = (COLS * TILE) / 2;
		const halfD = (ROWS * TILE) / 2;
		addBox(root, wall, 0, wallH / 2, -halfD, COLS * TILE + 0.2, wallH, thick);
		addBox(root, wall, -halfW, wallH / 2, 0, thick, wallH, ROWS * TILE);
		addBox(root, wall, halfW, wallH / 2, 0, thick, wallH, ROWS * TILE);
		const door = TILE * 1.35;
		const frontZ = halfD;
		const side = (COLS * TILE - door) / 2;
		addBox(root, wall, -halfW + side / 2 + 0.05, wallH / 2, frontZ, side, wallH, thick);
		addBox(root, wall, halfW - side / 2 - 0.05, wallH / 2, frontZ, side, wallH, thick);
		addBox(root, trim, 0, wallH - 0.08, frontZ, door + 0.3, 0.16, 0.22);
		addBox(root, coral, 0, wallH + 0.12, frontZ - 0.2, door + 1.4, 0.12, 0.7);
		addBox(root, gold, 0, wallH + 0.22, frontZ - 0.2, door + 0.5, 0.08, 0.5);

		addBox(root, asphalt, 0, -0.06, halfD + 1.35, COLS * TILE + 2.4, 0.06, 2.4);
		addBox(root, teal, worldX(ENTRANCE.x), 0.02, worldZ(ENTRANCE.z) + 0.35, TILE * 1.1, 0.04, TILE);
		addBox(root, glass, -halfW + 0.04, 1.45, worldZ(3), 0.05, 1.2, 2.4);
		addBox(root, glass, -halfW + 0.04, 1.45, worldZ(6.2), 0.05, 1.2, 1.6);
		addBox(root, trim, 0, 0.08, -halfD + 0.12, COLS * TILE, 0.16, 0.08);
		addBox(root, cream, worldX(3), 2.48, worldZ(3.2), 1.6, 0.06, 0.6);
		addBox(root, cream, worldX(6), 2.48, worldZ(5.1), 1.6, 0.06, 0.6);
		addBox(root, gold, worldX(3), 2.42, worldZ(3.2), 0.28, 0.08, 0.28);
		addBox(root, gold, worldX(6), 2.42, worldZ(5.1), 0.28, 0.08, 0.28);
		addBox(root, coral, worldX(2.2), 1.7, -halfD + 0.16, 1.1, 0.7, 0.04);
		addBox(root, teal, worldX(6.4), 1.7, -halfD + 0.16, 1.1, 0.7, 0.04);

		signMesh = addBox(root, signMat, 0, 2.05, -halfD + 0.14, 3.2, 0.9, 0.08);

		const glowMatBase = () => keep(mat(0x3b82f6, { emissive: 0x3b82f6, emissiveIntensity: 0 }));

		for (const spot of SHELF_SPOTS) {
			const x = worldX(spot.x);
			const z = worldZ(spot.z);
			const cooler = GOODS[spot.sku].chilled === true;
			const accent = skuMats[spot.sku];
			const glow = addBox(root, glowMatBase(), x, 0.015, z + 0.28, TILE * 0.95, 0.03, TILE * 0.9, {
				shelfId: spot.id
			});
			glowPads[spot.id] = glow;
			shelfPickables.push(glow);

			if (cooler) {
				addBox(root, teal, x, 0.95, z - 0.22, TILE * 0.86, 1.9, 0.1, { shelfId: spot.id });
				addBox(root, teal, x - 0.42, 0.95, z, 0.1, 1.9, TILE * 0.55, { shelfId: spot.id });
				addBox(root, teal, x + 0.42, 0.95, z, 0.1, 1.9, TILE * 0.55, { shelfId: spot.id });
				addBox(root, teal, x, 1.88, z, TILE * 0.86, 0.1, TILE * 0.58, { shelfId: spot.id });
				addBox(root, cream, x, 0.08, z, TILE * 0.82, 0.08, TILE * 0.52);
				addBox(root, cream, x, 0.7, z, TILE * 0.72, 0.05, TILE * 0.46);
				addBox(root, cream, x, 1.28, z, TILE * 0.72, 0.05, TILE * 0.46);
				const door = addBox(root, glass, x, 0.95, z + 0.3, TILE * 0.78, 1.7, 0.05, {
					shelfId: spot.id
				});
				shelfPickables.push(door);
			} else {
				const posts: Array<[number, number]> = [
					[-0.4, -0.22],
					[0.4, -0.22],
					[-0.4, 0.22],
					[0.4, 0.22]
				];
				for (const [px, pz] of posts) {
					addBox(root, wood, x + px, 0.7, z + pz, 0.08, 1.4, 0.08);
				}
				addBox(root, cream, x, 0.1, z, TILE * 0.86, 0.08, TILE * 0.52);
				addBox(root, cream, x, 0.58, z, TILE * 0.82, 0.06, TILE * 0.5);
				addBox(root, cream, x, 1.04, z, TILE * 0.82, 0.06, TILE * 0.5);
				addBox(root, cream, x, 1.42, z, TILE * 0.82, 0.06, TILE * 0.5);
				const back = addBox(root, wall, x, 0.78, z - 0.28, TILE * 0.86, 1.45, 0.05, {
					shelfId: spot.id
				});
				shelfPickables.push(back);
				addBox(root, accent, x, 1.48, z, TILE * 0.86, 0.07, TILE * 0.54, { shelfId: spot.id });
			}
			const stock = new THREE.Group();
			stock.position.set(x, 0, z);
			root.add(stock);
			stockGroups[spot.id] = stock;
		}

		const cx = worldX(CHECKOUT.x);
		const cz = worldZ(CHECKOUT.z);
		addBox(root, wood, cx, 0.45, cz, TILE * 1.05, 0.9, TILE * 0.85);
		addBox(root, counterTop, cx, 0.92, cz, TILE * 1.12, 0.08, TILE * 0.92);
		addBox(root, gold, cx + 0.22, 1.12, cz, 0.28, 0.32, 0.22);
		addBox(root, trim, cx - 0.18, 1.18, cz + 0.12, 0.18, 0.44, 0.12);
		const queueTape = keep(mat(0xf97316));
		addBox(root, queueTape, worldX(QUEUE.x), 0.03, worldZ(QUEUE.z), TILE * 1.2, 0.03, 0.12);

		const cashier = new THREE.Group();
		cashier.position.set(cx, 0, cz - 0.35);
		addBox(cashier, keep(mat(0x1e3a5f)), 0, 0.55, 0, 0.42, 1.1, 0.28);
		const head = new THREE.Mesh(unitSphere, keep(mat(0xf2c7a4)));
		head.position.set(0, 1.28, 0);
		head.scale.set(0.36, 0.36, 0.36);
		cashier.add(head);
		root.add(cashier);

		for (let i = 0; i < SKUS.length; i++) {
			const group = new THREE.Group();
			const col = i % 5;
			const layer = Math.floor(i / 5);
			group.position.set(worldX(1 + col * 2), 0.34 * layer, worldZ(1));
			root.add(group);
			crateGroups[i] = group;
			addBox(group, wood, 0, 0.12, 0, 0.46, 0.22, 0.36);
		}

		truck = new THREE.Group();
		truck.visible = false;
		truck.scale.setScalar(1.55);
		const cargoMat = keep(mat(0xf8fafc));
		const cabMat = keep(mat(0x2563eb));
		const wheelMat = keep(mat(0x1f2937));
		const windshield = keep(mat(0xbfdbfe, { transparent: true, opacity: 0.55, roughness: 0.1 }));
		addBox(truck, cargoMat, -0.42, 0.58, 0, 1.15, 0.72, 0.78);
		addBox(truck, cabMat, 0.48, 0.48, 0, 0.62, 0.58, 0.74);
		addBox(truck, windshield, 0.48, 0.62, 0.28, 0.4, 0.22, 0.06);
		addBox(truck, gold, -0.42, 0.78, 0.4, 0.7, 0.16, 0.04);
		for (const [wx, wz] of [
			[-0.7, 0.32],
			[-0.7, -0.32],
			[0.42, 0.32],
			[0.42, -0.32]
		] as const) {
			const wheel = new THREE.Mesh(unitCyl, wheelMat);
			wheel.rotation.x = Math.PI / 2;
			wheel.position.set(wx, 0.16, wz);
			wheel.scale.set(0.16, 0.08, 0.16);
			truck.add(wheel);
		}
		root.add(truck);

		const lamp = new THREE.Mesh(unitCyl, gold);
		lamp.position.set(worldX(4), 2.55, worldZ(3.5));
		lamp.scale.set(0.42, 0.08, 0.42);
		root.add(lamp);
		const cord = new THREE.Mesh(unitCyl, keep(mat(0x64748b)));
		cord.position.set(worldX(4), 2.85, worldZ(3.5));
		cord.scale.set(0.03, 0.55, 0.03);
		root.add(cord);
	}

	const capMat = keep(mat(0xf8fafc));
	const paperMat = keep(mat(0xfef3c7));
	const trayMat = keep(mat(0xf8efe2));
	const coolLight = keep(mat(0x67e8f9, { emissive: 0x67e8f9, emissiveIntensity: 0.35 }));

	function packItem(sku: SkuId) {
		const item = new THREE.Group();
		const material = skuMats[sku];
		if (sku === 'water') {
			const body = new THREE.Mesh(unitCyl, material);
			body.scale.set(0.18, 0.4, 0.18);
			body.position.y = 0.2;
			const cap = new THREE.Mesh(unitCyl, capMat);
			cap.scale.set(0.08, 0.07, 0.08);
			cap.position.y = 0.43;
			const neck = new THREE.Mesh(unitCyl, material);
			neck.scale.set(0.08, 0.09, 0.08);
			neck.position.y = 0.38;
			item.add(body, cap, neck);
		} else if (sku === 'bread') {
			const loaf = new THREE.Mesh(unitBox, material);
			loaf.scale.set(0.3, 0.14, 0.18);
			loaf.position.y = 0.07;
			const band = new THREE.Mesh(unitBox, paperMat);
			band.scale.set(0.32, 0.045, 0.19);
			band.position.y = 0.09;
			item.add(loaf, band);
		} else if (sku === 'milk') {
			const carton = new THREE.Mesh(unitBox, material);
			carton.scale.set(0.16, 0.32, 0.12);
			carton.position.y = 0.16;
			const peak = new THREE.Mesh(unitCyl, material);
			peak.scale.set(0.12, 0.1, 0.1);
			peak.position.y = 0.35;
			const stripe = new THREE.Mesh(unitBox, capMat);
			stripe.scale.set(0.17, 0.035, 0.13);
			stripe.position.y = 0.22;
			item.add(carton, peak, stripe);
		} else if (sku === 'noodles') {
			const cup = new THREE.Mesh(unitCyl, material);
			cup.scale.set(0.16, 0.22, 0.16);
			cup.position.y = 0.11;
			const lid = new THREE.Mesh(unitCyl, paperMat);
			lid.scale.set(0.17, 0.035, 0.17);
			lid.position.y = 0.24;
			item.add(cup, lid);
		} else if (sku === 'soda') {
			const can = new THREE.Mesh(unitCyl, material);
			can.scale.set(0.12, 0.28, 0.12);
			can.position.y = 0.14;
			const top = new THREE.Mesh(unitCyl, capMat);
			top.scale.set(0.125, 0.04, 0.125);
			top.position.y = 0.3;
			item.add(can, top);
		} else if (sku === 'coffee') {
			const cup = new THREE.Mesh(unitCyl, material);
			cup.scale.set(0.13, 0.16, 0.13);
			cup.position.y = 0.08;
			const sleeve = new THREE.Mesh(unitCyl, paperMat);
			sleeve.scale.set(0.145, 0.06, 0.145);
			sleeve.position.y = 0.1;
			const lid = new THREE.Mesh(unitCyl, capMat);
			lid.scale.set(0.12, 0.03, 0.12);
			lid.position.y = 0.18;
			item.add(cup, sleeve, lid);
		} else if (sku === 'icecream') {
			const tub = new THREE.Mesh(unitCyl, material);
			tub.scale.set(0.16, 0.12, 0.16);
			tub.position.y = 0.06;
			const scoop = new THREE.Mesh(unitSphere, capMat);
			scoop.scale.set(0.1, 0.08, 0.1);
			scoop.position.y = 0.16;
			item.add(tub, scoop);
		} else if (sku === 'chocolate') {
			const bar = new THREE.Mesh(unitBox, material);
			bar.scale.set(0.28, 0.07, 0.16);
			bar.position.y = 0.035;
			const score = new THREE.Mesh(unitBox, paperMat);
			score.scale.set(0.015, 0.08, 0.16);
			score.position.set(0, 0.04, 0);
			item.add(bar, score);
		} else if (sku === 'bento') {
			const tray = new THREE.Mesh(unitBox, trayMat);
			tray.scale.set(0.32, 0.07, 0.22);
			tray.position.y = 0.035;
			const lid = new THREE.Mesh(unitBox, material);
			lid.scale.set(0.3, 0.045, 0.2);
			lid.position.y = 0.09;
			const window = new THREE.Mesh(unitBox, glass);
			window.scale.set(0.18, 0.025, 0.13);
			window.position.y = 0.12;
			item.add(tray, lid, window);
		} else {
			const bag = new THREE.Mesh(unitBox, material);
			bag.scale.set(0.2, 0.26, 0.1);
			bag.position.y = 0.13;
			bag.rotation.z = 0.08;
			const clip = new THREE.Mesh(unitBox, gold);
			clip.scale.set(0.21, 0.035, 0.11);
			clip.position.y = 0.27;
			item.add(bag, clip);
		}
		for (const child of item.children) {
			const mesh = child as { castShadow?: boolean };
			if ('castShadow' in mesh) mesh.castShadow = true;
		}
		return item;
	}

	function fillStock(
		group: { children: unknown[]; remove: (child: unknown) => void; add: (child: unknown) => void },
		sku: SkuId,
		count: number,
		cooler: boolean
	) {
		while (group.children.length) group.remove(group.children[0]);
		if (cooler) {
			const glow = new THREE.Mesh(unitBox, coolLight);
			glow.position.set(0, 1.05, -0.18);
			glow.scale.set(0.72, 1.55, 0.04);
			group.add(glow);
		}
		const boards = cooler ? [0.78, 1.36] : [0.68, 1.14, 1.52];
		for (let i = 0; i < count; i++) {
			const cols = 3;
			const col = i % cols;
			const row = Math.min(boards.length - 1, Math.floor(i / cols));
			const item = packItem(sku);
			item.position.set((col - 1) * 0.26, boards[row] ?? 0.68, 0.08);
			group.add(item);
		}
	}

	function fillCrate(
		group: { children: unknown[]; remove: (child: unknown) => void; add: (child: unknown) => void },
		sku: SkuId,
		count: number
	) {
		while (group.children.length > 1) group.remove(group.children[1]);
		const stacks = Math.min(6, Math.ceil(count / 4));
		for (let i = 0; i < stacks; i++) {
			const mesh = new THREE.Mesh(unitBox, skuMats[sku]);
			mesh.position.set(((i % 2) - 0.5) * 0.22, 0.42 + Math.floor(i / 2) * 0.16, 0);
			mesh.scale.set(0.28, 0.14, 0.28);
			group.add(mesh);
		}
	}

	function shopperMesh(id: number, hue: number) {
		const group = new THREE.Group();
		const cloth = clothMats[Math.floor(hue * clothMats.length)] ?? clothMats[0];
		const body = new THREE.Mesh(unitBox, cloth);
		body.position.y = 0.52;
		body.scale.set(0.36, 0.9, 0.28);
		body.castShadow = true;
		const head = new THREE.Mesh(unitSphere, skinMat);
		head.position.y = 1.08;
		head.scale.set(0.32, 0.32, 0.32);
		const hair = new THREE.Mesh(unitSphere, hairMat);
		hair.position.set(0, 1.2, -0.02);
		hair.scale.set(0.34, 0.2, 0.3);
		const armL = new THREE.Mesh(unitBox, cloth);
		armL.name = 'armL';
		armL.position.set(-0.28, 0.62, 0.02);
		armL.scale.set(0.1, 0.46, 0.1);
		const armR = new THREE.Mesh(unitBox, cloth);
		armR.name = 'armR';
		armR.position.set(0.28, 0.62, 0.02);
		armR.scale.set(0.1, 0.46, 0.1);
		const legL = new THREE.Mesh(unitBox, cloth);
		legL.name = 'legL';
		legL.position.set(-0.1, 0.22, 0);
		legL.scale.set(0.1, 0.44, 0.12);
		const legR = new THREE.Mesh(unitBox, cloth);
		legR.name = 'legR';
		legR.position.set(0.1, 0.22, 0);
		legR.scale.set(0.1, 0.44, 0.12);
		const bag = new THREE.Mesh(unitBox, bagMat);
		bag.name = 'bag';
		bag.position.set(0.22, 0.42, 0);
		bag.scale.set(0.14, 0.18, 0.12);
		group.add(body, head, hair, armL, armR, legL, legR, bag);
		group.userData.id = id;
		shoppersRoot.add(group);
		return group;
	}

	buildStatic();
	applyPalette();
	const observer = new MutationObserver(applyPalette);
	observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });

	const raycaster = new THREE.Raycaster();
	const pointer = new THREE.Vector2();
	const lastStock: number[] = SHELF_SPOTS.map(() => -1);
	const lastStorage: number[] = SKUS.map(() => -1);

	const fitPoint = new THREE.Vector3();
	const lookClose = new THREE.Vector3(0, 0.45, 0.05);

	function placeCamera() {
		const parent = canvas.parentElement ?? canvas;
		const aspect = parent.clientWidth / Math.max(1, parent.clientHeight);
		const portrait = aspect < 0.9;
		const radius = portrait ? 10.2 : 12.2;
		const height = portrait ? 7.1 : 6.4;
		camera.position.set(Math.cos(yaw) * radius, height, Math.sin(yaw) * radius);
		camera.lookAt(portrait ? lookClose : look);
		camera.updateMatrixWorld();
	}

	function fitFrustum() {
		placeCamera();
		const view = camera.matrixWorldInverse;
		const parent = canvas.parentElement ?? canvas;
		const w = Math.max(1, parent.clientWidth);
		const h = Math.max(1, parent.clientHeight);
		const aspect = w / h;
		const portrait = aspect < 0.9;
		const halfX = (COLS * TILE) / 2 + (portrait ? 0.35 : 1.05);
		const halfZ = (ROWS * TILE) / 2 + (portrait ? 0.2 : 0.45);
		let maxX = 0.01;
		let maxY = 0.01;
		for (const x of [-halfX, halfX]) {
			for (const y of [0, 2.55]) {
				for (const z of [-halfZ, halfZ]) {
					fitPoint.set(x, y, z).applyMatrix4(view);
					maxX = Math.max(maxX, Math.abs(fitPoint.x));
					maxY = Math.max(maxY, Math.abs(fitPoint.y));
				}
			}
		}
		const margin = portrait ? 0.74 : 0.94;
		maxX *= margin;
		maxY *= margin;
		if (maxX / maxY < aspect) maxX = maxY * aspect;
		else maxY = maxX / aspect;
		const shift = portrait ? maxY * 0.2 : maxY * 0.06;
		camera.left = -maxX;
		camera.right = maxX;
		camera.top = maxY - shift;
		camera.bottom = -maxY - shift;
		camera.updateProjectionMatrix();
	}

	function resize() {
		const parent = canvas.parentElement ?? canvas;
		const w = Math.max(1, parent.clientWidth);
		const h = Math.max(1, parent.clientHeight);
		renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, h < 700 ? 1.5 : 2));
		renderer.setSize(w, h, false);
		fitFrustum();
	}

	function sync(sim: SimState, selectedId: number | null) {
		for (const shelf of sim.shelves) {
			const group = stockGroups[shelf.id];
			if (!group) continue;
			if (lastStock[shelf.id] !== shelf.stock) {
				fillStock(group, shelf.sku, shelf.stock, GOODS[shelf.sku].chilled === true);
				lastStock[shelf.id] = shelf.stock;
			}
			const glow = glowPads[shelf.id];
			if (glow) {
				const empty = shelf.stock === 0;
				const selected = selectedId === shelf.id;
				glow.material.emissive.setHex(selected ? 0x3b82f6 : empty ? 0xc45c6a : 0x000000);
				glow.material.emissiveIntensity = selected ? 0.55 : empty ? 0.32 : 0.04;
			}
		}
		SKUS.forEach((sku, index) => {
			const count = sim.storage[sku];
			if (lastStorage[index] === count) return;
			lastStorage[index] = count;
			const group = crateGroups[index];
			if (group) fillCrate(group, sku, count);
		});

		const seen = new Set<number>();
		for (const shopper of sim.shoppers) {
			seen.add(shopper.id);
			let group = shopperMap.get(shopper.id);
			if (!group) {
				group = shopperMesh(shopper.id, shopper.hue);
				group.position.set(worldX(shopper.x), 0, worldZ(shopper.z));
				shopperMap.set(shopper.id, group);
			}
			const targetX = worldX(shopper.x);
			const targetZ = worldZ(shopper.z);
			group.position.x += (targetX - group.position.x) * 0.28;
			group.position.z += (targetZ - group.position.z) * 0.28;
			const dx = targetX - group.position.x;
			const dz = targetZ - group.position.z;
			if (Math.abs(dx) + Math.abs(dz) > 0.02) {
				group.rotation.y = Math.atan2(dx, dz);
			}
			const bag = group.getObjectByName('bag');
			if (bag) bag.visible = shopper.basket.length > 0;
			group.userData.phase = shopper.phase;
			const armL = group.getObjectByName('armL');
			if (armL)
				armL.rotation.x = shopper.phase === 'pick' ? -0.95 : shopper.phase === 'pay' ? -0.35 : 0;
			group.position.y = shopper.phase === 'pick' ? 0.05 : shopper.phase === 'pay' ? 0.02 : 0;
			if (shopper.disappointed) group.scale.setScalar(0.92);
			else group.scale.setScalar(1);
		}
		for (const [id, group] of shopperMap) {
			if (seen.has(id)) continue;
			shoppersRoot.remove(group);
			shopperMap.delete(id);
		}

		if (truck) {
			const phase = truckPhase(sim);
			truck.visible = phase !== 'hidden';
			if (truck.visible) {
				const progress = truckProgress(sim);
				const fromX = worldX(6.5);
				const toX = worldX(5.4);
				const fromZ = worldZ(3.15);
				const toZ = worldZ(5.6);
				truck.position.set(fromX + (toX - fromX) * progress, 0, fromZ + (toZ - fromZ) * progress);
				truck.rotation.y = Math.PI;
			}
		}
	}

	function pick(clientX: number, clientY: number): number | null {
		const rect = canvas.getBoundingClientRect();
		if (rect.width === 0 || rect.height === 0) return null;
		pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
		pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
		raycaster.setFromCamera(pointer, camera);
		const hits = raycaster.intersectObjects(shelfPickables, false);
		const id = hits[0]?.object.userData.shelfId;
		return typeof id === 'number' ? id : null;
	}

	function orbit(dx: number) {
		yaw += dx * 0.006;
		yaw = Math.max(0.18, Math.min(Math.PI * 0.62, yaw));
		fitFrustum();
	}

	function render(now: number) {
		pendant.intensity = 1.05 + Math.sin(now * 0.0016) * 0.08;
		if (signMesh) signMesh.position.y = 3.15 + Math.sin(now * 0.0012) * 0.02;
		for (const group of shopperMap.values()) {
			const phase = group.userData.phase as string;
			const walking = phase === 'toShelf' || phase === 'toQueue' || phase === 'leave';
			if (walking) {
				group.position.y = Math.abs(Math.sin(now * 0.012 + group.userData.id)) * 0.05;
				const swing = Math.sin(now * 0.014 + group.userData.id) * 0.45;
				const legL = group.getObjectByName('legL');
				const legR = group.getObjectByName('legR');
				if (legL) legL.rotation.x = swing;
				if (legR) legR.rotation.x = -swing;
			}
		}
		renderer.render(scene, camera);
	}

	function dispose() {
		observer.disconnect();
		renderer.dispose();
		unitBox.dispose();
		unitSphere.dispose();
		unitCyl.dispose();
		for (const texture of textures) texture.dispose();
		for (const material of materials) material.dispose();
	}

	resize();
	return { sync, render, resize, dispose, pick, orbit };
}
