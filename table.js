import * as THREE from 'three';
import {avatarCanvas} from './skin.js';

const SEAT_R = 3.05;
const SEATS = [
  new THREE.Vector3(0, 0, 1),
  new THREE.Vector3(1, 0, 0),
  new THREE.Vector3(0, 0, -1),
  new THREE.Vector3(-1, 0, 0)
].map(out => ({out, x: out.x * SEAT_R, z: out.z * SEAT_R}));

const TILE_W = 0.46;
const TILE_H = 0.64;
const TILE_T = 0.18;

function basisQuat(zAxis, upHint) {
  const z = zAxis.clone().normalize();
  const up = upHint.clone();
  const x = new THREE.Vector3().crossVectors(up, z);
  if (x.lengthSq() < 1e-8) x.set(1, 0, 0);
  x.normalize();
  const y = new THREE.Vector3().crossVectors(z, x).normalize();
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
}

function rackSlots(rel, n) {
  const gap = n > 8 ? 0.48 : 0.54;
  const span = Math.max(0, n - 1) * gap;
  const seat = SEATS[rel];
  const tangent = new THREE.Vector3(seat.out.z, 0, -seat.out.x);
  const list = [];
  for (let i = 0; i < n; i++) {
    const t = n ? i * gap - span / 2 : 0;
    list.push(new THREE.Vector3(seat.x + tangent.x * t, 0.42, seat.z + tangent.z * t));
  }
  return list;
}

function wallSlots(count) {
  const slots = [];
  const columns = 8;
  const levels = 2;
  const shown = Math.min(count, columns * levels * 4);
  const base = Math.floor(shown / 4);
  const extra = shown % 4;
  const inset = 1.95;
  for (let side = 0; side < 4; side++) {
    const n = base + (side < extra ? 1 : 0);
    if (!n) continue;
    const cols = Math.ceil(n / levels);
    const gap = Math.min(0.32, 3.4 / Math.max(1, cols));
    for (let i = 0; i < n; i++) {
      const col = Math.floor(i / levels);
      const level = i % levels;
      const along = (col - (cols - 1) / 2) * gap;
      const y = 0.07 + level * 0.12;
      const pos = new THREE.Vector3();
      if (side === 0) pos.set(along, y, inset);
      else if (side === 1) pos.set(inset, y, -along);
      else if (side === 2) pos.set(-along, y, -inset);
      else pos.set(-inset, y, along);
      slots.push({pos, alongZ: side % 2 === 1});
    }
  }
  return slots;
}

function riverLayout(n) {
  const slots = [];
  for (let i = 0; i < n; i++) {
    if (i === n - 1) {
      slots.push({pos: new THREE.Vector3(0, 0.2, 0.62), scale: 1.02, claim: true});
      continue;
    }
    const cols = 8;
    const col = i % cols;
    const row = Math.floor(i / cols);
    slots.push({
      pos: new THREE.Vector3((col - (cols - 1) / 2) * 0.28, 0.08, -1.05 + row * 0.34),
      scale: 0.56,
      claim: false
    });
  }
  return slots;
}

function sentenceSlots(n) {
  const gap = Math.min(0.54, 4.3 / Math.max(1, n));
  const span = Math.max(0, n - 1) * gap;
  const list = [];
  for (let i = 0; i < n; i++) list.push(new THREE.Vector3(i * gap - span / 2, 0.28, 0.02));
  return list;
}

export function createTable(canvas, hooks) {
  const phone = window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 900;
  const renderer = new THREE.WebGLRenderer({canvas, antialias: true, alpha: false, powerPreference: 'high-performance'});
  renderer.setClearColor(0x102e27, 1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = phone ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
  const maxAniso = Math.min(4, renderer.capabilities.getMaxAnisotropy());

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x10251f);
  const camera = new THREE.PerspectiveCamera(54, 1, 0.1, 40);

  scene.add(new THREE.HemisphereLight(0xfff4dd, 0x304638, 1.12));
  const sun = new THREE.DirectionalLight(0xffe4bd, 1.65);
  sun.position.set(3.2, 11, 5.5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(phone ? 512 : 1024, phone ? 512 : 1024);
  sun.shadow.camera.near = 2;
  sun.shadow.camera.far = 26;
  sun.shadow.camera.left = -7;
  sun.shadow.camera.right = 7;
  sun.shadow.camera.top = 7;
  sun.shadow.camera.bottom = -7;
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.025;
  scene.add(sun);
  scene.add(sun.target);
  const fill = new THREE.DirectionalLight(0xfff8ea, 0.38);
  fill.position.set(-4, 5, 7);
  scene.add(fill);

  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(8.5, 48),
    new THREE.MeshStandardMaterial({color: 0x0e2a24, roughness: 1})
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.05;
  floor.receiveShadow = true;
  scene.add(floor);

  const felt = new THREE.Mesh(
    new THREE.CircleGeometry(5.15, 72),
    new THREE.MeshStandardMaterial({map: surfaceTexture("felt", maxAniso), roughness: 0.95})
  );
  felt.rotation.x = -Math.PI / 2;
  felt.receiveShadow = true;
  scene.add(felt);

  const woodMat = new THREE.MeshStandardMaterial({map: surfaceTexture("wood", maxAniso), roughness: 0.52, metalness: 0.04});
  const rim = new THREE.Mesh(new THREE.RingGeometry(5.02, 5.82, 72), woodMat);
  rim.rotation.x = -Math.PI / 2;
  rim.position.y = -0.02;
  rim.receiveShadow = true;
  scene.add(rim);
  const piping = new THREE.Mesh(new THREE.RingGeometry(4.98,5.015,96),
    new THREE.MeshStandardMaterial({color:0xb9a16a,metalness:.35,roughness:.42}));
  piping.rotation.x=-Math.PI/2; piping.position.y=.008;scene.add(piping);

  const railGeo = new THREE.BoxGeometry(3.7, 0.08, 0.14);
  const cushionGeo = new THREE.CylinderGeometry(0.38, 0.42, 0.08, 22);
  const cushions = SEATS.map(seat => {
    const rail = new THREE.Mesh(railGeo, woodMat);
    rail.position.set(seat.x + seat.out.x * 0.48, 0.06, seat.z + seat.out.z * 0.48);
    if (Math.abs(seat.out.x) > 0.5) rail.rotation.y = Math.PI / 2;
    rail.castShadow = true;
    rail.receiveShadow = true;
    scene.add(rail);
    const cushion = new THREE.Mesh(cushionGeo, new THREE.MeshStandardMaterial({color: 0x1e5844, roughness: 0.8}));
    cushion.position.set(seat.x + seat.out.x * 1.55, 0.04, seat.z + seat.out.z * 1.55);
    cushion.scale.set(0.7, 1, 0.7);
    cushion.castShadow = true;
    cushion.receiveShadow = true;
    scene.add(cushion);
    return cushion;
  });

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.78, 0.96, 48),
    new THREE.MeshBasicMaterial({color: 0xf0b96b, transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false})
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.03;
  scene.add(ring);

  const tileGeo = roundedTile(TILE_W, TILE_H, TILE_T);
  const sideMat = new THREE.MeshStandardMaterial({color: 0xf4efe4, roughness: 0.46, metalness: 0.03});
  const backTex = backTexture(maxAniso);
  const backMat = new THREE.MeshStandardMaterial({map: backTex, color: 0xf7f2e7, roughness: 0.58, metalness: 0.02});
  const wallMat = new THREE.MeshStandardMaterial({map: backTex, color: 0xf7f2e7, roughness: 0.58, metalness: 0.02, emissive: 0xd7b56a, emissiveIntensity: 0});
  const faceCache = new Map();

  function faceMaterial(glyph) {
    let mat = faceCache.get(glyph);
    if (mat) return mat;
    const tex = faceTexture(glyph, maxAniso);
    mat = new THREE.MeshStandardMaterial({map: tex, color: 0xfffaf3, roughness: 0.4, metalness: 0.02});
    faceCache.set(glyph, mat);
    return mat;
  }

  const flatUp = basisQuat(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, -1));
  const wallAlongX = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(
    new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, -1, 0)
  ));
  const wallAlongZ = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(
    new THREE.Vector3(0, 0, 1), new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, -1, 0)
  ));
  const meshes = new Map();
  const labels = [];
  const pickables = [];
  const raycaster = new THREE.Raycaster();
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.45);
  const api = {
    state: null,
    local: {order: [], selected: null, pending: null},
    prev: null,
    hadTiles: false,
    dragging: false,
    pointerId: null,
    dragId: null,
    downX: 0,
    downY: 0,
    dragPoint: null,
    previewOrder: null,
    claimMesh: null,
    canDraw: false,
    canClaim: false,
    dirty: true,
    moving: true,
    phone
  };

  function myTurn() {
    return api.state && api.state.seat === api.state.active;
  }

  function clearLabels() {
    for (const sprite of labels) {
      scene.remove(sprite);
      sprite.material.map?.dispose();
      sprite.material.dispose();
    }
    labels.length = 0;
  }

  function namePlace(rel) {
    const tight = window.innerWidth < 820;
    if (!tight) {
      return {outward: rel === 0 ? 0.95 : 0.82, side: 0.78, yLabel: rel === 0 ? 0.55 : 1.02, yAvatar: rel === 0 ? 0.78 : 1.22, labelScale: 1, avatar: [0.52, 0.66]};
    }
    const sideSeat = rel === 1 || rel === 3;
    return {
      outward: rel === 0 ? 0.7 : sideSeat ? -2.2 : -1.45,
      side: 0,
      yLabel: rel === 0 ? 0.62 : sideSeat ? 0.95 : 1.55,
      yAvatar: rel === 0 ? 0.84 : sideSeat ? 1.42 : 1.95,
      labelScale: sideSeat ? 0.5 : 0.7,
      avatar: sideSeat ? [0.34, 0.44] : [0.4, 0.5]
    };
  }

  function addLabel(text, rel, active) {
    const sprite = nameSprite(text, active, maxAniso);
    const seat = SEATS[rel];
    const place = namePlace(rel);
    sprite.scale.multiplyScalar(place.labelScale);
    sprite.position.set(seat.x + seat.out.x * place.outward, place.yLabel, seat.z + seat.out.z * place.outward);
    scene.add(sprite);
    labels.push(sprite);
  }

  function addAvatar(seat, rel) {
    const tex = new THREE.CanvasTexture(avatarCanvas(seat));
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAniso;
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({map: tex, transparent: true, depthTest: false}));
    const spot = namePlace(rel);
    sprite.scale.set(spot.avatar[0], spot.avatar[1], 1);
    const place = SEATS[rel];
    const tangent = new THREE.Vector3(place.out.z, 0, -place.out.x);
    sprite.position.set(place.x + place.out.x * spot.outward + tangent.x * spot.side, spot.yAvatar, place.z + place.out.z * spot.outward + tangent.z * spot.side);
    scene.add(sprite);
    labels.push(sprite);
  }

  function makeMesh(record) {
    let materials;
    let ownMat = null;
    if (record.wall) materials = [sideMat, sideMat, sideMat, sideMat, wallMat, wallMat];
    else if (!record.glyph) materials = [sideMat, sideMat, sideMat, sideMat, backMat, backMat];
    else {
      const face = faceMaterial(record.glyph);
      if (record.claim) {
        ownMat = face.clone();
        ownMat.emissive = new THREE.Color(0xc8922a);
        ownMat.emissiveIntensity = 0.2;
        materials = [sideMat, sideMat, sideMat, sideMat, ownMat, backMat];
      } else materials = [sideMat, sideMat, sideMat, sideMat, face, backMat];
    }
    const mesh = new THREE.Mesh(tileGeo, materials);
    mesh.castShadow = !record.wall;
    mesh.receiveShadow = true;
    mesh.userData.ownMat = ownMat;
    mesh.userData.target = new THREE.Vector3();
    return mesh;
  }

  function dropMesh(mesh) {
    scene.remove(mesh);
    if (mesh.userData.ownMat) mesh.userData.ownMat.dispose();
  }

  function apply(state, local, quiet) {
    api.state = state;
    api.local = local;
    const live = ['take', 'compose', 'discard', 'vote'].includes(state.phase);
    api.canDraw = live && state.phase === 'take' && state.seat === state.active && state.remaining > 0;
    api.canClaim = state.phase === 'take' && state.seat === state.active && state.river.length > 0;
    const showSentence = Boolean(state.sentence) && ['vote', 'ended', 'finished'].includes(state.phase);
    const opening = !quiet && !api.hadTiles && state.hand.length >= 7;
    if (state.hand.length) api.hadTiles = true;
    const prev = api.prev;
    const riverGrew = prev && state.river.length > prev.riverCount;
    const riverShrunk = prev && state.river.length < prev.riverCount;
    const records = [];

    if (!showSentence) {
      wallSlots(state.remaining || 0).forEach((slot, i) => {
        records.push({
          key: 'wall:' + i, wall: true, pos: slot.pos,
          quat: slot.alongZ ? wallAlongZ : wallAlongX, scale: 0.62, action: 'draw'
        });
      });
      const laid = riverLayout(state.river.length);
      state.river.forEach((glyph, i) => {
        const slot = laid[i];
        records.push({
          key: `river:${i}:${glyph}:${slot.claim ? 1 : 0}`,
          glyph, pos: slot.pos, quat: flatUp, scale: slot.scale,
          action: slot.claim ? 'claim' : '', claim: slot.claim
        });
      });
    } else {
      const chars = [...state.sentence];
      const slots = sentenceSlots(chars.length);
      chars.forEach((glyph, i) => {
        records.push({key: `sent:${i}:${glyph}`, glyph, pos: slots[i], quat: flatUp, scale: 0.9, action: ''});
      });
    }

    const ids = (local.order && local.order.length) ? local.order : state.hand.map(tile => tile.id);
    const mineSlots = rackSlots(0, ids.length);
    const mineQuat = basisQuat(camera.position.clone().sub(new THREE.Vector3(0, 0.4, SEATS[0].z)), new THREE.Vector3(0, 1, 0));
    ids.forEach((id, i) => {
      const tile = state.hand.find(item => item.id === id);
      if (!tile || !mineSlots[i]) return;
      const pos = mineSlots[i].clone();
      if (id === local.fresh && i === ids.length - 1) pos.x += .15;
      const leaving = (state.gone || []).includes(tile.g);
      if (id === local.pending) pos.set(0, 0.66, 1.05);
      else if (leaving) pos.y += 0.2;
      else if (id === local.selected) pos.y += 0.16;
      records.push({key: 'mine:' + id, glyph: tile.g, pos, quat: mineQuat, scale: 1.08, action: 'tile', id});
    });

    for (let seat = 0; seat < 4; seat++) {
      if (seat === state.seat) continue;
      const rel = (seat - state.seat + 4) % 4;
      const n = state.counts?.[seat] || 0;
      const slots = rackSlots(rel, n);
      const anchor = new THREE.Vector3(SEATS[rel].x, 0.4, SEATS[rel].z);
      const backQuat = basisQuat(anchor.clone().sub(camera.position), new THREE.Vector3(0, 1, 0));
      for (let i = 0; i < n; i++) {
        records.push({key: `opp:${rel}:${i}`, pos: slots[i], quat: backQuat, scale: 1, action: ''});
      }
    }

    const keep = new Set(records.map(record => record.key));
    for (const [key, mesh] of meshes) {
      if (!keep.has(key)) {
        dropMesh(mesh);
        meshes.delete(key);
      }
    }
    pickables.length = 0;
    api.claimMesh = null;
    const discarder = prev ? prev.active : state.active;
    for (const record of records) {
      let mesh = meshes.get(record.key);
      const born = !mesh;
      if (!mesh) {
        mesh = makeMesh(record);
        meshes.set(record.key, mesh);
        scene.add(mesh);
        let spawn = null;
        let silent = false;
        if (opening) {
          spawn = new THREE.Vector3(record.pos.x * 0.15, 1.35, record.pos.z * 0.15);
          silent = true;
        } else if (!quiet && (record.key.startsWith('mine:') || record.key.startsWith('opp:'))) {
          spawn = riverShrunk ? new THREE.Vector3(0, 0.55, 0.62) : new THREE.Vector3(0, 0.5, 1.48);
        } else if (!quiet && record.key.startsWith('river:') && riverGrew) {
          const rel = ((discarder ?? state.seat) - state.seat + 4) % 4;
          const seat = SEATS[rel];
          spawn = new THREE.Vector3(seat.x, 0.7, seat.z);
        } else if (!quiet && record.key.startsWith('sent:')) {
          spawn = new THREE.Vector3(record.pos.x, 1.15, record.pos.z);
          silent = true;
        }
        mesh.position.copy(spawn || record.pos);
        mesh.userData.flying = Boolean(spawn) && !silent;
        mesh.userData.silent = silent;
      }
      mesh.userData.target.copy(record.pos);
      mesh.userData.action = record.action;
      mesh.userData.tileId = record.id ?? null;
      mesh.userData.claim = Boolean(record.claim);
      mesh.userData.lock = false;
      mesh.quaternion.copy(record.quat);
      mesh.scale.setScalar(record.scale || 1);
      if (record.action) pickables.push(mesh);
      if (record.claim) api.claimMesh = mesh;
      if (born && record.key.startsWith('wall:')) mesh.userData.flying = false;
    }

    cushions.forEach(cushion => cushion.material.color.set(0x1c5340));
    const labelKey = state.people.map((person, seat) => {
      const rel = (seat - state.seat + 4) % 4;
      const text = person ? person.name + (seat === state.seat ? '（我）' : '') : '空位';
      return rel + text + (live && seat === state.active ? '1' : '0') + (window.innerWidth < 820 ? 't' : 'w');
    }).join('|');
    if (labelKey !== api.labelKey) {
      clearLabels();
      for (let seat = 0; seat < 4; seat++) {
        if (seat === state.seat) continue;
        const rel = (seat - state.seat + 4) % 4;
        const person = state.people[seat];
        const text = person ? person.name : '空位';
        addLabel(text, rel, live && seat === state.active);
        if (person) addAvatar(seat, rel);
      }
      api.labelKey = labelKey;
    }
    api.dirty = true;
    api.moving = true;

    api.prev = {
      handCount: state.hand.length,
      riverCount: state.river.length,
      active: state.active,
      sentence: showSentence
    };
    api.latest = {state, local};
  }

  function resize() {
    const parent = canvas.parentElement;
    const width = Math.max(1, parent.clientWidth);
    const height = Math.max(1, parent.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, phone ? 1.5 : 2));
    api.dirty = true;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    if (camera.aspect < 0.9) {
      const half = 28 * Math.PI / 180;
      camera.fov = Math.min(74, 2 * Math.atan(Math.tan(half) / Math.max(0.45, camera.aspect)) * 180 / Math.PI);
      camera.position.set(0, 3.65, 6.7);
      camera.lookAt(0, 0.5, 2.2);
    } else if (window.innerHeight < 520) {
      camera.fov = 46;
      camera.position.set(0, 3.35, 6.15);
      camera.lookAt(0, 0.46, 1.7);
    } else if (camera.aspect < 1.25) {
      camera.fov = 44;
      camera.position.set(0, 4.7, 6.55);
      camera.lookAt(0, 0.28, 0.95);
    } else {
      camera.fov = 40;
      camera.position.set(0, 5.1, 6.85);
      camera.lookAt(0, 0.2, 0.55);
    }
    camera.updateProjectionMatrix();
  }

  function ndc(event) {
    const rect = canvas.getBoundingClientRect();
    return new THREE.Vector2(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      -((event.clientY - rect.top) / rect.height) * 2 + 1
    );
  }

  function rayHit(event) {
    raycaster.setFromCamera(ndc(event), camera);
    const hits = raycaster.intersectObjects(pickables, false);
    return hits[0]?.object || null;
  }

  function planeHit(event) {
    raycaster.setFromCamera(ndc(event), camera);
    const point = new THREE.Vector3();
    return raycaster.ray.intersectPlane(plane, point) ? point : null;
  }

  function insertion(point) {
    const order = api.local.order.length ? api.local.order.slice() : api.state.hand.map(tile => tile.id);
    const slots = rackSlots(0, order.length);
    let index = 0;
    for (let i = 0; i < slots.length; i++) if (point.x > slots[i].x) index = i;
    const next = order.filter(id => id !== api.dragId);
    next.splice(Math.min(index, next.length), 0, api.dragId);
    return next;
  }

  function preview(point) {
    const mesh = meshes.get('mine:' + api.dragId);
    if (mesh) {
      mesh.userData.lock = true;
      mesh.position.set(point.x, point.z < 2.1 ? 0.72 : 0.78, Math.max(-0.2, Math.min(point.z, 3.15)));
    }
    api.previewOrder = insertion(point);
    const slots = rackSlots(0, api.previewOrder.length);
    api.previewOrder.forEach((id, i) => {
      if (id === api.dragId) return;
      const other = meshes.get('mine:' + id);
      if (!other) return;
      other.userData.lock = false;
      other.userData.target.copy(slots[i]);
    });
  }

  function unlockMeshes() {
    for (const mesh of meshes.values()) mesh.userData.lock = false;
  }

  function onDown(event) {
    if (event.button !== 0 || api.dragging) return;
    event.preventDefault();
    api.downX = event.clientX;
    api.downY = event.clientY;
    api.dragPoint = null;
    api.previewOrder = null;
    const hit = rayHit(event);
    if (hit?.userData.action === 'tile') {
      api.dragging = true;
      api.pointerId = event.pointerId;
      api.dragId = hit.userData.tileId;
      canvas.setPointerCapture?.(event.pointerId);
    } else {
      api.tapPointer = event.pointerId;
      api.downHit = hit;
    }
  }

  function onMove(event) {
    if (event.pointerId !== api.pointerId || !api.dragging) return;
    event.preventDefault();
    const point = planeHit(event);
    if (!point) return;
    api.dragPoint = point;
    const canPlay = myTurn() && ['compose', 'discard'].includes(api.state?.phase);
    const near = canPlay && point.z < 2.05 && Math.hypot(point.x, point.z) < 2.5;
    ring.material.opacity = near ? 0.72 : 0.2;
    ring.material.color.set(near ? 0xffe0a3 : 0xf0b96b);
    preview(point);
  }

  function onUp(event) {
    const moved = Math.hypot(event.clientX - api.downX, event.clientY - api.downY);
    if (api.dragging) {
      if (event.pointerId !== api.pointerId) return;
      api.pointerId = null;
      const point = api.dragPoint;
      const id = api.dragId;
      const order = api.previewOrder ? api.previewOrder.slice() : null;
      api.dragging = false;
      api.dragId = null;
      api.previewOrder = null;
      unlockMeshes();
      ring.material.opacity = 0.2;
      const canPlay = myTurn() && ['compose', 'discard'].includes(api.state?.phase);
      const near = canPlay && point && point.z < 2.05 && Math.hypot(point.x, point.z) < 2.5;
      if (moved < 14) hooks.onSelect(id);
      else if (near) hooks.onDiscard(id);
      else if (order) hooks.onArrange(order);
      else hooks.onSelect(id);
      return;
    }
    if (event.pointerId !== api.tapPointer) return;
    api.tapPointer = null;
    const hit = api.downHit;
    api.downHit = null;
    if (!hit || moved > 18) return;
    if (hit.userData.action === 'tile') hooks.onSelect(hit.userData.tileId);
    else if (hit.userData.action === 'draw') hooks.onDraw();
    else if (hit.userData.action === 'claim') hooks.onClaim();
  }

  canvas.addEventListener('pointerdown', onDown, {passive: false});
  canvas.addEventListener('pointermove', onMove, {passive: false});
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', event => {
    if (event.pointerId !== api.pointerId && event.pointerId !== api.tapPointer) return;
    api.dragging = false;
    api.dragId = api.pointerId = api.tapPointer = api.downHit = api.previewOrder = api.dragPoint = null;
    unlockMeshes();
    ring.material.opacity = .2;
    if (api.latest) apply(api.latest.state, api.latest.local, true);
  });
  canvas.addEventListener('contextmenu', event => event.preventDefault());
  const observer = new ResizeObserver(() => resize());
  observer.observe(canvas.parentElement);
  resize();

  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
  let lastFrame = performance.now();
  function frame(now) {
    api.loop = requestAnimationFrame(frame);
    now = now || performance.now();
    const dt = Math.min(0.05, (now - lastFrame) / 1000);
    lastFrame = now;
    if (api.moving || api.dragging) {
      const glide = reduceMotion.matches ? 1 : 1 - Math.exp(-14 * dt);
      let still = false;
      for (const mesh of meshes.values()) {
        if (mesh.userData.lock) {
          still = true;
          continue;
        }
        if (mesh.position.distanceToSquared(mesh.userData.target) > 0.00004) {
          mesh.position.lerp(mesh.userData.target, glide);
          still = true;
          if (mesh.userData.flying && mesh.position.distanceToSquared(mesh.userData.target) < 0.0025) {
            mesh.userData.flying = false;
            mesh.position.copy(mesh.userData.target);
          }
        }
      }
      api.moving = still;
    }
    if (!api.moving && !api.dragging && !api.canDraw && !api.canClaim && !api.dirty) return;
    wallMat.emissiveIntensity = api.canDraw ? 0.12 + Math.sin(now / 220) * 0.1 : 0;
    if (api.claimMesh?.userData.ownMat) {
      api.claimMesh.userData.ownMat.emissiveIntensity = api.canClaim ? 0.18 + Math.sin(now / 160) * 0.22 : 0.04;
    }
    renderer.render(scene, camera);
    api.dirty = false;
  }
  frame();

  if (document.fonts?.ready) {
    document.fonts.ready.then(() => {
      for (const mat of faceCache.values()) {
        mat.map?.dispose();
        mat.dispose();
      }
      faceCache.clear();
      for (const mesh of meshes.values()) dropMesh(mesh);
      meshes.clear();
      if (api.latest && !api.dragging) apply(api.latest.state, api.latest.local, true);
    });
  }

  return {
    sync(state, local) {
      api.latest = {state, local};
      if (api.dragging) return;
      apply(state, local, false);
    },
    resize
  };
}

// Shared meshes and textures keep all 3D tiles on the same art system.
function roundedTile(width, height, depth) {
  const radius = 0.035;
  const geometry = new THREE.BoxGeometry(width, height, depth, 6, 8, 4);
  const positions = geometry.attributes.position;
  const normals = geometry.attributes.normal;
  const half = new THREE.Vector3(width / 2 - radius, height / 2 - radius, depth / 2 - radius);
  const lower = half.clone().negate();
  const point = new THREE.Vector3(), core = new THREE.Vector3(), normal = new THREE.Vector3();
  for (let i = 0; i < positions.count; i++) {
    point.fromBufferAttribute(positions, i);
    core.copy(point).clamp(lower, half);
    normal.subVectors(point, core).normalize();
    point.copy(core).addScaledVector(normal, radius);
    positions.setXYZ(i, point.x, point.y, point.z);
    normals.setXYZ(i, normal.x, normal.y, normal.z);
  }
  return geometry;
}

function surfaceTexture(kind, anisotropy) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const image = ctx.createImageData(256, 256);
  const wood = kind === 'wood';
  let seed = 47;
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const a = x * Math.PI / 128, b = y * Math.PI / 128;
    const v = wood ? 9 * Math.sin(17*b + 1.8*Math.sin(a)) + 3*Math.sin(41*b + Math.cos(2*a)) :
      3*Math.cos(64*(a+b)) + 2*Math.cos(64*(a-b));
    const grain = v + (seed/4294967296 - .5) * 10;
    const i = (y * 256 + x) * 4;
    const base = wood ? [89,54,39] : [34,85,75];
    for(let k=0;k<3;k++) image.data[i+k]=base[k]+grain;
    image.data[i+3]=255;
  }
  ctx.putImageData(image,0,0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(wood ? 3 : 7, wood ? 3 : 7);
  tex.anisotropy = anisotropy;
  return tex;
}

function faceTexture(glyph, anisotropy) {
  const canvas = document.createElement('canvas');
  canvas.width=192; canvas.height=248;
  const c=canvas.getContext('2d'), wash=c.createLinearGradient(0,0,174,248);
  wash.addColorStop(0,'#fffaf0');wash.addColorStop(.65,'#f5ebd5');wash.addColorStop(1,'#dbc9a9');
  c.fillStyle=wash;c.fillRect(0,0,192,248);
  c.strokeStyle='#b99d72';c.lineWidth=2;c.strokeRect(9,9,174,230);
  c.fillStyle='#284239';c.font='bold 137px "Songti SC","Noto Serif CJK SC","Microsoft YaHei",serif';c.textAlign='center';c.textBaseline='middle';
  c.shadowColor='#fff';c.shadowOffsetY=2;c.fillText(glyph,96,124,155);c.shadowOffsetY=0;
  c.fillStyle='#a14d39';c.fillRect(149,208,13,13);
  const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=anisotropy;return tex;
}

function backTexture(anisotropy) {
  const canvas=document.createElement('canvas');canvas.width=160;canvas.height=208;
  const c=canvas.getContext('2d'),wash=c.createLinearGradient(0,0,160,208);
  wash.addColorStop(0,'#427c68');wash.addColorStop(1,'#103f37');c.fillStyle=wash;c.fillRect(0,0,160,208);
  c.strokeStyle='#b9b68a';c.lineWidth=2;c.strokeRect(10,10,140,188);c.strokeRect(15,15,130,178);
  c.translate(80,104);c.rotate(Math.PI/4);
  for(const n of [18,25,32])c.strokeRect(-n,-n,2*n,2*n);
  c.fillStyle='#d0ab70';c.fillRect(-5,-5,10,10);
  const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=anisotropy;return tex;
}

function nameSprite(text, active, anisotropy) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const pen = canvas.getContext('2d');
  pen.fillStyle = active ? 'rgba(240,185,107,0.94)' : 'rgba(16,40,34,0.78)';
  roundRect(pen, 16, 24, 480, 80, 28);
  pen.fill();
  pen.fillStyle = active ? '#2a2118' : '#f6efe2';
  let size = 52;
  pen.font = `600 ${size}px "PingFang SC","Microsoft YaHei",sans-serif`;
  while (pen.measureText(text).width > 440 && size > 28) {
    size -= 4;
    pen.font = `600 ${size}px "PingFang SC","Microsoft YaHei",sans-serif`;
  }
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  pen.fillText(text, 256, 66);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  const mat = new THREE.SpriteMaterial({map: tex, transparent: true, depthTest: false});
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(1.9, 0.48, 1);
  return sprite;
}

function roundRect(pen, x, y, w, h, r) {
  pen.beginPath();
  pen.moveTo(x + r, y);
  pen.arcTo(x + w, y, x + w, y + h, r);
  pen.arcTo(x + w, y + h, x, y + h, r);
  pen.arcTo(x, y + h, x, y, r);
  pen.arcTo(x, y, x + w, y, r);
  pen.closePath();
}
