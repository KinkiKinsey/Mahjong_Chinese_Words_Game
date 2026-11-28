import * as THREE from 'three';
import {buildIsland} from './island-stage.js';
import {transition} from './scene.js';
import {avatarCanvas} from './skin.js';

const ROLE_AT = {afei: 0, qingxu: 1, chengye: 2, yinlv: 3};
const portraits = new Map();
const roleFaces = new Map();
const portraitWatchers = new Set();
for (const id of Object.keys(ROLE_AT)) {
  const img = new Image();
  img.onload = () => {
    roleFaces.delete(id);
    for (const fn of portraitWatchers) fn();
  };
  img.src = '/cast/' + id + '-head.jpg';
  portraits.set(id, img);
}
function roleCanvas(role) {
  const img = portraits.get(role);
  if (!img?.complete || !img.naturalWidth) return null;
  if (roleFaces.has(role)) return roleFaces.get(role);
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 400;
  const ctx = canvas.getContext('2d');
  const scale = Math.max(320 / img.naturalWidth, 400 / img.naturalHeight);
  const w = img.naturalWidth * scale;
  const h = img.naturalHeight * scale;
  ctx.drawImage(img, (320 - w) / 2, 0, w, h);
  roleFaces.set(role, canvas);
  return canvas;
}
function maskCanvas() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#292f43';
  ctx.fillRect(0, 0, 128, 160);
  ctx.fillStyle = '#fff4d9';
  ctx.font = '64px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('匿', 64, 80);
  return canvas;
}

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
  const renderer = new THREE.WebGLRenderer({canvas, antialias: true, alpha: true, powerPreference: 'high-performance'});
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
  const backdrop = new THREE.Mesh(
    new THREE.PlaneGeometry(18, 10),
    new THREE.MeshBasicMaterial({color: 0xffffff})
  );
  backdrop.position.set(0, 3.5, -7.2);
  scene.add(backdrop);
  const backdropTex = new Map();
  const backdropLoader = new THREE.TextureLoader();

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
  const backMat = new THREE.MeshStandardMaterial({map: backTex, color: 0xffffff, roughness: 0.58, metalness: 0.02});
  const wallMat = new THREE.MeshStandardMaterial({map: backTex, color: 0xffffff, roughness: 0.58, metalness: 0.02, emissive: 0xd7b56a, emissiveIntensity: 0});
  const coverTex = new Map();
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
  const fx = [];
  const powerFace = {trade: '对调', recast: '重铸', blind: '盲换'};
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

  let environment = null;
  let effectUntil = 0;
  const cardGeo = new THREE.BoxGeometry(0.74, 1.18, 0.05);
  let tarotCover = null;
  const tarotFaces = new Map();
  function tarotCoverMaterial() {
    if (!tarotCover) {
      tarotCover = new THREE.MeshStandardMaterial({
        map: tarotCoverTexture(maxAniso), color: 0xfff8ea, roughness: 0.42, metalness: 0.28
      });
    }
    return tarotCover;
  }
  function tarotFaceMaterial(ability, underside) {
    const key = underside ? ability + ':under' : ability;
    if (!tarotFaces.has(key)) {
      const map = tarotFaceTexture(ability, maxAniso);
      if (underside) {
        const src = map.image;
        const canvas = document.createElement('canvas');
        canvas.width = src.width;
        canvas.height = src.height;
        const pen = canvas.getContext('2d');
        pen.translate(canvas.width, canvas.height);
        pen.rotate(Math.PI);
        pen.drawImage(src, 0, 0);
        const turned = new THREE.CanvasTexture(canvas);
        turned.colorSpace = THREE.SRGBColorSpace;
        turned.anisotropy = maxAniso;
        tarotFaces.set(key, new THREE.MeshStandardMaterial({
          map: turned, color: 0xfffaf0, roughness: 0.38, metalness: 0.18,
          emissive: new THREE.Color(0xffe0a0), emissiveIntensity: 0.2
        }));
      } else {
        tarotFaces.set(key, new THREE.MeshStandardMaterial({
          map, color: 0xfffaf0, roughness: 0.38, metalness: 0.18,
          emissive: new THREE.Color(0xffe0a0), emissiveIntensity: 0.2
        }));
      }
    }
    return tarotFaces.get(key);
  }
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
    const sideSeat = rel === 1 || rel === 3;
    if (viewKind() === 'desktop') {
      return {
        outward: sideSeat ? 0.22 : rel === 2 ? 0.48 : 0.9,
        side: 0,
        yLabel: sideSeat ? 1.62 : rel === 2 ? 1.48 : 0.52,
        yAvatar: sideSeat ? 1.18 : rel === 2 ? 1.08 : 0.76,
        labelScale: sideSeat ? 0.82 : 0.92,
        avatar: sideSeat ? [0.58, 0.74] : [0.54, 0.68]
      };
    }
    return {
      outward: sideSeat ? -0.7 : rel === 2 ? 0.18 : 0.45,
      side: sideSeat ? -0.15 : 0,
      yLabel: sideSeat ? 1.28 : rel === 2 ? 1.18 : 0.62,
      yAvatar: sideSeat ? 0.92 : rel === 2 ? 0.82 : 0.84,
      labelScale: sideSeat ? 0.62 : 0.72,
      avatar: sideSeat ? [0.46, 0.58] : [0.42, 0.52]
    };
  }

  function addLabel(text, rel, active, seatIndex) {
    const sprite = nameSprite(text, active, maxAniso);
    const seat = SEATS[rel];
    const place = namePlace(rel);
    sprite.scale.multiplyScalar(place.labelScale);
    sprite.position.set(seat.x + seat.out.x * place.outward, place.yLabel, seat.z + seat.out.z * place.outward);
    sprite.userData.action = 'seat';
    sprite.userData.seat = seatIndex;
    scene.add(sprite);
    labels.push(sprite);
  }

  portraitWatchers.add(() => {
    api.labelKey = '';
    api.dirty = true;
  });

  function addAvatar(person, seat, rel) {
    const tex = new THREE.CanvasTexture(api.state?.night ? maskCanvas() : (roleCanvas(person?.role) || avatarCanvas(seat)));
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAniso;
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({map: tex, transparent: true, depthTest: false, toneMapped: false, fog: false}));
    const spot = namePlace(rel);
    sprite.scale.set(spot.avatar[0], spot.avatar[1], 1);
    const place = SEATS[rel];
    const tangent = new THREE.Vector3(place.out.z, 0, -place.out.x);
    sprite.position.set(place.x + place.out.x * spot.outward + tangent.x * spot.side, spot.yAvatar, place.z + place.out.z * spot.outward + tangent.z * spot.side);
    sprite.userData.action = 'seat';
    sprite.userData.seat = seat;
    scene.add(sprite);
    labels.push(sprite);
  }

  function makeMesh(record) {
    let materials;
    let ownMat = null;
    if (record.tarot) {
      const cover = tarotCoverMaterial();
      const edge = new THREE.MeshStandardMaterial({color: 0xe8c98a, metalness: 0.55, roughness: 0.35});
      materials = [edge, edge, edge, edge, cover, cover];
      const mesh = new THREE.Mesh(cardGeo, materials);
      mesh.renderOrder = 2;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.userData.ownMat = null;
      mesh.userData.target = new THREE.Vector3();
      mesh.userData.faceKey = '';
      mesh.userData.shown = '';
      return mesh;
    }
    if (record.wall) materials = [sideMat, sideMat, sideMat, sideMat, wallMat, wallMat];
    else if (!record.glyph) materials = [sideMat, sideMat, sideMat, sideMat, backMat, backMat];
    else {
      const face = faceMaterial(record.glyph);
      let edge = sideMat;
      if (record.phantom) {
        edge = sideMat.clone();
        edge.emissive = new THREE.Color(0x8b4dff);
        edge.emissiveIntensity = 0.7;
        ownMat = edge;
      }
      if (record.claim) {
        ownMat = face.clone();
        ownMat.emissive = new THREE.Color(0xc8922a);
        ownMat.emissiveIntensity = 0.2;
        materials = [sideMat, sideMat, sideMat, sideMat, ownMat, backMat];
      } else materials = [edge, edge, edge, edge, face, backMat];
    }
    const mesh = new THREE.Mesh(tileGeo, materials);
    mesh.castShadow = !record.wall;
    mesh.receiveShadow = true;
    mesh.userData.ownMat = ownMat;
    mesh.userData.target = new THREE.Vector3();
    mesh.userData.faceKey = record.glyph || '';
    mesh.userData.shown = record.shown || '';
    return mesh;
  }

  const dropEdge = new THREE.MeshStandardMaterial({
    color: 0x4a1212, emissive: new THREE.Color(0xff2a22), emissiveIntensity: 1.6, roughness: 0.35
  });
  function markDrop(mesh, on) {
    if (!!mesh.userData.dropOn === on) return;
    mesh.userData.dropOn = on;
    if (on) {
      if (!mesh.userData.baseEdge) mesh.userData.baseEdge = mesh.material[0];
      for (let i = 0; i < 4; i++) mesh.material[i] = dropEdge;
      const lines = new THREE.LineSegments(
        new THREE.EdgesGeometry(mesh.geometry),
        new THREE.LineBasicMaterial({color: 0xff3b30})
      );
      lines.scale.set(1.08, 1.06, 1.5);
      mesh.add(lines);
      mesh.userData.dropLines = lines;
    } else if (mesh.userData.dropLines) {
      const edge = mesh.userData.baseEdge || sideMat;
      for (let i = 0; i < 4; i++) mesh.material[i] = edge;
      mesh.remove(mesh.userData.dropLines);
      mesh.userData.dropLines.geometry.dispose();
      mesh.userData.dropLines.material.dispose();
      mesh.userData.dropLines = null;
    }
  }
  function dropMesh(mesh) {
    scene.remove(mesh);
    if (mesh.userData.dropLines) {
      mesh.userData.dropLines.geometry.dispose();
      mesh.userData.dropLines.material.dispose();
    }
    if (mesh.userData.ownMat) mesh.userData.ownMat.dispose();
  }

  function mixSeats(list, seed) {
    const out = list.slice();
    let n = seed || 1;
    for (let i = out.length - 1; i > 0; i--) {
      n = (n * 1103515245 + 12345) >>> 0;
      const j = n % (i + 1);
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }

  function visualRel(state, seat) {
    if (!state.night || seat === state.seat) return (seat - state.seat + 4) % 4;
    const others = [0, 1, 2, 3].filter(index => index !== state.seat);
    const mixed = mixSeats(others, (state.stage || 1) * 17 + (state.round || 1));
    return [3, 2, 1][mixed.indexOf(seat)];
  }

  function rackQuat(out) {
    const aim = out.clone();
    if (aim.lengthSq() < 1e-8) aim.set(0, 0, 1);
    aim.y = 0.46;
    return basisQuat(aim.normalize(), new THREE.Vector3(0, 1, 0));
  }

  function ignite(mesh) {
    const canvas = document.createElement('canvas');
    canvas.width = 192;
    canvas.height = 248;
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.MeshStandardMaterial({
      map: tex, emissive: new THREE.Color(0xff6a1a), emissiveIntensity: 0.9, roughness: 0.55,
      transparent: true, opacity: 1
    });
    mesh.material[4] = mat;
    mesh.material[5] = mat;
    if (mesh.userData.ownMat && mesh.userData.ownMat !== mat) mesh.userData.ownMat.dispose();
    mesh.userData.ownMat = mat;
    mesh.userData.burnCanvas = canvas;
    mesh.userData.burnTex = tex;
    mesh.userData.burnGlyph = mesh.userData.shown || '';
    mesh.userData.burning = performance.now();
    mesh.userData.burnHold = 2400;
    mesh.userData.target = new THREE.Vector3(0, 1.62, 1.55);
    mesh.quaternion.copy(rackQuat(new THREE.Vector3(0, 0, 1)));
    mesh.scale.setScalar(1.7);
    paintBurn(canvas, mesh.userData.burnGlyph, 0);
  }

  function cloneMats(mesh) {
    mesh.userData.fadeMats = mesh.material.map(mat => {
      const clone = mat.clone();
      clone.transparent = true;
      clone.opacity = mat.opacity ?? 1;
      return clone;
    });
    mesh.material = mesh.userData.fadeMats;
  }

  function beginReveal(mesh, ability, holdCamera) {
    if (mesh.userData.reveal) return;
    cloneMats(mesh);
    mesh.userData.flip = performance.now();
    mesh.userData.forMe = !!holdCamera;
    mesh.userData.holdSky = !!holdCamera;
    if (holdCamera) holdLook(4000);
    mesh.userData.ability = ability || '';
    mesh.userData.reveal = true;
    mesh.userData.baseQuat = mesh.quaternion.clone();
    mesh.userData.until = performance.now() + 4200;
    scene.add(mesh);
    fx.push(mesh);
    api.moving = true;
  }

  function cardLay() {
    return flatUp.clone();
  }

  const cardRead = new THREE.Vector3(0, 1.55, 0.18);

  function giftShot() {
    const aspect = camera.aspect || 1;
    const phone = aspect < 0.9;
    return {
      fov: phone ? 58 : 42,
      height: phone ? 5.7 : 6.5,
      y: 1.12,
      z: 0.18,
      gap: phone ? 0.96 : 1.52,
      scale: phone ? 1.02 : 1.46
    };
  }

  function seatPoint(state, seat, inset = 0.7, y = 0.5) {
    const rel = visualRel(state, seat);
    const place = SEATS[rel];
    return new THREE.Vector3(place.x * inset, y, place.z * inset);
  }

  function throwTile(from, to, next) {
    const mesh = makeMesh({});
    mesh.position.copy(from);
    mesh.quaternion.copy(flatUp);
    const hop = 0.52;
    mesh.userData.ball = {
      v: new THREE.Vector3((to.x - from.x) / hop, 3.1, (to.z - from.z) / hop),
      floor: to.y,
      to: to.clone(),
      next: next ? next.clone() : null,
      bounced: false
    };
    mesh.userData.target = to.clone();
    mesh.userData.until = performance.now() + (next ? 1900 : 1200);
    mesh.scale.setScalar(0.7);
    scene.add(mesh);
    fx.push(mesh);
    api.moving = true;
  }

  function playMotion(state, motion) {
    if (!motion || motion.id === api.motionId) return null;
    api.motionId = motion.id;
    if (motion.kind === 'trade') {
      const midA = new THREE.Vector3(-0.24, 0.4, 0.12);
      const midB = new THREE.Vector3(0.24, 0.4, 0.12);
      throwTile(seatPoint(state, motion.from), midA, seatPoint(state, motion.to, 0.68));
      throwTile(seatPoint(state, motion.to), midB, seatPoint(state, motion.from, 0.68));
    } else if (motion.kind === 'recast') {
      throwTile(seatPoint(state, motion.seat, 0.72, 0.62), new THREE.Vector3(-0.26, 0.38, 0.08));
      throwTile(seatPoint(state, motion.seat, 0.66, 0.62), new THREE.Vector3(0.26, 0.38, 0.08));
    }
    return motion;
  }

  function apply(state, local, quiet) {
    const event = api.state && transition(api.state, state);
    if (['ember', 'trade', 'reveal'].includes(event)) effectUntil = performance.now() + 700;
    api.state = state;
    api.local = local;
    const live = ['take', 'compose', 'discard', 'vote'].includes(state.phase);
    api.canDraw = live && state.phase === 'take' && state.seat === state.active && state.remaining > 0;
    api.canClaim = state.phase === 'take' && state.seat === state.active && state.river.length > 0;
    const showSentence = Boolean(state.sentence) && ['vote', 'doubt', 'guess', 'ended', 'finished'].includes(state.phase);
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
    const mineQuat = rackQuat(new THREE.Vector3(0, 0, 1));
    ids.forEach((id, i) => {
      const tile = state.hand.find(item => item.id === id);
      if (!tile || !mineSlots[i]) return;
      const pos = mineSlots[i].clone();
      if (id === local.fresh && i === ids.length - 1) pos.x += .15;
      const leaving = (state.gone || []).includes(tile.g);
      const dropping = Array.isArray(local.pair) && local.pair.includes(id);
      if (id === local.pending) pos.set(0, 0.66, 1.05);
      else if (dropping) pos.y += 0.22;
      else if (leaving) pos.y += 0.2;
      else if (id === local.selected) pos.y += 0.16;
      const face = tile.phantom
        ? (tile.mask ? 'frac:' + tile.mask + ':' + tile.real : 'blank:' + tile.real)
        : tile.g;
      records.push({
        key: 'mine:' + id, glyph: face, shown: tile.g, phantom: !!tile.phantom,
        pos, quat: mineQuat, scale: 1.08, action: 'tile', id, drop: dropping
      });
    });

    for (let seat = 0; seat < 4; seat++) {
      if (seat === state.seat) continue;
      const rel = visualRel(state, seat);
      const n = state.night ? 7 : (state.counts?.[seat] || 0);
      const slots = rackSlots(rel, n);
      const backQuat = rackQuat(SEATS[rel].out);
      for (let i = 0; i < n; i++) {
        records.push({key: `opp:${rel}:${i}`, pos: slots[i], quat: backQuat, scale: 1, action: ''});
      }
    }

    if (state.phase === 'gift' && state.seat === state.active) {
      const order = mixSeats([0, 1, 2], (state.stage || 1) * 13 + (state.round || 1) * 7 + (state.match || 1) * 29);
      const shot = giftShot();
      order.forEach((serverIndex, visual) => {
        records.push({
          key: 'gift:' + serverIndex,
          tarot: true,
          pos: new THREE.Vector3((visual - 1) * shot.gap, shot.y, shot.z),
          quat: cardLay(),
          scale: shot.scale,
          action: 'gift',
          gift: serverIndex
        });
      });
    }

    for (const seat of state.lids || []) {
      const rel = visualRel(state, seat);
      const place = SEATS[rel];
      records.push({
        key: 'lid:' + seat,
        pos: new THREE.Vector3(place.x * 0.6, 0.3, place.z * 0.6),
        quat: flatUp,
        scale: 0.72,
        action: ''
      });
    }

    const revealing = !!(state.ability && !api.flipped && state.phase !== 'gift' && (api.flipId != null || state.seat === state.active));
    const keep = new Set(records.map(record => record.key));
    const lost = (state.burn || []).find(item => item.seat === state.seat && item.lost)?.lost;
    const got = (state.burn || []).find(item => item.seat === state.seat && item.got)?.got;
    const motion = playMotion(state, state.motion);
    for (const [key, mesh] of meshes) {
      if (keep.has(key)) continue;
      if (mesh.userData.burning) continue;
      if (key.startsWith('gift:') && revealing) {
        const index = Number(key.slice(5));
        beginReveal(mesh, index === api.flipId ? state.ability : '', true);
        meshes.delete(key);
        continue;
      }
      if (key.startsWith('lid:') && motion?.kind === 'blind') {
        const seat = Number(key.slice(4));
        const dest = seat === motion.from ? motion.to : seat === motion.to ? motion.from : seat;
        mesh.userData.ball = {
          v: new THREE.Vector3(),
          floor: 0.45,
          to: seatPoint(state, dest, dest === seat ? 0.92 : 0.68, 0.45),
          next: null,
          bounced: false
        };
        const hop = 0.5;
        mesh.userData.ball.v.set(
          (mesh.userData.ball.to.x - mesh.position.x) / hop,
          2.8,
          (mesh.userData.ball.to.z - mesh.position.z) / hop
        );
        mesh.userData.until = performance.now() + 1300;
        meshes.delete(key);
        fx.push(mesh);
        continue;
      }
      if (key.startsWith('mine:') && lost && mesh.userData.shown === lost) {
        ignite(mesh);
        effectUntil = performance.now() + 3400;
        continue;
      }
      dropMesh(mesh);
      meshes.delete(key);
    }
    pickables.length = 0;
    api.claimMesh = null;
    const discarder = prev ? prev.active : state.active;
    for (const record of records) {
      let mesh = meshes.get(record.key);
      if (mesh && record.glyph && mesh.userData.faceKey !== record.glyph && !record.tarot) {
        mesh.material[4] = faceMaterial(record.glyph);
        mesh.userData.faceKey = record.glyph;
        mesh.userData.shown = record.shown || '';
      }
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
          spawn = state.night ? new THREE.Vector3(0, 0.8, 0.3) : new THREE.Vector3(seat.x, 0.7, seat.z);
        } else if (!quiet && record.tarot) {
          spawn = new THREE.Vector3(record.pos.x, record.pos.y + 0.85, record.pos.z);
          silent = true;
        } else if (!quiet && record.key.startsWith('lid:')) {
          const seat = Number(record.key.slice(4));
          const place = SEATS[visualRel(state, seat)];
          spawn = new THREE.Vector3(place.x, 0.72, place.z);
        } else if (!quiet && record.key.startsWith('sent:')) {
          spawn = new THREE.Vector3(record.pos.x, 1.15, record.pos.z);
          silent = true;
        }
        mesh.position.copy(spawn || record.pos);
        mesh.userData.flying = Boolean(spawn) && !silent;
        mesh.userData.silent = silent;
        if (born && record.key.startsWith('mine:') && lost && got && record.shown === got) {
          mesh.userData.arriveAt = performance.now() + 3500;
          mesh.userData.flying = false;
          mesh.position.set(0, 0.5, 1.48);
        }
      }
      mesh.userData.target.copy(record.pos);
      mesh.userData.action = record.action;
      mesh.userData.tileId = record.id ?? null;
      mesh.userData.gift = record.gift ?? null;
      mesh.userData.shown = record.shown || mesh.userData.shown || '';
      mesh.userData.claim = Boolean(record.claim);
      mesh.userData.lock = false;
      mesh.userData.phantom = !!record.phantom;
      const zooming = api.zoomId != null && record.key === 'mine:' + api.zoomId;
      const normal = record.scale || 1;
      if (zooming) {
        const phone = viewKind() === 'phone';
        mesh.userData.target.set(0, phone ? 1.55 : 1.38, phone ? 2.2 : 1.68);
        mesh.quaternion.copy(rackQuat(new THREE.Vector3(0, 0, 1)));
        mesh.userData.popScale = phone ? 2.35 : 2.2;
        mesh.renderOrder = 8;
      } else {
        mesh.quaternion.copy(record.quat);
        if (mesh.renderOrder === 8) mesh.renderOrder = 0;
        if (mesh.userData.popScale) mesh.userData.popScale = normal;
        else mesh.scale.setScalar(normal);
      }
      if (record.key.startsWith('mine:')) markDrop(mesh, !!record.drop);
      if (born && record.tarot) {
        mesh.userData.popScale = record.scale || 1;
        mesh.scale.setScalar((record.scale || 1) * 0.42);
      }
      if (born && record.key.startsWith('lid:')) {
        const from = mesh.position.clone();
        const hop = 0.48;
        mesh.userData.ball = {
          v: new THREE.Vector3((record.pos.x - from.x) / hop, 2.4, (record.pos.z - from.z) / hop),
          floor: record.pos.y,
          to: record.pos.clone(),
          next: null,
          bounced: false
        };
      }
      if (record.action) pickables.push(mesh);
      if (record.claim) api.claimMesh = mesh;
      if (born && record.key.startsWith('wall:')) mesh.userData.flying = false;
    }

    const labelKey = state.people.map((person, seat) => {
      const rel = (seat - state.seat + 4) % 4;
      const text = person ? person.name + (seat === state.seat ? '（我）' : '') : '空位';
      return rel + text + (person?.role || '') + (state.night ? 'n' : '') + (live && seat === state.active ? '1' : '0') + viewKind() + (state.stage || 0);
    }).join('|');
    if (labelKey !== api.labelKey) {
      clearLabels();
      for (let seat = 0; seat < 4; seat++) {
        if (seat === state.seat) continue;
        const rel = visualRel(state, seat);
        const person = state.people[seat];
        const text = person ? person.name : '空位';
        addLabel(text, rel, live && seat === state.active, seat);
        if (person) addAvatar(person, seat, rel);
      }
      api.labelKey = labelKey;
    }
    const trading = state.phase === 'aim' && state.ability === 'trade' && state.seat === state.active;
    if (trading || !['lobby', 'ended', 'finished'].includes(state.phase)) {
      for (const sprite of labels) if (sprite.userData.action === 'seat') pickables.push(sprite);
    }
    if (revealing) api.flipped = true;
    if (state.ability && state.ability !== api.powerShown && !api.flipped) {
      api.powerShown = state.ability;
      const token = makeMesh({tarot: true});
      const actor = state.active >= 0 ? state.active : state.seat;
      const place = SEATS[(actor - state.seat + 4) % 4];
      const stand = rackQuat(place.out.clone().negate());
      token.position.set(place.x * 0.62, 0.72, place.z * 0.62);
      token.quaternion.copy(stand);
      token.scale.setScalar(0.42);
      beginReveal(token, state.ability, false);
      token.userData.forMe = false;
      token.userData.holdSky = false;
    }
    if (!state.ability) api.powerShown = '';
    if (state.phase === 'gift') api.flipped = false;
    if (state.verdict) showStamp(state.verdict);
    else api.stampKey = '';
    setMood(state.island || 'plain');
    if (api.zoomId != null && !keep.has('mine:' + api.zoomId)) api.zoomId = null;
    syncMarks(state, local?.marks);
    syncBubbles(state, local?.lines);
    frameCamera();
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
    frameCamera();
    if (api.latest && !api.dragging) apply(api.latest.state, api.latest.local, true);
  }

  function viewKind() {
    return (camera.aspect || 1) < 0.9 ? 'phone' : 'desktop';
  }

  function holdLook(ms) {
    const until = performance.now() + ms;
    if (!api.lookUntil || until > api.lookUntil) api.lookUntil = until;
  }

  function giftFraming() {
    if (api.lookUntil && performance.now() < api.lookUntil) return true;
    if (api.state?.phase === 'gift' && api.state.seat === api.state.active) return true;
    return fx.some(mesh => mesh.userData.holdSky);
  }

  const skyPivot = new THREE.Vector3(0, 0, -5.15);
  const skylineBox = {
    plain: {top: 1.95, half: 5.6, far: -6.5},
    volcano: {top: 1.35, half: 5.55, far: -7.0},
    lie: {top: 3.35, half: 4.7, far: -7.1},
    night: {top: 4.6, half: 6.8, far: -8.1},
    swap: {top: 2.65, half: 4.3, far: -5.65}
  };

  function skyPoint(x, y, z, s) {
    return new THREE.Vector3(
      skyPivot.x + (x - skyPivot.x) * s,
      skyPivot.y + (y - skyPivot.y) * s,
      skyPivot.z + (z - skyPivot.z) * s
    );
  }

  function fitSky() {
    const sky = environment?.sky;
    const phoneLayout = viewKind() === 'phone';
    if (!sky) {
      placeBackdrop();
      return;
    }
    const spec = skylineBox[api.builtIsland] || skylineBox.plain;
    const targetY = phoneLayout ? 0.8 : 0.86;
    const limitX = phoneLayout ? 0.88 : 0.9;
    let lo = 0.42;
    let hi = 1.08;
    for (let i = 0; i < 14; i++) {
      const s = (lo + hi) / 2;
      const top = skyPoint(0, spec.top, spec.far, s);
      const wing = skyPoint(spec.half, Math.max(0.4, spec.top * 0.4), spec.far, s);
      const ndcTop = top.clone().project(camera);
      const ndcWing = wing.clone().project(camera);
      if (ndcTop.y > targetY || Math.abs(ndcWing.x) > limitX) hi = s;
      else lo = s;
    }
    const s = lo;
    sky.scale.setScalar(s);
    sky.position.copy(skyPivot).multiplyScalar(1 - s);
    placeBackdrop();
  }

  function placeBackdrop() {
    if (!api.mood) return;
    const key = api.mood;
    const tex = backdropTex.get(key);
    backdrop.visible = false;
    if (!tex?.image?.width) {
      scene.background = new THREE.Color(moods[key].sky);
      return;
    }
    const imageAspect = tex.image.width / tex.image.height;
    const viewAspect = camera.aspect || 1;
    if (viewKind() === 'phone' && imageAspect > 0) {
      if (imageAspect > viewAspect) {
        const span = viewAspect / imageAspect;
        tex.repeat.set(span, 1);
        tex.offset.set((1 - span) / 2, 0);
      } else {
        const span = imageAspect / viewAspect;
        tex.repeat.set(1, span);
        tex.offset.set(0, (1 - span) / 2);
      }
    } else {
      tex.repeat.set(1, 1);
      tex.offset.set(0, 0);
    }
    scene.background = tex;
  }

  function playEye() {
    const aspect = camera.aspect || 1;
    if (aspect < 0.9) {
      const t = Math.min(1, Math.max(0, (aspect - 0.45) / 0.4));
      return new THREE.Vector3(0, 5.35 - t * 0.55, 8.15 - t * 0.7);
    }
    const t = Math.min(1, Math.max(0, (aspect - 0.9) / 0.95));
    return new THREE.Vector3(0, 5.45 - t * 0.7, 8.15 + t * 0.85);
  }

  function frameCamera() {
    const aspect = camera.aspect || 1;
    const gift = giftFraming();
    camera.up.set(0, 1, 0);
    if (aspect < 0.9) {
      const t = Math.min(1, Math.max(0, (aspect - 0.45) / 0.4));
      camera.fov = 72 - t * 8;
      camera.position.set(0, 5.35 - t * 0.55, 8.15 - t * 0.7);
      camera.lookAt(0, 0.5, 0.75);
    } else {
      const t = Math.min(1, Math.max(0, (aspect - 0.9) / 0.95));
      camera.fov = 48 - t * 12;
      camera.position.set(0, 5.45 - t * 0.7, 8.15 + t * 0.85);
      camera.lookAt(0, 0.4 + t * 0.15, -0.35 + t * 0.2);
    }
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    fitSky();
    if (gift) {
      const shot = giftShot();
      camera.up.set(0, 0, -1);
      camera.fov = shot.fov;
      camera.position.set(0, shot.height, shot.z);
      camera.lookAt(0, shot.y, shot.z);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
    } else if (api.zoomId != null) {
      const phone = aspect < 0.9;
      const y = phone ? 1.55 : 1.38;
      const z = phone ? 2.2 : 1.68;
      camera.up.set(0, 1, 0);
      camera.fov = phone ? 34 : 26;
      camera.position.set(0, phone ? 2.65 : 2.28, phone ? 5.05 : 4.55);
      camera.lookAt(0, y, z);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
    }
    api.dirty = true;
  }

  function zoomTile(id) {
    clearTimeout(api.phantomTap);
    if (api.zoomId === id) return;
    api.zoomId = id;
    hooks.onZoom?.(id);
    if (api.latest) apply(api.latest.state, api.latest.local, true);
    else {
      frameCamera();
      api.moving = true;
      api.dirty = true;
    }
  }

  function endZoom() {
    if (api.zoomId == null) return;
    api.zoomId = null;
    hooks.onZoomOut?.();
    if (api.latest) apply(api.latest.state, api.latest.local, true);
    else frameCamera();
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
    if (api.zoomId != null) {
      api.tapPointer = event.pointerId;
      api.downHit = hit;
      return;
    }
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

  function pickTile(id) {
    const now = performance.now();
    const gap = now - (api.lastTap || 0);
    const same = api.lastTapId === id;
    const phantom = !!meshes.get('mine:' + id)?.userData.phantom;
    api.lastTap = now;
    api.lastTapId = id;
    if (phantom && same && gap < 420) {
      zoomTile(id);
      return;
    }
    if (!phantom && same && gap < 420) return;
    if (phantom) {
      if (api.zoomId === id) return;
      clearTimeout(api.phantomTap);
      api.phantomTap = setTimeout(() => {
        if (api.zoomId != null) return;
        hooks.onSelect(id);
      }, 280);
      return;
    }
    if (api.zoomId != null) endZoom();
    hooks.onSelect(id);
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
      if (moved < 14) pickTile(id);
      else if (near) hooks.onDiscard(id);
      else if (order) hooks.onArrange(order);
      else pickTile(id);
      return;
    }
    if (event.pointerId !== api.tapPointer) return;
    api.tapPointer = null;
    const hit = api.downHit;
    api.downHit = null;
    if (api.zoomId != null) {
      const onTile = hit?.userData?.tileId === api.zoomId && moved < 18;
      if (!onTile) endZoom();
      return;
    }
    if (!hit || moved > 18) return;
    if (hit.userData.action === 'tile') pickTile(hit.userData.tileId);
    else if (hit.userData.action === 'draw') hooks.onDraw();
    else if (hit.userData.action === 'claim') hooks.onClaim();
    else if (hit.userData.action === 'gift') hooks.onGift?.(hit.userData.gift);
    else if (hit.userData.action === 'seat') hooks.onSeat?.(hit.userData.seat);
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
  function stepBall(mesh, dt) {
    const ball = mesh.userData.ball;
    if (!ball) return false;
    ball.v.y += -12 * dt;
    mesh.position.addScaledVector(ball.v, dt);
    if (mesh.position.y <= ball.floor && ball.v.y < 0) {
      mesh.position.y = ball.floor;
      if (!ball.bounced) {
        ball.v.y *= -0.32;
        ball.v.x *= 0.35;
        ball.v.z *= 0.35;
        ball.bounced = true;
      } else if (ball.next) {
        const nxt = ball.next;
        ball.next = null;
        ball.to = nxt;
        ball.floor = nxt.y;
        ball.bounced = false;
        mesh.userData.target?.copy?.(nxt);
        const hop = 0.48;
        ball.v.set((nxt.x - mesh.position.x) / hop, 2.7, (nxt.z - mesh.position.z) / hop);
      } else {
        mesh.position.copy(ball.to);
        mesh.userData.target?.copy?.(ball.to);
        mesh.userData.ball = null;
      }
    }
    return true;
  }
  const glasses = new Map();
  const markSprites = new Map();
  function emojiSprite(glyph) {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const pen = canvas.getContext('2d');
    pen.font = '160px "Apple Color Emoji","Segoe UI Emoji",sans-serif';
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    pen.fillText(glyph, 128, 140);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({map: tex, transparent: true, depthTest: false, toneMapped: false}));
    return sprite;
  }
  function syncMarks(state, marks) {
    const list = marks || [];
    const keep = new Set(list.map(item => item.seat));
    for (const [seat, sprite] of markSprites) {
      if (keep.has(seat)) continue;
      scene.remove(sprite);
      sprite.material.map?.dispose();
      sprite.material.dispose();
      markSprites.delete(seat);
    }
    for (const item of list) {
      let sprite = markSprites.get(item.seat);
      if (!sprite || sprite.userData.glyph !== item.glyph) {
        if (sprite) {
          scene.remove(sprite);
          sprite.material.map?.dispose();
          sprite.material.dispose();
        }
        sprite = emojiSprite(item.glyph);
        sprite.userData.glyph = item.glyph;
        scene.add(sprite);
        markSprites.set(item.seat, sprite);
      }
      const rel = visualRel(state, item.seat);
      if (rel === 0) {
        const phone = viewKind() === 'phone';
        sprite.position.set(phone ? -1.72 : -2.35, phone ? 1.15 : 1.05, phone ? 2.95 : 3.25);
      } else {
        const place = SEATS[rel];
        const spot = namePlace(rel);
        sprite.position.set(
          place.x + place.out.x * spot.outward,
          spot.yAvatar + spot.avatar[1] * 0.78,
          place.z + place.out.z * spot.outward
        );
      }
      const size = rel === 0 ? 0.52 : 0.36;
      sprite.scale.set(size, size, 1);
    }
  }
  function hourTone() {
    const tones = {
      plain: ['#f4e7c4', '#c8922a'],
      volcano: ['#ffd0a8', '#ff5a1f'],
      lie: ['#f0e4ff', '#9a6bff'],
      night: ['#d5def5', '#7f93d4'],
      swap: ['#fff3cc', '#e2b15a']
    };
    return tones[api.state?.island] || tones.plain;
  }
  function drawHourglass(canvas, ratio, hot, seconds) {
    const ctx = canvas.getContext('2d');
    const [rim, sand] = hourTone();
    ctx.clearRect(0, 0, 128, 168);
    ctx.beginPath();
    ctx.moveTo(18, 16);
    ctx.lineTo(110, 16);
    ctx.lineTo(72, 82);
    ctx.lineTo(110, 152);
    ctx.lineTo(18, 152);
    ctx.lineTo(56, 82);
    ctx.closePath();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = sand;
    const top = Math.max(0, ratio) * 62;
    if (top > 1) ctx.fillRect(16, 80 - top, 96, top);
    const bottom = Math.max(0, 1 - ratio) * 66;
    if (bottom > 1) ctx.fillRect(16, 152 - bottom, 96, bottom);
    ctx.restore();
    ctx.strokeStyle = hot ? '#e07a5f' : rim;
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.fillStyle = hot ? '#e07a5f' : rim;
    ctx.fillRect(14, 10, 100, 7);
    ctx.fillRect(14, 151, 100, 7);
    if (ratio > 0.03 && ratio < 0.98) {
      ctx.fillStyle = sand;
      ctx.fillRect(60, 76, 8, 12);
      const drip = (performance.now() / 90) % 14;
      ctx.beginPath();
      ctx.arc(64, 90 + drip, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
    const label = String(Math.max(0, seconds));
    ctx.font = 'bold 36px "PingFang SC","Microsoft YaHei",sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(16,12,10,0.78)';
    ctx.beginPath();
    ctx.roundRect(38, 96, 52, 34, 8);
    ctx.fill();
    ctx.fillStyle = '#fff6df';
    ctx.fillText(label, 64, 113);
  }
  function glassPoint(rel) {
    if (rel === 0) {
      const phone = viewKind() === 'phone';
      return new THREE.Vector3(phone ? 1.72 : 2.35, phone ? 0.92 : 0.78, phone ? 2.95 : 3.25);
    }
    const place = SEATS[rel];
    const spot = namePlace(rel);
    const tangent = new THREE.Vector3(place.out.z, 0, -place.out.x);
    return new THREE.Vector3(
      place.x + place.out.x * spot.outward + tangent.x * 0.48,
      spot.yAvatar,
      place.z + place.out.z * spot.outward + tangent.z * 0.48
    );
  }
  function syncGlasses(now) {
    const state = api.state;
    const playing = state && !['lobby', 'ended', 'finished'].includes(state.phase);
    const left = state?.until ? Math.max(0, state.until - Date.now()) : 0;
    const seats = playing && left > 0 ? (state.waiting || []) : [];
    const ratio = state?.until && state.limit ? Math.min(1, left / (state.limit * 1000)) : 0;
    const seconds = Math.max(0, Math.ceil(left / 1000));
    const keep = new Set(seats);
    for (const [seat, item] of glasses) item.sprite.visible = keep.has(seat);
    if (!seats.length) return false;
    let moving = false;
    const hot = ratio < 0.25;
    for (const seat of seats) {
      moving = true;
      const frameKey = (hot ? 'h' : 'c') + seconds + ':' + Math.floor(now / 90) % 6 + (state.island || '');
      let item = glasses.get(seat);
      if (!item) {
        const canvas = document.createElement('canvas');
        canvas.width = 128;
        canvas.height = 168;
        const tex = new THREE.CanvasTexture(canvas);
        tex.colorSpace = THREE.SRGBColorSpace;
        const sprite = new THREE.Sprite(new THREE.SpriteMaterial({map: tex, transparent: true, depthTest: false, toneMapped: false}));
        scene.add(sprite);
        item = {canvas, tex, sprite, key: ''};
        glasses.set(seat, item);
      }
      item.sprite.visible = true;
      const rel = visualRel(state, seat);
      item.sprite.position.copy(glassPoint(rel));
      const size = (rel === 0 ? 0.78 : 0.5) * (hot ? 1 + Math.sin(now / 140) * 0.05 : 1);
      item.sprite.scale.set(size * 0.72, size, 1);
      if (item.key !== frameKey) {
        drawHourglass(item.canvas, ratio, hot, seconds);
        item.tex.needsUpdate = true;
        item.key = frameKey;
        moving = true;
      }
    }
    return moving;
  }

  const bubbles = new Map();
  function bubbleSprite(text) {
    const canvas = document.createElement('canvas');
    const width = Math.max(280, text.length * 58);
    canvas.width = width;
    canvas.height = 150;
    const pen = canvas.getContext('2d');
    pen.fillStyle = 'rgba(255,246,223,0.96)';
    pen.beginPath();
    pen.roundRect(8, 6, width - 16, 96, 28);
    pen.fill();
    pen.beginPath();
    pen.moveTo(width / 2 - 16, 102);
    pen.lineTo(width / 2 + 16, 102);
    pen.lineTo(width / 2, 138);
    pen.closePath();
    pen.fill();
    pen.fillStyle = '#1b141b';
    pen.font = 'bold 46px "PingFang SC","Microsoft YaHei",sans-serif';
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    pen.fillText(text, width / 2, 54);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({map: tex, transparent: true, depthTest: false, toneMapped: false}));
    sprite.userData.aspect = width / 150;
    return sprite;
  }
  function syncBubbles(state, lines) {
    const list = state && !['lobby', 'ended', 'finished'].includes(state.phase) ? (lines || []) : [];
    const keep = new Set(list.map(item => item.id));
    for (const [id, sprite] of bubbles) {
      if (keep.has(id)) continue;
      scene.remove(sprite);
      sprite.material.map?.dispose();
      sprite.material.dispose();
      bubbles.delete(id);
    }
    const stack = new Map();
    for (const item of list) {
      const n = stack.get(item.from) || 0;
      stack.set(item.from, n + 1);
      let sprite = bubbles.get(item.id);
      if (!sprite) {
        sprite = bubbleSprite(item.text || '');
        scene.add(sprite);
        bubbles.set(item.id, sprite);
      }
      const rel = visualRel(state, item.from);
      const lift = n * 0.46;
      if (rel === 0) {
        const phone = viewKind() === 'phone';
        sprite.position.set(phone ? -0.2 : -0.35, (phone ? 1.85 : 1.72) + lift, phone ? 2.7 : 2.85);
      } else {
        const place = SEATS[rel];
        const spot = namePlace(rel);
        sprite.position.set(
          place.x + place.out.x * spot.outward,
          spot.yAvatar + spot.avatar[1] * 0.85 + 0.42 + lift,
          place.z + place.out.z * spot.outward
        );
      }
      const height = rel === 0 ? 0.42 : 0.34;
      sprite.scale.set(height * sprite.userData.aspect, height, 1);
    }
  }

  function frame(now) {
    api.loop = requestAnimationFrame(frame);
    now = now || performance.now();
    const dt = Math.min(0.05, (now - lastFrame) / 1000);
    lastFrame = now;
    for (const [key, mesh] of [...meshes]) {
      if (!mesh.userData.burning) continue;
      api.moving = true;
      const age = now - mesh.userData.burning;
      const hold = mesh.userData.burnHold || 2400;
      if (mesh.userData.target && age < hold) mesh.position.lerp(mesh.userData.target, 0.12);
      if (mesh.userData.burnCanvas) paintBurn(mesh.userData.burnCanvas, mesh.userData.burnGlyph, Math.min(1, age / (hold * 0.88)));
      if (mesh.userData.burnTex) mesh.userData.burnTex.needsUpdate = true;
      if (age >= hold) {
        const u = Math.min(1, (age - hold) / 980);
        mesh.position.y += 2.7 * dt;
        mesh.position.z -= 0.42 * dt;
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const mat of mats) {
          mat.transparent = true;
          mat.opacity = 1 - u;
        }
        if (u >= 1) {
          dropMesh(mesh);
          meshes.delete(key);
        }
      }
    }
    if (api.lookUntil && now >= api.lookUntil) {
      api.lookUntil = 0;
      frameCamera();
    }
    for (let i = fx.length - 1; i >= 0; i--) {
      api.moving = true;
        const gone = fx[i];
        if (now > gone.userData.until) {
        scene.remove(gone);
        gone.userData.fadeMats?.forEach(mat => mat.dispose());
        gone.userData.ownMat?.dispose();
        fx.splice(i, 1);
        if (gone.userData.forMe) frameCamera();
      }
    }
    if (api.moving || api.dragging || fx.length) {
      const glide = reduceMotion.matches ? 1 : 1 - Math.exp(-14 * dt);
      let still = false;
      for (const mesh of meshes.values()) {
        if (mesh.userData.lock || mesh.userData.burning || (mesh.userData.arriveAt && now < mesh.userData.arriveAt) || stepBall(mesh, dt)) {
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
      const glideFx = reduceMotion.matches ? 1 : 1 - Math.exp(-8 * dt);
      for (const mesh of fx) {
        if (mesh.userData.ring) {
          const pulse = 1 + Math.sin(now / 140) * 0.12;
          mesh.scale.setScalar(pulse);
          mesh.lookAt(camera.position);
          still = true;
        }
        if (stepBall(mesh, dt)) still = true;
        if (mesh.userData.reveal && mesh.userData.baseQuat) {
          const age = now - mesh.userData.flip;
          const spin = Math.min(1, age / 680);
          const ease = spin * spin * (3 - 2 * spin);
          mesh.quaternion.copy(mesh.userData.baseQuat).multiply(
            new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), ease * Math.PI)
          );
          if (mesh.userData.ability && spin > 0.45) {
            if (!mesh.userData.read) {
              mesh.userData.target = cardRead.clone();
              mesh.userData.read = true;
            }
            mesh.scale.setScalar(1.46 + Math.min(1, (age - 320) / 360) * 1.15);
          }
          if (spin > 0.5 && mesh.userData.ability && !mesh.userData.shownFace) {
            const face = tarotFaceMaterial(mesh.userData.ability, true).clone();
            face.transparent = true;
            face.opacity = mesh.material[5].opacity;
            mesh.userData.fadeMats[5]?.dispose();
            mesh.material[5] = face;
            mesh.userData.fadeMats[5] = face;
            mesh.userData.shownFace = true;
          }
          if (age > 3000) {
            const fade = Math.min(1, (age - 3000) / 800);
            for (const mat of mesh.material) mat.opacity = 1 - fade;
            if (fade >= 1 && mesh.userData.holdSky) {
              mesh.userData.holdSky = false;
              frameCamera();
            }
          }
          still = true;
        }
        if (!mesh.userData.ball && mesh.userData.target && mesh.position.distanceToSquared(mesh.userData.target) > 0.00004) {
          mesh.position.lerp(mesh.userData.target, glideFx);
          still = true;
        }
      }
      for (const mesh of meshes.values()) {
        if (!mesh.userData.popScale) continue;
        const next = mesh.scale.x + (mesh.userData.popScale - mesh.scale.x) * glide;
        mesh.scale.setScalar(next);
        still = true;
        if (Math.abs(next - mesh.userData.popScale) < 0.03) mesh.userData.popScale = 0;
      }
      api.moving = still;
    }
    if (document.hidden || renderer.getContext().isContextLost()) return;
    const ambient = environment && !reduceMotion.matches && environment.update(now / 1000, Math.max(0, (effectUntil - now) / 700));
    const sand = syncGlasses(now);
    if (!sand && !ambient && !api.moving && !api.dragging && !fx.length && !api.canDraw && !api.canClaim && !api.dirty) return;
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

  const moods = {
    plain: {floor: 0x0e2a24, felt: 0x1e6b56, cushion: 0x1e5844, sun: 0xffe4bd, ring: 0x8cdec8, sky: 0x10251f, cover: ['#3d8f78', '#0e3d34', '#d7c48a'], exposure: 1.05, sunI: 1.65},
    volcano: {floor: 0x140806, felt: 0xd4652e, cushion: 0x8a3a28, sun: 0xffb15a, ring: 0xff6a2a, sky: 0x1a0c0a, cover: ['#c45a32', '#3a120c', '#ffd0a8'], exposure: 1.12, sunI: 1.8},
    lie: {floor: 0x100818, felt: 0x7a5a96, cushion: 0x4a3860, sun: 0xddbaff, ring: 0xc9a6ff, sky: 0x140e1c, cover: ['#6a4d88', '#241430', '#e4d2ff'], exposure: 1.02, sunI: 1.35},
    night: {floor: 0x060810, felt: 0x2a3348, cushion: 0x242c44, sun: 0x9eb0e8, ring: 0x6a7ab0, sky: 0x070b14, cover: ['#2a3358', '#0c1020', '#c5d0ea'], exposure: 0.7, sunI: 0.45},
    swap: {floor: 0x1a140c, felt: 0xe2b15a, cushion: 0x6a4a28, sun: 0xffdc92, ring: 0xffc76c, sky: 0x16120c, cover: ['#e2b15a', '#6a4a18', '#fff1c2'], exposure: 1.08, sunI: 1.55}
  };
  let stampSprite = null;
  function showStamp(verdict) {
    const key = String(verdict.stage) + verdict.mark;
    if (api.stampKey === key) return;
    api.stampKey = key;
    if (stampSprite) {
      scene.remove(stampSprite);
      stampSprite.material.map?.dispose();
      stampSprite.material.dispose();
    }
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const pen = canvas.getContext('2d');
    pen.clearRect(0, 0, 256, 256);
    pen.fillStyle = verdict.mark === 'cross' ? '#7a3cff' : '#3dcaa0';
    pen.font = 'bold 150px sans-serif';
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    pen.fillText(verdict.mark === 'cross' ? '✕' : '✓', 128, 108);
    pen.font = 'bold 28px "PingFang SC","Microsoft YaHei",sans-serif';
    pen.fillStyle = '#fff6df';
    pen.fillText(verdict.name || '', 128, 214);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    stampSprite = new THREE.Sprite(new THREE.SpriteMaterial({map: tex, transparent: true, depthTest: false}));
    const seat = Number.isInteger(verdict.seat) ? verdict.seat : api.state?.active;
    const rel = api.state && Number.isInteger(seat) ? visualRel(api.state, seat) : 2;
    const spot = namePlace(rel);
    const place = SEATS[rel];
    stampSprite.position.set(
      place.x + place.out.x * spot.outward,
      spot.yAvatar,
      place.z + place.out.z * spot.outward
    );
    stampSprite.scale.set(1.15, 1.15, 1);
    scene.add(stampSprite);
    if (api.state?.island === 'night') {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.42, 0.04, 8, 32),
        new THREE.MeshBasicMaterial({color: verdict.mark === 'cross' ? 0xc9a6ff : 0x7ddec4, transparent: true, opacity: 0.95})
      );
      ring.position.copy(stampSprite.position);
      ring.lookAt(camera.position);
      ring.userData.ring = true;
      ring.userData.until = performance.now() + 2200;
      scene.add(ring);
      fx.push(ring);
    }
    api.dirty = true;
    setTimeout(() => {
      if (!stampSprite) return;
      scene.remove(stampSprite);
      stampSprite.material.map?.dispose();
      stampSprite.material.dispose();
      stampSprite = null;
      api.dirty = true;
    }, 1600);
  }
  function burst(pairs) {
    for (const pair of pairs || []) {
      for (let n = 0; n < 6; n++) {
        const mesh = makeMesh({glyph: pair.fake});
        const angle = (Math.PI * 2 * n) / 6;
        mesh.position.set(Math.cos(angle) * 0.25, 0.8, Math.sin(angle) * 0.25);
        mesh.quaternion.copy(flatUp);
        mesh.userData.target = new THREE.Vector3(Math.cos(angle) * 2.1, 0.4, Math.sin(angle) * 1.3);
        mesh.userData.until = performance.now() + 800;
        mesh.scale.setScalar(0.72);
        scene.add(mesh);
        fx.push(mesh);
      }
      const real = makeMesh({glyph: pair.real});
      real.position.set(0, 1.25, 0.15);
      real.quaternion.copy(flatUp);
      real.userData.target = new THREE.Vector3(0, 0.55, 0.15);
      real.userData.until = performance.now() + 1100;
      scene.add(real);
      fx.push(real);
    }
    api.moving = true;
    api.dirty = true;
  }
  const neutralFelt = surfaceTexture('linen', maxAniso);
  const cloth = {plain: 0x247c77, volcano: 0x714844, lie: 0x64567e, night: 0x334561, swap: 0x376952};
  function setMood(island) {
    const key = moods[island] ? island : 'plain';
    const mood = moods[key];
    if (api.builtIsland !== key) {
      environment?.dispose();
      environment = buildIsland(key);
      if (environment) scene.add(environment.group);
      api.builtIsland = key;
      effectUntil = 0;
    }
    scene.background = new THREE.Color(mood.sky);
    backdrop.visible = false;
    renderer.setClearColor(mood.sky, 1);
    floor.visible = false;
    renderer.toneMappingExposure = mood.exposure;
    floor.material.color.setHex(mood.floor);
    felt.material.map = neutralFelt;
    felt.material.color.setHex(cloth[key] || mood.felt);
    cushions.forEach(cushion => cushion.material.color.setHex(mood.cushion));
    sun.color.setHex(mood.sun);
    sun.intensity = mood.sunI;
    ring.material.color.setHex(mood.ring);
    piping.material.color.setHex(mood.ring);
    if (!coverTex.has(key)) coverTex.set(key, backTexture(maxAniso, mood.cover));
    const cover = coverTex.get(key);
    backMat.map = cover;
    wallMat.map = cover;
    backMat.needsUpdate = true;
    wallMat.needsUpdate = true;
    api.mood = key;
    if (backdropTex.has(key)) placeBackdrop();
    else if (api.loadingBackdrop !== key) {
      api.loadingBackdrop = key;
      backdropLoader.load('/scenes/' + key + '.jpg', tex => {
        tex.colorSpace = THREE.SRGBColorSpace;
        backdropTex.set(key, tex);
        if (api.mood === key) placeBackdrop();
      });
    }
    api.dirty = true;
  }
  return {
    setMood,
    burst,
    armFlip(n) { api.flipId = n; holdLook(4600); frameCamera(); },
    zoomed() { return api.zoomId != null; },
    clearZoom: endZoom,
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
    const base = wood ? [89,54,39] : kind === 'linen' ? [220,216,206] : [214,208,196];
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

function paintBurn(canvas, glyph, progress) {
  const c = canvas.getContext('2d');
  const w = canvas.width, h = canvas.height;
  c.clearRect(0, 0, w, h);
  const wash = c.createLinearGradient(0, 0, w, h);
  wash.addColorStop(0, '#fffaf0');
  wash.addColorStop(1, '#dbc9a9');
  c.fillStyle = wash;
  c.fillRect(0, 0, w, h);
  c.fillStyle = '#284239';
  c.font = 'bold 112px "Songti SC","Noto Serif CJK SC","Microsoft YaHei",serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.globalAlpha = Math.max(0, 1 - progress * 1.4);
  c.fillText(glyph || '', w / 2, h / 2, w - 28);
  c.globalAlpha = 1;
  const fireTop = h * (1 - Math.min(1, progress * 1.12));
  const fire = c.createLinearGradient(0, fireTop, 0, h);
  fire.addColorStop(0, 'rgba(255,236,170,0.2)');
  fire.addColorStop(0.14, 'rgba(255,176,48,0.94)');
  fire.addColorStop(0.48, 'rgba(232,72,16,0.97)');
  fire.addColorStop(1, 'rgba(110,16,4,0.99)');
  c.fillStyle = fire;
  c.fillRect(0, fireTop, w, h - fireTop);
  if (progress > 0.78) {
    c.fillStyle = `rgba(255,110,22,${Math.min(1, (progress - 0.78) / 0.22)})`;
    c.fillRect(0, 0, w, h);
  }
  const tongues = Math.min(1, progress * 1.25);
  for (let i = 0; i < 6; i++) {
    const x = (w * (i + 0.5)) / 6;
    const tongue = h * (0.16 + (i % 3) * 0.07) * tongues;
    c.fillStyle = i % 2 ? 'rgba(255,220,140,0.9)' : 'rgba(255,84,18,0.82)';
    c.beginPath();
    c.moveTo(x - 16, h);
    c.quadraticCurveTo(x + (i - 2.5) * 4, h - tongue, x + 16, h);
    c.fill();
  }
}

function tarotCoverTexture(anisotropy) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 768;
  const c = canvas.getContext('2d');
  c.fillStyle = '#10211c';
  c.fillRect(0, 0, 512, 768);
  c.strokeStyle = '#e6c27a';
  c.lineWidth = 6;
  c.strokeRect(28, 28, 456, 712);
  c.strokeRect(52, 52, 408, 664);
  c.beginPath();
  c.moveTo(256, 110);
  c.lineTo(400, 384);
  c.lineTo(256, 658);
  c.lineTo(112, 384);
  c.closePath();
  c.stroke();
  c.beginPath();
  c.arc(256, 384, 72, 0, Math.PI * 2);
  c.stroke();
  c.beginPath();
  c.arc(256, 384, 28, 0, Math.PI * 2);
  c.stroke();
  for (let n = 0; n < 8; n++) {
    const a = (Math.PI * 2 * n) / 8;
    c.beginPath();
    c.moveTo(256 + Math.cos(a) * 96, 384 + Math.sin(a) * 96);
    c.lineTo(256 + Math.cos(a) * 156, 384 + Math.sin(a) * 156);
    c.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

function tarotFaceTexture(ability, anisotropy) {
  const spec = {
    trade: {title: '对调', mark: '双环', line: '各换一张'},
    recast: {title: '重铸', mark: '熔炉', line: '换两张'},
    blind: {title: '盲换', mark: '月眼', line: '盖一张'}
  }[ability] || {title: '能力', mark: '印', line: ''};
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 768;
  const c = canvas.getContext('2d');
  c.fillStyle = '#12151c';
  c.fillRect(0, 0, 512, 768);
  const rim = c.createLinearGradient(0, 0, 512, 768);
  rim.addColorStop(0, '#d7c48a');
  rim.addColorStop(0.5, '#9a7cff');
  rim.addColorStop(1, '#7fd6c3');
  c.strokeStyle = rim;
  c.lineWidth = 14;
  c.strokeRect(22, 22, 468, 724);
  c.strokeStyle = '#e8d7a2';
  c.lineWidth = 4;
  c.beginPath();
  if (ability === 'recast') {
    c.moveTo(256, 120);
    c.lineTo(360, 340);
    c.lineTo(152, 340);
    c.closePath();
  } else if (ability === 'blind') {
    c.arc(256, 230, 92, Math.PI * 0.15, Math.PI * 0.85, true);
    c.moveTo(176, 268);
    c.arc(256, 268, 80, Math.PI, 0);
  } else {
    c.arc(210, 240, 72, 0, Math.PI * 2);
    c.moveTo(374, 240);
    c.arc(302, 240, 72, 0, Math.PI * 2);
  }
  c.stroke();
  c.fillStyle = '#f4efe2';
  c.textAlign = 'center';
  c.font = 'bold 54px "Songti SC","Noto Serif CJK SC",serif';
  c.fillText(spec.mark, 256, 430);
  c.font = 'bold 168px "Songti SC","Noto Serif CJK SC",serif';
  c.fillText(spec.title, 256, 600);
  c.font = 'bold 48px "Songti SC","Noto Serif CJK SC",serif';
  c.fillText(spec.line, 256, 690);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

function faceTexture(glyph, anisotropy) {
  const canvas = document.createElement('canvas');
  canvas.width=192; canvas.height=248;
  const c=canvas.getContext('2d'), wash=c.createLinearGradient(0,0,174,248);
  wash.addColorStop(0,'#fffaf0');wash.addColorStop(.65,'#f5ebd5');wash.addColorStop(1,'#dbc9a9');
  c.fillStyle=wash;c.fillRect(0,0,192,248);
  const lie = glyph.startsWith('frac:') || glyph.startsWith('blank:');
  c.strokeStyle = lie ? '#8b4dff' : '#b99d72';
  c.lineWidth = lie ? 8 : 2;
  c.strokeRect(9,9,174,230);
  c.textAlign='center';c.textBaseline='middle';
  c.shadowColor='#fff';c.shadowOffsetY=2;
  if (glyph.startsWith('frac:')) {
    const [, fake, real] = glyph.split(':');
    c.fillStyle='#241433';c.font='bold 108px "Songti SC","Noto Serif CJK SC","Microsoft YaHei",serif';
    c.fillText(fake,96,96,150);
    c.shadowOffsetY=0;c.fillStyle='#6a4a88';c.font='32px "Songti SC","Noto Serif CJK SC","Microsoft YaHei",serif';
    c.fillText(real,96,188,90);
  } else if (glyph.startsWith('blank:')) {
    const real = glyph.split(':')[1] || '';
    c.shadowOffsetY=0;c.fillStyle='#6a4a88';c.font='28px "Songti SC","Noto Serif CJK SC","Microsoft YaHei",serif';
    c.fillText(real,96,196,80);
  } else {
    c.fillStyle='#284239';c.font='bold 137px "Songti SC","Noto Serif CJK SC","Microsoft YaHei",serif';
    c.fillText(glyph,96,124,155);c.shadowOffsetY=0;
    c.fillStyle='#a14d39';c.fillRect(149,208,13,13);
  }
  const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=anisotropy;return tex;
}

function backTexture(anisotropy, cover) {
  const [top, bottom, line] = cover || ['#427c68', '#103f37', '#b9b68a'];
  const canvas=document.createElement('canvas');canvas.width=160;canvas.height=208;
  const c=canvas.getContext('2d'),wash=c.createLinearGradient(0,0,160,208);
  wash.addColorStop(0, top);wash.addColorStop(1, bottom);c.fillStyle=wash;c.fillRect(0,0,160,208);
  c.strokeStyle=line;c.lineWidth=2;c.strokeRect(10,10,140,188);c.strokeRect(15,15,130,178);
  c.translate(80,104);c.rotate(Math.PI/4);
  for(const n of [18,25,32])c.strokeRect(-n,-n,2*n,2*n);
  c.fillStyle=line;c.fillRect(-5,-5,10,10);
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
