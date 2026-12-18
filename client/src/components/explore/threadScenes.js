// The drawings behind the Explore start page (ThreadArt.jsx): one line that never lifts.
// Each scene is a line of the headline, an accent colour and two drawings, left and right.
//
// A drawing is a list of points in a 300 x 270 box, from the bottom left to the bottom right.
// "x,y" is passed smoothly, "x,y!" is a corner. `dots` ([x, y, r]) are the only extra marks.
// To add one: draw it as a single line, then add a scene below with the words that bring it up.

const points = text => text.split(' ').map(point => {
  const [x, y] = point.replace('!', '').split(',').map(Number);
  return [x, y, point.endsWith('!')];
});

export const DRAWINGS = {
  bars: { line: points('0,270 18,270! 18,196! 78,196! 78,270! 112,270! 112,122! 172,122! 172,270! 206,270! 206,40! 266,40! 266,270! 300,270') },
  lens: { line: points('0,270 266,270! 180,180! 172,187 163,193 143,201 101,201 64,180 43,143 43,101 64,64 101,43 143,43 180,64 201,101 201,143 193,163 187,172 180,180! 266,270! 300,270') },
  laptop: {
    line: points('0,270 22,270! 58,222! 58,72! 242,72! 242,222! 58,222! 242,222! 278,270! 22,270! 300,270'),
    dots: [[112, 147, 9], [150, 147, 9], [188, 147, 9]],
  },
  tree: { line: points('0,236 16,236! 16,202! 84,202! 84,270! 16,270! 16,202! 50,202! 50,150! 150,150! 150,98! 116,98! 116,30! 184,30! 184,98! 150,98! 150,150! 250,150! 250,202! 216,202! 216,270! 284,270! 284,202! 250,202! 284,202! 284,236! 300,236') },
  bun: {
    line: points('0,270 30,262 48,222 84,198 124,184 128,164 100,126 102,80 134,54 152,42 164,20 148,4 130,18 142,42 170,52 200,80 202,126 174,164 178,184 218,198 252,222 270,262 300,270'),
    dots: [[146, 106, 8], [180, 106, 8]],
  },
  crop: {
    line: points('0,270 30,262 48,222 84,198 124,184 128,166 102,128 98,72 120,42 160,30 206,44 190,72 150,78 100,74! 150,78 204,74! 200,128 174,166 178,184 218,198 252,222 270,262 300,270'),
    dots: [[122, 112, 8], [156, 112, 8]],
  },
  pencil: { line: points('0,270 22,262 34,240 46,262 58,270 70,250 84,262 112,268! 126,206! 166,236! 126,206! 238,50! 278,80! 166,236! 112,268! 200,270 300,270') },
  page: { line: points('0,222 60,222 190,222 204,203 190,184 108,184 94,165 108,146 190,146 204,127 186,108 130,108! 110,108! 110,60! 60,24! 60,24! 60,270! 240,270! 240,84! 180,24! 60,24! 180,24! 180,84! 240,84! 240,270! 300,270') },
  bubble: {
    line: points('0,270 44,268! 82,204 42,138 78,62 156,38 236,62 270,130 236,194 168,214 118,212 44,268! 170,270 300,270'),
    dots: [[112, 128, 10], [156, 128, 10], [200, 128, 10]],
  },
  robot: {
    line: points('0,270 70,270 106,262 112,240! 48,240! 48,94! 150,94! 150,62! 134,52 132,34 150,24 168,34 166,52 150,62! 150,94! 252,94! 252,240! 112,240! 188,240! 194,262 230,270 300,270'),
    dots: [[112, 160, 13], [188, 160, 13]],
  },
  lotus: { line: points('0,270 90,262 150,262! 92,236 78,176 130,206 150,262! 108,190 150,108 192,190 150,262! 170,206 222,176 208,236 150,262! 210,262 300,270') },
  sitting: { line: points('0,270 90,270 214,264 276,252 270,228 214,218 188,206 182,160 194,126 170,112 160,100 184,72 172,36 146,28 120,40 112,72 138,100 128,112 104,126 116,160 112,206 86,218 30,228 24,252 86,264 190,270 300,270') },
  camera: {
    line: points('0,270 24,270! 24,96! 92,96! 112,62! 188,62! 208,96! 276,96! 276,270! 150,270! 150,238! 188,226 206,188 188,148 150,132 112,148 94,188 112,226 150,238! 150,270! 24,270! 276,270! 300,270'),
    dots: [[242, 130, 9]],
  },
  hills: { line: points('0,270 20,270! 100,150! 136,204! 196,96! 280,270! 20,270! 300,270'), dots: [[92, 72, 24]] },
  loops: { line: points('0,236 70,232 128,190 116,130 72,122 48,170 70,232 140,242 206,204 226,146 194,112 154,140 152,200 190,240 250,236 300,236') },
};

// Some{word} Meeticulous {line}: one = a person to book, thing = a course or a download.
// `typed`: these words in the search box bring the scene up. Keep them true to the line.
export const SCENES = [
  { word: 'one', line: 'to fix your SEO', colour: 'var(--ee-trace-orange)', left: 'bars', right: 'lens', typed: /\b(seo|google|rank)/i },
  { word: 'thing', line: 'to learn system design', colour: 'var(--ee-trace-teal)', left: 'laptop', right: 'tree', typed: /\b(system design|software|cod(e|ing)\b|backend|developer)/i },
  { word: 'one', line: 'to prep your interview', colour: 'var(--ee-trace-pink)', left: 'bun', right: 'crop', typed: /\b(interview|mock|mentor|career)/i },
  { word: 'thing', line: 'to polish your resume', colour: 'var(--ee-trace-purple)', left: 'pencil', right: 'page', typed: /\b(resume|cv\b|cover letter)/i },
  { word: 'one', line: 'to build your chatbot', colour: 'var(--ee-trace-yellow)', left: 'bubble', right: 'robot', typed: /\b(chat ?bot|bot\b|ai\b|automat)/i },
];
// Only when typed: the headline does not offer them on its own.
const TYPED_ONLY = [
  { word: 'one', line: 'to calm your week', colour: 'var(--ee-trace-lavender)', left: 'lotus', right: 'sitting', typed: /\b(yoga|meditat|breath|mindful)/i },
  { word: 'one', line: 'to take your photos', colour: 'var(--ee-trace-red)', left: 'camera', right: 'hills', typed: /\b(photo|camera|portrait)/i },
];
// Words we have no drawing for: the line just loops, and the headline keeps its words.
export const LOOPS = { colour: 'var(--mt-rose)', left: 'loops', right: 'loops' };

export function sceneFor(words) {
  const text = words.trim();
  return [...SCENES, ...TYPED_ONLY].find(scene => scene.typed.test(text)) || (text.length > 2 ? LOOPS : null);
}

const n = value => value.toFixed(1);

// Points to an SVG path: curves through the smooth ones, rounded elbows (radius r) at the corners.
export function trace(list, r) {
  const pull = (i, other) => {
    if (list[i][2]) return [0, 0];
    const a = list[Math.max(0, i - 1)];
    const b = list[Math.min(list.length - 1, i + 1)];
    const span = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const reach = Math.hypot(list[i][0] - list[other][0], list[i][1] - list[other][1]) * 0.35;
    return [((b[0] - a[0]) / span) * reach, ((b[1] - a[1]) / span) * reach];
  };
  let d = `M${n(list[0][0])} ${n(list[0][1])}`;
  for (let i = 0; i < list.length - 1; i += 1) {
    const [a, b, c] = [list[i], list[i + 1], list[i + 2]];
    if (!a[2] || !b[2]) {
      const [s, e] = [pull(i, i + 1), pull(i + 1, i)];
      d += `C${n(a[0] + s[0])} ${n(a[1] + s[1])} ${n(b[0] - e[0])} ${n(b[1] - e[1])} ${n(b[0])} ${n(b[1])}`;
      continue;
    }
    const before = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const after = c?.[2] ? Math.hypot(c[0] - b[0], c[1] - b[1]) : 0;
    const [ux, uy] = [(b[0] - a[0]) / before, (b[1] - a[1]) / before];
    const [vx, vy] = after ? [(c[0] - b[0]) / after, (c[1] - b[1]) / after] : [0, 0];
    // A line that turns back on itself has no elbow to round.
    if (after && Math.abs(ux * vx + uy * vy) < 0.97) {
      const q = Math.min(r, before / 2, after / 2);
      d += `L${n(b[0] - ux * q)} ${n(b[1] - uy * q)}Q${n(b[0])} ${n(b[1])} ${n(b[0] + vx * q)} ${n(b[1] + vy * q)}`;
    } else d += `L${n(b[0])} ${n(b[1])}`;
  }
  return d;
}

// Where the drawings go. `width` and `height` are the space under the buttons; the drawings
// stand on a line near its bottom and may rise beside the search box, which is `box` wide.
export function layout({ width, height, phone, box = 680 }) {
  const gap = width * (phone ? 0.045 : 0.035);
  const base = height - (phone ? 30 : Math.min(90, Math.max(40, height * 0.28)));
  const under = (base - 14) / 0.95; // fits below the buttons
  const beside = Math.min((width - box) / 2 - gap - 14, base + 130, 380);
  const size = Math.max(60, phone ? Math.min(width * 0.42, 200, under) : Math.max(beside, Math.min(width * 0.3, under)));
  return { width, base, size, phone, leftX: gap, rightX: width - gap - size, stroke: Math.max(phone ? 7 : 9, size * 0.042) };
}

// The whole line across the screen. `lean` is how far the pointer pulls it.
export function threadPath(scene, at, lean = { x: 0, y: 0 }) {
  const place = (name, x, share) => DRAWINGS[name].line.map(([px, py, corner]) => [
    x + (px / 300) * at.size + lean.x * share, at.base + ((py - 270) / 300) * at.size + lean.y * Math.abs(share), corner]);
  const left = place(scene.left, at.leftX, 0.25);
  const right = place(scene.right, at.rightX, -0.25);
  const edge = at.base - at.size * 0.06;
  const middle = at.phone ? [] : [[(left.at(-1)[0] + right[0][0]) / 2 + lean.x, at.base + at.size * 0.1 + lean.y, false]];
  return trace([[-40, edge, false], ...left, ...middle, ...right, [at.width + 40, edge, false]], at.size * 0.055);
}
