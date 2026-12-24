// The small pretend computer. Every command is a plain step from one state to the next, so a route to the goal can be found from anywhere.
export const COMMANDS = ["Up", "Down", "Open", "Back", "Home", "Page up", "Page down", "Read aloud"];
const MAIL = [["Clinic", "Your visit is on Tuesday at 10", "Please bring your medicine list. The entrance on the north side is open."], ["Sara", "Dinner on Friday?", "We are cooking at home on Friday at seven. Will you come?"], ["Library", "Your book is ready", "You can pick it up any day this week before six."]];
const REPLIES = ["Yes, I'd love to", "Sorry, I can't", "Can we do another day?"];
const NEWS = ["The city opens its new river path this weekend. It runs for four kilometres and is flat all the way.", "There are benches every two hundred metres, and the ferry stop now has a ramp.", "Work on the second part starts in spring."];
export const start = () => ({ at: "home", on: 0, page: 0, mail: -1, sent: "" });
export function view(s) {
  if (s.at === "home") return { title: "Home", items: [["Mail", "3 messages"], ["News", "1 new story"]] };
  if (s.at === "mail") return { title: "Mail", items: MAIL.map((m) => [m[0], m[1]]) };
  if (s.at === "message") return { title: `${MAIL[s.mail][0]}: ${MAIL[s.mail][1]}`, text: MAIL[s.mail][2], items: s.mail === 1 ? REPLIES.map((r) => [r, "Send this reply"]) : [] };
  if (s.at === "sent") return { title: "Reply sent to Sara", text: `"${s.sent}"`, items: [] };
  return { title: "New river path opens", text: NEWS[s.page], items: [], foot: `Page ${s.page + 1} of ${NEWS.length}` };
}
export function step(s, c) {
  const n = view(s).items.length, to = (x) => ({ ...s, on: 0, page: 0, ...x });
  if (c === "Home") return to({ at: "home" });
  if (c === "Up" || c === "Down") return n ? { ...s, on: Math.max(0, Math.min(n - 1, s.on + (c === "Up" ? -1 : 1))) } : s;
  if (c.startsWith("Page")) return s.at === "news" ? { ...s, page: Math.max(0, Math.min(NEWS.length - 1, s.page + (c === "Page up" ? -1 : 1))) } : s;
  if (c === "Back") return s.at === "message" ? to({ at: "mail", on: s.mail }) : to({ at: s.at === "sent" ? "mail" : "home" });
  if (c === "Open") { if (s.at === "home") return to({ at: s.on ? "news" : "mail" }); if (s.at === "mail") return to({ at: "message", mail: s.on }); if (s.at === "message" && n) return to({ at: "sent", sent: REPLIES[s.on] }); }
  return s;
}
/** The next command on the shortest way to the goal. */
export function route(from, done = (s) => s.at === "sent" && s.sent === REPLIES[0]) {
  if (done(from)) return null; const seen = new Set([JSON.stringify(from)]), line = [[from, null]];
  while (line.length) { const [s, first] = line.shift(); for (const c of ["Open", "Down", "Up", "Back", "Home"]) { const t = step(s, c), id = JSON.stringify(t); if (seen.has(id)) continue; seen.add(id); if (done(t)) return first ?? c; line.push([t, first ?? c]); } }
  return null;
}
