// Original flat illustrations. Faceless figures, no likeness of any real person.

const bg = (a, b, id) =>
  `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">
  <stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs>
  <rect width="400" height="220" fill="url(#${id})"/>`;

// head at (x,y); lean tilts the figure; arm is an optional path
const person = (x, y, color, lean = 0, arm = "") =>
  `<g transform="rotate(${lean} ${x} ${y + 100})">
  <path d="M${x - 34} 220 Q${x - 32} ${y + 28} ${x} ${y + 26} Q${x + 32} ${y + 28} ${x + 34} 220Z" fill="${color}"/>
  <circle cx="${x}" cy="${y}" r="23" fill="${color}"/>
  ${arm ? `<path d="${arm}" stroke="${color}" stroke-width="15" stroke-linecap="round" fill="none"/>` : ""}
  </g>`;

const heart = (x, y, s, c = "#e0447f") =>
  `<path transform="translate(${x} ${y}) scale(${s})" fill="${c}"
  d="M0 8 C-14 -6 -30 8 0 30 C30 8 14 -6 0 8Z"/>`;

const A = "#6b2d6b", B = "#c2466f";

const scenes = {
  phone: () => bg("#2d1b4e", "#7a3b78", "g1") +
    `<rect x="140" y="20" width="120" height="190" rx="18" fill="#fff"/>
    <rect x="152" y="48" width="78" height="28" rx="12" fill="#ffd9e8"/>
    <rect x="170" y="86" width="80" height="28" rx="12" fill="#d1ffd6"/>
    <rect x="152" y="124" width="62" height="28" rx="12" fill="#ffd9e8"/>
    <path d="M215 170l8 8 14-16M227 176l3 3 14-16" stroke="#3b9bdc" stroke-width="3" fill="none"/>`,
  door: () => bg("#ffe3c2", "#f7a9b8", "g2") +
    `<rect x="220" y="30" width="100" height="190" rx="6" fill="#8a4b32"/>
    <circle cx="238" cy="130" r="6" fill="#f4c96b"/>` +
    person(140, 90, A, 4, "M160 140 Q190 135 208 112") +
    `<text x="120" y="50" font-size="22" fill="#6b2d6b">knock knock</text>`,
  laugh: () => bg("#fff1b8", "#ffb48a", "g3") + person(140, 90, A, -10) + person(260, 90, B, 10) +
    `<g font-size="24" fill="#7a2458"><text x="75" y="55">ha ha!</text><text x="275" y="50">haha</text></g>` +
    heart(200, 40, 0.8),
  rain: () => bg("#4a5578", "#8f8fb3", "g4") +
    Array.from({ length: 28 }, (_, i) =>
      `<path d="M${(i * 47) % 400} ${(i * 29) % 120}l-6 18" stroke="#dbe6ff" stroke-width="2"/>`).join("") +
    `<path d="M110 82 Q200 0 290 82Z" fill="#e0447f"/><path d="M200 80V150" stroke="#333" stroke-width="4"/>` +
    person(172, 108, A, 3) + person(228, 108, B, -3),
  night: () => bg("#10133a", "#4b3a75", "g5") +
    `<circle cx="330" cy="50" r="26" fill="#fff3c4"/><circle cx="342" cy="42" r="24" fill="#1c1c48"/>` +
    person(110, 105, "#c9a0dc", 6) +
    `<ellipse cx="220" cy="65" rx="70" ry="38" fill="#fff" opacity=".9"/>
    <circle cx="160" cy="100" r="8" fill="#fff" opacity=".9"/>` + heart(220, 45, 0.9),
  hug: () => bg("#ffd3e2", "#c9a7ff", "g6") +
    person(172, 85, A, 8) + person(228, 85, B, -8) +
    `<path d="M165 135 Q215 165 252 132" stroke="${A}" stroke-width="15" stroke-linecap="round" fill="none"/>
    <path d="M235 152 Q185 185 148 150" stroke="${B}" stroke-width="15" stroke-linecap="round" fill="none"/>` +
    heart(200, 22, 1),
  tenant: () => bg("#d9f3ff", "#ffd9ec", "g7") +
    `<path d="M90 110L200 30l110 80v100H90Z" fill="#fff"/>
    <path d="M70 118L200 22l130 96" stroke="#c2466f" stroke-width="14" fill="none" stroke-linecap="round"/>` +
    heart(200, 100, 2) + `<text x="140" y="196" font-size="20" fill="#6b2d6b">rent: unpaid</text>`,
  friends: () => bg("#e6e0ff", "#ffcfd8", "g8") +
    person(80, 95, "#8a7bb0", 8) + person(150, 100, "#a592c4", -4) + person(300, 90, A) +
    `<rect x="85" y="28" width="90" height="34" rx="14" fill="#fff"/>
    <text x="104" y="50" font-size="18" fill="#6b2d6b">psst…</text>`,
  heartbreak: () => bg("#3b2347", "#94486a", "g9") + heart(200, 45, 4) +
    `<path d="M203 80l-16 34 22 18-14 36" stroke="#3b2347" stroke-width="8" fill="none"/>`,
  bridge: () => bg("#b9d8ff", "#ffd2b0", "g10") +
    `<path d="M0 170H150M250 170H400" stroke="#6b4a3a" stroke-width="14"/>` +
    person(90, 60, A) + person(310, 60, B),
  letter: () => bg("#ffe9d6", "#f4c2d7", "g11") +
    `<rect x="100" y="55" width="200" height="130" rx="10" fill="#fff"/>
    <path d="M100 62l100 70 100-70" stroke="#c2466f" stroke-width="4" fill="none"/>` + heart(200, 120, 1.1),
  sunrise: () => bg("#8fb7ff", "#ffc48c", "g12") +
    `<circle cx="200" cy="175" r="60" fill="#ffe27a"/><rect y="175" width="400" height="45" fill="#7a3b78"/>` +
    person(110, 100, "#4a1f4a") + person(290, 100, "#4a1f4a"),
  // the kiss the story keeps postponing: close, not touching
  almost: () => bg("#ffb3c8", "#7a3b78", "g13") +
    person(165, 92, A, 9) + person(235, 92, B, -9) + heart(200, 30, 1, "#fff")
};

// chapter three is where the postponed kiss comes up, so it gets a second picture
export const extraArt = { c03: "almost" };

export function art(name) {
  const scene = scenes[name] || scenes.letter;
  return `<svg viewBox="0 0 400 220" role="img" aria-label="${name} illustration"
  xmlns="http://www.w3.org/2000/svg">${scene()}</svg>`;
}
