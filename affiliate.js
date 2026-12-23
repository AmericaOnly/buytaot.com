// buytaot.com/affiliate — sign-up page and affiliate dashboard.
// Accounts, claims and purchase checks live in the TAOT tracker (affiliates.js there).
import { giveawayConfig } from "./giveaways-data.js";

const API = `${import.meta.env.DEV ? `http://${location.hostname}:4747` : giveawayConfig.trackerUrl}/public/affiliate/`;
const TAOT = "0x7f2f00e54dcaa8b248bdfd75da2ae859d4d8ff3e";
const COINBASE = `https://www.coinbase.com/price/taot-base-${TAOT}`;
const MILESTONES = [[5, "Bronze"], [10, "Silver"], [25, "Gold"]];
const KEY = "taot-affiliate";

const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const usd = (n) => (n == null ? "Pricing…" : n.toLocaleString("en-US", { style: "currency", currency: "USD" }));
const taot = (n) => `${n.toLocaleString("en-US", { maximumFractionDigits: 2 })} TAOT`;
const day = (ms) => new Date(ms).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
const short = (a) => `${a.slice(0, 6)}…${a.slice(-4)}`;
const app = $('[data-view="app"]');

let store = null; // some private windows block saved sign-ins; then it lasts until the page closes
try { store = window.localStorage; } catch {}
let token = store?.getItem(KEY) || null;
function setToken(value) {
  token = value;
  try { value ? store?.setItem(KEY, value) : store?.removeItem(KEY); } catch {}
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
let board = null, period = "month";
function drawBoard() {
  const rows = board?.[period];
  boardEl.innerHTML = `<div class="aff-head"><h2>Top affiliates</h2><div class="aff-toggle">
    ${[["month", "This month"], ["allTime", "All time"]].map(([k, t]) => `<button type="button" data-period="${k}" aria-pressed="${k === period}">${t}</button>`).join("")}</div></div>
    ${rows?.length ? `<ol class="aff-board">${rows.map((r, i) => `<li><span>#${i + 1}</span><b class="notranslate">${esc(r.name)}</b><span>${r.referrals} ${r.referrals === 1 ? "referral" : "referrals"}</span></li>`).join("")}</ol>`
      : `<p class="aff-empty">${rows ? "No approved referrals yet. The first one takes the top spot." : board === false ? "The leaderboard can't load right now." : "Loading…"}</p>`}`;
}
boardEl.addEventListener("click", (e) => { const p = e.target.dataset?.period; if (p) { period = p; drawBoard(); } });
async function loadBoard() { drawBoard(); board = await api("board").catch(() => false); drawBoard(); }

// ---------- the affiliate's pages ----------
function show(html) {
  $('[data-view="landing"]').hidden = true;
  app.innerHTML = html;
  app.hidden = false;
}

const profileFields = (a) => `
  <label>Leaderboard name<input name="name" required minlength="2" maxlength="40" value="${esc(a?.name)}" placeholder="Jane D." autocomplete="off"><small>Everyone can see this name.</small></label>
  <label>Your TAOT wallet<input name="wallet" required pattern="\\s*0x[0-9a-fA-F]{40}\\s*" title="0x and 40 more characters" value="${esc(a?.wallet)}" placeholder="0x…" autocomplete="off" spellcheck="false"><small>Your address on Base. We pay your commission here, so check every character.</small></label>`;

let me = null;
async function showMember() {
  try { me = await api("me"); } catch (error) {
    if (error.status === 401) return;
    show(`<div class="aff-narrow"><p class="aff-msg" role="alert">${esc(error.message)}</p><button class="button ghost" type="button" data-act="retry">Try again</button></div>`);
    return;
  }
  if (me.affiliate) return drawDashboard();
  show(`<div class="aff-narrow"><h1 class="aff-title">One last step</h1><div class="aff-card"><h2>Where should we send your commission?</h2>
    <form class="aff-form" data-form="join">${profileFields(null)}
      <label class="aff-check"><input type="checkbox" name="agree" required><span>I agree to the <a href="#rules" data-act="rules">program rules</a>. I'll tell people I earn a commission, and I won't promise that TAOT's price will go up.</span></label>
      <button class="button primary" type="submit">Become an affiliate</button><p class="aff-msg" role="alert" hidden></p></form></div>
    <button class="aff-link" type="button" data-act="signout">Sign out</button></div>`);
  onSubmit($('[data-form="join"]'), "Saving…", async (f) => { me = await api("profile", { name: f.get("name"), wallet: f.get("wallet"), agree: f.get("agree") === "on" }); drawDashboard(); });
}

function statusOf(c) {
  if (c.status === "pending") return ["In review", "wait", "The team is checking your receipt."];
  if (c.status === "blocked") return ["Claimed by someone else", "bad", "Another affiliate claimed it first. The team will compare both receipts."];
  if (c.status === "rejected") return ["Not approved", "bad", esc(c.note)];
  if (c.status === "paid") return ["Paid", "good", "Sent to your TAOT wallet."];
  return c.payableAt > Date.now() ? ["Approved", "good", `Payable from ${day(c.payableAt)} if the buyer hasn't sold.`] : ["Ready to pay", "gold", "The team will send it to your wallet."];
}
const sum = (status) => me.claims.filter((c) => c.status === status).reduce((n, c) => n + (c.commission || 0), 0);

function drawTotals() {
  $("[data-totals]").innerHTML = [["In review", "pending"], ["Approved", "approved"], ["Paid", "paid"]].map(([t, s]) => `<div><dt>${t}</dt><dd>${usd(sum(s))}</dd></div>`).join("");
  $("[data-claims]").innerHTML = me.claims.length ? `<ul class="aff-claims">${me.claims.map((c) => {
    const [label, tone, detail] = statusOf(c);
    return `<li><b class="notranslate">${esc(c.buyerName)}</b><span class="st ${tone}">${label}</span>
      <p>${taot(c.amount)} · ${usd(c.usd)} · ${day(c.boughtAt)}${["blocked", "rejected"].includes(c.status) ? "" : ` · You earn <b>${usd(c.commission)}</b>`}</p>
      <p>${detail} <a href="https://basescan.org/tx/${c.paidTx || c.tx}" target="_blank" rel="noreferrer">${c.paidTx ? "See payment" : "See purchase"}</a></p></li>`;
  }).join("")}</ul>` : `<p class="aff-empty" style="margin-top:14px">Nothing here yet. Claim your first referral when a buyer sends you a receipt.</p>`;
  const n = me.claims.filter((c) => c.status === "approved" || c.status === "paid").length;
  const next = MILESTONES.find(([count]) => n < count);
  $("[data-miles]").innerHTML = `<p>${next ? `${next[0] - n} more approved to reach ${next[1]}.` : "You've reached every milestone."}</p>
    <ol class="aff-miles">${MILESTONES.map(([count, name]) => `<li class="${n >= count ? "on" : ""}"><b>${count}</b>${name}${n >= count ? " ✓" : ""}</li>`).join("")}</ol>`;
}

const FIND = {
  receipt: `<div class="aff-pair"><label>TAOT amount<input name="amount" required inputmode="decimal" placeholder="1,060.72" autocomplete="off"><small>The number of TAOT, not dollars.</small></label>
    <label>Date and time<input name="time" type="datetime-local" required><small>In your time zone. Within 20 minutes is fine.</small></label></div>`,
  transaction: `<label>Transaction link<input name="tx" required placeholder="https://basescan.org/tx/0x…" autocomplete="off"></label>`,
  wallet: `<label>Buyer's wallet<input name="wallet" required placeholder="0x…" autocomplete="off" spellcheck="false"><small>The wallet that received the TAOT.</small></label>`,
};

function drawDashboard() {
  const a = me.affiliate, link = `${location.origin}/affiliate?ref=${a.code}`;
  show(`<div class="aff-head"><h1 class="aff-title">Hi, <span class="notranslate">${esc(a.name)}</span></h1><button class="aff-link" type="button" data-act="signout">Sign out</button></div>
    <dl class="aff-totals" data-totals></dl>
    <div class="aff-dash"><div class="aff-stack">
      <section class="aff-card"><h2>Claim a referral</h2><p>Your buyer sends you their receipt. You do the rest here.</p>
        <form class="aff-form" data-form="claim">
          <label>Buyer's name<input name="buyerName" required minlength="2" maxlength="60" autocomplete="off"></label>
          <fieldset><legend>Find the purchase by</legend><div class="aff-ways">${[["receipt", "Amount and time"], ["transaction", "Transaction link"], ["wallet", "Buyer's wallet"]].map(([k, t]) => `<label><input type="radio" name="by" value="${k}" ${k === "receipt" ? "checked" : ""}>${t}</label>`).join("")}</div></fieldset>
          <div data-find>${FIND.receipt}</div>
          <label>Receipt screenshot<input name="receipt" type="file" accept="image/*" required><small>Crop out anything we don't need, like account numbers. Only the TAOT team can open it.</small></label>
          <button class="button primary" type="submit">Find and claim purchase</button><p class="aff-msg" role="alert" hidden></p>
        </form></section>
      <section class="aff-card"><h2>Your referrals</h2><div data-claims></div></section>
    </div><div class="aff-stack">
      <section class="aff-card"><h2>Your link</h2><p>It shows people how to buy and says you earn a commission.</p><div class="aff-share"><span class="aff-mono notranslate" data-link>${esc(link)}</span><button class="button ghost" type="button" data-act="copy">Copy link</button></div></section>
      <section class="aff-card"><h2>Milestones</h2><div data-miles></div></section>
      <section class="aff-card" data-wallet><h2>Your TAOT wallet</h2><p class="aff-mono notranslate">${esc(a.wallet)}</p><button class="aff-link" type="button" data-act="edit">Edit wallet or name</button></section>
    </div></div>`);
  drawTotals();
  const form = $('[data-form="claim"]');
  form.addEventListener("change", (e) => { if (e.target.name === "by") $("[data-find]").innerHTML = FIND[e.target.value]; });
  onSubmit(form, "Checking the blockchain…", async (f, msg) => {
    const by = f.get("by");
    const c = await api("claims", {
      by, buyerName: f.get("buyerName"), amount: f.get("amount"), tx: f.get("tx"), wallet: f.get("wallet"),
      at: by === "receipt" ? new Date(f.get("time")).getTime() : undefined, receipt: await prepareReceipt(f.get("receipt")),
    });
    form.reset();
    $("[data-find]").innerHTML = FIND.receipt;
    msg.className = c.status === "blocked" ? "aff-msg" : "aff-msg good";
    msg.textContent = c.status === "blocked"
      ? "Another affiliate already claimed this purchase, so it isn't yours yet. The team has your receipt and will compare both."
      : `Purchase found and locked to you: ${taot(c.amount)} bought by ${short(c.buyer)}. ${c.commission == null ? "We're working out its dollar value." : `If the team approves it, you earn ${usd(c.commission)}.`}`;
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
    try { await navigator.clipboard.writeText($("[data-link]").textContent); button.textContent = "Copied"; setTimeout(() => { button.textContent = "Copy link"; }, 2000); }
    catch { getSelection().selectAllChildren($("[data-link]")); }
  }
  if (act === "edit") {
    $("[data-wallet]").innerHTML = `<h2>Your TAOT wallet</h2><form class="aff-form" data-form="edit">${profileFields(me.affiliate)}<button class="button primary" type="submit">Save changes</button><p class="aff-msg" role="alert" hidden></p><button class="aff-link" type="button" data-act="cancel">Cancel</button></form>`;
    onSubmit($('[data-form="edit"]'), "Saving…", async (f) => { me = await api("profile", { name: f.get("name"), wallet: f.get("wallet") }); drawDashboard(); });
  }
});

/** Where an affiliate's link leads: how to buy, and who earns from it. */
async function showInvite(code) {
  const name = await api(`invite/${code}`).then((r) => r.name, () => null);
  const who = name ? `<span class="notranslate">${esc(name)}</span>` : "the person who invited you";
  show(`<div class="aff-narrow"><h1 class="aff-title">${name ? `${who} invited you to TAOT` : "Welcome to TAOT"}</h1>
    <p>The America Only Token runs on Base. You can buy it in the Coinbase app.</p>
    <a class="button primary" href="${COINBASE}" target="_blank" rel="noreferrer">See TAOT on Coinbase</a>
    <div class="aff-card"><h2>After you buy</h2><p>Send ${who} a screenshot of your receipt. You don't need an account here.</p></div>
    <div class="aff-card"><h2>Check the token address before you buy</h2><p class="aff-mono notranslate">${TAOT}</p></div>
    <p>${name ? who : "The person who invited you"} may earn 10% of your first purchase. It doesn't change the price you pay. TAOT can lose value, so only spend what you can afford to lose.</p>
    <a href="/affiliate">Become an affiliate yourself</a></div>`);
  $("[data-shared]").hidden = true;
}

const ref = new URLSearchParams(location.search).get("ref");
if (ref && /^[a-z0-9]{4,20}$/.test(ref)) showInvite(ref);
else { loadBoard(); if (token) showMember(); }
