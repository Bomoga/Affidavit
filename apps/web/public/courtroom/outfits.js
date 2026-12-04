/*
 * Wardrobe for the Clawd courtroom cast (classic script, no bundler, global THREE r128).
 *
 *   window.AffidavitClawd.OUTFITS = { judge, prosecution, defense, remedy, steno, juror1, juror2, juror3 }
 *
 * Each outfit is function (rig, tools). It builds clothing, hair, hats and worn accessories only.
 * Hand-held and scene props (gavel, halo, pointer, shield, wrench) belong to the page.
 *
 * Frames. Everything is built under rig.head (a pivot at the body centre), sized from rig.dims:
 * the body spans +-w/2, +-h/2, +-d/2, the front face is z = +d/2, the eye band sits at
 * y = eyeY - legH - h/2. Sleeves and cuffs are children of arms[i].pv / fo so they follow
 * the arm animation. Garments sit 0.005 to 0.02 proud of the body surface.
 *
 * Cast conventions. Headwear straddles the body top (0.33, which breathes between 0.3234 and
 * 0.3366) rather than resting on it, so no slit opens under a hat. Touching pieces never share a
 * same-facing plane (offset 0.002 or more). Seated legs leave the body front from about y -0.25
 * at x +-(0.08 to 0.22) and +-(0.33 to 0.47), so nothing hangs there. Every role carries at least
 * one rig.acc piece (the role colour that lights when the role is active). Cloth is rough 0.8 to
 * 0.95 and non-metal, and all wardrobe materials are flat shaded.
 */
(function () {
  'use strict';

  const NS = (window.AffidavitClawd = window.AffidavitClawd || {});

  /* ---------------------------------------------------------------- shared helpers */

  function wear(rig, T) {
    const THREE = T.THREE,
      B = T.B;
    const d = rig.dims;
    const w = { d, hw: d.w / 2, hh: d.h / 2, hd: d.d / 2 };
    w.ey = d.eyeY - d.legH - w.hh;
    const cache = {};

    w.mat = function (hex, rough, metal, extra) {
      const key = [hex, rough, metal, extra ? JSON.stringify(extra) : ''].join('|');
      if (!cache[key]) {
        const m = T.std(
          hex,
          metal === undefined ? 0.04 : metal,
          rough === undefined ? 0.85 : rough,
          extra,
        );
        /* the set is lit hot with bloom and no tone mapping: pull bright cloth down so it keeps its colour */
        const peak = Math.max(m.color.r, m.color.g, m.color.b),
          k = Math.min(1, Math.max(0, (peak - 0.5) / 0.45));
        m.color.multiplyScalar(1 - 0.5 * k * k * (3 - 2 * k));
        if (m.emissive) m.emissive.multiplyScalar(0.2);
        /* one treatment for the whole cast: faceted, so low-segment curls, crowns and spikes read
           as the same blocky pixel art as the boxes instead of smooth-shaded blobs */
        m.flatShading = true;
        cache[key] = m;
      }
      return cache[key];
    };
    w.glass = (hex, opacity) =>
      w.mat(hex, 0.2, 0.1, { transparent: true, opacity, depthWrite: false });
    w.gold = w.mat(0xf1c232, 0.35, 0.2, { emissive: 0x4a3400 });

    /* a kit that merges static boxes and shapes, flushed into `parent` */
    w.parts = function (parent) {
      const k = T.kit();
      const api = {
        box(m, sx, sy, sz, x, y, z, rx, ry, rz) {
          k.add(B(sx, sy, sz), m, x, y, z, rx, ry, rz);
          return api;
        },
        geo(g, m, x, y, z, rx, ry, rz, sx, sy, sz) {
          k.add(g, m, x, y, z, rx, ry, rz, sx, sy, sz);
          return api;
        },
        done() {
          const geos = k.geos();
          if (T.inst) return T.inst(geos, 0, 0, 0, 0, 0, parent);
          const grp = new THREE.Group();
          for (const [geo, mat] of geos) {
            const m = new THREE.Mesh(geo, mat);
            m.castShadow = m.receiveShadow = true;
            grp.add(m);
          }
          parent.add(grp);
          return grp;
        },
      };
      return api;
    };

    /* four-sided pyramid whose tip points back (-z) and up by `tilt`, fanned by `yaw` */
    w.spike = function (r, h, tilt, yaw) {
      const g = new THREE.ConeGeometry(r, h, 4);
      g.rotateY(Math.PI / 4);
      g.translate(0, h / 2, 0);
      g.rotateX(tilt - Math.PI / 2);
      g.rotateY(yaw || 0);
      return g;
    };

    /* low-segment cylinder, axis along y unless `axis` is 'z' */
    w.cyl = function (r, h, seg, axis) {
      const g = new THREE.CylinderGeometry(r, r, h, seg || 8);
      if (axis === 'z') g.rotateX(Math.PI / 2);
      return g;
    };

    /* octagonal prism along local x (the swing axis) with its flats at half-width r */
    w.knuckle = function (r, len) {
      const R = r / Math.cos(Math.PI / 8);
      const g = new THREE.CylinderGeometry(R, R, len, 8);
      g.rotateY(Math.PI / 8);
      g.rotateZ(Math.PI / 2);
      return g;
    };

    /*
     * Sleeves on the arm nubs. The nub is 0.19 square, pv covers local y -0.065 to 0.095 and fo
     * covers -0.01 to 0.09 (fo sits at pv y 0.09), so the sleeve is 0.012 proud per side and stops
     * short of the tip. The upper sleeve runs from inside the body (so a raised arm never shows its
     * inner end) to pv y 0.1, past the nub's end face at 0.095 (they used to be coplanar), and a
     * knuckle prism about the elbow axis fills most of the wedge a bent elbow opens on its outer side.
     * o: sleeve (material), w (thickness at the shoulder), w2 (thickness at the wrist),
     * cuff (material or null), cw (cuff thickness), band (material or null, a garter ring).
     */
    w.sleeves = function (o) {
      rig.arms.forEach((a) => {
        const kp = w.parts(a.pv),
          kf = w.parts(a.fo);
        const w2 = o.w2 || o.w;
        kp.box(o.sleeve, o.w, 0.15, o.w, 0, 0.025, 0);
        /* flats capped at 0.078: the forearm sleeve ends 0.08 past the elbow, so a knuckle as
           wide as the sleeve would poke out of the cuff end */
        kp.geo(w.knuckle(Math.min(o.w / 2 - 0.001, 0.078), o.w - 0.002), o.sleeve, 0, 0.09, 0);
        kf.box(o.sleeve, w2, o.cuff ? 0.055 : 0.085, w2, 0, o.cuff ? 0.0225 : 0.0375, 0);
        if (o.cuff) kf.box(o.cuff, o.cw, 0.04, o.cw, 0, 0.06, 0);
        if (o.band) kp.box(o.band, o.w + 0.012, 0.035, o.w + 0.012, 0, 0.055, 0);
        kp.done();
        kf.done();
      });
    };

    /* a wrap around the lower torso from the underside up to y = top */
    w.torso = function (k, m, top, grow) {
      const g = grow === undefined ? 0.02 : grow,
        yb = -w.hh - 0.005;
      k.box(m, d.w + g, top - yb, d.d + g, 0, (top + yb) / 2, 0);
    };

    return w;
  }

  /* ---------------------------------------------------------------- judge */

  function judge(rig, T) {
    const w = wear(rig, T),
      d = w.d,
      hh = w.hh,
      hd = w.hd;
    const black = w.mat(0x17151c, 0.92),
      hem = w.mat(0x2a2733, 0.9),
      white = w.mat(0x524f49, 0.95),
      cream = w.mat(0x403d38, 0.95);
    const k = w.parts(rig.head);

    /* robe */
    const top = -hh + 0.31;
    w.torso(k, black, top, 0.04);
    /* hem hangs 0.005 below the robe's underside so the two bottom faces are not coplanar */
    k.box(hem, d.w + 0.05, 0.04, d.d + 0.05, 0, -hh + 0.01, 0);
    for (const s of [-1, 1])
      k.box(rig.acc, 0.05, top + hh - 0.01, 0.02, s * 0.17, (top - hh) / 2, hd + 0.025);

    /* jabot: a short cascade of lace tiers. The top tier clears the robe's neckline (it sat 0.001
       above it) and every tier starts at the body face instead of floating 0.0125 off it. */
    const tiers = [0.22, 0.18, 0.15, 0.11, 0.07];
    tiers.forEach((tw, i) => {
      k.box(
        i % 2 ? cream : white,
        tw,
        0.052,
        0.06,
        0,
        -0.035 - i * 0.05,
        hd + 0.035 + (i % 2 ? 0.01 : 0),
      );
    });

    /* barrister wig: cap, crown step, back tail and two rows of side curls */
    k.box(white, d.w + 0.03, 0.17, d.d + 0.03, 0, 0.355, 0);
    k.box(cream, 0.9, 0.05, 0.56, 0, 0.465, -0.02);
    /* tail sits against the back (it floated 0.025 behind it) */
    k.box(white, 0.8, 0.3, 0.1, 0, 0.21, -hd - 0.045);
    for (const s of [-1, 1]) {
      k.geo(w.cyl(0.06, 0.5, 8, 'z'), white, s * 0.565, 0.34, 0);
      /* the lower row only runs behind the shoulder: the raised bell sleeves reach y 0.27 over
         z -0.02 to 0.17, and the full-length curl ran through them */
      k.geo(w.cyl(0.06, 0.26, 8, 'z'), white, s * 0.55, 0.235, -0.16);
    }
    k.done();

    w.sleeves({ sleeve: black, w: 0.3, w2: 0.36, cuff: null });
    for (const a of rig.arms) {
      const kc = w.parts(a.fo);
      kc.box(rig.acc, 0.37, 0.018, 0.37, 0, 0.066, 0);
      kc.done();
    }

    rig.anchorY = d.top + 0.34;
  }

  /* ---------------------------------------------------------------- prosecution */

  function prosecution(rig, T) {
    const w = wear(rig, T),
      d = w.d,
      hh = w.hh,
      hd = w.hd;
    const maroon = w.mat(0x8e2340, 0.8),
      lapel = w.mat(0xab3158, 0.8),
      vest = w.mat(0x15131a, 0.7),
      button = w.mat(0x55505c, 0.4, 0.5),
      white = w.mat(0xf6f4ee, 0.95, 0, { emissive: 0x38362e }),
      shade = w.mat(0xe0dccf, 0.95),
      grey = w.mat(0x6b6468, 0.85),
      greyLit = w.mat(0x80797d, 0.85),
      part = w.mat(0x3d393c, 0.9);
    const k = w.parts(rig.head);

    /* jacket, open at the front over a black waistcoat */
    const top = -hh + 0.305;
    w.torso(k, maroon, top);
    k.box(vest, 0.36, top + hh - 0.01, 0.02, 0, (top - hh) / 2, hd + 0.015);
    /* wide stepped lapels, inner edge closing toward the centre as it goes down */
    for (const s of [-1, 1])
      [
        [0.17, 0.36],
        [0.15, 0.34],
        [0.13, 0.32],
        [0.11, 0.3],
        [0.1, 0.29],
      ].forEach(([a, b], i) => {
        const h = i === 4 ? 0.065 : 0.06;
        /* back face on the jacket front (a 0.02 lapel floated 0.005 in front of it); not deeper,
           or the top row's top would share the jacket's neckline plane */
        k.box(
          lapel,
          b - a,
          h,
          0.025,
          (s * (a + b)) / 2,
          top - 0.03 - i * 0.06 - (i === 4 ? 0.0025 : 0),
          hd + 0.0225,
        );
      });
    /* two dark waistcoat buttons */
    for (const y of [-0.215, -0.285]) k.box(button, 0.04, 0.04, 0.012, 0, y, hd + 0.03);
    /* role-colour boutonniere on the character's right lapel, mirroring the defense badge; it is
       the outfit's rig.acc piece, so it lights with the eye rims when the role is active */
    k.box(rig.acc, 0.045, 0.045, 0.012, 0.24, -0.115, hd + 0.039);

    /* large three-tier ruffled cravat: frilled tiers that widen downward */
    k.box(white, 0.2, 0.075, 0.07, 0, -0.1, hd + 0.045);
    [-0.1, 0, 0.1].forEach((x, i) =>
      k.box(
        i % 2 ? shade : white,
        0.105,
        i % 2 ? 0.085 : 0.075,
        i % 2 ? 0.1 : 0.09,
        x,
        -0.17,
        hd + 0.055,
      ),
    );
    /* the shaded frills drop 0.002 so their tops share no plane with the white frills (-0.2) or
       the lapel row behind them (-0.205) */
    [-0.16, -0.08, 0, 0.08, 0.16].forEach((x, i) =>
      k.box(
        i % 2 ? shade : white,
        0.086,
        i % 2 ? 0.1 : 0.08,
        i % 2 ? 0.11 : 0.095,
        x,
        -0.24 - (i % 2 ? 0.012 : 0),
        hd + 0.06,
      ),
    );

    /* swept grey hair, centre parted, with two long locks framing the eyes */
    k.box(grey, 0.5, 0.15, d.d + 0.02, -0.265, 0.34, 0);
    k.box(grey, 0.5, 0.15, d.d + 0.02, 0.265, 0.34, 0);
    /* the parting sits 0.002 inside the hair's front and back faces (it was coplanar with them) */
    k.box(part, 0.04, 0.13, d.d + 0.016, 0, 0.335, 0);
    for (const s of [-1, 1]) {
      /* swoops lowered 0.012: tilted, their inner ends floated 0.009 above the hair */
      k.box(greyLit, 0.4, 0.06, 0.52, s * 0.27, 0.418, -0.02, 0, 0, -s * 0.12);
      k.box(grey, 0.17, 0.06, 0.05, s * 0.1, 0.24, hd + 0.02, 0, 0, -s * 0.1);
      /* long locks, tapering and curling slightly outward. Neighbours overlap 0.005 in y, so the
         darker ones are 0.006 shallower and the outer edges are staggered: no shared faces. */
      [
        [0.38, 0.12, 0.35],
        [0.38, 0.11, 0.26],
        [0.387, 0.1, 0.17],
        [0.39, 0.085, 0.09],
        [0.4, 0.07, 0.015],
      ].forEach(([x, wd, y], i) =>
        k.box(
          i % 2 ? grey : greyLit,
          wd,
          0.095,
          i % 2 ? 0.044 : 0.05,
          s * x,
          y,
          hd + (i % 2 ? 0.023 : 0.025),
        ),
      );
    }
    /* back hair rises into the hair cap so its top is not on the body-top plane */
    k.box(grey, d.w + 0.02, 0.2, 0.05, 0, 0.24, -hd - 0.02);
    k.done();

    w.sleeves({ sleeve: maroon, w: 0.214, cuff: white, cw: 0.228 });

    rig.anchorY = d.top + 0.34;
  }

  /* ---------------------------------------------------------------- defense */

  function defense(rig, T) {
    const w = wear(rig, T),
      d = w.d,
      hh = w.hh,
      hd = w.hd;
    const blue = w.mat(0x22408f, 0.8),
      lapel = w.mat(0x3a63c6, 0.8),
      white = w.mat(0xf6f4ee, 0.95, 0, { emissive: 0x38362e }),
      pink = w.mat(0xe0306e, 0.6),
      hair = w.mat(0x14141a, 0.55),
      goldBadge = w.gold,
      goldDark = w.mat(0xa87414, 0.4, 0.7),
      dark = w.mat(0x0f1d44, 0.7);
    const k = w.parts(rig.head);

    /* jacket with a white shirt front showing between notched lapels */
    const top = -hh + 0.305;
    w.torso(k, blue, top);
    k.box(white, 0.3, 0.24, 0.02, 0, -0.15, hd + 0.015);
    k.box(dark, 0.012, 0.065, 0.012, 0, -0.3, hd + 0.016);
    for (const s of [-1, 1]) {
      [
        [0.15, 0.34],
        [0.11, 0.32],
        [0.07, 0.3],
        [0.04, 0.28],
      ].forEach(([a, b], i) => {
        /* back face on the jacket front instead of floating 0.005 in front of it */
        k.box(lapel, b - a, 0.06, 0.025, (s * (a + b)) / 2, top - 0.03 - i * 0.06, hd + 0.0225);
        /* a notch in the outer edge of the second lapel row */
        if (i === 1) k.box(blue, 0.04, 0.03, 0.022, s * 0.31, top - 0.15, hd + 0.026);
      });
    }

    /* hot pink necktie: knot, shaft, blade and point */
    k.box(pink, 0.085, 0.05, 0.03, 0, -0.05, hd + 0.035);
    k.box(pink, 0.065, 0.085, 0.02, 0, -0.115, hd + 0.035);
    k.box(pink, 0.1, 0.07, 0.02, 0, -0.19, hd + 0.035);
    k.box(pink, 0.06, 0.04, 0.02, 0, -0.245, hd + 0.035);

    /* gold badge on the character's left lapel (x negative) */
    k.geo(w.cyl(0.042, 0.014, 8), goldBadge, -0.22, -0.115, hd + 0.04, Math.PI / 2, 0, 0);
    k.box(goldDark, 0.03, 0.03, 0.006, -0.22, -0.115, hd + 0.05, 0, 0, Math.PI / 4);
    /* role-colour pocket square on the right breast, outboard of the lapel: the outfit's rig.acc piece */
    k.box(rig.acc, 0.08, 0.035, 0.012, 0.37, -0.235, hd + 0.016);

    /* swept-back black hair: a cap and several sharp spikes pointing rearward */
    k.box(hair, d.w + 0.02, 0.15, d.d + 0.02, 0, 0.335, 0);
    k.geo(w.spike(0.13, 0.62, 0.85, 0), hair, 0, 0.4, 0.05);
    for (const s of [-1, 1]) {
      k.geo(w.spike(0.12, 0.55, 0.7, -s * 0.12), hair, s * 0.24, 0.4, -0.02);
      k.geo(w.spike(0.11, 0.45, 0.4, -s * 0.34), hair, s * 0.42, 0.38, -0.06);
      k.geo(w.spike(0.08, 0.32, 0.9, -s * 0.05), hair, s * 0.13, 0.4, 0.2);
    }
    k.done();

    w.sleeves({ sleeve: blue, w: 0.214, cuff: white, cw: 0.226 });

    rig.anchorY = d.top + 0.52;
  }

  /* ---------------------------------------------------------------- remedy */

  function remedy(rig, T) {
    const w = wear(rig, T),
      d = w.d,
      hh = w.hh,
      hd = w.hd;
    const yellow = w.mat(0xf2c200, 0.6),
      yellowDark = w.mat(0xc79e00, 0.6),
      orange = w.mat(0xff6a00, 0.7),
      silver = w.mat(0xd9dde0, 0.35, 0.5),
      strap = w.mat(0x222831, 0.7),
      lens = w.mat(0x6fe3ff, 0.15, 0.3, { emissive: 0x1a6a80, emissiveIntensity: 0.5 }),
      leather = w.mat(0x5a3a1e, 0.8),
      pouch = w.mat(0x7a5230, 0.8),
      pack = w.mat(0x3b4a5a, 0.75),
      packDark = w.mat(0x2a3541, 0.75),
      metal = w.mat(0x9aa3ab, 0.35, 0.8);
    const k = w.parts(rig.head);

    /* hi-vis vest with reflective stripes, and a tool belt with pouches */
    const top = -hh + 0.305;
    w.torso(k, orange, top);
    k.box(silver, d.w + 0.03, 0.04, d.d + 0.03, 0, -0.1, 0);
    /* vertical stripes run from the belt up, under it rather than painted over its front */
    const beltTop = -0.2425;
    for (const s of [-1, 1])
      k.box(
        silver,
        0.05,
        top - 0.005 - beltTop,
        0.02,
        s * 0.2,
        (top - 0.005 + beltTop) / 2,
        hd + 0.015,
      );
    k.box(leather, d.w + 0.04, 0.055, d.d + 0.04, 0, -0.27, 0);
    k.box(w.gold, 0.07, 0.05, 0.02, 0, -0.27, hd + 0.025);
    for (const s of [-1, 1]) {
      k.box(pouch, 0.15, 0.11, 0.07, s * 0.32, -0.265, hd + 0.045);
      /* flap a little wider and taller than the pouch: same sides and top were coplanar */
      k.box(leather, 0.16, 0.034, 0.075, s * 0.32, -0.223, hd + 0.046);
    }
    k.box(metal, 0.025, 0.09, 0.025, 0.32, -0.19, hd + 0.05);
    k.box(strap, 0.04, 0.05, 0.04, 0.32, -0.13, hd + 0.05);

    /* yellow hard hat: brim, stepped dome, ridge and goggles pushed up. The brim used to rest
       exactly on the body top (y 0.33), and breathing (chest.scale.y +-1%) drops that top to
       0.3234, opening a slit under the hat; it now straddles the top (0.315 to 0.345) and wraps
       the body edge like every other hat in the cast. */
    const hy = -0.015;
    k.box(yellow, d.w + 0.04, 0.03, d.d + 0.04, 0, 0.345 + hy, 0);
    k.box(yellow, 0.56, 0.03, 0.16, 0, 0.345 + hy, hd + 0.095);
    k.box(yellow, 0.78, 0.09, 0.54, 0, 0.405 + hy, 0);
    k.box(yellow, 0.66, 0.07, 0.46, 0, 0.485 + hy, 0);
    k.box(yellowDark, 0.14, 0.05, 0.5, 0, 0.545 + hy, 0);
    k.box(strap, 0.8, 0.05, 0.56, 0, 0.405 + hy, 0);
    for (const s of [-1, 1]) {
      k.box(strap, 0.2, 0.15, 0.07, s * 0.17, 0.43 + hy, 0.27);
      k.box(lens, 0.15, 0.1, 0.03, s * 0.17, 0.43 + hy, 0.31);
    }

    /* backpack with a short antenna, set 0.005 into the back (its front face sat on it) */
    const pz = -hd - 0.095;
    k.box(pack, 0.52, 0.42, 0.2, 0, 0.0, pz);
    k.box(packDark, 0.4, 0.16, 0.06, 0, -0.1, pz - 0.12);
    /* trim band 0.005 wider than the pack: its sides were coplanar with the pack's */
    k.box(rig.acc, 0.53, 0.04, 0.205, 0, 0.12, pz);
    k.box(strap, 0.05, 0.05, 0.05, 0.17, 0.235, pz);
    k.box(metal, 0.025, 0.5, 0.025, 0.17, 0.5, pz, 0, 0, -0.1);
    k.box(rig.vis, 0.07, 0.07, 0.07, 0.22, 0.765, pz);
    k.done();

    rig.anchorY = d.top + 0.5;
  }

  /* ---------------------------------------------------------------- steno */

  function steno(rig, T) {
    const w = wear(rig, T),
      d = w.d,
      hh = w.hh,
      hd = w.hd,
      ey = w.ey;
    const white = w.mat(0xf1f0ea, 0.9, 0, { emissive: 0x38362e }),
      shade = w.mat(0xd6d5cd, 0.9),
      band = w.mat(0x1f5e3c, 0.7),
      visor = w.glass(0x2fb36a, 0.85),
      garter = w.mat(0x7a2a2a, 0.7),
      headset = w.mat(0x24262c, 0.5, 0.2),
      cup = w.mat(0x30343c, 0.5, 0.2),
      boom = w.mat(0x15171b, 0.5, 0.3);
    const k = w.parts(rig.head);

    /* white shirt with a centre seam */
    const top = -hh + 0.3;
    w.torso(k, white, top);
    k.box(shade, 0.012, top + hh - 0.01, 0.012, 0, (top - hh) / 2, hd + 0.011);

    /* green eyeshade: dark band over the brow and a translucent visor above the eyes */
    const bandY = ey + d.eyeH / 2 + 0.05;
    k.box(band, d.w + 0.02, 0.055, d.d + 0.02, 0, bandY, 0);
    /* visor tilted 0.12 down at the front; its back edge now sinks into the band (it hovered
       0.005 above it) and the rim is centred on the front edge (it floated 0.003 ahead of it) */
    const vy = bandY + 0.015,
      vt = 0.12;
    k.box(visor, 0.86, 0.02, 0.2, 0, vy, hd + 0.1, vt, 0, 0);
    k.box(
      band,
      0.88,
      0.025,
      0.02,
      0,
      vy - 0.1 * Math.sin(vt),
      hd + 0.1 + 0.1 * Math.cos(vt),
      vt,
      0,
      0,
    );

    /* headset. The arch floated 0.02 above the body top, the side straps were coplanar with the
       body sides (x = +-0.5), and the ear cups (y 0.07 to 0.27) sat in the shoulders, where the
       typing pose puts the sleeves up to y 0.155. Now: arch straddles the top across the full
       width, cups ride higher (y 0.17 to 0.33) against the sides, the arch ends on them. */
    k.box(headset, d.w + 0.1, 0.04, 0.07, 0, hh + 0.015, -0.04);
    for (const s of [-1, 1]) {
      k.box(cup, 0.1, 0.16, 0.2, s * 0.55, 0.25, -0.04);
      k.box(rig.acc, 0.012, 0.11, 0.13, s * 0.606, 0.25, -0.04);
    }
    /* boom mic from the left cup, forward along the side, across the front and down to the mic;
       0.005 proud of the cup's outer face and above its underside so no faces are shared */
    const by = 0.185;
    k.box(boom, 0.02, 0.02, 0.34, -0.605, by, 0.15);
    k.box(boom, 0.255, 0.02, 0.02, -0.4875, by, hd + 0.02);
    k.box(boom, 0.02, by - 0.02, 0.02, -0.365, (by + 0.02) / 2, hd + 0.02);
    k.box(headset, 0.07, 0.07, 0.07, -0.365, 0.0, hd + 0.03);
    k.done();

    /* white shirt sleeves with a garter ring each */
    w.sleeves({ sleeve: white, w: 0.214, cuff: shade, cw: 0.222, band: garter });
    for (const a of rig.arms) {
      const kg = w.parts(a.pv);
      /* buckle lies flat on the garter (it was a 0.06 square fin standing 0.025 off the ring) and
         sits on local -z, the face toward the front in the typing pose (+z faces back and down) */
      kg.box(w.gold, 0.05, 0.03, 0.012, 0, 0.055, -0.117);
      kg.done();
    }

    rig.anchorY = d.top + 0.32;
  }

  /* ---------------------------------------------------------------- jurors */

  function juror1(rig, T) {
    const w = wear(rig, T),
      d = w.d,
      hh = w.hh,
      hd = w.hd;
    const tweed = w.mat(0x6f6a57, 0.95),
      tweedDark = w.mat(0x4e4a3c, 0.95),
      red = w.mat(0xb23a3a, 0.95),
      cream = w.mat(0xe8dfc8, 0.95);
    const k = w.parts(rig.head);

    /* flat cap: wide crown, raised puffy top, short brim and a role-colour button. The crown's
       underside sat at 0.325, above the breathing body top's low point (0.3234); it now starts
       at 0.31 so no slit opens under the cap. */
    k.box(tweed, d.w + 0.04, 0.105, d.d + 0.04, 0, 0.3625, 0);
    k.box(tweed, 0.92, 0.06, 0.58, 0, 0.445, 0.01);
    k.box(rig.acc, 0.07, 0.04, 0.07, 0, 0.495, 0.01);
    k.box(tweedDark, 0.6, 0.03, 0.2, 0, 0.35, hd + 0.09, 0.12, 0, 0);

    /* striped knitted scarf: wrap, knot, hanging tail and fringe. Seated, the legs leave the body
       front at x +-(0.08 to 0.22) and +-(0.33 to 0.47) from about y -0.25 down; the old tail at
       x -0.26 to -0.14 hung to y -0.3975 through the inner left leg. It now hangs centred, in the
       0.16 gap between the inner legs, and stops at the fringe just below the body. */
    [red, cream, red].forEach((m, i) =>
      k.box(m, d.w + 0.03, 0.054, d.d + 0.03, 0, -0.07 - i * 0.054, 0),
    );
    k.box(cream, 0.15, 0.12, 0.06, 0, -0.12, hd + 0.04);
    [red, cream, red].forEach((m, i) =>
      k.box(m, 0.12, 0.05, 0.035, 0, -0.205 - i * 0.05, hd + 0.03),
    );
    [-0.04, 0, 0.04].forEach((x, i) =>
      k.box(i % 2 ? red : cream, 0.028, 0.035, 0.03, x, -0.3425, hd + 0.03),
    );
    k.done();

    rig.anchorY = d.top + 0.36;
  }

  function juror2(rig, T) {
    const THREE = T.THREE;
    const w = wear(rig, T),
      d = w.d,
      hh = w.hh,
      hd = w.hd,
      ey = w.ey;
    const black = w.mat(0x1c1c22, 0.6),
      vest = w.mat(0x4a2f6b, 0.8),
      frame = w.mat(0xb08a30, 0.3, 0.8),
      tint = w.glass(0xffb347, 0.2),
      gold = w.gold;
    const k = w.parts(rig.head);

    /* bowler hat: octagonal brim and band, domed crown. Lowered 0.025: the brim's underside sat
       at 0.335, so breathing (body top 0.3234 to 0.3366) opened a slit under it and then pushed
       the top through it; the brim now spans 0.31 to 0.34. */
    const bh = -0.025;
    k.geo(w.cyl(0.54, 0.03, 8), black, 0, 0.35 + bh, 0, 0, 0, 0, 1, 1, 0.68);
    k.geo(w.cyl(0.4, 0.1, 8), rig.acc, 0, 0.4 + bh, 0, 0, 0, 0, 1, 1, 0.78);
    k.geo(
      new THREE.SphereGeometry(0.4, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2),
      black,
      0,
      0.45 + bh,
      0,
      0,
      0,
      0,
      1,
      0.62,
      0.78,
    );

    /* tinted glasses: thin frames around each eye with a faint lens, plus a bridge and arms.
       The eye bars stand out to z 0.334, so the frames come forward to 0.335 and the lens sits
       clear in front (it used to cut through the eye's front face). The temple arms ran along
       the sides with nothing joining them to the frames 0.17 away; a hinge bar now does. */
    for (const s of [-1, 1]) {
      const cx = s * d.eyeX,
        zf = hd + 0.025,
        rh = d.eyeH + 0.08,
        rw = d.eyeW + 0.1,
        ty = ey + rh / 2,
        tx = d.w / 2 + 0.012;
      k.box(frame, rw, 0.022, 0.02, cx, ty, zf);
      k.box(frame, rw, 0.022, 0.02, cx, ey - rh / 2, zf);
      k.box(frame, 0.022, rh, 0.02, cx - rw / 2, ey, zf);
      k.box(frame, 0.022, rh, 0.02, cx + rw / 2, ey, zf);
      k.box(tint, rw, rh, 0.008, cx, ey, zf + 0.015);
      const ox = Math.abs(cx) + rw / 2;
      k.box(frame, tx + 0.01 - ox, 0.02, 0.02, (s * (ox + tx + 0.01)) / 2, ty, hd + 0.02);
      k.box(frame, 0.02, 0.02, 0.22, s * tx, ty, hd - 0.09);
    }
    /* bridge reaches into both inner frame bars (it stopped 0.0015 short of them) */
    k.box(frame, d.eyeX * 2 - 0.17, 0.022, 0.02, 0, ey + 0.08, hd + 0.025);

    /* plum waistcoat with brass buttons */
    const top = -hh + 0.22;
    w.torso(k, vest, top);
    for (const y of [-0.14, -0.2, -0.26]) k.box(gold, 0.03, 0.03, 0.012, 0.0, y, hd + 0.016);
    k.done();

    /* gear brooch on the waistcoat; the page spins rig.gear about z */
    const gg = T.gearGeo ? T.gearGeo(0.06, 8, 0.02) : w.cyl(0.06, 0.02, 8, 'z');
    rig.gear = T.P(gg, gold, -0.26, -0.17, hd + 0.03);

    rig.anchorY = d.top + 0.5;
  }

  function juror3(rig, T) {
    const THREE = T.THREE;
    const w = wear(rig, T),
      d = w.d,
      hh = w.hh,
      hd = w.hd;
    const knit = w.mat(0xe0a526, 0.95),
      knitDark = w.mat(0xb98414, 0.95),
      pom = w.mat(0xf1e8d2, 0.95),
      cardi = w.mat(0x4f7a5a, 0.95),
      cardiRib = w.mat(0x3d6347, 0.95),
      cream = w.mat(0xeee6d0, 0.9),
      pocket = w.mat(0x436a4d, 0.95);
    const k = w.parts(rig.head);

    /* wool beanie: ribbed cuff, stepped crown, pom */
    k.box(knit, d.w + 0.03, 0.12, d.d + 0.03, 0, 0.335, 0);
    /* ribs inset 0.005 from the cuff's top and bottom (their ends were coplanar with them) */
    for (let i = 0; i < 9; i++)
      k.box(knitDark, 0.03, 0.11, 0.012, -0.4 + i * 0.1, 0.335, hd + 0.016);
    k.box(knit, 0.9, 0.11, 0.54, 0, 0.45, 0);
    k.box(knit, 0.68, 0.07, 0.42, 0, 0.54, 0);
    k.geo(new THREE.SphereGeometry(0.1, 8, 6), pom, 0, 0.64, 0);

    /* cardigan with a cream V-neck, button placket, pockets and ribbed hem */
    const top = -hh + 0.31;
    w.torso(k, cardi, top);
    /* ribbed hem hangs 0.005 below the cardigan so their undersides are not coplanar */
    k.box(cardiRib, d.w + 0.03, 0.04, d.d + 0.03, 0, -hh + 0.01, 0);
    /* V-neck tiers start 0.005 under the neckline (the top tier's top was coplanar with it) */
    [
      [0.22, 0.06],
      [0.14, 0.12],
      [0.07, 0.18],
    ].forEach(([wd, dy]) => k.box(cream, wd, 0.06, 0.02, 0, top - dy + 0.025, hd + 0.015));
    /* placket from the V's point down to the hem rib, a touch narrower and prouder than the V
       (it shared the V tip's sides and faces over 0.015) */
    k.box(cardiRib, 0.06, 0.1, 0.022, 0, -0.25, hd + 0.017);
    /* role-colour buttons: the outfit's rig.acc piece */
    for (const y of [-0.21, -0.245, -0.28]) k.box(rig.acc, 0.03, 0.03, 0.012, 0, y, hd + 0.031);
    /* pockets raised 0.01 so they clear the seated legs, which leave the front from y -0.25 down */
    for (const s of [-1, 1]) k.box(pocket, 0.16, 0.1, 0.014, s * 0.3, -0.21, hd + 0.016);
    k.done();

    w.sleeves({ sleeve: cardi, w: 0.214, cuff: cardiRib, cw: 0.226 });

    rig.anchorY = d.top + 0.55;
  }

  NS.OUTFITS = {
    judge: judge,
    prosecution: prosecution,
    defense: defense,
    remedy: remedy,
    steno: steno,
    juror1: juror1,
    juror2: juror2,
    juror3: juror3,
  };
})();
