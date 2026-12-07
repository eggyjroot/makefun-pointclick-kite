// Characters: builders, walk, poses.
import * as THREE from 'three';
import { G, WALK_SPEED, RUN_SPEED } from './state.js';
export function walkSintaTo(tx,tz,onArrive) {
	const s = G.sinta;
	s.tx = Math.max(-12.4,Math.min(12.4,tx));
	s.tz = Math.max(-5.6,Math.min(6.4,tz));
	s.onArrive = onArrive || null;
	G.fx = {x: s.tx, z: s.tz, t0: G.animT};
	const dx = s.tx-s.x; const dz = s.tz-s.z;
	if (Math.hypot(dx,dz) < 0.08) {
		s.walking = false;
		const cb = s.onArrive;
		s.onArrive = null;
		if (cb) cb();
		return;
	}
	s.walking = true;
}
export function stepSintaWalk(dt) {
	const s = G.sinta;
	if (!s.walking) return;
	const dx = s.tx-s.x; const dz = s.tz-s.z;
	const dist = Math.hypot(dx,dz);
	const step = s.speed*dt;
	s.walkPhase += dt*(s.speed > WALK_SPEED ? 13 : 9.5);
	s.angle = Math.atan2(dx,dz);
	if (dist <= step) {
		s.x = s.tx; s.z = s.tz;
		s.walking = false;
		s.speed = WALK_SPEED;
		const cb = s.onArrive;
		s.onArrive = null;
		if (cb) cb();
	} else {
		s.x += (dx/dist)*step;
		s.z += (dz/dist)*step;
	}
}
function mat(color, rough, extra) {
	return new THREE.MeshPhysicalMaterial(Object.assign({
		color, roughness: Math.min(rough === undefined ? 0.3 : rough,0.34), metalness: 0.0,
		clearcoat: 0.55, clearcoatRoughness: 0.32
	}, extra || {}));
}
function faceDecal(kind) {
	const c = document.createElement('canvas');
	c.width = 256; c.height = 192;
	const ctx = c.getContext('2d');
	ctx.clearRect(0,0,256,192);
	ctx.fillStyle = '#241318';
	ctx.beginPath(); ctx.arc(84,76,19,0,7); ctx.arc(172,76,19,0,7); ctx.fill();
	ctx.fillStyle = '#ffffff';
	ctx.beginPath(); ctx.arc(90,69,6.5,0,7); ctx.arc(178,69,6.5,0,7); ctx.fill();
	ctx.strokeStyle = '#241318'; ctx.lineWidth = 14; ctx.lineCap = 'round';
	ctx.beginPath(); ctx.arc(128,100,40,Math.PI*0.15,Math.PI*0.85); ctx.stroke();
	ctx.fillStyle = 'rgba(238,120,90,0.9)';
	ctx.beginPath(); ctx.arc(50,114,19,0,7); ctx.arc(206,114,19,0,7); ctx.fill();
	if (kind === 'nenek') {
		ctx.strokeStyle = '#3d2c33'; ctx.lineWidth = 19;
		ctx.beginPath(); ctx.arc(84,62,27,Math.PI*1.1,Math.PI*1.9); ctx.stroke();
		ctx.beginPath(); ctx.arc(172,62,27,Math.PI*1.1,Math.PI*1.9); ctx.stroke();
		ctx.strokeStyle = '#8a8f96'; ctx.lineWidth = 7;
		ctx.beginPath(); ctx.arc(84,58,27,Math.PI*1.14,Math.PI*1.86); ctx.stroke();
		ctx.beginPath(); ctx.arc(172,58,27,Math.PI*1.14,Math.PI*1.86); ctx.stroke();
	}
	if (kind === 'bimo') {
		ctx.strokeStyle = '#241318'; ctx.lineWidth = 13;
		ctx.beginPath(); ctx.arc(84,60,26,Math.PI*1.12,Math.PI*1.88); ctx.stroke();
		ctx.beginPath(); ctx.arc(172,60,26,Math.PI*1.12,Math.PI*1.88); ctx.stroke();
		ctx.lineWidth = 11;
		ctx.beginPath(); ctx.arc(108,128,22,Math.PI*0.15,Math.PI*0.95); ctx.stroke();
		ctx.beginPath(); ctx.arc(148,128,22,Math.PI*0.05,Math.PI*0.85); ctx.stroke();
	}
	const tex = new THREE.CanvasTexture(c);
	tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
	const m = new THREE.Mesh(new THREE.PlaneGeometry(0.36,0.27),
		new THREE.MeshBasicMaterial({map: tex, transparent: true}));
	return m;
}
function minifigHead(skinColor,kind) {
	const head = new THREE.Group();
	const cyl = mesh(new THREE.CylinderGeometry(0.215,0.215,0.27,32),mat(skinColor,0.25),0,0,0);
	head.add(cyl);
	head.add(mesh(new THREE.CylinderGeometry(0.09,0.09,0.05,20),mat(skinColor,0.25),0,0.16,0));
	const face = faceDecal(kind);
	face.position.set(0,-0.01,0.217);
	head.add(face);
	return head;
}
function minifigArm(sleeveColor,skinColor,side,shoulderY,bend) {
	const g = new THREE.Group();
	g.position.set(0.26*side,shoulderY,0);
	const sleeve = mat(sleeveColor,0.3);
	const upper = mesh(new THREE.CylinderGeometry(0.062,0.058,0.3,14),sleeve,0,-0.14,0);
	g.add(upper);
	const fore = new THREE.Group();
	fore.position.set(0,-0.28,0);
	fore.rotation.x = bend || 0;
	fore.add(mesh(new THREE.CylinderGeometry(0.055,0.05,0.2,14),sleeve,0,-0.09,0));
	const hand = mesh(new THREE.TorusGeometry(0.062,0.028,10,18,Math.PI*1.45),mat(skinColor,0.25),0,-0.24,0.01);
	hand.rotation.z = Math.PI*0.78;
	fore.add(hand);
	g.add(fore);
	g.rotation.z = 0.16*side;
	return g;
}
function minifigTorso(color,printColor,w) {
	const g = new THREE.Group();
	const torso = mesh(new THREE.CylinderGeometry(0.185,0.24,0.5,4,1),mat(color,0.3),0,0,0);
	torso.rotation.y = Math.PI/4;
	torso.scale.set((w || 0.46)/0.34,1,0.72);
	g.add(torso);
	if (printColor) {
		const panel = mesh(rboxGeo(0.26,0.3,0.02),mat(printColor,0.3),0,0.02,0.145);
		g.add(panel);
	}
	return g;
}
function mesh(geo,material,x,y,z) {
	const m = new THREE.Mesh(geo,material);
	m.position.set(x || 0,y || 0,z || 0);
	m.castShadow = true; m.receiveShadow = true;
	return m;
}
function rboxGeo(w,h,d) {
	const r = Math.min(0.04,Math.min(w,h,d)*0.24);
	const geo = new THREE.BoxGeometry(w,h,d,3,3,3);
	const pos = geo.attributes.position;
	const ix = Math.max(w/2-r,0.001); const iy = Math.max(h/2-r,0.001); const iz = Math.max(d/2-r,0.001);
	const v = new THREE.Vector3(); const c = new THREE.Vector3();
	for (let i = 0; i < pos.count; i += 1) {
		v.fromBufferAttribute(pos,i);
		c.set(Math.max(-ix,Math.min(ix,v.x)),Math.max(-iy,Math.min(iy,v.y)),Math.max(-iz,Math.min(iz,v.z)));
		const diff = v.clone().sub(c);
		if (diff.lengthSq() > 1e-8) {
			v.copy(c).add(diff.normalize().multiplyScalar(r));
			pos.setXYZ(i,v.x,v.y,v.z);
		}
	}
	geo.computeVertexNormals();
	return geo;
}
export function makeRibbon(width,length,color,segments) {
	const geo = new THREE.PlaneGeometry(width,length,1,segments || 8);
	geo.translate(0,-length/2,0);
	const m = new THREE.Mesh(geo,new THREE.MeshPhysicalMaterial({color, roughness: 0.32, clearcoat: 0.5, clearcoatRoughness: 0.35, side: THREE.DoubleSide, emissive: color, emissiveIntensity: 0.1}));
	m.castShadow = true;
	m.userData.base = geo.attributes.position.array.slice();
	m.userData.length = length;
	return m;
}
export function waveRibbon(ribbon,t,strength,phase) {
	const pos = ribbon.geometry.attributes.position;
	const base = ribbon.userData.base;
	const len = ribbon.userData.length;
	for (let i = 0; i < pos.count; i += 1) {
		const y = base[i*3+1];
		const k = -y/len;
		pos.array[i*3] = base[i*3]+Math.sin(t*5.2+phase+k*4.4)*0.09*k*strength;
		pos.array[i*3+2] = Math.sin(t*4.1+phase*1.7+k*5.2)*0.13*k*strength;
	}
	pos.needsUpdate = true;
	ribbon.geometry.computeVertexNormals();
}
export function buildSinta() {
	const root = new THREE.Group();
	const SKIN = 0xf7c948;
	const hairM = mat(0x2b1d33,0.3);
	const goldM = mat(0xffd98a,0.3,{metalness: 0.25});
	const scarfM = mat(0xd63c2f,0.3);
	const legL = new THREE.Group(); legL.position.set(-0.115,0.62,0);
	const legR = new THREE.Group(); legR.position.set(0.115,0.62,0);
	for (const leg of [legL,legR]) {
		leg.add(mesh(rboxGeo(0.19,0.5,0.24),mat(0x14586b,0.3),0,-0.25,0));
		leg.add(mesh(rboxGeo(0.19,0.1,0.34),mat(0x5a3a26,0.3),0,-0.57,0.05));
		root.add(leg);
	}
	root.add(mesh(rboxGeo(0.46,0.14,0.26),mat(0x14586b,0.3),0,0.66,0));
	const dress = new THREE.Group();
	dress.position.set(0,0.98,0);
	const torso = minifigTorso(0x1f7a8c,0x7fc8bc,0.48);
	dress.add(torso);
	dress.add(mesh(rboxGeo(0.5,0.09,0.3),goldM,0,-0.26,0));
	dress.add(mesh(rboxGeo(0.3,0.07,0.02),mat(0xe85545,0.3),0,0.16,0.15));
	root.add(dress);
	const armL = minifigArm(0x14586b,SKIN,-1,1.16,0);
	const armR = minifigArm(0x14586b,SKIN,1,1.16,0);
	root.add(armL,armR);
	const head = minifigHead(SKIN,'sinta');
	head.position.set(0,1.4,0);
	const hairTop = mesh(new THREE.CylinderGeometry(0.23,0.235,0.12,32),hairM,0,0.13,-0.01);
	head.add(hairTop);
	const hairBack = mesh(rboxGeo(0.46,0.32,0.1),hairM,0,-0.02,-0.19);
	head.add(hairBack);
	head.add(mesh(rboxGeo(0.07,0.24,0.3),hairM,-0.22,-0.03,-0.02));
	head.add(mesh(rboxGeo(0.07,0.24,0.3),hairM,0.22,-0.03,-0.02));
	head.add(mesh(new THREE.CylinderGeometry(0.045,0.045,0.04,14),goldM,0.14,0.17,0.1));
	root.add(head);
	const wrap = mesh(new THREE.TorusGeometry(0.14,0.05,10,22),scarfM,0,1.24,0);
	wrap.rotation.x = Math.PI/2-0.12;
	root.add(wrap);
	const scarfA = makeRibbon(0.16,0.72,0xd63c2f,9);
	scarfA.position.set(-0.05,1.27,-0.14);
	scarfA.rotation.x = 0.85;
	const scarfB = makeRibbon(0.13,0.55,0xb02a20,8);
	scarfB.position.set(0.05,1.25,-0.14);
	scarfB.rotation.x = 1.05;
	root.add(scarfA,scarfB);
	root.scale.setScalar(1.58);
	root.userData = {legL, legR, armL, armR, head, scarfA, scarfB, dress};
	return root;
}
export function poseSinta(root,t) {
	const s = G.sinta;
	const u = root.userData;
	root.position.set(s.x,0,s.z);
	root.rotation.y = s.angle;
	const bob = s.walking ? Math.abs(Math.sin(s.walkPhase))*0.05 : Math.sin(t*1.6)*0.012;
	u.dress.position.y = 0.98+bob*0.4;
	u.head.position.y = 1.4+bob;
	const swing = s.walking ? Math.sin(s.walkPhase)*0.62 : 0;
	u.legL.rotation.x = swing;
	u.legR.rotation.x = -swing;
	u.armL.rotation.x = s.walking ? -swing*0.55 : Math.sin(t*1.6)*0.07;
	u.armR.rotation.x = s.walking ? swing*0.55 : Math.sin(t*1.6+0.4)*0.07;
	u.head.rotation.z = s.walking ? Math.sin(s.walkPhase)*0.03 : Math.sin(t*1.1)*0.035;
	u.head.rotation.y = s.walking ? 0 : Math.sin(t*0.55)*0.06;
	const gust = 0.7+0.5*Math.sin(t*0.7)*Math.sin(t*0.23+1.7);
	waveRibbon(u.scarfA,t,gust,0);
	waveRibbon(u.scarfB,t,gust*0.85,2.1);
	u.scarfA.rotation.x = 0.85+gust*0.22;
	u.scarfB.rotation.x = 1.05+gust*0.18;
}
export function buildNenek(seated) {
	const root = new THREE.Group();
	const SKIN = 0xf7c948;
	const hairM = mat(0xcfd3d8,0.3);
	const hipY = seated ? 0.5 : 0.78;
	const skirt = mesh(new THREE.CylinderGeometry(0.24,0.42,hipY+0.2,4,1),mat(0x4e2440,0.3),0,(hipY+0.2)/2,0);
	skirt.rotation.y = Math.PI/4;
	skirt.scale.set(1.15,1,0.85);
	root.add(skirt);
	const torso = minifigTorso(0x7a3b5e,0xe8b4d0,0.46);
	torso.position.set(0,hipY+0.42,0);
	root.add(torso);
	const shawl = mesh(new THREE.TorusGeometry(0.17,0.04,10,22),mat(0xe8b4d0,0.3),0,hipY+0.62,0);
	shawl.rotation.x = Math.PI/2-0.2;
	root.add(shawl);
	if (seated) {
		const stoolM = mat(0x6e4a2f,0.3);
		root.add(mesh(new THREE.CylinderGeometry(0.3,0.3,0.08,20),stoolM,0,0.46,-0.05));
		root.add(mesh(new THREE.CylinderGeometry(0.09,0.09,0.05,14),stoolM,0,0.52,-0.05));
		for (const [lx,lz] of [[-0.2,-0.22],[0.2,-0.22],[-0.2,0.12],[0.2,0.12]]) {
			root.add(mesh(rboxGeo(0.09,0.46,0.09),stoolM,lx,0.23,lz));
		}
	}
	const armL = minifigArm(0x7a3b5e,SKIN,-1,hipY+0.58,-1.1);
	const armR = minifigArm(0x7a3b5e,SKIN,1,hipY+0.58,-1.1);
	armL.rotation.x = -0.3; armR.rotation.x = -0.3;
	root.add(armL,armR);
	const spool = new THREE.Group();
	spool.position.set(0,hipY+0.3,0.34);
	spool.add(mesh(new THREE.CylinderGeometry(0.085,0.085,0.18,16),mat(0xf3e2b3,0.3),0,0,0));
	spool.add(mesh(new THREE.CylinderGeometry(0.11,0.11,0.03,16),mat(0xc98d4b,0.3),0,0.1,0));
	spool.add(mesh(new THREE.CylinderGeometry(0.11,0.11,0.03,16),mat(0xc98d4b,0.3),0,-0.1,0));
	root.add(spool);
	const head = minifigHead(SKIN,'nenek');
	head.position.set(0,hipY+0.84,0);
	head.add(mesh(new THREE.CylinderGeometry(0.23,0.235,0.11,32),hairM,0,0.13,-0.01));
	head.add(mesh(rboxGeo(0.46,0.28,0.1),hairM,0,-0.01,-0.19));
	head.add(mesh(new THREE.CylinderGeometry(0.085,0.085,0.09,16),hairM,-0.1,0.2,-0.08));
	root.add(head);
	root.scale.setScalar(1.46);
	root.userData = {head, spool};
	return root;
}
export function poseNenek(root,t) {
	const u = root.userData;
	u.head.rotation.y = Math.sin(t*0.4)*0.12;
	u.head.position.y += Math.sin(t*1.2)*0.0006;
	u.spool.rotation.y = t*0.4;
}
export function buildMerchant() {
	const root = new THREE.Group();
	const SKIN = 0xf7c948;
	const legL = new THREE.Group(); legL.position.set(-0.115,0.62,0);
	const legR = new THREE.Group(); legR.position.set(0.115,0.62,0);
	for (const leg of [legL,legR]) {
		leg.add(mesh(rboxGeo(0.19,0.5,0.24),mat(0x5a4632,0.3),0,-0.25,0));
		leg.add(mesh(rboxGeo(0.19,0.1,0.34),mat(0x3a2a1c,0.3),0,-0.57,0.05));
		root.add(leg);
	}
	root.add(mesh(rboxGeo(0.46,0.14,0.26),mat(0x5a4632,0.3),0,0.66,0));
	const dress = new THREE.Group();
	dress.position.set(0,0.98,0);
	dress.add(minifigTorso(0xb5793a,0xf3e2b3,0.52));
	dress.add(mesh(rboxGeo(0.3,0.34,0.02),mat(0x7a4f2a,0.3),0,-0.06,0.16));
	root.add(dress);
	const armL = minifigArm(0xb5793a,SKIN,-1,1.16,-0.5);
	const armR = minifigArm(0xb5793a,SKIN,1,1.16,0);
	armL.rotation.x = -0.35;
	root.add(armL,armR);
	const head = minifigHead(SKIN,'bimo');
	head.position.set(0,1.4,0);
	head.add(mesh(new THREE.CylinderGeometry(0.26,0.26,0.045,24),mat(0x1f7a8c,0.3),0,0.15,0.02));
	head.add(mesh(new THREE.CylinderGeometry(0.19,0.215,0.1,24),mat(0x1f7a8c,0.3),0,0.21,-0.01));
	head.add(mesh(new THREE.CylinderGeometry(0.05,0.05,0.04,12),mat(0xffd98a,0.3),0,0.28,-0.01));
	root.add(head);
	root.scale.setScalar(1.52);
	root.userData = {head, armL, armR, dress};
	return root;
}
export function poseMerchant(root,t) {
	const u = root.userData;
	u.head.rotation.y = Math.sin(t*0.5)*0.1;
	u.head.rotation.z = Math.sin(t*1.3)*0.03;
	u.dress.position.y = 0.98+Math.sin(t*1.7)*0.008;
	u.armR.rotation.x = -0.5+Math.sin(t*2.2)*0.35;
	u.armL.rotation.x = -0.35+Math.sin(t*1.7)*0.06;
}
