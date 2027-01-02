import { disc, shade, type Ctx } from "./two";
import { TAU } from "./types";

/** Small glossy pictures, drawn around 0,0 with radius r. */
type Draw = (g: Ctx, r: number) => void;
const INK = "#2b1f3a";
const blob = (g: Ctx, c: string, r: number, path: () => void) => {
  g.beginPath();
  path();
  g.closePath();
  const q = g.createLinearGradient(0, -r, 0, r);
  q.addColorStop(0, shade(c, 0.28));
  q.addColorStop(0.6, c);
  q.addColorStop(1, shade(c, -0.22));
  g.fillStyle = q;
  g.fill();
};
const shine = (g: Ctx, x: number, y: number, a: number, b: number, rot = -0.6) => {
  g.fillStyle = "rgba(255,255,255,.55)";
  g.beginPath();
  g.ellipse(x, y, a, b, rot, 0, TAU);
  g.fill();
};
const leaf = (g: Ctx, x: number, y: number, r: number, rot: number, c = "#3fae4a") => {
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  blob(g, c, r, () => {
    g.moveTo(0, 0);
    g.quadraticCurveTo(r * 0.5, -r * 0.6, r, 0);
    g.quadraticCurveTo(r * 0.5, r * 0.6, 0, 0);
  });
  g.restore();
};
const stem = (g: Ctx, pts: number[], w: number, c = "#7a4a2a") => {
  g.strokeStyle = c;
  g.lineWidth = w;
  g.lineCap = "round";
  g.beginPath();
  g.moveTo(pts[0], pts[1]);
  g.quadraticCurveTo(pts[2], pts[3], pts[4], pts[5]);
  g.stroke();
};
export const ICONS: Draw[] = [
  // Apple
  (g, r) => {
    stem(g, [0, -r * 0.45, r * 0.02, -r * 0.8, r * 0.2, -r * 0.95], r * 0.13);
    blob(g, "#f0303e", r, () => {
      g.moveTo(0, -r * 0.45);
      g.bezierCurveTo(r * 0.5, -r * 0.9, r * 1.1, -r * 0.4, r * 0.85, r * 0.25);
      g.bezierCurveTo(r * 0.7, r * 0.85, r * 0.3, r * 1.02, 0, r * 0.82);
      g.bezierCurveTo(-r * 0.3, r * 1.02, -r * 0.7, r * 0.85, -r * 0.85, r * 0.25);
      g.bezierCurveTo(-r * 1.1, -r * 0.4, -r * 0.5, -r * 0.9, 0, -r * 0.45);
    });
    leaf(g, r * 0.05, -r * 0.6, r * 0.62, -0.4);
    shine(g, -r * 0.48, -r * 0.1, r * 0.13, r * 0.26, 0.4);
  },
  // Cherries
  (g, r) => {
    stem(g, [-r * 0.42, r * 0.3, -r * 0.2, -r * 0.5, r * 0.25, -r * 0.85], r * 0.1, "#4f8a3a");
    stem(g, [r * 0.48, r * 0.35, r * 0.5, -r * 0.3, r * 0.25, -r * 0.85], r * 0.1, "#4f8a3a");
    leaf(g, r * 0.2, -r * 0.8, r * 0.75, -3.0);
    for (const [x, y] of [[-0.45, 0.42], [0.48, 0.5]]) {
      disc(g, x * r, y * r + r * 0.05, r * 0.44, "#8f0f2c");
      disc(g, x * r, y * r, r * 0.43, "#d81f48");
      shine(g, x * r - r * 0.14, y * r - r * 0.16, r * 0.12, r * 0.07);
    }
  },
  // Lemon
  (g, r) => {
    g.save();
    g.rotate(-0.5);
    blob(g, "#ffd628", r, () => {
      g.moveTo(-r * 1.02, 0);
      g.bezierCurveTo(-r * 0.75, -r * 0.2, -r * 0.6, -r * 0.72, 0, -r * 0.72);
      g.bezierCurveTo(r * 0.6, -r * 0.72, r * 0.75, -r * 0.2, r * 1.02, 0);
      g.bezierCurveTo(r * 0.75, r * 0.2, r * 0.6, r * 0.72, 0, r * 0.72);
      g.bezierCurveTo(-r * 0.6, r * 0.72, -r * 0.75, r * 0.2, -r * 1.02, 0);
    });
    shine(g, -r * 0.2, -r * 0.4, r * 0.3, r * 0.11, 0);
    g.restore();
    leaf(g, r * 0.45, -r * 0.5, r * 0.6, -0.9);
  },
  // Grapes
  (g, r) => {
    stem(g, [0, -r * 0.5, 0, -r * 0.8, r * 0.15, -r * 0.98], r * 0.12);
    for (const [x, y] of [[-0.56, -0.3], [0, -0.38], [0.56, -0.3], [-0.3, 0.12], [0.3, 0.12], [0, 0.56]]) {
      disc(g, x * r, y * r + r * 0.05, r * 0.33, "#4a1c8a");
      disc(g, x * r, y * r, r * 0.32, "#8a4be0");
      shine(g, x * r - r * 0.1, y * r - r * 0.12, r * 0.09, r * 0.06);
    }
    leaf(g, 0, -r * 0.66, r * 0.7, 2.9);
  },
  // Watermelon
  (g, r) => {
    for (const [k, c] of [[1, "#2f9a4a"], [0.86, "#eafcd8"], [0.76, "#ff4a5c"]] as [number, string][]) blob(g, c, r, () => g.arc(0, -r * 0.42, r * k * 1.08, 0, Math.PI));
    g.fillStyle = INK;
    for (const [x, y] of [[-0.45, -0.18], [0, -0.14], [0.45, -0.18], [-0.24, 0.12], [0.24, 0.12]]) {
      g.beginPath();
      g.ellipse(x * r, y * r, r * 0.06, r * 0.1, 0, 0, TAU);
      g.fill();
    }
  },
  // Star
  (g, r) => {
    blob(g, "#ffc21a", r, () => {
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * TAU - Math.PI / 2, k = i % 2 ? 0.52 : 1.04;
        g.lineTo(Math.cos(a) * r * k, Math.sin(a) * r * k + r * 0.06);
      }
    });
    for (const q of [-1, 1]) disc(g, q * r * 0.2, r * 0.02, r * 0.08, INK);
    stem(g, [-r * 0.14, r * 0.2, 0, r * 0.36, r * 0.14, r * 0.2], r * 0.07, INK);
  },
  // Heart
  (g, r) => {
    blob(g, "#ff5f94", r, () => {
      g.moveTo(0, r * 0.92);
      g.bezierCurveTo(-r * 1.5, -r * 0.1, -r * 0.85, -r * 1.25, 0, -r * 0.42);
      g.bezierCurveTo(r * 0.85, -r * 1.25, r * 1.5, -r * 0.1, 0, r * 0.92);
    });
    shine(g, -r * 0.5, -r * 0.38, r * 0.22, r * 0.13);
  },
  // Clover
  (g, r) => {
    stem(g, [0, r * 0.1, r * 0.05, r * 0.6, r * 0.3, r * 0.95], r * 0.13, "#2a7a3c");
    for (const a of [0.25, 0.75, 1.25, 1.75]) {
      g.save();
      g.rotate(a * Math.PI + Math.PI / 2);
      blob(g, "#45b854", r, () => {
        g.moveTo(0, 0);
        g.bezierCurveTo(-r * 0.75, -r * 0.35, -r * 0.5, -r * 1.05, 0, -r * 0.72);
        g.bezierCurveTo(r * 0.5, -r * 1.05, r * 0.75, -r * 0.35, 0, 0);
      });
      g.restore();
    }
    disc(g, 0, 0, r * 0.1, "#d8f5a8");
  },
  // Flower
  (g, r) => {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      disc(g, Math.cos(a) * r * 0.56, Math.sin(a) * r * 0.56 + r * 0.04, r * 0.38, "#3f6ad8");
      disc(g, Math.cos(a) * r * 0.56, Math.sin(a) * r * 0.56, r * 0.37, "#6f9bff");
    }
    disc(g, 0, 0, r * 0.36, "#e89a10");
    disc(g, 0, -r * 0.03, r * 0.32, "#ffd23f");
  },
  // Mushroom
  (g, r) => {
    blob(g, "#f7e8d0", r, () => {
      g.moveTo(-r * 0.34, 0);
      g.quadraticCurveTo(-r * 0.3, r * 0.5, -r * 0.44, r * 0.86);
      g.lineTo(r * 0.44, r * 0.86);
      g.quadraticCurveTo(r * 0.3, r * 0.5, r * 0.34, 0);
    });
    blob(g, "#e8483a", r, () => {
      g.moveTo(-r, r * 0.16);
      g.bezierCurveTo(-r, -r * 1.25, r, -r * 1.25, r, r * 0.16);
      g.quadraticCurveTo(0, r * 0.4, -r, r * 0.16);
    });
    for (const [x, y, q] of [[-0.5, -0.1, 0.16], [0.1, -0.45, 0.2], [0.58, -0.05, 0.14]]) disc(g, x * r, y * r, q * r, "#fff6ea");
  },
  // Fish
  (g, r) => {
    blob(g, "#ff8a1f", r, () => {
      g.moveTo(r * 0.35, 0);
      g.lineTo(r * 1.0, -r * 0.55);
      g.quadraticCurveTo(r * 0.8, 0, r * 1.0, r * 0.55);
    });
    blob(g, "#ffa23a", r, () => g.ellipse(-r * 0.18, 0, r * 0.82, r * 0.56, 0, 0, TAU));
    g.strokeStyle = "#ffffff";
    g.lineWidth = r * 0.17;
    g.beginPath();
    g.arc(-r * 0.75, 0, r * 0.7, -0.66, 0.66);
    g.stroke();
    disc(g, -r * 0.62, -r * 0.12, r * 0.14, "#ffffff");
    disc(g, -r * 0.65, -r * 0.11, r * 0.08, INK);
  },
  // Cupcake
  (g, r) => {
    blob(g, "#c87a3a", r, () => {
      g.moveTo(-r * 0.66, r * 0.1);
      g.lineTo(-r * 0.46, r * 0.95);
      g.lineTo(r * 0.46, r * 0.95);
      g.lineTo(r * 0.66, r * 0.1);
    });
    g.strokeStyle = "rgba(90,40,10,.4)";
    g.lineWidth = r * 0.07;
    for (const x of [-0.3, 0, 0.3]) {
      g.beginPath();
      g.moveTo(x * r * 1.1, r * 0.25);
      g.lineTo(x * r * 0.85, r * 0.88);
      g.stroke();
    }
    for (const [y, w] of [[0.1, 0.82], [-0.24, 0.62], [-0.54, 0.38]]) {
      blob(g, "#ff8ac4", r * 0.5, () => g.ellipse(0, y * r, w * r, r * 0.25, 0, 0, TAU));
    }
    disc(g, 0, -r * 0.82, r * 0.17, "#e8203c");
    shine(g, -r * 0.36, -r * 0.02, r * 0.16, r * 0.06, 0);
  },
  // Gem
  (g, r) => {
    blob(g, "#22c8e8", r, () => {
      for (const [x, y] of [[-0.58, -0.66], [0.58, -0.66], [0.98, -0.14], [0, 0.92], [-0.98, -0.14]]) g.lineTo(x * r, y * r);
    });
    g.fillStyle = "rgba(255,255,255,.4)";
    g.beginPath();
    for (const [x, y] of [[-0.58, -0.66], [-0.1, -0.66], [-0.4, -0.14], [-0.98, -0.14]]) g.lineTo(x * r, y * r);
    g.fill();
    g.fillStyle = "rgba(0,60,110,.25)";
    g.beginPath();
    for (const [x, y] of [[0.4, -0.14], [0.98, -0.14], [0, 0.92]]) g.lineTo(x * r, y * r);
    g.fill();
  },
  // Moon
  (g, r) => {
    blob(g, "#ffe08a", r, () => {
      g.arc(0, 0, r * 0.95, 0.9, 4.6);
      g.quadraticCurveTo(-r * 0.55, r * 0.15, r * 0.59, r * 0.744);
    });
    disc(g, -r * 0.55, r * 0.15, r * 0.1, "#f0bf4a");
    disc(g, -r * 0.3, r * 0.52, r * 0.08, "#f0bf4a");
    for (const [x, y, q] of [[0.45, -0.3, 0.13], [0.75, 0.15, 0.08]]) disc(g, x * r, y * r, q * r, "#ffd23f");
  },
  // Bell
  (g, r) => {
    disc(g, 0, r * 0.72, r * 0.2, "#a8690c");
    disc(g, 0, -r * 0.84, r * 0.14, "#e8a51a");
    blob(g, "#ffb81f", r, () => {
      g.moveTo(-r * 0.86, r * 0.62);
      g.bezierCurveTo(-r * 0.5, r * 0.3, -r * 0.72, -r * 0.8, 0, -r * 0.8);
      g.bezierCurveTo(r * 0.72, -r * 0.8, r * 0.5, r * 0.3, r * 0.86, r * 0.62);
    });
    shine(g, -r * 0.28, -r * 0.22, r * 0.1, r * 0.32, 0.15);
  },
  // Balloon
  (g, r) => {
    stem(g, [0, r * 0.5, r * 0.2, r * 0.75, -r * 0.05, r], r * 0.06, "#8a7a9a");
    blob(g, "#a86bff", r, () => g.ellipse(0, -r * 0.24, r * 0.66, r * 0.76, 0, 0, TAU));
    blob(g, "#8a4be0", r, () => {
      g.moveTo(0, r * 0.46);
      g.lineTo(-r * 0.14, r * 0.64);
      g.lineTo(r * 0.14, r * 0.64);
    });
    shine(g, -r * 0.26, -r * 0.54, r * 0.12, r * 0.22, 0.5);
  },
];
