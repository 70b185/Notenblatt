// Kleiner XML-Leser, genug für MusicXML: Elemente, Attribute, Text. Keine externen Verweise.

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const text = s => s.replace(/&(#x?[0-9a-f]+|\w+);/gi, (m, e) => (e[0] === '#' ? String.fromCodePoint(Math.min(0x10ffff, parseInt(e[1] === 'x' || e[1] === 'X' ? e.slice(2) : e.slice(1), e[1] === 'x' || e[1] === 'X' ? 16 : 10) || 32)) : ENT[e] ?? m));

class Node {
  constructor(name) { this.name = name; this.attr = {}; this.kids = []; this.text = ''; }
  /** erstes Kind mit diesem Namen (Pfad mit / möglich) */
  get(path) { let n = this; for (const p of path.split('/')) { n = n.kids.find(k => k.name === p); if (!n) return null; } return n; }
  all(name) { return this.kids.filter(k => k.name === name); }
  has(name) { return this.kids.some(k => k.name === name); }
  str(path) { return this.get(path)?.text.trim() ?? ''; }
  num(path, def = 0) { const v = parseFloat(this.str(path)); return Number.isFinite(v) ? v : def; }
}

export function parseXML(src) {
  const root = new Node('#'), stack = [root], re = /<!--[\s\S]*?-->|<!\[CDATA\[([\s\S]*?)\]\]>|<\?[\s\S]*?\?>|<!DOCTYPE[^>[]*(?:\[[^\]]*\])?[^>]*>|<\/([^\s>]+)\s*>|<([^\s/>]+)((?:\s+[^\s=>]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>|([^<]+)/g;
  let m;
  while ((m = re.exec(src))) {
    const top = stack.at(-1);
    if (m[1] !== undefined) top.text += m[1];
    else if (m[2]) { if (stack.length > 1 && top.name === m[2]) stack.pop(); else throw new Error('Die XML-Datei ist beschädigt.'); }
    else if (m[3]) {
      const n = new Node(m[3]);
      for (const a of m[4].matchAll(/([^\s=]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) n.attr[a[1]] = text(a[2] ?? a[3]);
      top.kids.push(n);
      if (!m[5]) stack.push(n);
    } else if (m[6]) top.text += text(m[6]);
  }
  if (stack.length !== 1) throw new Error('Die XML-Datei ist unvollständig.');
  return root;
}
export const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');
