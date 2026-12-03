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

    /*
     * Sleeves on the arm nubs. The nub is 0.19 square, pv covers local y -0.065 to 0.095 and fo
     * covers -0.01 to 0.09, so the sleeve is 0.012 proud per side and stops short of the tip.
     * o: sleeve (material), w (thickness at the shoulder), w2 (thickness at the wrist),
     * cuff (material or null), cw (cuff thickness), band (material or null, a garter ring).
     */
    w.sleeves = function (o) {
      rig.arms.forEach((a) => {
        const kp = w.parts(a.pv),
          kf = w.parts(a.fo);
        const w2 = o.w2 || o.w;
        kp.box(o.sleeve, o.w, 0.115, o.w, 0, 0.0375, 0);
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
    k.box(hem, d.w + 0.05, 0.04, d.d + 0.05, 0, -hh + 0.02, 0);
    for (const s of [-1, 1])
      k.box(rig.acc, 0.05, top + hh - 0.01, 0.02, s * 0.17, (top - hh) / 2, hd + 0.025);

    /* jabot: a short cascade of lace tiers */
    const tiers = [0.22, 0.18, 0.15, 0.11, 0.07];
    tiers.forEach((tw, i) => {
      k.box(
        i % 2 ? cream : white,
        tw,
        0.052,
        0.055,
        0,
        -0.045 - i * 0.05,
        hd + 0.04 + (i % 2 ? 0.01 : 0),
      );
    });

    /* barrister wig: cap, crown step, back tail and two rows of side curls */
    k.box(white, d.w + 0.03, 0.17, d.d + 0.03, 0, 0.355, 0);
    k.box(cream, 0.9, 0.05, 0.56, 0, 0.465, -0.02);
    k.box(white, 0.8, 0.3, 0.1, 0, 0.21, -hd - 0.075);
    for (const s of [-1, 1])
      for (const [y, x] of [
        [0.34, 0.565],
        [0.235, 0.56],
      ])
        k.geo(w.cyl(0.06, 0.5, 8, 'z'), white, s * x, y, 0);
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
        k.box(
          lapel,
          b - a,
          h,
          0.02,
          (s * (a + b)) / 2,
          top - 0.03 - i * 0.06 - (i === 4 ? 0.0025 : 0),
          hd + 0.025,
        );
      });
    /* two dark waistcoat buttons */
    for (const y of [-0.215, -0.285]) k.box(button, 0.04, 0.04, 0.012, 0, y, hd + 0.03);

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
    [-0.16, -0.08, 0, 0.08, 0.16].forEach((x, i) =>
      k.box(
        i % 2 ? shade : white,
        0.086,
        i % 2 ? 0.1 : 0.08,
        i % 2 ? 0.11 : 0.095,
        x,
        -0.24 - (i % 2 ? 0.01 : 0),
        hd + 0.06,
      ),
    );

    /* swept grey hair, centre parted, with two long locks framing the eyes */
    k.box(grey, 0.5, 0.15, d.d + 0.02, -0.265, 0.34, 0);
    k.box(grey, 0.5, 0.15, d.d + 0.02, 0.265, 0.34, 0);
    k.box(part, 0.04, 0.13, d.d + 0.02, 0, 0.335, 0);
    for (const s of [-1, 1]) {
      k.box(greyLit, 0.4, 0.06, 0.52, s * 0.27, 0.43, -0.02, 0, 0, -s * 0.12);
      k.box(grey, 0.17, 0.06, 0.05, s * 0.1, 0.24, hd + 0.02, 0, 0, -s * 0.1);
      /* long locks, tapering and curling slightly outward */
      [
        [0.38, 0.12, 0.35],
        [0.38, 0.11, 0.26],
        [0.385, 0.1, 0.17],
        [0.39, 0.085, 0.09],
        [0.4, 0.07, 0.015],
      ].forEach(([x, wd, y], i) =>
        k.box(i % 2 ? grey : greyLit, wd, 0.095, 0.05, s * x, y, hd + 0.025),
      );
    }
    k.box(grey, d.w + 0.02, 0.2, 0.05, 0, 0.23, -hd - 0.02);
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
        k.box(lapel, b - a, 0.06, 0.02, (s * (a + b)) / 2, top - 0.03 - i * 0.06, hd + 0.025);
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
    for (const s of [-1, 1])
      k.box(silver, 0.05, top + hh - 0.01, 0.02, s * 0.2, (top - hh) / 2, hd + 0.015);
    k.box(leather, d.w + 0.04, 0.055, d.d + 0.04, 0, -0.27, 0);
    k.box(w.gold, 0.07, 0.05, 0.02, 0, -0.27, hd + 0.025);
    for (const s of [-1, 1]) {
      k.box(pouch, 0.15, 0.11, 0.07, s * 0.32, -0.265, hd + 0.045);
      k.box(leather, 0.15, 0.03, 0.075, s * 0.32, -0.225, hd + 0.046);
    }
    k.box(metal, 0.025, 0.09, 0.025, 0.32, -0.19, hd + 0.05);
    k.box(strap, 0.04, 0.05, 0.04, 0.32, -0.13, hd + 0.05);

    /* yellow hard hat: brim, stepped dome, ridge and goggles pushed up */
    k.box(yellow, 0.9, 0.03, 0.64, 0, 0.345, 0);
    k.box(yellow, 0.56, 0.03, 0.16, 0, 0.345, hd + 0.1);
    k.box(yellow, 0.78, 0.09, 0.54, 0, 0.405, 0);
    k.box(yellow, 0.66, 0.07, 0.46, 0, 0.485, 0);
    k.box(yellowDark, 0.14, 0.05, 0.5, 0, 0.545, 0);
    k.box(strap, 0.8, 0.05, 0.56, 0, 0.405, 0);
    for (const s of [-1, 1]) {
      k.box(strap, 0.2, 0.15, 0.07, s * 0.17, 0.43, 0.27);
      k.box(lens, 0.15, 0.1, 0.03, s * 0.17, 0.43, 0.31);
    }

    /* backpack with a short antenna */
    k.box(pack, 0.52, 0.42, 0.2, 0, 0.0, -hd - 0.1);
    k.box(packDark, 0.4, 0.16, 0.06, 0, -0.1, -hd - 0.22);
    k.box(rig.acc, 0.52, 0.04, 0.205, 0, 0.12, -hd - 0.1);
    k.box(strap, 0.05, 0.05, 0.05, 0.17, 0.235, -hd - 0.1);
    k.box(metal, 0.025, 0.5, 0.025, 0.17, 0.5, -hd - 0.1, 0, 0, -0.1);
    k.box(rig.vis, 0.07, 0.07, 0.07, 0.22, 0.765, -hd - 0.1);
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
    k.box(visor, 0.86, 0.02, 0.2, 0, bandY + 0.03, hd + 0.1, 0.12, 0, 0);
    k.box(band, 0.88, 0.025, 0.02, 0, bandY + 0.028 - 0.002, hd + 0.2 + 0.012, 0.12, 0, 0);

    /* headset: arch over the top, ear cups, boom mic */
    k.box(headset, d.w - 0.04, 0.04, 0.07, 0, hh + 0.04, -0.04);
    for (const s of [-1, 1]) {
      k.box(headset, 0.04, 0.15, 0.07, s * (0.5 - 0.02), hh - 0.03, -0.04);
      k.box(cup, 0.1, 0.2, 0.2, s * 0.55, 0.17, -0.04);
      k.box(rig.acc, 0.012, 0.13, 0.13, s * 0.607, 0.17, -0.04);
    }
    k.box(boom, 0.02, 0.02, 0.32, -0.575, 0.1, 0.14);
    k.box(boom, 0.22, 0.02, 0.02, -0.47, 0.1, 0.3);
    k.box(boom, 0.02, 0.1, 0.02, -0.37, 0.07, 0.3, 0, 0, 0.2);
    k.box(headset, 0.07, 0.07, 0.07, -0.355, 0.0, 0.32);
    k.done();

    /* white shirt sleeves with a garter ring each */
    w.sleeves({ sleeve: white, w: 0.214, cuff: shade, cw: 0.222, band: garter });
    for (const a of rig.arms) {
      const kg = w.parts(a.pv);
      kg.box(w.gold, 0.06, 0.012, 0.06, 0, 0.055, 0.108);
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

    /* flat cap: wide crown, raised puffy top, short brim and a button */
    k.box(tweed, d.w + 0.04, 0.09, d.d + 0.04, 0, 0.37, 0);
    k.box(tweed, 0.92, 0.06, 0.58, 0, 0.445, 0.01);
    k.box(tweedDark, 0.07, 0.04, 0.07, 0, 0.495, 0.01);
    k.box(tweedDark, 0.6, 0.03, 0.2, 0, 0.35, hd + 0.09, 0.12, 0, 0);

    /* striped knitted scarf: wrap, knot, hanging tail and fringe */
    [red, cream, red].forEach((m, i) =>
      k.box(m, d.w + 0.03, 0.054, d.d + 0.03, 0, -0.07 - i * 0.054, 0),
    );
    k.box(cream, 0.15, 0.12, 0.06, -0.2, -0.12, hd + 0.04);
    [red, cream, red, cream].forEach((m, i) =>
      k.box(m, 0.12, 0.055, 0.035, -0.2, -0.205 - i * 0.055, hd + 0.03),
    );
    [-0.245, -0.2, -0.155].forEach((x, i) =>
      k.box(i % 2 ? red : cream, 0.03, 0.035, 0.03, x, -0.345 + 0.018, hd + 0.03),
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

    /* bowler hat: octagonal brim and band, domed crown */
    k.geo(w.cyl(0.54, 0.03, 8), black, 0, 0.35, 0, 0, 0, 0, 1, 1, 0.68);
    k.geo(w.cyl(0.4, 0.1, 8), rig.acc, 0, 0.4, 0, 0, 0, 0, 1, 1, 0.78);
    k.geo(
      new THREE.SphereGeometry(0.4, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2),
      black,
      0,
      0.45,
      0,
      0,
      0,
      0,
      1,
      0.62,
      0.78,
    );

    /* tinted glasses: thin frames around each eye with a faint lens, plus a bridge and arms */
    for (const s of [-1, 1]) {
      const cx = s * d.eyeX,
        zf = hd + 0.02,
        rh = d.eyeH + 0.08,
        rw = d.eyeW + 0.1;
      k.box(frame, rw, 0.022, 0.02, cx, ey + rh / 2, zf);
      k.box(frame, rw, 0.022, 0.02, cx, ey - rh / 2, zf);
      k.box(frame, 0.022, rh, 0.02, cx - rw / 2, ey, zf);
      k.box(frame, 0.022, rh, 0.02, cx + rw / 2, ey, zf);
      k.box(tint, rw, rh, 0.008, cx, ey, zf + 0.014);
      k.box(frame, 0.02, 0.02, 0.2, s * (d.w / 2 + 0.012), ey + rh / 2, hd - 0.1);
    }
    k.box(frame, d.eyeX * 2 - 0.2, 0.022, 0.02, 0, ey + 0.08, hd + 0.02);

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
    for (let i = 0; i < 9; i++)
      k.box(knitDark, 0.03, 0.12, 0.012, -0.4 + i * 0.1, 0.335, hd + 0.016);
    k.box(knit, 0.9, 0.11, 0.54, 0, 0.45, 0);
    k.box(knit, 0.68, 0.07, 0.42, 0, 0.54, 0);
    k.geo(new THREE.SphereGeometry(0.1, 8, 6), pom, 0, 0.64, 0);

    /* cardigan with a cream V-neck, button placket, pockets and ribbed hem */
    const top = -hh + 0.31;
    w.torso(k, cardi, top);
    k.box(cardiRib, d.w + 0.03, 0.04, d.d + 0.03, 0, -hh + 0.02, 0);
    [
      [0.22, 0.06],
      [0.14, 0.12],
      [0.07, 0.18],
    ].forEach(([wd, dy]) => k.box(cream, wd, 0.06, 0.02, 0, top - dy + 0.03 - 0.0, hd + 0.015));
    k.box(cardiRib, 0.07, 0.15, 0.02, 0, -0.26, hd + 0.015);
    for (const y of [-0.2, -0.255, -0.31]) k.box(cream, 0.035, 0.035, 0.012, 0, y, hd + 0.027);
    for (const s of [-1, 1]) k.box(pocket, 0.16, 0.1, 0.014, s * 0.3, -0.22, hd + 0.016);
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
