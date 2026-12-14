// Showcase graphics for House Horde (Settings > Graphics > Showcase). Loaded only when that's picked, with three.min.js.
//
// The hallway behind the balls is a still picture: Classic paints it once per level with 2D shapes. Showcase builds it
// as a real 3D room instead (Three.js): a laundry room with washers and dryers, baskets, shelves, a window letting
// the sun in, hanging lamps with real soft shadows, tiled floors that catch the light. It's rendered once, when the
// level starts, through the game's own camera (the same projection as everything drawn on top), then stamped every
// frame just as Classic's picture is. So the TV pays for it once, not 60 times a second.
// For now only the Laundry Room (levels 1-3, and its night version) has a Showcase room; the others stay Classic.
'use strict';
(() => {
  const T = window.THREE; if (!T) return;
  // rounded boxes (three.js's RoundedBoxGeometry add-on, MIT)
  const { BoxGeometry, Vector3 } = T;
  const _tempNormal = new Vector3();

  function getUv( faceDirVector, normal, uvAxis, projectionAxis, radius, sideLength ) {

  	const totArcLength = 2 * Math.PI * radius / 4;

  	// length of the planes between the arcs on each axis
  	const centerLength = Math.max( sideLength - 2 * radius, 0 );
  	const halfArc = Math.PI / 4;

  	// Get the vector projected onto the Y plane
  	_tempNormal.copy( normal );
  	_tempNormal[ projectionAxis ] = 0;
  	_tempNormal.normalize();

  	// total amount of UV space alloted to a single arc
  	const arcUvRatio = 0.5 * totArcLength / ( totArcLength + centerLength );

  	// the distance along one arc the point is at
  	const arcAngleRatio = 1.0 - ( _tempNormal.angleTo( faceDirVector ) / halfArc );

  	if ( Math.sign( _tempNormal[ uvAxis ] ) === 1 ) {

  		return arcAngleRatio * arcUvRatio;

  	} else {

  		// total amount of UV space alloted to the plane between the arcs
  		const lenUv = centerLength / ( totArcLength + centerLength );
  		return lenUv + arcUvRatio + arcUvRatio * ( 1.0 - arcAngleRatio );

  	}

  }

  class RoundedBoxGeometry extends BoxGeometry {

  	constructor( width = 1, height = 1, depth = 1, segments = 2, radius = 0.1 ) {

  		// ensure segments is odd so we have a plane connecting the rounded corners
  		segments = segments * 2 + 1;

  		// ensure radius isn't bigger than shortest side
  		radius = Math.min( width / 2, height / 2, depth / 2, radius );

  		super( 1, 1, 1, segments, segments, segments );

  		// if we just have one segment we're the same as a regular box
  		if ( segments === 1 ) return;

  		const geometry2 = this.toNonIndexed();

  		this.index = null;
  		this.attributes.position = geometry2.attributes.position;
  		this.attributes.normal = geometry2.attributes.normal;
  		this.attributes.uv = geometry2.attributes.uv;

  		//

  		const position = new Vector3();
  		const normal = new Vector3();

  		const box = new Vector3( width, height, depth ).divideScalar( 2 ).subScalar( radius );

  		const positions = this.attributes.position.array;
  		const normals = this.attributes.normal.array;
  		const uvs = this.attributes.uv.array;

  		const faceTris = positions.length / 6;
  		const faceDirVector = new Vector3();
  		const halfSegmentSize = 0.5 / segments;

  		for ( let i = 0, j = 0; i < positions.length; i += 3, j += 2 ) {

  			position.fromArray( positions, i );
  			normal.copy( position );
  			normal.x -= Math.sign( normal.x ) * halfSegmentSize;
  			normal.y -= Math.sign( normal.y ) * halfSegmentSize;
  			normal.z -= Math.sign( normal.z ) * halfSegmentSize;
  			normal.normalize();

  			positions[ i + 0 ] = box.x * Math.sign( position.x ) + normal.x * radius;
  			positions[ i + 1 ] = box.y * Math.sign( position.y ) + normal.y * radius;
  			positions[ i + 2 ] = box.z * Math.sign( position.z ) + normal.z * radius;

  			normals[ i + 0 ] = normal.x;
  			normals[ i + 1 ] = normal.y;
  			normals[ i + 2 ] = normal.z;

  			const side = Math.floor( i / faceTris );

  			switch ( side ) {

  				case 0: // right

  					// generate UVs along Z then Y
  					faceDirVector.set( 1, 0, 0 );
  					uvs[ j + 0 ] = getUv( faceDirVector, normal, 'z', 'y', radius, depth );
  					uvs[ j + 1 ] = 1.0 - getUv( faceDirVector, normal, 'y', 'z', radius, height );
  					break;

  				case 1: // left

  					// generate UVs along Z then Y
  					faceDirVector.set( - 1, 0, 0 );
  					uvs[ j + 0 ] = 1.0 - getUv( faceDirVector, normal, 'z', 'y', radius, depth );
  					uvs[ j + 1 ] = 1.0 - getUv( faceDirVector, normal, 'y', 'z', radius, height );
  					break;

  				case 2: // top

  					// generate UVs along X then Z
  					faceDirVector.set( 0, 1, 0 );
  					uvs[ j + 0 ] = 1.0 - getUv( faceDirVector, normal, 'x', 'z', radius, width );
  					uvs[ j + 1 ] = getUv( faceDirVector, normal, 'z', 'x', radius, depth );
  					break;

  				case 3: // bottom

  					// generate UVs along X then Z
  					faceDirVector.set( 0, - 1, 0 );
  					uvs[ j + 0 ] = 1.0 - getUv( faceDirVector, normal, 'x', 'z', radius, width );
  					uvs[ j + 1 ] = 1.0 - getUv( faceDirVector, normal, 'z', 'x', radius, depth );
  					break;

  				case 4: // front

  					// generate UVs along X then Y
  					faceDirVector.set( 0, 0, 1 );
  					uvs[ j + 0 ] = 1.0 - getUv( faceDirVector, normal, 'x', 'y', radius, width );
  					uvs[ j + 1 ] = 1.0 - getUv( faceDirVector, normal, 'y', 'x', radius, height );
  					break;

  				case 5: // back

  					// generate UVs along X then Y
  					faceDirVector.set( 0, 0, - 1 );
  					uvs[ j + 0 ] = getUv( faceDirVector, normal, 'x', 'y', radius, width );
  					uvs[ j + 1 ] = 1.0 - getUv( faceDirVector, normal, 'y', 'x', radius, height );
  					break;

  			}

  		}

  	}

  }
  const cache = new Map();

  // ---- painted textures ----
  const tex = (w, h, paint, rep) => { const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; if (rep) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rep[0], rep[1]); } return t; };
  const noise = (x, w, h, a) => { const im = x.getImageData(0, 0, w, h), d = im.data; let r = 9; for (let i = 0; i < d.length; i += 4) { r = (r * 1103515245 + 12345) & 0x7fffffff; const v = ((r >> 16) % 21 - 10) * a; d[i] += v; d[i + 1] += v; d[i + 2] += v; } x.putImageData(im, 0, 0); };
  function tiles(base, grout, n) { return tex(256, 256, (x, w, h) => { x.fillStyle = grout; x.fillRect(0, 0, w, h); const s = w / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const k = ((i * 7 + j * 13) % 5) * 3 - 6; x.fillStyle = shade(base, k); x.fillRect(i * s + 3, j * s + 3, s - 6, s - 6); const g = x.createLinearGradient(i * s, j * s, i * s + s, j * s + s); g.addColorStop(0, '#ffffff22'); g.addColorStop(1, '#00000010'); x.fillStyle = g; x.fillRect(i * s + 3, j * s + 3, s - 6, s - 6); }
    noise(x, w, h, .6); }); }
  function shade(hex, k) { const n = parseInt(hex.slice(1), 16), f = v => Math.max(0, Math.min(255, v + k)); return 'rgb(' + f(n >> 16) + ',' + f(n >> 8 & 255) + ',' + f(n & 255) + ')'; }
  const wallpaper = (a, b, dot) => tex(256, 256, (x, w, h) => { x.fillStyle = a; x.fillRect(0, 0, w, h); for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? b : a; x.fillRect(i * 32, 0, 32, h); }
    x.fillStyle = dot; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { x.beginPath(); x.arc(i * 64 + 16 + (j % 2) * 32, j * 64 + 32, 7, 0, 7); x.fill(); x.beginPath(); x.arc(i * 64 + 22 + (j % 2) * 32, j * 64 + 26, 3, 0, 7); x.fillStyle = '#ffffff88'; x.fill(); x.fillStyle = dot; } noise(x, w, h, .4); }, [1, 1]);
  const weave = (c) => tex(128, 128, (x, w, h) => { x.fillStyle = c; x.fillRect(0, 0, w, h); for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { x.fillStyle = (i + j) % 2 ? '#00000030' : '#ffffff30'; x.fillRect(i * 16 + 1, j * 16 + 1, 14, 14); } noise(x, w, h, .8); }, [3, 1]);

  function build(p) {
    const { VW, VH, K, yH, dY, RW, D, ZF, dpr, night, W } = p;
    const f = K * D, h = dY / K, HW = 178 * RW / 100, Z0 = -150, ZE = ZF + 60;
    const w = Math.round(VW * dpr), hh = Math.round(VH * dpr);
    const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = hh;
    let R; try { R = new T.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' }); } catch (e) { return null; }
    R.setPixelRatio(1); R.setSize(w, hh, false); R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap;
    R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = night ? .95 : 1; R.outputColorSpace = T.SRGBColorSpace;
    const scene = new T.Scene(); scene.background = new T.Color(night ? '#0d1830' : W.sky[0]);
    scene.fog = new T.Fog(night ? '#101830' : '#2a3f63', 1100, 3200);
    // the game's x runs to the screen's right; a camera looking down +z has the screen's right at -x, so the room is mirrored
    const room = new T.Group(); room.scale.x = -1; scene.add(room);
    const add = (geo, mat, x, y, z, opt = {}) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); if (opt.ry) m.rotation.y = opt.ry; if (opt.rx) m.rotation.x = opt.rx; if (opt.rz) m.rotation.z = opt.rz; m.castShadow = opt.cast !== false; m.receiveShadow = true; room.add(m); return m; };
    const std = (c, r = .6, m = 0, more = {}) => new T.MeshStandardMaterial({ color: c, roughness: r, metalness: m, ...more });
    const RB = (x, y, z, r = 3, s = 3) => new RoundedBoxGeometry(x, y, z, s, r);
    const L = ZE - Z0;

    // ---- floor: the lane's tiles, the strips beside the rails, the rails ----
    const laneT = tiles('#b9c4d6', '#7d88a0', 4); laneT.wrapS = laneT.wrapT = T.RepeatWrapping; laneT.repeat.set(2 * RW / 100, L / 140);
    add(new T.PlaneGeometry(2 * RW, L), std('#ffffff', .32, 0, { map: laneT }), 0, 0, (Z0 + ZE) / 2, { rx: -Math.PI / 2, cast: false });
    const sideT = tiles('#9aa6b8', '#66708a', 2); sideT.wrapS = sideT.wrapT = T.RepeatWrapping; sideT.repeat.set(1, L / 110);
    for (const d of [-1, 1]) add(new T.PlaneGeometry(HW - RW, L), std('#ffffff', .55, 0, { map: sideT }), d * (RW + HW) / 2, -.2, (Z0 + ZE) / 2, { rx: -Math.PI / 2, cast: false });
    const railM = std('#fff6e6', .45), stripe = std(W.rail, .35, .1);
    for (const d of [-1, 1]) {
      const r = add(new T.BoxGeometry(10, 11, L), railM, d * (RW + 5), 5.5, (Z0 + ZE) / 2);
      add(new T.BoxGeometry(2.2, .8, L), stripe, d * (RW + 5), 11.2, (Z0 + ZE) / 2, { cast: false });
    }
    // ---- walls: wainscot panels in the room's colors, wallpaper above, baseboard and a rail ----
    const paper = wallpaper(night ? '#3c4f7a' : '#dff1fb', night ? '#36486f' : '#d2e9f6', night ? '#5d74a8' : '#a6d4ee');
    paper.repeat.set(L / 120, 2);
    for (const d of [-1, 1]) {
      add(new T.PlaneGeometry(L, 340), std('#ffffff', .9, 0, { map: paper }), d * HW, 170, (Z0 + ZE) / 2, { ry: -d * Math.PI / 2, cast: false });
      const zs = [Z0, 60, 240, 420, 600, 780, 960, 1140, 1320, ZE];
      for (let i = 0; i < zs.length - 1; i++) { const pc = W.PC[i % W.PC.length], len = zs[i + 1] - zs[i] - 8;
        add(RB(4, 78, len, 2, 2), std(pc[0], .5), d * (HW - 2), 49, (zs[i] + zs[i + 1]) / 2, { cast: false });
        add(RB(2, 62, len - 16, 2, 2), std(pc[1], .45), d * (HW - 4.5), 49, (zs[i] + zs[i + 1]) / 2, { cast: false }); }
      add(new T.BoxGeometry(5, 12, L), std('#f4e3c5', .5), d * (HW - 2.5), 6, (Z0 + ZE) / 2, { cast: false });
      add(new T.BoxGeometry(6, 5, L), std('#f4e3c5', .5), d * (HW - 3), 90, (Z0 + ZE) / 2, { cast: false });
    }
    // far wall with an open door, warm light spilling out of it
    add(new T.PlaneGeometry(2 * HW, 400), std('#ffffff', .9, 0, { map: paper.clone() }), 0, 200, ZE, { ry: Math.PI, cast: false });
    add(new T.PlaneGeometry(84, 130), new T.MeshBasicMaterial({ color: night ? '#ffd890' : '#fff1c9' }), 0, 65, ZE - .5, { ry: Math.PI, cast: false });
    add(RB(98, 140, 6, 2, 2), std('#f4e3c5', .5), 0, 70, ZE + 2.8, { cast: false });
    // ceiling (seen only far away)
    add(new T.PlaneGeometry(2 * HW, L), std(night ? '#2a3354' : '#eef3fa', .95), 0, 300, (Z0 + ZE) / 2, { rx: Math.PI / 2, cast: false });

    // ---- the laundry: washers and dryers, baskets of clothes, shelves of soap, a drying rack, plants ----
    const white = std('#f8fbff', .28, .05), chrome = std('#cfd8e6', .18, .9), glass = std(night ? '#1c3257' : '#2e5a8c', .05, .2, { transparent: true, opacity: .85 }), dark = std('#33405a', .4);
    const KN = ['#ff5a5f', '#3ddc84', '#ffc83d', '#4aa3ff'];
    function machine(side, z, dryer) {
      const x = side * (HW - 36), g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = side * Math.PI / 2; room.add(g);
      const put = (geo, m, px, py, pz, o = {}) => { const k = new T.Mesh(geo, m); k.position.set(px, py, pz); if (o.rx) k.rotation.x = o.rx; k.castShadow = true; k.receiveShadow = true; g.add(k); return k; };
      put(RB(68, 86, 62, 5, 3), white, 0, 43, 0);
      put(RB(66, 12, 4, 2, 2), std(dryer ? '#d9e6f5' : '#e8f4ff', .3), 0, 76, -31);
      for (let i = 0; i < 3; i++) put(new T.CylinderGeometry(2.6, 2.6, 3, 16), std(KN[(i + (dryer ? 2 : 0)) % 4], .35), -20 + i * 9, 76, -33.5, { rx: Math.PI / 2 });
      put(new T.BoxGeometry(14, 5, 1), std(night ? '#7cf7d0' : '#3ad0a8', .2, 0, { emissive: '#3ad0a8', emissiveIntensity: night ? 1.4 : .6 }), 16, 76, -33.6);
      put(new T.TorusGeometry(20, 3.2, 12, 40), chrome, 0, 36, -31.5);
      put(new T.CircleGeometry(18.5, 40), glass, 0, 36, -31.3).rotation.y = Math.PI;
      if (!dryer) put(new T.SphereGeometry(13, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2), std(KN[(z / 7 | 0) % 4], .8), 0, 30, -22, { rx: -Math.PI / 2 }); // clothes tumbling inside
      put(new T.BoxGeometry(4, 10, 3), chrome, 22, 36, -33.5);
    }
    function basket(side, z, k) {
      const x = side * (HW - 38), g = new T.Group(); g.position.set(x, 0, z); room.add(g);
      const b = new T.Mesh(new T.CylinderGeometry(26, 21, 34, 24, 1, true), std('#ffffff', .85, 0, { map: weave(['#d8b47c', '#a8d8ef', '#f2a5c0'][k % 3]), side: T.DoubleSide })); b.position.y = 17; b.castShadow = b.receiveShadow = true; g.add(b);
      const rim = new T.Mesh(new T.TorusGeometry(26, 2.6, 8, 32), std('#c9965a', .6)); rim.rotation.x = Math.PI / 2; rim.position.y = 34; rim.castShadow = true; g.add(rim);
      for (let i = 0; i < 6; i++) { const c = new T.Mesh(new T.SphereGeometry(10 + (i % 3) * 3, 14, 10), std(KN[(i + k) % 4], .9)); c.scale.y = .55; c.position.set(Math.cos(i * 1.7) * 11, 32 + (i % 2) * 5, Math.sin(i * 1.7) * 11); c.castShadow = c.receiveShadow = true; g.add(c); }
      const sock = new T.Mesh(new T.CapsuleGeometry(4, 22, 6, 10), std('#ff8fb3', .9)); sock.position.set(14, 40, -10); sock.rotation.z = 1.1; sock.castShadow = true; g.add(sock);
    }
    function shelf(side, z) {
      const x = side * (HW - 16); const wood = std('#c9965a', .6);
      for (const y of [120, 160]) {
        add(RB(26, 4, 110, 1.5, 2), wood, x, y, z);
        for (let i = 0; i < 5; i++) { const c = KN[(i + (y / 40 | 0)) % 4], tall = 18 + (i % 3) * 6;
          add(RB(12, tall, 10, 3, 3), std(c, .25, .05), x - side * 2, y + 2 + tall / 2, z - 44 + i * 22);
          add(new T.CylinderGeometry(2.6, 2.6, 5, 12), std('#ffffff', .3), x - side * 2, y + 4.5 + tall, z - 44 + i * 22); }
      }
    }
    function plant(side, z) {
      const x = side * (HW - 24);
      add(new T.CylinderGeometry(14, 10, 26, 20), std('#e07a4e', .7), x, 13, z);
      for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28, l = add(new T.SphereGeometry(9, 10, 8), std(i % 2 ? '#3ea85c' : '#56c26e', .6), x + Math.cos(a) * 10, 34 + (i % 3) * 9, z + Math.sin(a) * 10); l.scale.set(.6, 1.6, .6); l.rotation.z = Math.cos(a) * .5; l.rotation.x = Math.sin(a) * .5; }
    }
    function rack(side, z) { // a drying line with socks and shirts pegged on it
      const x = side * (HW - 60);
      for (const dz of [-70, 70]) add(new T.CylinderGeometry(1.4, 1.4, 170, 8), chrome, x, 85, z + dz);
      add(new T.CylinderGeometry(.8, .8, 140, 6), std('#ffffff', .4), x, 168, z, { rx: Math.PI / 2 });
      const items = [['#ff5a5f', 'sock'], ['#4aa3ff', 'shirt'], ['#ffc83d', 'sock'], ['#3ddc84', 'shirt'], ['#b47cff', 'sock']];
      items.forEach(([c, k], i) => { const zz = z - 56 + i * 28;
        if (k === 'sock') { add(new T.CapsuleGeometry(4.5, 26, 6, 10), std(c, .9), x, 150, zz); add(new T.CapsuleGeometry(4.5, 10, 6, 10), std(c, .9), x, 135, zz + 6, { rx: Math.PI / 2.4 }); }
        else { add(RB(3, 34, 26, 1.4, 2), std(c, .9), x, 148, zz); add(RB(3, 12, 40, 1.4, 2), std(c, .9), x, 160, zz); }
        add(new T.BoxGeometry(2, 5, 2), std('#ffd166', .5), x, 167, zz); });
    }
    // what goes where along each wall (z), different on each side so it doesn't look copied
    const left = [[machine, 160, 0], [machine, 236, 1], [basket, 330, 0], [rack, 520, 0], [plant, 680], [machine, 820, 0], [machine, 896, 1], [shelf, 1060], [basket, 1210, 1], [machine, 1340, 1]];
    const right = [[basket, 120, 2], [shelf, 290], [machine, 440, 1], [machine, 516, 0], [plant, 620], [rack, 800, 1], [basket, 960, 0], [machine, 1110, 0], [machine, 1186, 1], [plant, 1330]];
    for (const [fn, z, k] of left) fn(-1, z, k); for (const [fn, z, k] of right) fn(1, z, k);
    // a window on the right wall, the sun (or moon) pouring in through it
    const winZ = 700, winY = 175, wx = HW - .5;
    add(new T.PlaneGeometry(150, 110), new T.MeshBasicMaterial({ color: night ? '#2d4a8a' : '#bfe7ff' }), wx, winY, winZ, { ry: -Math.PI / 2, cast: false });
    for (const [dy, dz, wd, ht] of [[0, 0, 6, 120], [0, -75, 8, 120], [0, 75, 8, 120], [-58, 0, 8, 160], [58, 0, 8, 160], [0, 0, 160, 5]]) add(new T.BoxGeometry(6, ht, wd), std('#ffffff', .4), wx - 3, winY + dy, winZ + dz, { cast: false });
    add(RB(26, 6, 170, 2, 2), std('#ffffff', .4), wx - 10, winY - 60, winZ);

    // ---- light ----
    scene.add(new T.HemisphereLight(night ? '#41507e' : '#dcefff', night ? '#20253a' : '#8a7f78', night ? .55 : 1.05));
    const sun = new T.DirectionalLight(night ? '#9fb8ff' : '#fff0d0', night ? 1.4 : 3.2);
    sun.position.set(-(wx + 520), 520, winZ + 160); sun.target.position.set(-(-40), 0, winZ - 60); // (mirrored x: the window is on the game's right)
    sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); const sc = sun.shadow.camera; sc.left = -520; sc.right = 520; sc.top = 520; sc.bottom = -520; sc.near = 50; sc.far = 1800; sun.shadow.bias = -.0004; sun.shadow.radius = 4;
    scene.add(sun, sun.target);
    // hanging lamps down the middle of the hall: a shade, a glowing bulb and a soft pool of light under each
    const lampZ = [120, 560, 1000, 1400];
    lampZ.forEach((z, i) => {
      add(new T.CylinderGeometry(.6, .6, 60, 6), dark, 0, 270, z, { cast: false });
      const shadeM = std(i % 2 ? '#ffc83d' : '#ff8a3d', .5, 0, { side: T.DoubleSide });
      add(new T.CylinderGeometry(10, 26, 24, 28, 1, true), shadeM, 0, 228, z, { cast: false });
      add(new T.SphereGeometry(7, 16, 12), new T.MeshBasicMaterial({ color: '#fff6d8' }), 0, 220, z, { cast: false });
      const s = new T.SpotLight(night ? '#ffd28a' : '#fff0d8', night ? 9e4 : 4.5e4, 900, .95, .65, 2);
      s.position.set(0, 218, z); s.target.position.set(0, 0, z + 20); if (i < 3) { s.castShadow = true; s.shadow.mapSize.set(1024, 1024); s.shadow.bias = -.0005; s.shadow.radius = 5; s.shadow.camera.near = 20; s.shadow.camera.far = 900; }
      scene.add(s, s.target);
    });
    // the doorway's glow
    const door = new T.PointLight(night ? '#ffcf80' : '#fff1c9', night ? 2.5e4 : 1.2e4, 700, 2); door.position.set(0, 80, ZE - 40); scene.add(door);

    // ---- the game's camera: at z = -D, h high, looking down the hall, with the horizon at yH ----
    const cam = new T.PerspectiveCamera(); cam.position.set(0, h, -D); cam.lookAt(0, h, 0); cam.updateMatrixWorld();
    const n = 2; cam.projectionMatrix.makePerspective(-(VW / 2) / f * n, (VW / 2) / f * n, yH / f * n, -(VH - yH) / f * n, n, 6000); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    scene.updateMatrixWorld(true);
    R.render(scene, cam);
    const out = document.createElement('canvas'); out.width = w; out.height = hh; out.getContext('2d').drawImage(canvas, 0, 0);
    scene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) { for (const m of [].concat(o.material)) { m.map?.dispose(); m.dispose(); } } });
    R.dispose(); R.forceContextLoss();
    return out;
  }

  window.hhShow = {
    rooms: [0], // which worlds have a Showcase room (WI): the Laundry Room
    // the hallway picture for this view, or null to keep Classic's
    room(p) {
      if (!this.rooms.includes(p.wi)) return null;
      const key = [p.wi, p.night, p.VW, p.VH, p.K, p.yH, p.dY, p.RW, p.dpr].map(v => typeof v === 'number' ? +v.toFixed(2) : v).join();
      if (cache.has(key)) return cache.get(key);
      const t0 = performance.now(); let c = null;
      try { c = build(p); } catch (e) { console.log('Showcase room failed: ' + e.message); }
      if (cache.size > 6) cache.clear();
      cache.set(key, c); console.log('Showcase room ' + key + ' in ' + Math.round(performance.now() - t0) + ' ms');
      return c;
    },
  };
})();
