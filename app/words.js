// Word help: works out the most likely message from ALL the key chances, not just each winner.
// A plain word list in rough order of how common the words are, written for this demo. No outside service is used.
const LIST = `the i to you a and it is of that in my me for on what can have this not we do your be are with was no yes so but they he she at if or like just want need get go know all one here there how now up will out about when please help thanks thank good good time come see more water home open mail message call from him her them us our his an as by some then than who why where which would could should did does has had been am were tell say said think make take give let look find back down off over again too very well right really still much many any every other new old first last next day today tomorrow tonight morning night evening week later soon always never
ok okay hello hi hey bye sorry love feel feeling fine great nice happy sad tired hungry thirsty cold hot warm hurt hurts pain sick better worse bad stop start wait turn light lights door window tv music play song read write send reply answer question phone email text letter news page close move left scroll type word words screen computer internet picture photo photos video book story game work job school house room bed chair table kitchen bathroom car bus road food eat drink coffee tea milk juice bread rice fruit apple soup lunch dinner breakfast sleep rest wake sit stand walk run hold touch
family mother father mom dad sister brother son daughter wife husband friend friends baby child children people man woman boy girl doctor nurse medicine hospital name someone something anything nothing everything everyone nobody because before after while until into through around between under without another same different big small long short little high low full empty clean dirty easy hard fast slow early late open closed ready busy free sure maybe possible true wrong important special best only also even most few both each such own
two three four five six seven eight nine ten hundred year month hour minute minutes hours monday tuesday wednesday thursday friday saturday sunday weather rain sun sunny outside inside money pay buy sell bring put keep leave left stay visit meet meeting talk speak hear listen watch show ask try use used using change fix break broken learn teach remember forget believe hope wish care worry worried afraid excited proud sorry funny laugh cry smile live life world city country garden tree flower dog cat bird fish sea blue red green black white yellow colour
going coming doing making taking getting looking waiting working talking trying thinking eating drinking sleeping reading writing watching asked came went got made took gave found told left felt saw heard knew thought called tried done gone seen given taken written its it's i'm don't can't i'll won't that's what's let's you're didn't isn't i've couldn't
adjust pillow blanket heart head hand hands arm arms leg legs back foot feet eye eyes ear ears mouth face hair body breathe breathing cough itch itchy glass cup plate spoon shower bath toilet clothes shirt shoes socks jacket hat wheel wheelchair button volume louder quieter channel movie film show wifi password charge charger battery lamp fan air heater key keys bag box paper pen idea reason problem plan place way thing things part side end top bottom number point order list line kind lot bit half whole enough almost already yet ago away together alone against during since though`;
const seen = new Set(), rank = LIST.toLowerCase().split(/\s+/).filter((w) => w && !seen.has(w) && seen.add(w));
const weight = new Map(rank.map((w, i) => [w, 1 / (i + 12)]));
const root = { w: 0, end: 0, next: new Map() };
for (const [word, w] of weight) { let n = root; n.w += w; for (const c of word) { if (!n.next.has(c)) n.next.set(c, { w: 0, end: 0, next: new Map() }); n = n.next.get(c); n.w += w; } n.end += w; }

export const LETTERS = [..."abcdefghijklmnopqrstuvwxyz .,?!'-:"];
const FLAT = Math.log(1 / LETTERS.length), STOP = new Set([" ", ".", ",", "?", "!", "-", ":"]);
/** How likely is this character after what has been written of the current word? */
function next(node, c) {
  if (!node) return FLAT;
  if (node === root && STOP.has(c)) return Math.log(0.003);
  const share = STOP.has(c) ? (node.end / node.w) * (c === " " ? 0.86 : 0.02) : (node.next.get(c)?.w ?? 0) / node.w;
  return Math.log(0.93 * share + 0.07 / LETTERS.length);
}
const step = (node, c) => (STOP.has(c) ? root : node?.next.get(c));

/** marks: for each key pressed, the chance of every character. Returns the most likely message. */
export function helped(marks, trust = 1, width = 80) {
  let beam = [{ text: "", node: root, p: 0 }];
  for (const m of marks) {
    const all = [];
    for (const b of beam) for (const c of LETTERS) { const see = m[c] ?? 0; if (see < 1e-7) continue; all.push({ text: b.text + c, node: step(b.node, c), p: b.p + Math.log(see) + trust * next(b.node, c) }); }
    if (!all.length) return null;
    beam = all.sort((a, b) => b.p - a.p).slice(0, width);
  }
  return beam[0].text;
}
/** Up to three words that finish what has been started. */
export function finish(start) {
  const part = start.toLowerCase(); if (!part) return [];
  return rank.filter((w) => w.startsWith(part) && w !== part).sort((a, b) => weight.get(b) - weight.get(a)).slice(0, 3);
}
export const knows = (word) => weight.has(word.toLowerCase());
export const COUNT = rank.length;
