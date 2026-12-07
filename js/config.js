/* =====================================================================
   GRID Gaming Lounge — site content
   ---------------------------------------------------------------------
   Everything the page shows about the business lives in this one file:
   contact details, hours, stations, rates, passes, games, reviews, FAQ.
   Edit the values here; the page renders itself from them.

   Sources: Google Maps listing (address, hours, rating) and the lounge's
   own pricing/contact pages (rates, phone, WhatsApp, Instagram, email).
   ===================================================================== */

window.GRID_CONFIG = {
  name: "GRID Gaming Lounge",
  shortName: "GRID",

  /* ---- Location & contact ------------------------------------------ */
  area: "Pandeshwar",
  city: "Mangalore",
  addressLines: [
    "Mizaz Complex, near Railway Gate",
    "Pandeshwar, Mangalore 575001",
  ],
  mapsQuery: "Grid Gaming Lounge, Mizaz Complex, Pandeshwar, Mangaluru",
  phoneDisplay: "+91 92920 50033",
  phoneE164: "+919292050033",
  whatsapp: "919292050033",              // country code + number, digits only
  instagram: "grid.gaminglounge",        // handle without @ ("" hides it)
  email: "gridgaminglounge0@gmail.com",  // "" hides it
  googleReviewUrl: "",                   // optional: your Google "write a review" link

  timezone: "Asia/Kolkata",
  currency: "₹",

  /* ---- Opening hours (24h clock). 0 = Sunday … 6 = Saturday --------
     One window { open, close } or a list of windows for a split day.
     close "00:00" means midnight. Use null for a closed day.          */
  hours: {
    0: { open: "10:00", close: "23:00" },
    1: { open: "10:30", close: "23:00" },
    2: { open: "10:30", close: "23:00" },
    3: { open: "10:30", close: "23:00" },
    4: { open: "10:30", close: "23:00" },
    5: [{ open: "10:00", close: "12:00" }, { open: "15:00", close: "23:00" }],
    6: { open: "10:30", close: "23:00" },
  },

  /* ---- Happy hour: null for none. Example:
     { days: [1, 2, 3, 4, 5], from: "12:00", until: "15:00", discount: 25 } */
  happyHour: null,

  /* ---- Stations ------------------------------------------------------
     id must match a key in `rates`. icon: controller | wheel | screen | headset */
  stations: [
    {
      id: "ps5",
      count: 5,
      code: "5×",
      kind: "Console",
      name: "PS5",
      short: "PS5",
      line: "Pick up the pad",
      text: "Five PS5 consoles with packages for one to four controllers. Grind solo, or bring three friends and split one console four ways.",
      specs: ["5 consoles", "1–4 controllers", "GTA 6 sessions"],
      maxPlayers: 4,
      icon: "controller",
    },
    {
      id: "sim",
      count: 1,
      code: "1×",
      kind: "Simulator",
      name: "Steering Simulator",
      short: "Steering sim",
      line: "Take the wheel",
      text: "A dedicated driving simulator with a wheel and pedals. Strap in, pick a track and chase a faster lap than your friends.",
      specs: ["Wheel and pedals", "1 driver", "Racing games"],
      maxPlayers: 1,
      icon: "wheel",
    },
  ],

  /* ---- Rates: price for the whole station, not per person ------------
     Each board becomes a tab and a calculator option.
     Row labels like "1P"–"4P" are read as player counts.              */
  rates: {
    ps5: {
      name: "PS5",
      note: "Per console · 1 to 4 controllers",
      columns: ["30 min", "1 hr"],
      rows: [
        { label: "1P", players: 1, prices: [40, 80] },
        { label: "2P", players: 2, prices: [80, 140] },
        { label: "3P", players: 3, prices: [120, 150] },  // as listed on the old pricing page — check the 1 hr price
        { label: "4P", players: 4, prices: [150, 250] },
      ],
    },
    gta6: {
      name: "GTA 6",
      note: "Dedicated GTA 6 session on PS5",
      columns: ["30 min", "1 hr"],
      rows: [{ label: "1P", players: 1, prices: [100, 180] }],
    },
    sim: {
      name: "Steering Simulator",
      note: "One driver at a time",
      columns: ["30 min", "1 hr"],
      rows: [{ label: "1 driver", players: 1, prices: [100, 180] }],
    },
  },

  /* ---- Season passes: [] hides the section and its menu links.
     Example: { name: "Rookie", level: 1, price: 999, ps5Hours: 12,
                includes: ["12 hrs on PS5"], validDays: 30 }          */
  passes: [],

  /* ---- Games on the shelf --------------------------------------------
     featuredGame: the big poster block at the top of the section.
       rateBoard: which board in `rates` to show under the title.
       Text in {braces} is filled from the rates: {board.row.column}.
     games: the collage below it. Covers go in assets/games/.
       shape: "landscape" (16:9), "portrait" (2:3) or "square" (1:1),
       matching the image. The collage repeats an eight-slot pattern;
       it looks best in this order: landscape, portrait, portrait,
       landscape, landscape, portrait, portrait, square.
       The "And more" tile always closes the collage.                  */
  featuredGame: {
    title: "GTA 6",
    badge: "New on the shelf",
    kicker: "Now playing on PS5",
    blurb: "Vice City is open. Play it on any of our five PS5s, at its own session rate.",
    chips: ["PS5", "1 player", "Story mode"],
    rateBoard: "gta6",
    cover: "assets/games/gta6.webp",
  },
  games: [
    { title: "EA Sports FC", genre: "Football", players: "1–4", shape: "landscape", cover: "assets/games/ea-fc.webp" },
    { title: "Mortal Kombat 1", genre: "Fighting", players: "1v1", shape: "portrait", cover: "assets/games/mortal-kombat-1.webp" },
    { title: "God of War Ragnarök", genre: "Action", players: "1", shape: "portrait", cover: "assets/games/god-of-war-ragnarok.webp" },
    { title: "Call of Duty", genre: "Shooter", players: "1–2", shape: "landscape", cover: "assets/games/call-of-duty.webp" },
    { title: "Marvel's Spider-Man 2", genre: "Action", players: "1", shape: "landscape", cover: "assets/games/spider-man-2.webp" },
    { title: "Grand Theft Auto V", genre: "Open world", players: "1", shape: "portrait", cover: "assets/games/gta-5.webp" },
    { title: "Fortnite", genre: "Battle royale", players: "1–2", shape: "portrait", cover: "assets/games/fortnite.webp" },
    { title: "Roblox", genre: "Sandbox", players: "1", shape: "square", cover: "assets/games/roblox.webp" },
  ],

  /* ---- Google reviews --------------------------------------------------
     Rating and count as shown on the Google Maps listing.
     Paste review quotes (with the reviewer's permission) to show them:
     { name: "Full Name", text: "Their words.", stars: 5 }             */
  googleRating: 4.8,
  googleReviewCount: 6,
  reviews: [],

  /* ---- FAQ ------------------------------------------------------------
     Text in {braces} is filled in from the rest of this file:
     {board.row.column} a price, {games} the games list, {address} the
     address, so answers stay right when prices or games change.      */
  faq: [
    {
      q: "Do I need to book?",
      a: "Walk-ins are welcome. On busy evenings and weekends, message us on WhatsApp first so your station is ready when you arrive.",
    },
    {
      q: "Is the price per person?",
      a: "No. You pay for the console and the number of controllers on it. Four friends on one PS5 for an hour is {ps5.4P.1 hr} in total.",
    },
    {
      q: "How many people can play on one PS5?",
      a: "Up to four. Book 1, 2, 3 or 4 controllers on the same console, and the price covers the whole console, not each player.",
    },
    {
      q: "How long is a session?",
      a: "Sessions are 30 minutes or 1 hour. A PS5 with one controller starts at {ps5.1P.30 min} for 30 minutes. Want to play longer? Just book more time.",
    },
    {
      q: "Which games do you have?",
      a: "{games}, and more. Message us on WhatsApp to check whether a particular game is installed.",
    },
    {
      q: "Is GTA 6 priced differently?",
      a: "Yes. GTA 6 has its own session rate: {gta6.1P.30 min} for 30 minutes or {gta6.1P.1 hr} for an hour.",
    },
    {
      q: "How much is the steering simulator?",
      a: "{sim.1 driver.30 min} for 30 minutes or {sim.1 driver.1 hr} for an hour. It's one driver at a time, so message us if you want it held for you.",
    },
    {
      q: "Can a big group play together?",
      a: "Yes. With five PS5s and a steering simulator, a group can play side by side. Message us on WhatsApp with your headcount and time, and we'll tell you what's free.",
    },
    {
      q: "Where exactly are you?",
      a: "{address}. Use the Get directions button to open the route in Google Maps.",
    },
    {
      q: "What are the Friday hours?",
      a: "Fridays are split: we're open 10 AM to 12 PM, closed from 12 to 3 PM, then open again from 3 PM to 11 PM.",
    },
  ],
};
