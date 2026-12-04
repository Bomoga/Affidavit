/*
 * Clawd rig factory for courtroom.html (classic script, no bundler, global THREE r128).
 *
 *   window.AffidavitClawd.createFactory(deps) -> clawd(id, o)
 *
 * deps (all supplied by the page after its helpers exist):
 *   required: THREE, scene, add, std, glow, kit, rnd, C, actors, robots, byId
 *   forwarded to outfits as `tools` (optional here, passed through as given; B has a local fallback):
 *     B, fabric, lathe, gearGeo, brass, walnut, jointMat, inst
 *
 * o: x, y, z, ry, s, seated, outfit (function (rig, tools) => void), tint (hex or THREE.Color,
 *    blended 30% into the body colour).
 *
 * tools handed to o.outfit: { THREE, P, B, std, glow, fabric, lathe, gearGeo, brass, walnut,
 *   jointMat, kit, inst }. P(geo, mat, x, y, z, parent) adds a shadow-casting mesh to `parent`
 *   (default rig.head) and returns it.
 *
 * Frames. +z is the character's front, +y up, arms index 0 is x negative, index 1 is x positive.
 * Everything except the legs hangs off rig.head (a pivot at the body centre, rotation.order
 * 'YXZ'). Outfits run before rig.base and the anchor height are computed, so they may pose arms
 * and may raise the label anchor by setting `rig.anchorY` (absolute y in rig.g space; the anchor
 * never sits below the default of body top + 0.28).
 *
 * Arms. Each arm is { root, pv, fo, hand }. `root` is a static holder at the body side that tilts
 * the swing axis, `pv` and `fo` rotate about their local x. Negative rotation.x swings the nub
 * forward and up on both sides (x = 0 points straight out sideways), and rotation.z is free.
 * The hand frame has local +y along the nub (pointing away from the body), local +x is the swing
 * axis and local +z is the swing normal, so props built in `hand` should extend along +y.
 */
(function () {
  'use strict';

  const NS = (window.AffidavitClawd = window.AffidavitClawd || {});

  /* Proportions in local units at s = 1. Mascot ratios: 1.0 wide, about 0.62 tall, 0.6 deep. */
  const W = 1,
    H = 0.66,
    D = 0.6,
    LEG_H = 0.22,
    LEG_W = 0.14,
    LEG_D = 0.2,
    SEAT_BASE = 0.12,
    ARM_LEN = 0.18,
    ARM_T = 0.19,
    EYE_W = 0.075,
    EYE_H = 0.2,
    EYE_X = 0.24,
    EYE_DY = 0.09,
    AXIS_TILT = -0.45;

  NS.createFactory = function createFactory(deps) {
    const { THREE, scene, add, std, glow, kit, rnd, C, actors, robots, byId } = deps;
    if (!THREE || !scene || !add || !std || !glow || !kit || !C || !actors || !robots || !byId)
      throw new Error('AffidavitClawd.createFactory: missing required deps');
    const B = deps.B || ((w, h, d) => new THREE.BoxGeometry(w, h, d));
    const random = rnd || Math.random;

    const TERRA = 0xd97757,
      TERRA_DARK = 0xbd5d3a;

    /* Arm swing axes: tilted about x so that negative rotation.x goes forward and up. */
    const axisR = new THREE.Vector3(0, Math.cos(AXIS_TILT), Math.sin(AXIS_TILT));
    function armHolderQuat(side) {
      const n = new THREE.Vector3(side, 0, 0),
        ax = axisR.clone().multiplyScalar(side),
        nz = new THREE.Vector3().crossVectors(ax, n);
      const m = new THREE.Matrix4().makeBasis(ax, n, nz);
      return new THREE.Quaternion().setFromRotationMatrix(m);
    }
    const holderQ = [armHolderQuat(-1), armHolderQuat(1)];

    function pivot(parent, x, y, z) {
      const p = new THREE.Group();
      p.position.set(x, y, z);
      parent.add(p);
      return p;
    }

    return function clawd(id, o) {
      o = o || {};
      const seated = !!o.seated;
      const col = new THREE.Color(C[id]),
        g = new THREE.Group();
      g.position.set(o.x || 0, o.y || 0, o.z || 0);
      g.rotation.y = o.ry || 0;
      g.scale.setScalar(o.s || 1);
      scene.add(g);
      g.userData.actor = id;

      /* materials */
      const bodyCol = new THREE.Color(TERRA),
        underCol = new THREE.Color(TERRA_DARK);
      if (o.tint !== undefined && o.tint !== null) {
        const t = new THREE.Color(o.tint);
        bodyCol.lerp(t, 0.3);
        underCol.lerp(t, 0.3);
      }
      const skinBody = std(bodyCol.getHex(), 0, 0.82, {
          emissive: bodyCol.clone().multiplyScalar(0.08),
        }),
        skinUnder = std(underCol.getHex(), 0, 0.85, {
          emissive: underCol.clone().multiplyScalar(0.08),
        }),
        eyeMat = std(0x0a0a0b, 0.1, 0.45),
        acc = std(col.getHex(), 0.25, 0.45, { emissive: col.clone(), emissiveIntensity: 0.05 }),
        vis = glow(col.clone());

      const baseY = seated ? SEAT_BASE : LEG_H;
      const head = pivot(g, 0, baseY + H / 2, 0);
      head.rotation.order = 'YXZ';

      const P = (geo, mat, x, y, z, parent) => add(geo, mat, x, y, z, parent || head);

      /* body block: origin at its base so breathing (scale.y) does not lift it off the legs */
      const bodyGeo = B(W, H, D);
      bodyGeo.translate(0, H / 2, 0);
      const chest = new THREE.Mesh(bodyGeo, [
        skinBody,
        skinBody,
        skinBody,
        skinUnder,
        skinBody,
        skinBody,
      ]);
      chest.position.set(0, -H / 2, 0);
      chest.castShadow = chest.receiveShadow = true;
      head.add(chest);

      /* eyes: dark vertical bars set wide, each with a thin accent rim for the speaker pulse */
      const ey = EYE_DY,
        ez = D / 2;
      const ek = kit();
      for (const s of [-1, 1]) {
        ek.add(B(EYE_W + 0.03, EYE_H + 0.03, 0.02), vis, s * EYE_X, ey, ez + 0.003);
        ek.add(B(EYE_W, EYE_H, 0.044), eyeMat, s * EYE_X, ey, ez + 0.012);
      }
      const eyes = new THREE.Group();
      for (const [geo, mat] of ek.geos()) {
        const m = new THREE.Mesh(geo, mat);
        m.castShadow = !mat.isMeshBasicMaterial;
        m.receiveShadow = !mat.isMeshBasicMaterial;
        eyes.add(m);
      }
      head.add(eyes);

      /* arms */
      const half = ARM_LEN / 2,
        armY = H * 0.02;
      /* octagonal prism along local x. Its flats stay inside both the nub's side faces (0.095)
         and the forearm tip (0.09 from the elbow) at any bend, so it never shows past the nub */
      const knR = (Math.min(ARM_T / 2, half) - 0.002) / Math.cos(Math.PI / 8);
      const elbowGeo = new THREE.CylinderGeometry(knR, knR, ARM_T - 0.002, 8);
      elbowGeo.rotateY(Math.PI / 8);
      elbowGeo.rotateZ(Math.PI / 2);
      const arms = [-1, 1].map((side, i) => {
        const root = pivot(head, side * (W / 2), armY, 0);
        root.quaternion.copy(holderQ[i]);
        const pv = pivot(root, 0, 0, 0),
          fo = pivot(pv, 0, half, 0),
          hand = pivot(fo, 0, half, 0);
        /* inner half starts inside the body so a swung nub never opens a gap at the shoulder */
        P(B(ARM_T, half + 0.07, ARM_T), skinBody, 0, (half - 0.06) / 2, 0, pv);
        P(B(ARM_T, half + 0.01, ARM_T), skinBody, 0, (half - 0.01) / 2, 0, fo);
        /* elbow knuckle on the fo axis: the two nub halves overlap by only 0.015, so a bend opened a
           wedge on the outside of the elbow; a prism about the swing axis fills it to within 0.007 */
        P(elbowGeo, skinBody, 0, half, 0, pv);
        return { root, pv, fo, hand };
      });

      /* legs on the root: two left, two right, a gap in the middle. The body hangs off rig.head,
         which bobs (up to about 0.03) and rolls (about 0.05 rad, 0.025 at the outer legs), so each
         leg runs LEG_TUCK up inside the body to keep the hip seam closed; the hip pivot is unchanged. */
      const LEG_TUCK = 0.07;
      const legs = [-0.4, -0.15, 0.15, 0.4].map((x) => {
        const hip = pivot(g, x, seated ? baseY + 0.02 : LEG_H, seated ? D / 2 - 0.12 : 0);
        P(B(LEG_W, LEG_H + LEG_TUCK, LEG_D), skinUnder, 0, (LEG_TUCK - LEG_H) / 2, 0, hip);
        if (seated) {
          hip.rotation.x = -1.2;
          hip.scale.y = 0.9;
        }
        return { hip };
      });

      /* attachment points, all under head */
      const mount = {
        top: pivot(head, 0, H / 2, 0),
        front: pivot(head, 0, 0, D / 2),
        back: pivot(head, 0, 0, -D / 2),
        neck: pivot(head, 0, -H / 6, D / 2),
        eyes: pivot(head, 0, ey, D / 2),
      };
      const dims = {
        w: W,
        h: H,
        d: D,
        legH: baseY,
        armLen: ARM_LEN,
        armT: ARM_T,
        eyeY: baseY + H / 2 + ey,
        eyeX: EYE_X,
        eyeW: EYE_W,
        eyeH: EYE_H,
        seated,
        top: baseY + H,
      };

      if (seated)
        arms.forEach((a) => {
          a.pv.rotation.x = -0.3;
          a.fo.rotation.x = -0.3;
        });

      const anchor = pivot(g, 0, dims.top + 0.28, 0);
      const r = {
        id,
        g,
        acc,
        vis,
        col,
        arms,
        legs,
        head,
        anchor,
        chest,
        mount,
        dims,
        y0: g.position.y,
        ph: random() * 6,
        anchorY: 0,
      };

      const tools = {
        THREE,
        P,
        B,
        std,
        glow,
        fabric: deps.fabric,
        lathe: deps.lathe,
        gearGeo: deps.gearGeo,
        brass: deps.brass,
        walnut: deps.walnut,
        jointMat: deps.jointMat,
        kit,
        inst: deps.inst,
      };
      if (typeof o.outfit === 'function') o.outfit(r, tools);

      anchor.position.y = Math.max(dims.top + 0.28, r.anchorY || 0);
      r.base = arms.map((a) => [a.pv.rotation.x, a.fo.rotation.x]);

      robots.push(r);
      byId[id] = r;
      actors[id] = {
        mats: [
          [vis, 'vis', col],
          [acc, 'acc'],
        ],
        anchor,
        g,
      };
      return r;
    };
  };
})();
