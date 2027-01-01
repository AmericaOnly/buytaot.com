// buytaot.com/affiliate — sign-up page and affiliate dashboard.
// Accounts, claims and purchase checks live in the TAOT tracker (affiliates.js there).
import { giveawayConfig } from "./giveaways-data.js";

const API = `${import.meta.env.DEV ? `http://${location.hostname}:4747` : giveawayConfig.trackerUrl}/public/affiliate/`;
const TAOT = "0x7f2f00e54dcaa8b248bdfd75da2ae859d4d8ff3e";
const COINBASE = `https://www.coinbase.com/price/taot-base-${TAOT}`;
const MILESTONES = [[5, "Bronze"], [10, "Silver"], [25, "Gold"]];
const KEY = "taot-affiliate", INVITE = "taot-affiliate-invite";

const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const usd = (n) => n.toLocaleString("en-US", { style: "currency", currency: "USD" });
const taot = (n) => `${n.toLocaleString("en-US", { maximumFractionDigits: 2 })} TAOT`;
const add = (list) => Math.round(list.reduce((n, x) => n + x.coins, 0) * 1e4) / 1e4;
const day = (ms) => new Date(ms).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
const phoneText = (p) => String(p ?? "").replace(/^\+1(\d{3})(\d{3})(\d{4})$/, "($1) $2-$3");
const short = (a) => `${a.slice(0, 6)}…${a.slice(-4)}`;
const app = $('[data-view="app"]');

let store = null; // some private windows block saved sign-ins; then it lasts until the page closes
try { store = window.localStorage; } catch {}
let token = store?.getItem(KEY) || null;
function setToken(value) {
  token = value;
  try { value ? store?.setItem(KEY, value) : store?.removeItem(KEY); } catch {}
}

// The affiliate who invited this visitor to join. Kept until they finish signing up.
let inviter = null;
try { inviter = JSON.parse(store?.getItem(INVITE) || "null"); } catch {}
function setInviter(value) {
  inviter = value;
  try { value ? store?.setItem(INVITE, JSON.stringify(value)) : store?.removeItem(INVITE); } catch {}
}

async function api(path, body) {
  const headers = { ...(token && { authorization: `Bearer ${token}` }), ...(body && { "content-type": "application/json" }) };
  let r;
  try {
    r = await fetch(API + path, { method: body ? "POST" : "GET", headers, body: body && JSON.stringify(body) });
  } catch {
    throw new Error("We can't reach the server. Check your connection and try again.");
  }
  const data = await r.json().catch(() => ({}));
  if (r.ok) return data;
  if (r.status === 401 && token) { setToken(null); showLanding(); }
  throw Object.assign(new Error(data.error || "Something went wrong. Please try again."), { status: r.status });
}

/** Runs a form's work with its button disabled, and shows any problem under it. */
function onSubmit(form, busyText, work) {
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const button = $('[type="submit"]', form), label = button.textContent, msg = $(".aff-msg", form);
    button.disabled = true;
    button.textContent = busyText;
    msg.hidden = true;
    try { await work(new FormData(form), msg); } catch (error) {
      msg.className = "aff-msg";
      msg.textContent = error.message;
      msg.hidden = false;
    } finally { button.disabled = false; button.textContent = label; }
  });
}

// ---------- landing and sign-in ----------
const emailForm = $('[data-form="email"]'), codeForm = $('[data-form="code"]');
let email = "";
function showLanding() {
  app.hidden = true;
  app.innerHTML = "";
  $('[data-view="landing"]').hidden = false;
  drawInviter();
  emailForm.hidden = false;
  codeForm.hidden = true;
}
onSubmit(emailForm, "Sending…", async (f) => {
  email = String(f.get("email")).trim();
  await api("code", { email });
  $("[data-email]").textContent = email;
  emailForm.hidden = true;
  codeForm.hidden = false;
  codeForm.reset();
  $("input", codeForm).focus();
});
onSubmit(codeForm, "Checking…", async (f) => {
  setToken((await api("verify", { email, code: f.get("code") })).token);
  await showMember();
});
$('[data-act="restart"]').addEventListener("click", () => { emailForm.hidden = false; codeForm.hidden = true; $("input", emailForm).focus(); });

// ---------- leaderboard ----------
const boardEl = $("[data-board]");
let board = null, period = "month", ranking = "referrals";
function drawBoard() {
  const teams = ranking === "teams", rows = teams ? board && (board.teams?.[period] || []) : board?.[period];
  const buttons = (name, now, list) => `<div class="aff-toggle">${list.map(([k, t]) => `<button type="button" data-${name}="${k}" aria-pressed="${k === now}">${t}</button>`).join("")}</div>`;
  boardEl.innerHTML = `<div class="aff-head"><h2>Top affiliates</h2>${buttons("period", period, [["month", "This month"], ["allTime", "All time"]])}</div>
    <div class="aff-boards">${buttons("ranking", ranking, [["referrals", "Referrals"], ["teams", "Total team sales"]])}<p>${teams ? "Their own sales plus the sales of everyone on their team, on every level." : "How many buyers each affiliate brought in."}</p></div>
    ${rows?.length ? `<ol class="aff-board">${rows.map((r, i) => `<li><span>#${i + 1}</span><b class="notranslate">${esc(r.name)}</b>${teams ? "" : `<span>${r.referrals} ${r.referrals === 1 ? "referral" : "referrals"}</span>`}</li>`).join("")}</ol>`
      : `<p class="aff-empty">${rows ? `No approved ${teams ? "sales" : "referrals"} yet. The first one takes the top spot.` : board === false ? "The leaderboard can't load right now." : "Loading…"}</p>`}`;
}
boardEl.addEventListener("click", (e) => { const { period: p, ranking: r } = e.target.dataset; if (!p && !r) return; period = p || period; ranking = r || ranking; drawBoard(); $(p ? `[data-period="${p}"]` : `[data-ranking="${r}"]`, boardEl).focus(); });
async function loadBoard() { drawBoard(); board = await api("board").catch(() => false); drawBoard(); }

// ---------- the affiliate's pages ----------
function show(html) {
  $('[data-view="landing"]').hidden = true;
  app.innerHTML = html;
  app.hidden = false;
  $("[data-shared]").hidden = false;
}

const phoneField = (a) => `
  <label>Phone number<input name="phone" type="tel" required maxlength="30" value="${esc(phoneText(a?.phone))}" autocomplete="tel"><small>Include the area code. Only the TAOT team can see it, and we'll use it to contact you about the affiliate program.</small></label>`;
const walletField = (a, optional) => `
  <label>Your TAOT wallet${optional ? " (optional for now)" : ""}<input name="wallet" ${optional ? "" : "required"} pattern="\\s*0x[0-9a-fA-F]{40}\\s*" title="0x and 40 more characters" value="${esc(a?.wallet)}" placeholder="0x…" autocomplete="off" spellcheck="false"><small>Your address on Base. We send your coins here, so check every character. ${optional ? "No wallet yet? Leave it blank and add it later. We need it to pay you." : "You can change it any time."}</small></label>`;
const profileFields = (a) => `
  <label>Leaderboard name<input name="name" required minlength="2" maxlength="40" value="${esc(a?.name)}" placeholder="Your name here" autocomplete="off"><small>Everyone can see this name.</small></label>${phoneField(a)}${walletField(a, !a?.wallet)}`;

let me = null;
async function showMember() {
  try { me = await api("me"); } catch (error) {
    if (error.status === 401) return;
    show(`<div class="aff-narrow"><p class="aff-msg" role="alert">${esc(error.message)}</p><button class="button ghost" type="button" data-act="retry">Try again</button></div>`);
    return;
  }
  if (me.affiliate) return drawDashboard();
  if (!inviter) {
    show(`<div class="aff-narrow"><h1 class="aff-title">You need an invite</h1><div class="aff-card"><h2>Join with an invite</h2>
      <p>There's no affiliate account for <b class="notranslate">${esc(me.email)}</b> yet, and the program is by invitation only. Already an affiliate? Sign out and use the email you joined with.</p>
      <form class="aff-form" data-form="invite"><label>Invite link or code<input name="invite" required maxlength="120" autocomplete="off" spellcheck="false"><small>Ask a TAOT affiliate for theirs.</small></label>
        <button class="button primary" type="submit">Continue</button><p class="aff-msg" role="alert" hidden></p></form></div>
      <button class="aff-link" type="button" data-act="signout">Sign out</button></div>`);
    $("[data-shared]").hidden = true;
    onSubmit($('[data-form="invite"]'), "Checking…", async (f) => {
      const text = String(f.get("invite")).trim().toLowerCase(), given = /[?&](?:join|ref)=([a-z0-9]+)/.exec(text)?.[1] || text;
      if (/^[a-z0-9]{4,20}$/.test(given)) await noteInviter(given);
      if (!inviter) throw new Error("We don't know that invite. Check it with the person who sent it.");
      await showMember();
    });
    return;
  }
  show(`<div class="aff-narrow"><div class="aff-invite">${inviteBanner()}</div><h1 class="aff-title">One last step</h1><div class="aff-card"><h2>Your details</h2>
    <form class="aff-form" data-form="join">${profileFields(null)}
      <p><b class="notranslate">${esc(inviter.name)}</b> and the affiliate who signed them up earn coins when your buyers buy, on top of your 10%. They'll see your leaderboard name, how many referrals you make and what they earn from them. You can't change who signed you up later.</p>
      <label class="aff-check"><input type="checkbox" name="agree" required><span>I agree to the <a href="#rules" data-act="rules">program rules</a>. I'll tell people I earn a commission, and I won't promise that TAOT's price will go up.</span></label>
      <button class="button primary" type="submit">Become an affiliate</button><p class="aff-msg" role="alert" hidden></p></form></div>
    <button class="aff-link" type="button" data-act="signout">Sign out</button></div>`);
  onSubmit($('[data-form="join"]'), "Saving…", async (f) => { me = await api("profile", { name: f.get("name"), phone: f.get("phone"), wallet: f.get("wallet"), agree: f.get("agree") === "on", invitedBy: inviter.code }); setInviter(null); drawDashboard(); });
}

function statusOf(c) {
  if (c.status === "pending") return ["In review", "wait", "The team is checking your receipt. You're paid if they approve it and the buyer hasn't sold."];
  if (c.status === "blocked") return ["Claimed by someone else", "bad", "Another affiliate already claimed this purchase or this buyer. The team will compare receipts."];
  if (c.status === "rejected") return ["Not approved", "bad", esc(c.note)];
  if (c.status === "paid") return ["Paid", "good", "Sent to your TAOT wallet."];
  return c.payableAt > Date.now() ? ["Approved", "good", "The team will send the coins to your wallet if the buyer hasn't sold."] : ["Ready to pay", "gold", "The team will send the coins to your wallet."];
}
/**
 * People are Level 1 (signed up by you) and Level 2 (signed up by them), and so on down. Pay levels count the BUYER, as on the flyer:
 * a buyer you bring in is Level 1 (10%), one from your Level 1 affiliate is Level 2 (2%), one from your Level 2 is Level 3 (1%).
 */
const earnings = (status) => add([...me.claims, ...me.team.sales].filter((c) => c.status === status));

const LEVELS = {
  1: ["Level 1", "Affiliates you signed up", "You earn 2% of the coins their buyers buy, plus a 2% check match: 2% of the 10% they earn on each sale.", "Nobody yet. Share your affiliate invite link to sign someone up."],
  2: ["Level 2", "Affiliates your Level 1 signed up", "You earn 1% of the coins their buyers buy.", "Nobody yet. They appear here when your Level 1 signs people up."],
};
/** Level 3 and deeper are only there to see: commissions stop at the buyers of Level 2 affiliates. */
const levelInfo = (n) => LEVELS[n] || [`Level ${n}`, `Affiliates your Level ${n - 1} signed up`, "They're on your team, but you don't earn when their buyers buy.", `Nobody yet. They appear here when your Level ${n - 1} signs people up.`];
function drawTeam() {
  const deeper = me.team.deeper || [], last = Math.max(3, ...deeper.map((p) => p.level));
  $("[data-team]").innerHTML = Array.from({ length: last }, (_, i) => i + 1).map((n) => {
    const [title, who, rate, empty] = levelInfo(n);
    const people = [...(n < 3 ? me.team[`level${n}`] : deeper.filter((p) => p.level === n))].sort((x, y) => (y.coins || 0) - (x.coins || 0) || y.joinedAt - x.joinedAt);
    return `<div class="aff-level"><h3>${title} <span>${people.length} ${people.length === 1 ? "person" : "people"}</span></h3><p><b>${who}.</b> ${rate}</p>
      ${people.length ? `<ul tabindex="0" aria-label="${title}">${people.map((p) => `<li><div><b class="notranslate">${esc(p.name)}</b><small>${n > 1 ? `Signed up by <span class="notranslate">${esc(p.via)}</span>` : `Signed up ${p.signedUp} ${p.signedUp === 1 ? "person" : "people"}`} · ${p.referrals} approved ${p.referrals === 1 ? "referral" : "referrals"} · Joined ${day(p.joinedAt)}</small></div>${n < 3 ? `<div class="earn"><b>${taot(p.coins)}</b><small>for you</small></div>` : ""}</li>`).join("")}</ul>` : `<p class="aff-empty">${empty}</p>`}</div>`;
  }).join("");
  $("[data-sales]").innerHTML = me.team.sales.length ? `<ul class="aff-claims">${me.team.sales.map((c) => {
    const [label, tone] = statusOf(c), k = c.kinds;
    const parts = [k.level1 != null && `${taot(k.level1)} (2% commission)`, k.match != null && `${taot(k.match)} (2% check match)`, k.level2 != null && `${taot(k.level2)} (1% commission)`].filter(Boolean).join(" + ");
    return `<li><b><span class="notranslate">${esc(c.from)}</span> · Level ${c.level}</b><span class="st ${tone}">${label}</span><p>Their buyer bought ${taot(c.bought)} on ${day(c.boughtAt)}. You earn <b>${taot(c.coins)}</b>: ${parts}.${c.paidTx ? ` <a href="https://basescan.org/tx/${c.paidTx}" target="_blank" rel="noreferrer">See payment</a>` : ""}</p></li>`;
  }).join("")}</ul>` : `<p class="aff-empty" style="margin-top:14px">Nothing here yet. You earn when a buyer referred by your Level 1 or Level 2 affiliates is claimed.</p>`;
}

/** When a referral pays out: the end of the hold, to the minute. Paid claims say so in their status instead. */
function payout(c) {
  if (c.status === "paid") return "";
  const at = new Date(c.payableAt).toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });
  return c.payableAt > Date.now() ? ` · Will be paid out on <b>${at}</b>` : ` · Payout was due on <b>${at}</b>`;
}

/** Under the totals: which level the coins come from, and when each part is due. */
const SOURCES = [
  ["direct", "Level 1 · 10%", "What your own buyers buy"],
  ["level1", "Level 2 · 2%", "What buyers from your Level 1 affiliates buy"],
  ["level2", "Level 3 · 1%", "What buyers from your Level 2 affiliates buy"],
  ["match", "2% check match", "2% of the 10% earned by affiliates you signed up"],
];
const PARTS = { direct: "Level 1 · 10%", level1: "Level 2 · 2%", match: "2% check match", level2: "Level 3 · 1%" };
const STAGES = ["pending", "approved", "paid"];
/** Who a commission is from: the buyer, and on team sales the affiliate they came through. */
const saleFrom = (c) => (c.kind === "direct" ? `${esc(c.buyerName)}'s purchase` : c.buyerName ? `${esc(c.buyerName)} through ${esc(c.from)}` : `${esc(c.from)}'s sale`);
function payoutText(c) {
  if (c.status === "paid") return ["good", c.paidAt ? `Paid ${day(c.paidAt)}` : "Paid"];
  const later = c.payableAt > Date.now();
  if (c.status === "approved") return ["good", later ? `Approved, pays out ${day(c.payableAt)}` : "Approved, ready to be paid"];
  return ["wait", later ? `In review, pays out ${day(c.payableAt)} if approved` : "In review"];
}
function drawBreakdown() {
  // One entry per commission, so the 2% and the check match on the same sale are listed apart.
  const all = [...me.claims.map((c) => ({ ...c, kind: "direct" })), ...me.team.sales.flatMap((c) => Object.entries(c.kinds).map(([kind, coins]) => ({ ...c, kind, coins })))].filter((c) => STAGES.includes(c.status));
  const sources = SOURCES.map(([kind, title, rate]) => {
    const mine = all.filter((c) => c.kind === kind).sort((x, y) => y.boughtAt - x.boughtAt);
    return `<li class="aff-source"><div class="aff-line"><div><b>${title}</b><small>${rate}</small></div><b class="earn">${taot(add(mine))}</b></div>
      ${mine.length ? `<ul>${mine.map((c) => { const [tone, text] = payoutText(c); return `<li><div><b>${saleFrom(c)}</b><small class="${tone}">${text}</small></div><span class="earn">${taot(c.coins)}</span></li>`; }).join("")}</ul>` : ""}</li>`;
  }).join("");
  // One line per commission, so the 2% and the check match on the same sale each show their own amount.
  const order = Object.keys(PARTS), line = (c, title, tone, label, link = "") => `<li><div><b>${PARTS[c.kind]}</b><small>From ${saleFrom(c)}</small><small>${title}</small></div><div class="earn"><b>${taot(c.coins)}</b><small class="${tone}">${label}</small>${link}</div></li>`;
  const dates = all.filter((c) => c.status !== "paid").sort((x, y) => x.payableAt - y.payableAt || order.indexOf(x.kind) - order.indexOf(y.kind)).map((c) => {
    const pending = c.status === "pending", when = c.payableAt > Date.now() ? `Pays out ${day(c.payableAt)}` : pending ? "Waiting for review" : "Ready now";
    return line(c, when, pending ? "wait" : "good", pending ? "If approved" : "Approved");
  }).join("");
  const payments = all.filter((c) => c.status === "paid").sort((x, y) => y.paidAt - x.paidAt || order.indexOf(x.kind) - order.indexOf(y.kind)).map((c) => line(c, c.paidAt ? day(c.paidAt) : "", "good", "Paid",
    c.paidTx ? `<small><a href="https://basescan.org/tx/${esc(c.paidTx)}" target="_blank" rel="noopener noreferrer">See payment</a></small>` : "")).join("");
  $("[data-breakdown]").innerHTML = `<div class="aff-level"><h3>TAOT Team Commissions</h3><ul tabindex="0" aria-label="Commissions by level">${sources}</ul></div>
    <div class="aff-level"><h3>When you'll be paid</h3><p>The team sends coins 7 days after each purchase, if the claim is approved and the buyer hasn't sold.</p>
      ${dates ? `<ul tabindex="0" aria-label="Upcoming payouts">${dates}</ul>` : `<p class="aff-empty">${all.length ? "Everything you've earned has been paid." : "Nothing coming up yet."}</p>`}
      ${payments ? `<h3 class="aff-paid">What you've been paid</h3><ul tabindex="0" aria-label="Payments you've received">${payments}</ul>` : ""}</div>`;
}
const monthName = (m) => new Date(`${m}-15T12:00:00Z`).toLocaleDateString("en-US", { month: "long", year: "numeric" });
let bonusOpen = false; // stays open when the dashboard is redrawn
/** The leadership bonus: one line until it's opened, then the ranks, who counts, and each month's bonus. */
function drawBonus() {
  const b = me.bonus, el = $("[data-bonus]");
  if (!b) return void (el.hidden = true);
  const pct = (r) => `${r.bps / 100}%`, next = b.ranks.find((r) => r.need > b.count), more = next && next.need - b.count;
  const months = b.months.filter((m) => m.open || m.coins > 0 || m.paid > 0);
  el.open = bonusOpen;
  el.innerHTML = `<summary><span class="bonus-star" aria-hidden="true">★</span><span class="bonus-title"><b>Team Leadership Bonus</b><small>${b.rank ? `You're a ${b.rank.name}, earning ${pct(b.rank)} of your team's sales every month` : "How to earn an extra 1% to 3% every month"}</small></span></summary>
    <div class="bonus-body"><p>Sign up affiliates who buy TAOT, and you also earn a share of your team's sales. It's paid monthly, on top of your commissions.</p>
      <ul class="pay-rows bonus-ranks">${b.ranks.map((r) => `<li class="${r === next ? "next" : ""}${b.rank?.name === r.name ? "on" : ""}"><b class="pay-tag">${pct(r)}</b><div class="pay-how"><h3>${r.name}</h3><p>Personally enroll ${r.need} TAOT affiliates who purchase TAOT.</p></div><b class="bonus-count">${b.rank?.name === r.name ? "Your rank" : b.count >= r.need ? "Reached" : `${b.count} of ${r.need}`}</b></li>`).join("")}</ul>
      <p>${next ? `<b>${more} more</b> to reach ${next.name}.` : "<b>You've reached the top rank.</b>"} You're paid for your highest rank only.</p>
      <div class="aff-levels"><div class="aff-level"><h3>Your monthly bonus</h3><ul>${months.map((m) => {
        const [tone, text] = m.owed ? [m.open ? "wait" : "good", m.open ? "So far this month" : m.payableAt > Date.now() ? `Pays out from ${day(m.payableAt)}` : "Ready to be paid"] : m.paid ? ["good", `Paid ${day(m.payments.at(-1).paidAt)}`] : ["wait", "So far this month"];
        const tx = m.payments.at(-1)?.paidTx;
        return `<li><div><b>${monthName(m.month)}</b><small>${m.rank ? `${pct(m.rank)} of ` : ""}${taot(m.bought)} in team sales${m.rank ? "" : ". Reach Team Leader to earn from them"}</small></div><div class="earn"><b>${taot(m.owed || m.paid)}</b><small class="${tone}">${text}</small>${m.owed && m.paid ? `<small>${taot(m.paid)} already paid</small>` : ""}${tx ? `<small><a href="https://basescan.org/tx/${esc(tx)}" target="_blank" rel="noopener noreferrer">See payment</a></small>` : ""}</div></li>`;
      }).join("")}</ul></div>
      <div class="aff-level"><h3>Who counts <span>${b.count} of ${b.people.length}</span></h3>${b.people.length ? `<ul tabindex="0" aria-label="Affiliates you signed up">${b.people.map((p) => `<li><b class="notranslate">${esc(p.name)}</b><small class="${p.counts ? "good" : ""}">${p.counts ? "✓ Bought TAOT" : "No purchase found yet"}</small></li>`).join("")}</ul>` : `<p class="aff-empty">Nobody yet. Share your affiliate invite link to sign someone up.</p>`}</div></div>
      <p class="bonus-fine">Team sales are approved purchases through affiliates you signed up and affiliates they signed up, not your own referrals. Your rank on the last day of the month sets that month's share, and the team pays it about 7 days later. If someone bought TAOT and isn't counted, they may have used a different wallet than the one they saved here. Ask the TAOT team to check it.</p></div>`;
}
function drawTotals() {
  drawBreakdown();
  $("[data-totals]").innerHTML = [["In review", "pending"], ["Approved", "approved"], ["Paid", "paid"]].map(([t, s]) => `<div><dt>${t}</dt><dd>${taot(earnings(s))}</dd></div>`).join("");
  const asked = new Set(); // one button per buyer, however many times they bought
  const joinedPart = (c) => {
    if (!["approved", "paid"].includes(c.status) || asked.has(c.buyer)) return "";
    asked.add(c.buyer);
    if (c.joined === "approved") return `<p class="good">✓ Now an affiliate on your team</p>`;
    if (c.joined === "pending") return `<p>You told us they became an affiliate. The team is checking.</p>`;
    return `<div class="aff-joined">${c.joined === "rejected" ? "<p>The team couldn't confirm that they became an affiliate. You can send it in again.</p>" : ""}<button class="aff-link" type="button" data-act="joined" data-claim="${esc(c.id)}">Did they become an affiliate? Add them to your team</button></div>`;
  };
  $("[data-claims]").innerHTML = me.claims.length ? `<ul class="aff-claims">${me.claims.map((c) => {
    const [label, tone, detail] = statusOf(c);
    return `<li><b class="notranslate">${esc(c.buyerName)}</b><span class="st ${tone}">${label}</span>
      <p>${taot(c.amount)} ${c.usd == null ? "" : ` (${usd(c.usd)})`} ${["blocked", "rejected"].includes(c.status) ? ` · ${day(c.boughtAt)}` : ` · You earn <b>${taot(c.coins)}</b>${payout(c)}`}</p>
      <p>${detail} <a href="https://basescan.org/tx/${c.paidTx || c.tx}" target="_blank" rel="noreferrer">${c.paidTx ? "See payment" : "See purchase"}</a></p>${joinedPart(c)}</li>`;
  }).join("")}</ul>` : `<p class="aff-empty" style="margin-top:14px">Nothing here yet. Claim your first referral when a buyer sends you a receipt.</p>`;
  const n = new Set(me.claims.filter((c) => c.status === "approved" || c.status === "paid").map((c) => c.buyer)).size; // buyers, not purchases
  const next = MILESTONES.find(([count]) => n < count);
  $("[data-miles]").innerHTML = `<p>${next ? `${next[0] - n} more approved to reach ${next[1]}.` : "You've reached every milestone."}</p>
    <ol class="aff-miles">${MILESTONES.map(([count, name]) => `<li class="${n >= count ? "on" : ""}"><b>${count}</b>${name}${n >= count ? " ✓" : ""}</li>`).join("")}</ol>`;
}

// A receipt shows the time where the buyer was, which may not be the affiliate's own time zone.
const MY_ZONE = Intl.DateTimeFormat().resolvedOptions().timeZone;
const ZONES = [["America/New_York", "Eastern"], ["America/Chicago", "Central"], ["America/Denver", "Mountain"], ["America/Phoenix", "Arizona"], ["America/Los_Angeles", "Pacific"], ["America/Anchorage", "Alaska"], ["Pacific/Honolulu", "Hawaii"]];
const myZoneName = ZONES.find(([z]) => z === MY_ZONE)?.[1] || MY_ZONE.split("/").pop().replace(/_/g, " ");
/** The exact moment (ms) of a date and time box value like "2026-12-24T13:05", read as a time in that zone. */
function momentIn(value, zone) {
  const wall = Date.parse(`${value.slice(0, 16)}:00Z`);
  const offset = (ms) => {
    const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: zone, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric" }).formatToParts(ms).map((x) => [x.type, Number(x.value)]));
    return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - ms;
  };
  return wall - offset(wall - offset(wall));
}

const FIND = {
  receipt: `<div class="aff-pair"><label>TAOT amount<small>The number of TAOT, not dollars.</small><input name="amount" required inputmode="decimal" autocomplete="off"></label>
    <label>Date and time<small>As shown on the receipt. Within 20 minutes is fine.</small><input name="time" type="datetime-local" required></label></div>
    <label>Buyer's time zone<small>Receipts show the time where the buyer was. If they aren't in your time zone, pick theirs.</small><select name="zone"><option value="${esc(MY_ZONE)}">Same as mine (${esc(myZoneName)})</option>${ZONES.filter(([z]) => z !== MY_ZONE).map(([z, t]) => `<option value="${z}">${t}</option>`).join("")}</select></label>`,
  transaction: `<label>Transaction link<input name="tx" required placeholder="https://basescan.org/tx/0x…" autocomplete="off"></label>`,
  wallet: `<label>Buyer's wallet<input name="wallet" required placeholder="0x…" autocomplete="off" spellcheck="false"><small>The wallet that received the TAOT.</small></label>`,
};

/** The payout picture from affiliate.html, so visitors and affiliates always see the same one. */
const PAY = document.querySelector("[data-pay]").outerHTML;

function drawDashboard() {
  const a = me.affiliate, page = `${location.origin}/affiliate`;
  const linkCard = (kind, title, text, url, label) => `<section class="aff-card aff-linkcard ${kind}"><h2>${title}</h2><p>${text}</p><span class="aff-mono notranslate" data-link>${esc(url)}</span><button class="button" type="button" data-act="copy" data-label="${label}">${label}</button></section>`;
  show(`<div class="aff-head"><h1 class="aff-title">Hi, <span class="notranslate">${esc(a.name)}</span></h1><button class="aff-link" type="button" data-act="signout">Sign out</button></div>
    ${a.sponsor ? `<p class="aff-by">Signed up by <b class="notranslate">${esc(a.sponsor)}</b></p>` : ""}
    ${a.phone ? "" : `<section class="aff-card aff-addphone"><h2>Add your phone number</h2><p>We now ask every affiliate for one, so the team can reach you.</p><form class="aff-form" data-form="phone">${phoneField(null)}<button class="button primary" type="submit">Save phone number</button><p class="aff-msg" role="alert" hidden></p></form></section>`}
    ${a.wallet ? "" : `<section class="aff-card aff-addphone"><h2>Add your TAOT wallet</h2><p>We can't pay you until you add one. Everything else already works.</p><form class="aff-form" data-form="wallet">${walletField(null, false)}<button class="button primary" type="submit">Save wallet</button><p class="aff-msg" role="alert" hidden></p></form></section>`}
    <dl class="aff-totals" data-totals></dl>
    <details class="aff-bonus" data-bonus></details>
    ${PAY}
    <div class="aff-levels aff-breakdown" data-breakdown></div>
    <div class="aff-links">
      ${linkCard("buy", "Buyer link", "Send this to people who want to <b>buy TAOT</b>. You earn 10% of the coins every time they buy.", `${page}?ref=${a.code}`, "Copy buyer link")}
      ${linkCard("join", "Affiliate invite link", "Send this to people who want to <b>become affiliates</b>. They become your Level 1, and you earn when their buyers buy.", `${page}?join=${a.code}`, "Copy invite link")}
    </div>
    <section class="aff-card aff-team"><h2>Your team</h2><div class="aff-levels" data-team></div></section>
    <div class="aff-dash"><div class="aff-stack">
      <section class="aff-card"><h2>Claim a referral</h2><p>Your buyer sends you their receipt. You do the rest here.</p>
        <form class="aff-form" data-form="claim">
          <label>Buyer's name<input name="buyerName" required minlength="2" maxlength="60" autocomplete="off"></label>
          <label>Buyer's email or phone (optional)<input name="contact" maxlength="120" autocomplete="off" spellcheck="false"><small>If they become an affiliate later, this helps us add them to your team. Ask them before you share it.</small></label>
          <fieldset><legend>Find the purchase by</legend><div class="aff-ways">${[["receipt", "Amount and time"], ["transaction", "Transaction link"], ["wallet", "Buyer's wallet"]].map(([k, t]) => `<label><input type="radio" name="by" value="${k}" ${k === "receipt" ? "checked" : ""}>${t}</label>`).join("")}</div></fieldset>
          <div data-find>${FIND.receipt}</div>
          <label>Receipt screenshot<input name="receipt" type="file" accept="image/*" required><small>Crop out anything we don't need, like account numbers. Only the TAOT team can open it.</small></label>
          <button class="button primary" type="submit">Find and claim purchase</button><p class="aff-msg" role="alert" hidden></p>
        </form></section>
      <section class="aff-card"><h2>Your referrals</h2><div data-claims></div></section>
      <section class="aff-card"><h2>Tokens from your team sales</h2><div data-sales></div></section>
    </div><div class="aff-stack">
      <section class="aff-card"><h2>Milestones</h2><div data-miles></div></section>
      <section class="aff-card" data-wallet><h2>Your details</h2><p>TAOT wallet</p>${a.wallet ? `<p class="aff-mono notranslate">${esc(a.wallet)}</p>` : `<p>Not added yet. We need it to pay you.</p>`}${a.phone ? `<p>Phone: <span class="notranslate">${esc(phoneText(a.phone))}</span></p>` : ""}<button class="aff-link" type="button" data-act="edit">Edit your details</button></section>
    </div></div>`);
  drawTotals();
  drawTeam();
  drawBonus();
  $("[data-bonus]").addEventListener("toggle", (e) => { bonusOpen = e.target.open; });
  if (!a.phone) onSubmit($('[data-form="phone"]'), "Saving…", async (f) => { me = await api("profile", { name: a.name, wallet: a.wallet, phone: f.get("phone") }); drawDashboard(); });
  if (!a.wallet) onSubmit($('[data-form="wallet"]'), "Saving…", async (f) => { me = await api("profile", { name: a.name, wallet: f.get("wallet") }); drawDashboard(); });
  const form = $('[data-form="claim"]');
  form.addEventListener("change", (e) => { if (e.target.name === "by") $("[data-find]").innerHTML = FIND[e.target.value]; });
  onSubmit(form, "Checking the blockchain…", async (f, msg) => {
    const by = f.get("by");
    const c = await api("claims", {
      by, buyerName: f.get("buyerName"), contact: f.get("contact"), amount: f.get("amount"), tx: f.get("tx"), wallet: f.get("wallet"),
      at: by === "receipt" ? momentIn(f.get("time"), f.get("zone")) : undefined, receipt: await prepareReceipt(f.get("receipt")),
    });
    form.reset();
    $("[data-find]").innerHTML = FIND.receipt;
    msg.className = c.status === "blocked" ? "aff-msg" : "aff-msg good";
    msg.textContent = c.status === "blocked"
      ? "Another affiliate already claimed this purchase or this buyer, so it isn't yours yet. The team has your receipt and will compare."
      : `Purchase found and locked to you: ${taot(c.amount)} bought by ${short(c.buyer)}. If the team approves it, you earn ${taot(c.coins)}.`;
    msg.hidden = false;
    me.claims.unshift(c);
    drawTotals();
  });
}

/** Shrinks the screenshot before upload. Redrawing it also drops hidden details like where a photo was taken. */
async function prepareReceipt(file) {
  const image = await createImageBitmap(file).catch(() => { throw new Error("We can't read that image. Use a JPG or PNG screenshot."); });
  const scale = Math.min(1, 2000 / Math.max(image.width, image.height));
  const canvas = Object.assign(document.createElement("canvas"), { width: Math.round(image.width * scale), height: Math.round(image.height * scale) });
  canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.85).split(",")[1];
}

app.addEventListener("click", async (e) => {
  const button = e.target.closest("[data-act]");
  const act = button?.dataset.act;
  if (act === "retry") showMember();
  if (act === "rules") $("#rules").open = true;
  if (act === "signout") { api("signout", {}).catch(() => {}); setToken(null); showLanding(); }
  if (act === "cancel") drawDashboard();
  if (act === "copy") {
    const link = $("[data-link]", button.parentElement);
    try { await navigator.clipboard.writeText(link.textContent); button.textContent = "Copied"; setTimeout(() => { button.textContent = button.dataset.label; }, 2000); }
    catch { getSelection().selectAllChildren(link); }
  }
  if (act === "joined") {
    const box = button.closest(".aff-joined");
    box.innerHTML = `<form class="aff-form"><label>Their affiliate email or invite code<input name="who" required minlength="3" maxlength="120" autocomplete="off" spellcheck="false"><small>The team checks it, then adds them to your Level 1.</small></label><button class="button primary" type="submit">Send to the team</button><p class="aff-msg" role="alert" hidden></p><button class="aff-link" type="button" data-act="cancel">Cancel</button></form>`;
    onSubmit($("form", box), "Sending…", async (f) => { me = await api("joined", { claim: button.dataset.claim, who: f.get("who") }); drawDashboard(); });
    $("input", box).focus();
  }
  if (act === "edit") {
    $("[data-wallet]").innerHTML = `<h2>Your details</h2><form class="aff-form" data-form="edit">${profileFields(me.affiliate)}<button class="button primary" type="submit">Save changes</button><p class="aff-msg" role="alert" hidden></p><button class="aff-link" type="button" data-act="cancel">Cancel</button></form>`;
    onSubmit($('[data-form="edit"]'), "Saving…", async (f) => { me = await api("profile", { name: f.get("name"), phone: f.get("phone"), wallet: f.get("wallet") }); drawDashboard(); });
  }
});

// Coming back to an open dashboard shows the latest, unless something is being filled in.
document.addEventListener("visibilitychange", async () => {
  const busy = () => document.hidden || !token || !me?.affiliate || $(".aff-joined form, [data-form='edit']", app) || [...app.querySelectorAll("input:not([type='radio'])")].some((i) => i.value);
  if (busy()) return;
  const next = await api("me").catch(() => null);
  if (next?.affiliate && !busy() && JSON.stringify(next) !== JSON.stringify(me)) { me = next; drawDashboard(); }
});

/** Where a buyer link leads: how to buy, and who earns from it. */
async function showInvite(code) {
  const name = await api(`invite/${code}`).then((r) => r.name, () => null);
  const who = name ? `<span class="notranslate">${esc(name)}</span>` : "the person who invited you";
  show(`<div class="aff-narrow"><h1 class="aff-title">${name ? `${who} invited you to TAOT` : "Welcome to TAOT"}</h1>
    <p>The America Only Token runs on Base. You can buy it in the Coinbase app.</p>
    <a class="button primary" href="${COINBASE}" target="_blank" rel="noreferrer">See TAOT on Coinbase</a>
    <div class="aff-card"><h2>After you buy</h2><p>Send ${who} a screenshot of your receipt. You don't need an account here.</p></div>
    <div class="aff-card"><h2>Check the token address before you buy</h2><p class="aff-mono notranslate">${TAOT}</p></div>
    <p>${name ? who : "The person who invited you"} may earn TAOT equal to 10% of the coins each time you buy. Affiliates above them may earn up to 9.2% more. TAOT pays this separately, so you keep every coin you buy. TAOT can lose value, so only spend what you can afford to lose.</p>
    <a href="/affiliate${name ? `?join=${code}` : ""}">Become an affiliate yourself</a></div>`);
  $("[data-shared]").hidden = true;
}

/** An affiliate invite link: the normal sign-up page, with a note about who sent the visitor. */
async function noteInviter(code) {
  const name = await api(`invite/${code}`).then((r) => r.name, () => null);
  if (name) setInviter({ code, name });
}
/** Shown at the top while someone signs up, so they always see whose team they're joining. */
const inviteBanner = () => `<span>You're signing up under</span><b class="notranslate">${esc(inviter.name)}</b><small>They invited you, and you'll be on their team.</small>`;
function drawInviter() {
  const el = $("[data-inviter]");
  el.hidden = !inviter;
  // The program is by invitation only: without an invite, visitors just see the sign-in.
  document.querySelectorAll("[data-invited]").forEach((x) => { x.hidden = !inviter; });
  document.querySelectorAll("[data-uninvited]").forEach((x) => { x.hidden = !!inviter; });
  $("[data-shared]").hidden = !inviter;
  if (inviter) el.innerHTML = inviteBanner();
  const own = $("[data-own-email]"); // some people typed the inviter's email here
  own.hidden = !inviter;
  if (inviter) own.innerHTML = `Enter your own email, not <span class="notranslate">${esc(inviter.name)}</span>'s.`;
}

const params = new URLSearchParams(location.search), code = (key) => /^[a-z0-9]{4,20}$/.exec(params.get(key) || "")?.[0];
if (code("ref")) showInvite(code("ref"));
else {
  loadBoard();
  (async () => {
    if (code("join")) await noteInviter(code("join"));
    drawInviter();
    if (token) showMember();
  })();
}

// The Terms page links straight to the program rules, which start closed.
if (location.hash === "#rules") $("#rules").open = true;
