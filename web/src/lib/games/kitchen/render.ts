import * as THREE from 'three';
import { markPixelCanvas, sizePixelRenderer } from '../pixel/present';
import {
	bowlWorld,
	FOOD_KINDS,
	isCompactKitchen,
	kitchenSteaming,
	pickKitchenHit,
	pieceColor,
	pieceFlatten,
	plateWorld,
	yolkColor,
	type FoodKind,
	type KitchenHitMode,
	type KitchenWorld
} from './sim';
import {
	PIXEL_ANISOTROPY,
	PIXEL_FILTER,
	PIXEL_MIPMAPS,
	SURFACE_TEX_PX,
	bowlCells,
	cookParts,
	foodMesh,
	plateCells,
	spoonParts,
	surfacePixels,
	surfaceRepeat,
	voxelQuads,
	wokCells,
	wokHandleCells,
	type Cell,
	type SurfaceKind
} from './pixels';

export type KitchenHit =
	| { zone: 'bowl'; kind: FoodKind }
	| { zone: 'pan'; x: number; z: number }
	| { zone: 'piece'; id: string; x: number; z: number }
	| { zone: 'plate'; slot: number };

export interface KitchenScene {
	sync(world: KitchenWorld, opts?: { reducedMotion?: boolean }): void;
	render(now: number): void;
	resize(): void;
	dispose(): void;
	hit(clientX: number, clientY: number, mode?: KitchenHitMode): KitchenHit | null;
	projectBowl(kind: FoodKind): { x: number; y: number } | null;
	projectPan(): { x: number; y: number } | null;
	projectPlate(slot: number): { x: number; y: number } | null;
	projectPiece(id: string): { x: number; y: number } | null;
}

type Geo = InstanceType<typeof THREE.BufferGeometry>;
type Renderer = InstanceType<typeof THREE.WebGLRenderer>;
type Obj = InstanceType<typeof THREE.Object3D>;
type Mesh = InstanceType<typeof THREE.Mesh>;
type Group = InstanceType<typeof THREE.Group>;
type StdMat = InstanceType<typeof THREE.MeshStandardMaterial>;

function mat(color: number, extras: Record<string, unknown> = {}) {
	return new THREE.MeshStandardMaterial({
		color,
		roughness: 0.62,
		metalness: 0.08,
		...extras
	});
}

function shown(obj: Obj) {
	let node: Obj | null = obj;
	while (node) {
		if (!node.visible) return false;
		node = node.parent;
	}
	return true;
}

export function mountKitchenScene(canvas: HTMLCanvasElement): KitchenScene | null {
	let renderer: Renderer;
	try {
		renderer = new THREE.WebGLRenderer({
			canvas,
			antialias: false,
			alpha: false,
			powerPreference: 'high-performance'
		});
		markPixelCanvas(canvas);
	} catch {
		return null;
	}
	if (!renderer.getContext()) {
		renderer.dispose();
		return null;
	}
	renderer.outputColorSpace = THREE.SRGBColorSpace;
	renderer.toneMapping = THREE.ACESFilmicToneMapping;
	renderer.toneMappingExposure = 1.08;
	renderer.shadowMap.enabled = true;
	renderer.shadowMap.type = THREE.PCFSoftShadowMap;
	renderer.setClearColor(0xf3e4c8, 1);

	const scene = new THREE.Scene();
	scene.fog = new THREE.Fog(0xf3e4c8, 9, 16);
	const camera = new THREE.PerspectiveCamera(40, 1, 0.08, 40);
	camera.position.set(0, 5.5, 4);
	camera.lookAt(0, 0.1, 0.05);

	const geos: Geo[] = [];
	const mats: Array<{ dispose: () => void }> = [];
	const keepGeo = <T extends Geo>(g: T) => {
		geos.push(g);
		return g;
	};
	const keepMat = <T extends { dispose: () => void }>(m: T) => {
		mats.push(m);
		return m;
	};

	const box = keepGeo(new THREE.BoxGeometry(1, 1, 1));
	const sphere = keepGeo(new THREE.SphereGeometry(1, 22, 16));
	const sphereLo = keepGeo(new THREE.SphereGeometry(1, 10, 8));
	const cyl = keepGeo(new THREE.CylinderGeometry(1, 1, 1, 20));
	const cone = keepGeo(new THREE.ConeGeometry(1, 1, 10));

	const textures: Array<{ dispose: () => void }> = [];

	function pixelMaterial(kind: SurfaceKind, worldU: number, worldV: number) {
		const rgb = surfacePixels(kind);
		const image = document.createElement('canvas');
		image.width = SURFACE_TEX_PX;
		image.height = SURFACE_TEX_PX;
		const ctx = image.getContext('2d');
		const tex = new THREE.CanvasTexture(image);
		if (ctx) {
			const pixels = ctx.createImageData(SURFACE_TEX_PX, SURFACE_TEX_PX);
			for (let i = 0, p = 0; i < rgb.length; i += 3, p += 4) {
				pixels.data[p] = rgb[i] ?? 0;
				pixels.data[p + 1] = rgb[i + 1] ?? 0;
				pixels.data[p + 2] = rgb[i + 2] ?? 0;
				pixels.data[p + 3] = 255;
			}
			ctx.putImageData(pixels, 0, 0);
		}
		tex.colorSpace = THREE.SRGBColorSpace;
		tex.magFilter = PIXEL_FILTER === 'nearest' ? THREE.NearestFilter : THREE.LinearFilter;
		tex.minFilter =
			PIXEL_FILTER === 'nearest' ? THREE.NearestFilter : THREE.LinearMipmapLinearFilter;
		tex.generateMipmaps = PIXEL_MIPMAPS;
		tex.wrapS = THREE.RepeatWrapping;
		tex.wrapT = THREE.RepeatWrapping;
		tex.anisotropy = PIXEL_ANISOTROPY;
		const repeat = surfaceRepeat(worldU, worldV);
		tex.repeat.set(repeat.u, repeat.v);
		tex.needsUpdate = true;
		textures.push(tex);
		return keepMat(
			new THREE.MeshStandardMaterial({
				map: tex,
				color: 0xffffff,
				roughness: 0.92,
				metalness: 0.02
			})
		);
	}

	const wood = pixelMaterial('counter', 7.2, 4.1);
	const woodDark = keepMat(mat(0x5a341c, { roughness: 0.88 }));
	const tile = pixelMaterial('floor', 12, 10);
	const wall = pixelMaterial('wall', 10, 4.2);
	const apronWood = pixelMaterial('apron', 7.2, 0.85);
	const iron = keepMat(mat(0x2b2b2e, { metalness: 0.55, roughness: 0.38 }));
	const ceramic = keepMat(mat(0xf4f1ea, { roughness: 0.45 }));
	const flameMat = keepMat(
		new THREE.MeshBasicMaterial({ color: 0xff7a18, transparent: true, opacity: 0.85 })
	);
	const steamMat = keepMat(
		new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.28 })
	);
	const ghost = keepMat(mat(0x222, { transparent: true, opacity: 0 }));
	const invisible = keepMat(
		new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
	);

	const sun = new THREE.DirectionalLight(0xfff4e0, 1.35);
	sun.position.set(-2.4, 6.2, 3.2);
	sun.castShadow = true;
	sun.shadow.mapSize.set(1024, 1024);
	sun.shadow.camera.near = 0.5;
	sun.shadow.camera.far = 18;
	sun.shadow.camera.left = -6;
	sun.shadow.camera.right = 6;
	sun.shadow.camera.top = 6;
	sun.shadow.camera.bottom = -6;
	scene.add(sun);
	scene.add(new THREE.HemisphereLight(0xfff6e8, 0x7a5a3a, 0.72));
	scene.add(new THREE.AmbientLight(0xffe8c8, 0.28));

	const floor = new THREE.Mesh(box, tile);
	floor.scale.set(12, 0.08, 10);
	floor.position.set(0, -0.84, 0.2);
	floor.receiveShadow = true;
	scene.add(floor);

	const back = new THREE.Mesh(box, wall);
	back.scale.set(10, 4.2, 0.18);
	back.position.set(0, 1.2, -2.55);
	scene.add(back);

	const counter = new THREE.Mesh(box, wood);
	counter.scale.set(7.2, 0.18, 4.1);
	counter.position.set(0, 0, 0.05);
	counter.receiveShadow = true;
	counter.castShadow = true;
	scene.add(counter);

	const apron = new THREE.Mesh(box, apronWood);
	apron.scale.set(7.2, 0.85, 0.18);
	apron.position.set(0, -0.5, 2.05);
	scene.add(apron);

	const hitList: Obj[] = [];

	function forgetHits(group: Group) {
		group.traverse((node: Obj) => {
			const at = hitList.indexOf(node);
			if (at >= 0) hitList.splice(at, 1);
		});
	}

	const voxelGeos = new Map<string, Geo>();

	function voxelGeometry(key: string, cells: readonly Cell[], voxel: number) {
		const cached = voxelGeos.get(key);
		if (cached) return cached;
		const quads = voxelQuads(cells);
		const positions = new Float32Array(quads.length * 18);
		const normals = new Float32Array(quads.length * 18);
		let offset = 0;
		for (const quad of quads) {
			const pts = quad.corners.map(([x, y, z]) => [
				(x - 0.5) * voxel,
				y * voxel,
				(z - 0.5) * voxel
			]);
			for (const index of [0, 1, 2, 0, 2, 3]) {
				const point = pts[index]!;
				positions[offset] = point[0]!;
				positions[offset + 1] = point[1]!;
				positions[offset + 2] = point[2]!;
				normals[offset] = quad.normal[0];
				normals[offset + 1] = quad.normal[1];
				normals[offset + 2] = quad.normal[2];
				offset += 3;
			}
		}
		const geo = keepGeo(new THREE.BufferGeometry());
		geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
		geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
		geo.computeBoundingSphere();
		voxelGeos.set(key, geo);
		return geo;
	}

	function placeVoxels(
		parent: Group,
		material: StdMat,
		cells: readonly Cell[],
		voxel: number,
		key: string,
		opts?: { shadow?: boolean; hit?: boolean; zone?: object; part?: string }
	) {
		if (cells.length === 0) return null;
		const mesh = new THREE.Mesh(voxelGeometry(key, cells, voxel), material);
		mesh.castShadow = opts?.shadow !== false;
		mesh.receiveShadow = true;
		if (opts?.zone || opts?.part) mesh.userData = { ...(opts.zone ?? {}), part: opts?.part };
		parent.add(mesh);
		if (opts?.hit) hitList.push(mesh);
		return mesh;
	}

	function release(group: Group) {
		forgetHits(group);
		group.clear();
	}

	function paintFood(
		group: Group,
		kind: FoodKind,
		body: StdMat,
		yolk: StdMat | null,
		zone: object,
		fine = true
	) {
		release(group);
		const model = foodMesh(kind, fine);
		const detail = fine ? 'fine' : 'coarse';
		placeVoxels(group, body, model.body, model.voxel, `food:${kind}:${detail}:body`, {
			hit: true,
			zone,
			part: 'body'
		});
		if (model.yolk.length > 0) {
			placeVoxels(group, yolk ?? body, model.yolk, model.voxel, `food:${kind}:${detail}:yolk`, {
				hit: true,
				zone,
				part: 'yolk'
			});
		}
		const pad = new THREE.Mesh(sphere, ghost);
		pad.scale.set(0.16, 0.1, 0.16);
		pad.position.y = 0.04;
		pad.userData = { ...zone, part: 'hit' };
		group.add(pad);
		hitList.push(pad);
		group.userData = zone;
	}

	function tint(group: Group, kind: FoodKind, doneness: number, body: StdMat, yolk: StdMat | null) {
		body.color.setHex(pieceColor(kind, doneness));
		if (yolk) yolk.color.setHex(yolkColor(doneness));
		group.scale.set(1, pieceFlatten(doneness), 1);
	}

	const bowls: Group[] = [];
	const bowlFood: Group[] = [];
	const bowlHits: Mesh[] = [];
	const bowlModel = bowlCells();
	FOOD_KINDS.forEach((kind) => {
		const pos = bowlWorld(kind);
		const bowl = new THREE.Group();
		bowl.position.set(pos.x, 0.14, pos.z);
		placeVoxels(bowl, ceramic, bowlModel.cells, bowlModel.voxel, 'bowl');
		scene.add(bowl);
		bowls.push(bowl);
		const body = keepMat(mat(pieceColor(kind, 0)));
		const yolk = kind === 'egg' ? keepMat(mat(yolkColor(0))) : null;
		const food = new THREE.Group();
		paintFood(food, kind, body, yolk, { zone: 'bowl', kind });
		food.position.set(pos.x, 0.2, pos.z);
		scene.add(food);
		bowlFood.push(food);
		const bowlHit = new THREE.Mesh(cyl, keepMat(mat(0x222, { transparent: true, opacity: 0 })));
		bowlHit.scale.set(0.42, 0.2, 0.42);
		bowlHit.position.set(pos.x, 0.2, pos.z);
		bowlHit.userData = { zone: 'bowl', kind };
		scene.add(bowlHit);
		bowlHits.push(bowlHit);
		hitList.push(bowlHit);
	});

	const panGroup = new THREE.Group();
	panGroup.position.set(0, 0.16, 0.08);
	const wok = new THREE.Group();
	const wokModel = wokCells();
	const handleModel = wokHandleCells();
	placeVoxels(wok, iron, wokModel.cells, wokModel.voxel, 'wok');
	placeVoxels(wok, woodDark, handleModel.cells, handleModel.voxel, 'wok-handle');
	const panHit = new THREE.Mesh(cyl, keepMat(mat(0x222, { transparent: true, opacity: 0 })));
	panHit.scale.set(0.82, 0.16, 0.82);
	panHit.position.y = 0.16;
	panHit.userData = { zone: 'pan' };
	panGroup.add(wok, panHit);
	scene.add(panGroup);
	hitList.push(panHit);

	const steel = keepMat(mat(0xd5dbe3, { metalness: 0.62, roughness: 0.28 }));
	const apronMat = keepMat(mat(0xf4efe4));
	const skinMat = keepMat(mat(0xf2c7a4));
	const hairMat = keepMat(mat(0x3a2416));
	const eyeMat = keepMat(mat(0x2c241c));
	const cook = new THREE.Group();
	cook.name = 'cook';
	const cookModel = cookParts();
	placeVoxels(cook, apronMat, cookModel.apron, cookModel.voxel, 'cook-apron');
	placeVoxels(cook, skinMat, cookModel.skin, cookModel.voxel, 'cook-skin');
	placeVoxels(cook, hairMat, cookModel.hair, cookModel.voxel, 'cook-hair');
	placeVoxels(cook, eyeMat, cookModel.eyes, cookModel.voxel, 'cook-eyes', { shadow: false });
	scene.add(cook);

	const spoon = new THREE.Group();
	spoon.name = 'spoon';
	const spoonModel = spoonParts();
	placeVoxels(spoon, woodDark, spoonModel.handle, spoonModel.voxel, 'spoon-handle');
	placeVoxels(spoon, steel, spoonModel.neck, spoonModel.voxel, 'spoon-neck');
	placeVoxels(spoon, steel, spoonModel.head, spoonModel.voxel, 'spoon-head');
	const spoonHit = new THREE.Mesh(sphere, invisible);
	spoonHit.scale.set(0.22, 0.08, 0.32);
	spoonHit.position.set(-0.28, 0.05, 0);
	spoonHit.userData = { zone: 'pan' };
	spoon.add(spoonHit);
	panGroup.add(spoon);
	hitList.push(spoonHit);

	const flameGroup = new THREE.Group();
	flameGroup.position.set(0, 0.1, 0.08);
	for (let i = 0; i < 8; i++) {
		const f = new THREE.Mesh(cone, flameMat);
		const a = (i / 8) * Math.PI * 2;
		f.scale.set(0.08, 0.2, 0.08);
		f.position.set(Math.cos(a) * 0.5, 0.02, Math.sin(a) * 0.5);
		flameGroup.add(f);
	}
	scene.add(flameGroup);

	const steamGroup = new THREE.Group();
	const steams: Mesh[] = [];
	for (let i = 0; i < 10; i++) {
		const puff = new THREE.Mesh(sphereLo, steamMat);
		puff.scale.setScalar(0.08);
		steamGroup.add(puff);
		steams.push(puff);
	}
	scene.add(steamGroup);

	const plates: Group[] = [];
	const plateHits: Mesh[] = [];
	const platedFood: Group[] = [];
	const plateBody: StdMat[] = [];
	const plateYolk: Array<StdMat | null> = [];
	const platedKind: Array<FoodKind | null> = [];
	const plateModel = plateCells();
	for (let i = 0; i < 8; i++) {
		const pos = plateWorld(i);
		const plate = new THREE.Group();
		plate.position.set(pos.x, 0.12, pos.z);
		placeVoxels(plate, ceramic, plateModel.cells, plateModel.voxel, 'plate');
		scene.add(plate);
		plates.push(plate);
		const plateHit = new THREE.Mesh(cyl, keepMat(mat(0x222, { transparent: true, opacity: 0 })));
		plateHit.scale.set(0.34, 0.22, 0.34);
		plateHit.position.set(pos.x, 0.22, pos.z);
		plateHit.userData = { zone: 'plate', slot: i };
		scene.add(plateHit);
		plateHits.push(plateHit);
		hitList.push(plateHit);
		const body = keepMat(mat(0xffffff));
		const yolk = keepMat(mat(yolkColor(0)));
		plateBody.push(body);
		plateYolk.push(yolk);
		const food = new THREE.Group();
		food.visible = false;
		food.position.set(pos.x, 0.2, pos.z);
		scene.add(food);
		platedFood.push(food);
		platedKind.push(null);
	}

	const pieces: Group[] = [];
	const pieceBody: StdMat[] = [];
	const pieceYolk: Array<StdMat | null> = [];
	const pieceKind: Array<FoodKind | null> = [];
	for (let i = 0; i < 12; i++) {
		const body = keepMat(mat(0xffffff));
		const yolk = keepMat(mat(yolkColor(0)));
		pieceBody.push(body);
		pieceYolk.push(yolk);
		pieceKind.push(null);
		const group = new THREE.Group();
		group.visible = false;
		panGroup.add(group);
		pieces.push(group);
	}

	const ray = new THREE.Raycaster();
	const ndc = new THREE.Vector2();

	function compactNow() {
		return isCompactKitchen(canvas.clientWidth || window.innerWidth);
	}

	function applyLayout() {
		const compact = compactNow();
		panGroup.scale.setScalar(compact ? 0.88 : 1);
		const bowlScale = compact ? 0.82 : 1;
		cook.position.set(compact ? 1.02 : 1.22, 0, compact ? 0.05 : 0.16);
		cook.scale.setScalar(compact ? 0.82 : 1);
		spoon.position.set(compact ? 0.08 : 0.02, 0.18, 0);
		FOOD_KINDS.forEach((kind, i) => {
			const pos = bowlWorld(kind, compact);
			bowls[i]!.scale.setScalar(bowlScale);
			bowls[i]!.position.set(pos.x, 0.14, pos.z);
			bowlFood[i]!.position.set(pos.x, 0.2, pos.z);
			bowlHits[i]!.scale.set(compact ? 0.36 : 0.42, 0.2, compact ? 0.36 : 0.42);
			bowlHits[i]!.position.set(pos.x, 0.2, pos.z);
		});
		const plateScale = compact ? 1.08 : 1.18;
		const hitScale = compact ? 0.5 : 0.56;
		const foodScale = compact ? 1.35 : 1.55;
		for (let i = 0; i < 8; i++) {
			const pos = plateWorld(i, compact);
			plates[i]!.scale.setScalar(plateScale);
			plates[i]!.position.set(pos.x, 0.12, pos.z);
			plateHits[i]!.scale.set(hitScale, 0.22, hitScale);
			plateHits[i]!.position.set(pos.x, 0.22, pos.z);
			platedFood[i]!.position.set(pos.x, 0.24, pos.z);
			platedFood[i]!.userData.foodScale = foodScale;
		}
	}

	function project(obj: Obj): { x: number; y: number } | null {
		if (!shown(obj)) return null;
		const v = obj.getWorldPosition(new THREE.Vector3());
		v.project(camera);
		const w = canvas.clientWidth || 1;
		const h = canvas.clientHeight || 1;
		return { x: (v.x * 0.5 + 0.5) * w, y: (-v.y * 0.5 + 0.5) * h };
	}

	function applyDpr(world: KitchenWorld) {
		sizePixelRenderer(renderer, canvas.clientWidth || 1, canvas.clientHeight || 1);
		renderer.shadowMap.enabled = !world.lowDetail;
		sun.castShadow = !world.lowDetail;
	}

	function resize() {
		const w = canvas.clientWidth || 1;
		const h = canvas.clientHeight || 1;
		sizePixelRenderer(renderer, w, h);
		camera.aspect = w / h;
		if (compactNow()) {
			camera.fov = 36;
			camera.position.set(0, 7.2, 2.6);
			camera.lookAt(0, 0.08, 0.05);
		} else {
			camera.fov = 40;
			camera.position.set(0, 5.45, 3.85);
			camera.lookAt(0, 0.1, 0.05);
		}
		camera.updateProjectionMatrix();
		camera.updateMatrixWorld();
		applyLayout();
	}

	let reduced = false;
	let paintedFine = true;
	let cooking = false;
	let stirring = false;

	return {
		sync(world, opts) {
			reduced = opts?.reducedMotion === true;
			applyDpr(world);
			applyLayout();
			const fine = !world.lowDetail;
			if (fine !== paintedFine) {
				paintedFine = fine;
				pieceKind.fill(null);
				platedKind.fill(null);
			}
			cooking = world.heat !== 'off' && world.pan.length > 0;
			stirring = world.held?.source === 'pan';
			flameGroup.visible = world.heat !== 'off';
			flameGroup.scale.setScalar(world.heat === 'high' ? 1.25 : 0.85);
			steamGroup.visible = kitchenSteaming(world) && !reduced;
			world.pan.forEach((piece, i) => {
				const group = pieces[i];
				const body = pieceBody[i]!;
				if (!group) return;
				group.visible = true;
				group.position.set(piece.x, 0.2, piece.z);
				if (pieceKind[i] !== piece.kind) {
					const yolk = piece.kind === 'egg' ? pieceYolk[i]! : null;
					paintFood(group, piece.kind, body, yolk, { zone: 'piece', id: piece.id }, fine);
					pieceKind[i] = piece.kind;
				} else {
					group.traverse((node: Obj) => {
						node.userData = { ...node.userData, zone: 'piece', id: piece.id };
					});
				}
				tint(group, piece.kind, piece.doneness, body, piece.kind === 'egg' ? pieceYolk[i]! : null);
				group.userData = { zone: 'piece', id: piece.id };
			});
			for (let i = world.pan.length; i < pieces.length; i++) {
				pieces[i]!.visible = false;
				pieceKind[i] = null;
			}
			const used = new Set(world.plated.map((dish) => dish.slot));
			platedFood.forEach((group, slot) => {
				if (!used.has(slot)) {
					group.visible = false;
					platedKind[slot] = null;
				}
			});
			for (const dish of world.plated) {
				const group = platedFood[dish.slot];
				const body = plateBody[dish.slot];
				if (!group || !body) continue;
				const kind = dish.kinds[dish.kinds.length - 1] ?? 'veg';
				const yolk = kind === 'egg' ? plateYolk[dish.slot]! : null;
				if (platedKind[dish.slot] !== kind) {
					paintFood(group, kind, body, yolk, { zone: 'plate', slot: dish.slot }, fine);
					platedKind[dish.slot] = kind;
				}
				tint(group, kind, dish.doneness, body, yolk);
				const foodScale = Number(group.userData.foodScale) || 1;
				group.scale.x *= foodScale;
				group.scale.y *= foodScale;
				group.scale.z *= foodScale;
				group.visible = true;
			}
		},
		render(now) {
			if (!reduced && (cooking || stirring)) {
				const swing = Math.sin(now / 180);
				spoon.rotation.y = swing * 0.7;
				spoon.rotation.z = -0.18 + Math.abs(swing) * 0.08;
				spoon.position.y = 0.14 + Math.abs(Math.sin(now / 140)) * 0.07;
			} else {
				spoon.rotation.y = -0.42;
				spoon.rotation.z = -0.12;
				spoon.position.y = 0.2;
			}
			if (flameGroup.visible) {
				flameGroup.children.forEach((child: Obj, i: number) => {
					child.scale.y = 0.22 + Math.sin(now / 90 + i) * 0.06;
				});
			}
			if (steamGroup.visible) {
				steams.forEach((puff, i) => {
					const t = (now / 700 + i * 0.13) % 1;
					puff.position.set(((i % 5) - 2) * 0.12, 0.45 + t * 0.7, 0.08 + (i % 3) * 0.05);
					puff.scale.setScalar(0.06 + t * 0.1);
					(steamMat as InstanceType<typeof THREE.MeshBasicMaterial>).opacity = 0.32 * (1 - t);
				});
			}
			renderer.render(scene, camera);
		},
		resize,
		dispose() {
			renderer.dispose();
			geos.forEach((g) => g.dispose());
			mats.forEach((m) => m.dispose());
			textures.forEach((tex) => tex.dispose());
		},
		hit(clientX, clientY, mode = 'pick') {
			const rect = canvas.getBoundingClientRect();
			ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
			ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
			ray.setFromCamera(ndc, camera);
			const hits = ray.intersectObjects(hitList, false);
			const ranked: KitchenHit[] = [];
			for (const hit of hits) {
				if (!shown(hit.object)) continue;
				let node: Obj | null = hit.object;
				while (node) {
					const data = node.userData as {
						zone?: string;
						kind?: FoodKind;
						id?: string;
						slot?: number;
					};
					if (data.zone === 'piece' && data.id) {
						const local = panGroup.worldToLocal(hit.point.clone());
						ranked.push({ zone: 'piece', id: data.id, x: local.x, z: local.z });
						break;
					}
					if (data.zone === 'bowl' && data.kind) {
						ranked.push({ zone: 'bowl', kind: data.kind });
						break;
					}
					if (data.zone === 'plate' && data.slot != null) {
						ranked.push({ zone: 'plate', slot: data.slot });
						break;
					}
					if (data.zone === 'pan') {
						const local = panGroup.worldToLocal(hit.point.clone());
						ranked.push({ zone: 'pan', x: local.x, z: local.z });
						break;
					}
					node = node.parent;
				}
			}
			return pickKitchenHit(ranked, mode);
		},
		projectBowl(kind) {
			const i = FOOD_KINDS.indexOf(kind);
			return i < 0 ? null : project(bowls[i]!);
		},
		projectPan() {
			return project(panHit);
		},
		projectPlate(slot) {
			return plates[slot] ? project(plates[slot]!) : null;
		},
		projectPiece(id) {
			const group = pieces.find((item) => item.visible && item.userData.id === id);
			if (group) return project(group);
			const mesh = pieces.find((item) => {
				let found = false;
				item.traverse((node: Obj) => {
					if (node.userData.id === id) found = true;
				});
				return item.visible && found;
			});
			return mesh ? project(mesh) : null;
		}
	};
}
