// TripCup's scoring tests: like the check cells in a spreadsheet model.
// Each test feeds a small scorecard to the app's own scoring code and compares the answer
// with one worked out by hand. Run them all with:   node tests/scoring.js
//
// Nothing here is part of the app, and nothing is saved or sent. The tests read the scoring
// functions straight out of index.html, so they always check the real code, not a copy.
// (Don't make this a web page on the site: sw.js would keep it as the phone's offline copy of the app.)

const fs = require("fs");
const path = require("path");
const assert = require("assert");

// ---------- Get the scoring code out of index.html ----------
const page = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");

const FUNCTIONS = [
  // Handicaps and shots
  "handicapNumber", "roundHalfUp", "wholeHandicap", "cleanShots", "parsReady", "parTotal", "courseNumbers", "courseHandicapExact",
  "courseHandicap", "courseSumText", "niceNumber", "roundingText", "allowanceOf", "pairSharesShots", "playersPerSide", "workOutShots",
  "strokeIndexReady", "shotsOnHole", "strokesOffLowest", "setStrokes", "rosterHandicaps", "bestBallHandicaps", "gameHandicaps", "workedOutStrokes",
  "followHandicaps", "adoptStrokes", "typeStrokes", "takeListedHandicap", "isLinked", "knownPlayers", "rosterHandicap", "roundPlayerIds", "strokesFromHandicaps",
  "strokesFromBestBall", "strokesFromGameHandicaps",
  // The cup
  "matchInfo", "readPoints", "cupScore", "playerName", "sideNames", "sidePlayers", "nameA", "nameB",
  "cardMatches", "cardRows", "rowShots", "cardHoleResult", "cardMatchHoles", "skinsTally",
  // Games
  "newPlayers", "newNinesGame", "playerCount", "everyone", "ninesStrokes", "ninesShots", "ninesNet", "ninesName", "withGame",
  "ninesMultiplier", "ninesSplit", "ninesHolePoints", "skinBase", "skinWinner", "skinsResults", "wolfHole", "wolfResults",
  "nassauMatches", "nassauHole", "betStatus", "nineEnd", "nassauBets", "nassauUnits", "holesPlayed", "gameTotals",
  "bestTeamIds", "bestShots", "bestShotsOnHole", "bestHole", "bestStanding", "bestBoard",
  // TV leaderboard
  "roundFinished", "projectedPoints", "tvRounds", "tvPips",
  // Money
  "unitValue", "moneyFor", "moneyText", "settleUp", "settlePayments", "roundMoney"
];
const CONSTANTS = ["HOLES_PER_MATCH", "USUAL_ALLOWANCE", "GAME_TYPES", "WOLF_POINTS"];

// Functions sit 4 spaces in, and end at the next "}" that's also 4 spaces in
function findFunction(name) {
  const found = page.match(new RegExp("^    function " + name + "\\(.*(?:\\}$|\\n[\\s\\S]*?^    \\}$)", "m"));
  if (!found) throw new Error("Can't find function " + name + "() in index.html. Renamed or removed? Update the list in tests/scoring.js.");
  return found[0];
}
function findConstant(name) {
  const found = page.match(new RegExp("^    const " + name + " = (?:.*;.*$|[\\s\\S]*?^    [}\\]];)", "m"));
  if (!found) throw new Error("Can't find " + name + " in index.html. Renamed or removed? Update the list in tests/scoring.js.");
  return found[0];
}

const code = CONSTANTS.map(findConstant).concat(FUNCTIONS.map(findFunction)).join("\n");
const app = new Function(
  // What the scoring code expects to find around it: an empty trip
  "let nines = null, ninesGames = {}, rounds = [], roster = { a: [], b: [] }, roundPlayers = {};\n" +
  "const teamAInput = { value: 'Harkin' }, teamBInput = { value: 'Dean' }, pointsToWinInput = { value: '' };\n" +
  code + "\nreturn { " + FUNCTIONS.join(", ") + ",\n" +
  "  setTrip: function (trip) { rounds = trip.rounds || []; roster = trip.roster || { a: [], b: [] };\n" +
  "    roundPlayers = {}; ninesGames = trip.games || {}; pointsToWinInput.value = trip.target || ''; } };"
)();

// ---------- Helpers ----------
let passed = 0;
const failed = [];
function test(name, work) {
  try { work(); passed++; console.log("  ok    " + name); }
  catch (error) { failed.push(name); console.log("  FAIL  " + name + "\n        " + error.message.replace(/\n/g, "\n        ")); }
}
function group(name) { console.log("\n" + name); }
function same(actual, expected, what) { assert.deepStrictEqual(actual, expected, what && what + ": got " + JSON.stringify(actual) + ", expected " + JSON.stringify(expected)); }
function close(actual, expected, what) { assert.ok(Math.abs(actual - expected) < 0.001, what + ": got " + actual + ", expected " + expected); }

const IN_ORDER = Array.from({ length: 18 }, function (x, h) { return String(h + 1); });   // hole 1 is the hardest, 18 the easiest
const PAR_72 = ["4", "5", "3", "4", "4", "3", "4", "5", "4", "4", "3", "5", "4", "4", "3", "4", "5", "4"];
const NAMES = ["Ann", "Bob", "Cal", "Dee"];

// A game with these scores. strokes: one per player, e.g. ["0", "2"]
function makeGame(type, scores, strokes, more) {
  const game = app.newNinesGame(type);
  game.players = scores[0].map(function (x, i) { return { name: NAMES[i], strokes: strokes ? strokes[i] : "0" }; });
  game.strokeIndex = IN_ORDER.slice();
  game.pars = PAR_72.slice();
  game.scores = scores;
  return Object.assign(game, more);
}
// Scores for 2 players from who won each hole: "A" = Ann, "B" = Bob, "H" = halved
function duel(letters) {
  return letters.split("").map(function (x) { return x === "A" ? [3, 4] : x === "B" ? [4, 3] : [4, 4]; });
}
// 18 holes where everyone makes 4, except the holes given: { 1: [3, 4, 4], ... }
function allFours(players, except) {
  return IN_ORDER.map(function (hole) { return (except || {})[hole] || Array(players).fill(4); });
}
function totals(game) { return app.withGame(game, app.gameTotals); }
function bets(game) { return app.withGame(game, app.nassauBets); }
function money(game) {
  return app.withGame(game, function () {
    const t = app.gameTotals();
    return t.map(function (x, i) { return app.moneyFor(i, t); });
  });
}
function payments(game) {
  return app.withGame(game, function () { return app.settleUp(app.gameTotals()); })
    .map(function (p) { return p.from + " pays " + p.to + " " + app.moneyText(p.amount); });
}
// Presses as "first hole-last hole: how far up", + = first side ahead
function presses(game) {
  return bets(game).slice(3).map(function (b) { return (b.from + 1) + "-" + (b.to + 1) + ": " + b.status.up; });
}
const NO_AUTO = { autoPress: false };

// ---------- Nassau ----------
group("Nassau");

test("Win the front, lose the back, halve the 18: all square", function () {
  same(totals(makeGame("nassau", duel("AHHHHHHHH" + "HHHHHHHHB"), null, NO_AUTO)), [0, 0]);
});
test("Win all three bets at $5 a unit: Bob pays Ann $15", function () {
  const game = makeGame("nassau", duel("AHHHHHHHH" + "AHHHHHHHH"), null, { autoPress: false, money: true, unit: "5" });
  same(totals(game), [3, -3]);
  same(payments(game), ["Bob pays Ann $15"]);
});
test("Every hole halved: nobody owes anything", function () {
  const game = makeGame("nassau", duel("H".repeat(18)), null, { money: true, unit: "5" });
  same(totals(game), [0, 0]);
  same(payments(game), []);
});
test("Bets that aren't finished don't pay yet", function () {
  // Through 17: only the front 9 is over
  same(totals(makeGame("nassau", duel("AHHHHHHHH" + "AHHHHHHH"), null, NO_AUTO)), [1, -1]);
});
test("Auto press: 2 down after 2 starts a press on 3-9, from the front and from the 18", function () {
  const game = makeGame("nassau", duel("AA" + "H".repeat(16)));
  same(presses(game), ["3-9: 0", "3-9: 0"]);
  same(totals(game), [2, -2]);   // front and 18; the presses are halved
});
test("Auto press: losing side wins the press, which sets off a re-press", function () {
  // Ann wins 1 and 2, Bob wins 3 and 4. Front and 18 end level, Bob wins both presses (3-9),
  // and each press went 2 down after 4, so each starts a re-press on 5-9 (halved).
  const game = makeGame("nassau", duel("AABB" + "H".repeat(14)));
  same(presses(game), ["3-9: -2", "3-9: -2", "5-9: 0", "5-9: 0"]);
  same(totals(game), [-2, 2]);
});
test("Auto press: going 2 down on the last hole of a bet doesn't press that bet", function () {
  // 2 down after 9: the front is over, but the 18 gets a press on 10-18
  const game = makeGame("nassau", duel("HHHHHHHAA" + "H".repeat(9)));
  same(presses(game), ["10-18: 0"]);
  same(totals(game), [2, -2]);
});
test("Auto press switched off: no presses", function () {
  same(presses(makeGame("nassau", duel("AAAA" + "H".repeat(14)), null, NO_AUTO)), []);
});
test("Tapped press counts as its own bet", function () {
  // Bob presses holes 3-9 when 2 down and wins it 1 up. Ann still wins the front and the 18.
  const game = makeGame("nassau", duel("AAB" + "H".repeat(15)), null, { autoPress: false, presses: [{ m: 0, from: 2, to: 8 }] });
  same(presses(game), ["3-9: -1"]);
  same(totals(game), [1, -1]);
});
test("Two against two: best net ball, and both partners win or lose", function () {
  // Bob gets a shot on hole 1 only. Everyone makes 5 there, so Ann & Bob win it with Bob's net 4.
  const game = makeGame("nassau", allFours(4, { 1: [5, 5, 5, 5] }), ["0", "1", "0", "0"], NO_AUTO);
  same(totals(game), [2, 2, -2, -2]);   // the front and the 18
});
test("Two against two: a partner's bad hole doesn't count", function () {
  same(totals(makeGame("nassau", allFours(4, { 1: [4, 9, 4, 8] }), null, NO_AUTO)), [0, 0, 0, 0]);
});
test("Three players: everyone plays everyone", function () {
  // Ann wins hole 1 against both, so takes the front and the 18 from each of them
  const game = makeGame("nassau", allFours(3, { 1: [3, 4, 4] }), null, { autoPress: false, money: true, unit: "2" });
  same(totals(game), [4, -2, -2]);
  same(payments(game), ["Bob pays Ann $4", "Cal pays Ann $4"]);
});

// ---------- Skins ----------
group("Skins");

test("Lowest score alone wins the skin; a tie wins nothing", function () {
  const game = makeGame("skins", allFours(3, { 1: [3, 4, 5], 2: [3, 3, 5] }), null, { carry: false });
  same(totals(game), [1, 0, 0]);
});
test("Tied holes carry over", function () {
  // 1 and 2 are tied, so Cal's win on 3 is worth 3 skins
  same(totals(makeGame("skins", allFours(3, { 3: [4, 4, 3] }))), [0, 0, 3]);
});
test("Carryovers switched off: only 1 skin", function () {
  same(totals(makeGame("skins", allFours(3, { 3: [4, 4, 3] }), null, { carry: false })), [0, 0, 1]);
});
test("Skins still riding after 18 are won by nobody", function () {
  const game = makeGame("skins", allFours(2, { 16: [3, 4] }));
  same(totals(game), [16, 0]);   // 15 carried + the 16th; the ties on 17 and 18 are lost
});
test("A double hole on the back 9 adds to the carryover", function () {
  // Ann wins 1-9. The 10th is tied, and Bob wins the 11th at double: 1 + 2 = 3
  const holes = { 11: [4, 3, 4] };
  for (let h = 1; h <= 9; h++) holes[h] = [3, 4, 4];
  const doubles = Array(18).fill(1);
  doubles[10] = 2;
  const game = makeGame("skins", allFours(3, holes), null, { multipliers: doubles, money: true, unit: "2" });
  same(totals(game), [9, 3, 0]);
  // Each skin collects $2 from each of the other two: Ann +36 −6, Bob +12 −18, Cal −24
  same(money(game), [30, -6, -24]);
  same(payments(game), ["Cal pays Ann $24", "Bob pays Ann $6"]);
});
test("Front 9 holes can't be doubled", function () {
  const doubles = Array(18).fill(3);
  same(totals(makeGame("skins", allFours(2, { 1: [3, 4] }), null, { multipliers: doubles, carry: false })), [1, 0]);
});
test("A shot can win the skin", function () {
  // Bob gets 1 shot, on hole 1: his 4 is a net 3
  same(totals(makeGame("skins", allFours(2), ["0", "1"], { carry: false })), [0, 1]);
});
test("Cup skins (tapped, no scores): ties carry over", function () {
  same(app.skinsTally({ skins: ["tie", "tie", "a:p1", "b:p2", "tie"] }), { won: { "a:p1": 3, "b:p2": 1 }, carry: 1 });
});

// ---------- Settling up ----------
group("Settling up");

test("Two games in one round are netted by name", function () {
  // Nassau: Ann +$15, Bob −$15. Skins: Bob wins 1 skin at $4.
  const nassau = makeGame("nassau", duel("AHHHHHHHH" + "AHHHHHHHH"), null, { autoPress: false, money: true, unit: "5" });
  const skins = makeGame("skins", allFours(2, { 1: [4, 3] }), null, { carry: false, money: true, unit: "4" });
  skins.players[0].name = " ann ";   // typed differently, same person
  app.setTrip({ games: { g1: nassau, g2: skins } });
  same(app.roundMoney(["g1", "g2"]).people, [{ who: "Ann", amount: 11 }, { who: "Bob", amount: -11 }]);
});
test("Games not played for money don't count", function () {
  app.setTrip({ games: { g1: makeGame("skins", allFours(2, { 1: [4, 3] })) } });
  same(app.roundMoney(["g1"]).people, []);
});
test("500 made-up rounds: the money always adds up to zero and the payments square everyone", function () {
  let seed = 7;   // the same "random" rounds every time
  const random = function (n) { seed = (seed * 16807) % 2147483647; return seed % n; };
  for (let r = 0; r < 500; r++) {
    const players = 2 + random(3);
    const scores = IN_ORDER.map(function () { return Array.from({ length: players }, function () { return 3 + random(4); }); });
    const strokes = Array.from({ length: players }, function () { return String(random(25)); });
    const game = makeGame(r % 2 ? "nassau" : "skins", scores, strokes, { money: true, unit: "2.5" });
    game.multipliers = Array.from({ length: 18 }, function () { return 1 + random(3); });
    const won = money(game);
    close(won.reduce(function (a, b) { return a + b; }, 0), 0, "round " + r + " total");
    const left = {};
    won.forEach(function (x, i) { left[NAMES[i]] = x; });
    for (const p of app.withGame(game, function () { return app.settleUp(app.gameTotals()); })) { left[p.from] += p.amount; left[p.to] -= p.amount; }
    for (const name of Object.keys(left)) close(left[name], 0, "round " + r + ", " + name + " after paying");
  }
});

// ---------- Handicaps ----------
group("Handicaps and shots");

test("Reading a handicap: 8.4, plus handicaps, blank", function () {
  same([app.handicapNumber("8.4"), app.handicapNumber("+2"), app.handicapNumber("")], [8.4, -2, NaN]);
});
test("Course handicap: Index × Slope ÷ 113 + (Rating − Par)", function () {
  const course = { slope: "135", rating: "72.8", pars: PAR_72 };
  close(app.courseHandicap(12.4, course), 15.614, "12.4");   // 14.814 + 0.8, not rounded yet
  close(app.courseHandicap(-2, course), -1.589, "+2");       // −2.389 + 0.8
});
test("No Slope or Rating: the handicap is used as typed", function () {
  same(app.courseHandicap(12.4, { slope: "", rating: "", pars: PAR_72 }), 12.4);
});
test("Shots go on the hardest holes first, and start again after 18", function () {
  same([1, 2, 3, 18].map(function (si) { return app.shotsOnHole(2, si); }), [1, 1, 0, 0]);
  same([1, 2, 3, 18].map(function (si) { return app.shotsOnHole(20, si); }), [2, 2, 1, 1]);
});

// The strokes a game gives two players, by each way a game can get its handicaps
function strokesEachWay(first, second, course) {
  const roster = [{ key: "a:p1" }, { key: "b:p2" }];
  const bestBall = [{ key: "t1:0" }, { key: "t1:1" }];
  const typed = Object.assign({ type: "skins", players: [{ hcp: first }, { hcp: second }] }, course);
  app.setTrip({ games: { g1: typed }, roster: { a: [{ id: "p1", handicap: first }], b: [{ id: "p2", handicap: second }] } });
  app.strokesFromHandicaps(roster, course);
  app.strokesFromBestBall(bestBall, course, { teams: { t1: { players: [{ hcp: first }, { hcp: second }] } } });
  app.strokesFromGameHandicaps("g1");
  return [roster, bestBall, typed.players].map(function (list) { return list.map(function (p) { return p.strokes; }).join(" and "); });
}
function threeTimes(text) { return [text, text, text]; }   // roster, Best ball, and pasted or typed

test("Game strokes: round each handicap, then subtract the lowest, wherever the handicaps came from", function () {
  same(strokesEachWay("8.4", "12.6", {}), threeTimes("0 and 5"));     // 13 − 8
  same(strokesEachWay("8.4", "12.5", {}), threeTimes("0 and 5"));     // halves round up: 13 − 8
  same(strokesEachWay("+1.2", "10", {}), threeTimes("0 and 11"));     // 10 − (−1)
});
test("Game strokes with Slope and Rating: the difference between course handicaps", function () {
  // 8.4: 10.04 + 0.8 = 10.84 → 11. 12.6: 15.05 + 0.8 = 15.85 → 16.
  same(strokesEachWay("8.4", "12.6", { slope: "135", rating: "72.8", pars: PAR_72 }), threeTimes("0 and 5"));
});

// One trip with every kind of game: a Skins on the group card, a Best ball with a Nassau linked to it,
// and a Skins on its own. Ann is 8.4 and Bob 12.6 on the roster.
function tripWithGames() {
  const roster = { a: [{ id: "p1", name: "Ann", handicap: "8.4" }], b: [{ id: "p2", name: "Bob", handicap: "12.6" }] };
  const blank = function (type, more) { return Object.assign({ type: type, players: [{ name: "Ann", strokes: "" }, { name: "Bob", strokes: "" }] }, more); };
  const games = {
    card: blank("skins", { card: "c1" }),
    ball: { type: "bestball", allowance: 100, teams: { t1: { players: [{ name: "Ann", hcp: "8.4", shots: "" }, { name: "Bob", hcp: "12.6", shots: "" }] } } },
    linked: blank("nassau", { bb: { game: "ball", group: 1 } }),
    alone: blank("skins")
  };
  games.card.players[0].key = "a:p1"; games.card.players[1].key = "b:p2";
  games.linked.players[0].key = "t1:0"; games.linked.players[1].key = "t1:1";
  games.alone.players[0].hcp = "8.4"; games.alone.players[1].hcp = "12.6";
  app.setTrip({ roster: roster, games: games });
  return { games: games, bob: roster.b[0],
    strokes: function () { return ["card", "linked", "alone"].map(function (id) { return games[id].players.map(function (p) { return p.strokes; }).join("-"); }); } };
}
test("Every game gives the same strokes, and they all follow when a handicap changes", function () {
  const trip = tripWithGames();
  app.followHandicaps(true);
  same(trip.strokes(), threeTimes("0-5"));
  trip.bob.handicap = "15";
  app.followHandicaps(false);
  same(trip.strokes(), threeTimes("0-7"));   // 15 − 8
  same(trip.games.ball.teams.t1.players[1].hcp, "15");
});
test("Games filled in under the older sum catch up", function () {
  const trip = tripWithGames();
  for (const id of ["card", "linked", "alone"]) { trip.games[id].players[0].strokes = "0"; trip.games[id].players[1].strokes = "4"; }   // 4.2 → 4
  app.followHandicaps(true);
  same(trip.strokes(), threeTimes("0-5"));
});
test("Typed strokes stay; emptying the box goes back to the handicaps", function () {
  const trip = tripWithGames();
  const bob = trip.games.alone.players[1];
  app.followHandicaps(true);
  app.typeStrokes(bob, "3");
  trip.bob.handicap = "20";
  app.followHandicaps(true);
  same(trip.strokes(), ["0-12", "0-12", "0-3"]);
  app.typeStrokes(bob, "");
  app.followHandicaps(true);
  same(trip.strokes(), threeTimes("0-12"));
});
test("A game started on its own looks its players up on the trip by name", function () {
  const trip = tripWithGames();
  for (const p of trip.games.alone.players) delete p.hcp;
  app.followHandicaps(true);
  same(trip.strokes(), threeTimes("0-5"));
});
test("A finished game's strokes don't move", function () {
  const trip = tripWithGames();
  app.followHandicaps(true);
  trip.games.card.finished = 1;
  trip.bob.handicap = "20";
  app.followHandicaps(true);
  same(trip.strokes(), ["0-5", "0-12", "0-12"]);
});
test("Swapping a player in a game takes the new player's handicap", function () {
  const trip = tripWithGames();
  app.followHandicaps(true);
  const second = trip.games.alone.players[1];
  second.name = "Ann";
  app.takeListedHandicap(second);
  same(second.hcp, "8.4");
  second.name = "A guest";
  app.takeListedHandicap(second);
  same(second.hcp, "");
});

// Ann 12 & Bob 8 against Cal 15 & Dee 6
const ROSTER = {
  a: [{ id: "p1", name: "Ann", handicap: "12" }, { id: "p2", name: "Bob", handicap: "8" }],
  b: [{ id: "p3", name: "Cal", handicap: "15" }, { id: "p4", name: "Dee", handicap: "6" }]
};
function cupShots(format, a, b, teams, course) {
  app.setTrip({ roster: teams || ROSTER });
  const round = Object.assign({ format: format, allowance: 0, pars: PAR_72, slope: "", rating: "" }, course);
  return app.workOutShots(round, { a: a, b: b }).shots;
}
test("Singles: full difference", function () {
  same(cupShots("Singles", ["p1", ""], ["p4", ""]), { a: [6, 0], b: [0, 0] });
});
test("Four-ball: 90%, off the lowest", function () {
  // 10.8 → 11, 7.2 → 7, 13.5 → 14, 5.4 → 5. Dee plays off 0.
  same(cupShots("Four-ball", ["p1", "p2"], ["p3", "p4"]), { a: [6, 2], b: [9, 0] });
});
test("Foursomes: half of each pair's total", function () {
  // (12 + 8) ÷ 2 = 10, (15 + 6) ÷ 2 = 10.5 → 11
  same(cupShots("Foursomes", ["p1", "p2"], ["p3", "p4"]), { a: [0, 0], b: [1, 0] });
});
test("Scramble: 35% of the lower + 15% of the higher", function () {
  // 2.8 + 1.8 = 4.6 → 5, 2.1 + 2.25 = 4.35 → 4
  same(cupShots("Scramble", ["p1", "p2"], ["p3", "p4"]), { a: [1, 0], b: [0, 0] });
});
test("Course handicaps aren't rounded before the format's % (no double rounding)", function () {
  // The USGA's own example (Rule 6.2a/1): course handicaps 9.5132 and 11.3938 at 85% are 8.09 → 8 and 9.68 → 10.
  // Rounding them to 10 and 11 first would give 8.5 → 9 and 9.35 → 9.
  // Slope 113 and Rating = Par leaves the Index as the course handicap, so they can be typed straight in.
  const course = { slope: "113", rating: "72", pars: PAR_72, allowance: 85 };
  const teams = { a: [{ id: "p1", name: "Ann", handicap: "9.5132" }], b: [{ id: "p2", name: "Bob", handicap: "11.3938" }] };
  same(cupShots("Singles", ["p1", ""], ["p2", ""], teams, course), { a: [0, 0], b: [2, 0] });
  same(["9.5132", "11.3938"].map(function (h) { return app.bestShots(course, { hcp: h }); }), [8, 10]);
});
test("Rounding shown in words", function () {
  same([10.8, 10.5, 11, 15.48, -1.2].map(app.roundingText), ["10.8 → 11", "10½ → 11", "11", "15.48 → 15", "+1.2 → +1"]);
});
test("Cup singles and side games give the same two players the same shots", function () {
  const teams = { a: [{ id: "p1", name: "Ann", handicap: "8.4" }], b: [{ id: "p2", name: "Bob", handicap: "12.6" }] };
  same(cupShots("Singles", ["p1", ""], ["p2", ""], teams), { a: [0, 0], b: [5, 0] });   // 13 − 8
  same(strokesEachWay("8.4", "12.6", {}), threeTimes("0 and 5"));
  // With Slope and Rating: 10.84 → 11 and 15.85 → 16
  const course = { slope: "135", rating: "72.8", pars: PAR_72 };
  same(cupShots("Singles", ["p1", ""], ["p2", ""], teams, course), { a: [0, 0], b: [5, 0] });
});

// ---------- The cup ----------
group("Match play and the cup");

test("3 up with 2 to play is over; 2 up with 2 to play isn't", function () {
  same(app.matchInfo({ holes: "AAA" + "H".repeat(13) }).result, "a");
  same(app.matchInfo({ holes: "BB" + "H".repeat(14) }).result, "");
});
test("Level after 18 is halved", function () {
  same(app.matchInfo({ holes: "AB" + "H".repeat(16) }).result, "halved");
});
test("Win = 1, halve = ½, and the target is more than half the points", function () {
  const matches = ["A".repeat(10), "H".repeat(18), "B", ""].map(function (holes) { return { holes: holes }; });
  app.setTrip({ rounds: [{ matches: matches }] });
  same(app.cupScore(), { a: 1.5, b: 0.5, target: 2.5, autoTarget: 2.5, winner: "" });
  app.setTrip({ rounds: [{ matches: matches }], target: "1½" });
  same(app.cupScore().winner, "a");
});
test("Group card: best net ball decides each hole, stopping at a missing score", function () {
  app.setTrip({ roster: ROSTER });
  const round = { format: "Four-ball", strokeIndex: IN_ORDER, matches: [
    { a: ["p1", "p2"], b: ["p3", "p4"], shots: { a: [0, 0], b: [2, 0] } }] };
  const hole = function (a1, a2, b1, b2) { return { "a:p1": a1, "a:p2": a2, "b:p3": b1, "b:p4": b2 }; };
  // 1: Cal's 4 is a net 3 (B). 2: Ann's 3 ties Cal's net 3 (H). 3: no shot any more (H). 4: Bob's 3 wins (A). 5: Dee missing.
  const scores = [hole(4, 5, 4, 5), hole(3, 5, 4, 5), hole(4, 5, 4, 5), hole(4, 3, 4, 4), hole(4, 4, 4, undefined), hole(3, 4, 4, 4)];
  same(app.cardMatchHoles(round, { matches: [0] }, 0, scores), "BHHA");
});

// ---------- Other games ----------
group("Nines, Wolf and Best ball");

test("Nines: 5-3-1, ties, and the sweep", function () {
  const split = function (net, sweep) { return app.withGame({ sweep: sweep !== false }, function () { return app.ninesSplit(net); }); };
  same(split([3, 4, 5]), [5, 3, 1]);
  same(split([4, 4, 4]), [3, 3, 3]);
  same(split([4, 4, 5]), [4, 4, 1]);
  same(split([4, 5, 5]), [5, 2, 2]);
  same(split([3, 5, 6]), [9, 0, 0]);
  same(split([3, 5, 6], false), [5, 3, 1]);
});
test("Nines: 18 holes is 162 points, and a double hole adds 9", function () {
  same(totals(makeGame("nines", allFours(3))), [54, 54, 54]);
  const doubles = Array(18).fill(1);
  doubles[17] = 2;
  same(totals(makeGame("nines", allFours(3, { 18: [3, 4, 5] }), null, { multipliers: doubles })), [61, 57, 53]);
});
test("Wolf: points with a partner, alone and blind", function () {
  const one = function (pick, scores) { return totals(makeGame("wolf", [scores], null, { wolf: [pick] })); };   // Ann is the Wolf on 1
  same(one("p2", [4, 5, 3, 4]), [2, 0, 2, 0]);     // Ann & Cal win
  same(one("p2", [4, 3, 4, 4]), [0, 3, 0, 3]);     // Bob & Dee beat them
  same(one("lone", [3, 4, 4, 4]), [4, 0, 0, 0]);
  same(one("lone", [4, 3, 4, 4]), [0, 1, 1, 1]);
  same(one("blind", [3, 4, 4, 4]), [6, 0, 0, 0]);
  same(one("blind", [4, 3, 4, 4]), [0, 2, 2, 2]);
  same(one("lone", [4, 4, 5, 5]), [0, 0, 0, 0]);   // halved
});
test("Wolf: last place is the Wolf on 17 and 18", function () {
  // Ann, Bob and Dee each win a hole alone as the Wolf. Cal has no points, so he's the Wolf at the end.
  const picks = Array(18).fill("lone");
  const game = makeGame("wolf", allFours(4, { 1: [3, 4, 4, 4], 2: [4, 3, 4, 4], 4: [4, 4, 4, 3] }), null, { wolf: picks });
  same(app.withGame(game, app.wolfResults).holes.slice(14).map(function (h) { return h.wolf; }), [2, 3, 2, 2]);
});
test("Best ball: best net score to par, 85% shots, and tied places", function () {
  const team = function (order, hcps, scores) {
    return { created: order, group: 1, players: hcps.map(function (h) { return { name: "", hcp: h, shots: "" }; }), scores: scores };
  };
  // 85% of 10 = 8.5 → 9 shots: one each on holes 1 to 9
  const game = { type: "bestball", size: 2, count: 1, allowance: 85, slope: "", rating: "", strokeIndex: IN_ORDER, pars: PAR_72, teams: {
    t1: team(1, ["10", "0"], [[4, 5], [6, 5]]),   // pars 4, 5: net 3 and 5 = −1
    t2: team(2, ["0", "0"], [[3, 5], [5, 5]]),    // −1
    t3: team(3, ["0", "0"], [[4, 5], [6, 6]])     // +1
  } };
  same(app.bestShots(game, game.teams.t1.players[0]), 9);
  same(app.bestBoard(game).map(function (s) { return s.place + " " + s.toPar; }), ["T1 -1", "T1 -1", "3 1"]);
  game.count = 2;   // both scores count, against double par
  same(app.bestStanding(game, "t3").toPar, 3);    // 9 + 12 = 21 against 8 + 10
});

// ---------- TV leaderboard ----------
group("TV leaderboard");

test("The TV shows the rounds being played; between rounds, the last results and who's next", function () {
  const round = function (name) { return { name: name, matches: Array.from(arguments).slice(1).map(function (holes) { return { holes: holes }; }) }; };
  const shown = function (rounds) { app.setTrip({ rounds: rounds }); return app.tvRounds().map(function (r) { return r.name; }); };
  const done = "A".repeat(10);
  same(shown([round("1", done), round("2", "AH", ""), round("3", "")]), ["2"]);
  same(shown([round("1", done), round("2", done), round("3", ""), round("4", "")]), ["2", "3"]);
  same(shown([round("1", ""), round("2", "")]), ["1"]);
  same(shown([round("1", done)]), ["1"]);
  same(shown([]), []);
});
test("The points bar: won, leading and halved points from each end", function () {
  // 6 points: Harkin 1½ won and leading 1 more, Dean ½ won
  same(app.tvPips(6, { a: 1.5, b: 0.5 }, { a: 2.5, b: 0.5 }), ["AA", "Aa", "a-", "--", "--", "-B"]);
  same(app.tvPips(1, { a: 0.5, b: 0.5 }, { a: 0.5, b: 0.5 }), ["AB"]);
});

// ---------- The verdict ----------
console.log("\n" + (failed.length ? failed.length + " FAILED: " + failed.join("; ") : "All " + passed + " tests passed."));
process.exitCode = failed.length ? 1 : 0;
