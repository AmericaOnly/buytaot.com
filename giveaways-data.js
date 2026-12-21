// ─────────────────────────────────────────────────────────────
// TAOT GIVEAWAYS — EDIT THIS FILE EACH WEEK
// Everything on buytaot.com/giveaways.html that changes week to
// week lives here. You never need to touch the page itself.
// ─────────────────────────────────────────────────────────────

export const giveawayConfig = {
  // Set to true only when testing with made-up winners. Shows a
  // "sample data" notice so nobody mistakes them for real winners.
  isSampleData: false,

  // The TAOT tracker that works out each wallet's weekly buys and streak.
  trackerUrl: "https://taot-tracker-production.up.railway.app",

  // Weekly prize amounts (TAOT)
  prizes: { first: 5000, second: 2500, third: 1000 },

  // Winner Wednesday announcement time, US Eastern time.
  // weekday: 0 = Sunday … 3 = Wednesday … 6 = Saturday
  announcement: { weekday: 3, hour: 12, minute: 0, label: "Wednesday at 12:00 PM ET" },

  // Mystery Bonus Week: set active to true and fill in the amount to
  // show the "SURPRISE!" banner at the top of the page.
  mysteryBonus: { active: false, extraTaot: 2500 },

  // GTA Console Giveaway (the card at the very top of the page).
  // Set active to false to hide it. Sign-ups and entries are tracked by the TAOT tracker.
  // endsAt must match GTA_END in the tracker (round 2: Thu Dec 31, 2026, 11:59 PM ET).
  gtaGiveaway: {
    active: false, // round 2 taken down 2026-12-21 (the congrats banner below still shows)
    prize: "a gaming console with Grand Theft Auto",
    endsAt: "2026-12-31T23:59:59-05:00", // round 2: winner announced New Year's Day
    usdPerEntry: 25,
    winner: null, // after the drawing: "0x…winning wallet"
    lastWinner: "Jason H.", // round 1 winner, shown in the banner above the giveaway (null hides it)
  },

  // Community milestone tracker: put the current app download count here
  // (for example 1240). Leave as null to hide the progress bar.
  appDownloads: null,
  milestones: [
    { downloads: 1000, reward: "Bonus giveaway" },
    { downloads: 2500, reward: "Special TAOT prize" },
    { downloads: 5000, reward: "Community celebration giveaway" },
    { downloads: 10000, reward: "Major prize event" },
  ],
};

// Newest week first. The first entry is shown as "Last week's winners".
// While this list is empty, the page says when the first winners will
// be announced. To post winners, add a block like this at the top:
//
//   {
//     weekOf: "2026-11-25",          // the Winner Wednesday date
//     grandPrize: null,              // last Wednesday of the month: "0x…wallet"
//     first: "0x…full wallet address…",
//     second: "0x…full wallet address…",
//     third: "0x…full wallet address…",
//   },
export const winnerHistory = [
];
