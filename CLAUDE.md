# TripCup — Project Brief for Claude Code

Claude Code reads this file automatically at the start of every session in this repo.
Keep it updated as decisions get made.

## What this is

TripCup is a Ryder Cup-style team match tracker for buddy golf trips. The goal is
"like Golf Genius, but better and much easier to use": a captain sets up two teams
in minutes, players score from their phones, and everyone sees a live team score.

It's a side project and a possible small business later.

## About me (the builder)

- I'm brand new to coding. I know Excel very well, but not code.
- I'm building from my phone using Claude Code in the Claude app (cloud sessions),
  and later in VS Code on a laptop.
- I want to learn as I go, not just get finished code.

## How to work with me

- Make one small change per request, then stop so I can check it.
- Explain what you changed and why in plain English. Excel analogies help.
- Keep the code simple and readable over clever.
- When something breaks, explain the error before fixing it.
- Run the scoring tests before every push: `node tests/scoring.js` (needs nothing installed). Don't push if one fails.
  If a scoring rule changes on purpose, work out the new answer by hand and update its test. A new game or bet needs tests too.
- Commit and push after each working change with a clear commit message.
- Don't add frameworks, build tools or paid services unless I ask.
- Ask before deleting or rewriting large pieces of existing code.

## Tech approach (v1)

- A single `index.html` file: plain HTML, CSS and JavaScript, no frameworks.
- Plus `manifest.json` and `icons/` so it can be added to a phone's Home Screen as an app.
  And `sw.js` (a service worker) keeps a copy of the app's files on the phone so it opens with no
  signal: the page itself is fetched fresh first (falls back to the copy after 3 seconds or offline).
  Bump `CACHE` in sw.js if the list of files changes.
  (On iPhone the Home Screen app keeps its own separate saved data from Safari;
  move a trip across with Backup & restore in Edit trip setup.)
- Mobile-first design. It must look and work great on a phone.
- Look and feel: tabs fixed at the bottom; top bar (`#app-bar`) with the sun button and LIVE pill on the left,
  Share and Edit on the right, "TRIPCUP" in the middle (a Home button instead whenever you're away from the main screen:
  `isHome()`, `setHome()`, `body.away`), and the trip name centred below (`#trip-title`, wraps rather than cutting off).
  No browser pop-ups: use the in-app sheet helpers `ask`, `tell`, `askText`, `choose`, `toast`
  (they take callbacks, not return values). One main button per scoring screen (`.sticky-actions`);
  destructive actions are red text links (`.danger-link`). Line icons via `icon()` / `iconBadge()`
  (no emoji in the UI). Scorecards circle birdies and box bogeys (`markScore`), shade the scores of whoever won each
  hole (team colours on group cards, blue/orange sides in Nassau, gold for a skin) and add rows under
  the scores showing where each match or bet stands after every hole (`addStatusRow`, `addSkinsRow`). Back-9 cards end with In and Tot
  (the whole 18: strokes, Nines points, skins won, or par and net on Best ball; `addTotalColumn()`). Leaders tab opens with a Live feed
  (`feedMoments()`: holes won, birdies on group cards, matches finished, lead changes, skins of 2+, Nassau bets won, automatic presses starting and a side going 2 UP, replayed hole by hole; presses on the same hole are told together), worked out
  from the scores plus the time each hole was scored (`times` on matches, cards and games; 0 = not known,
  filled in by `stampHoleTimes()` before every redraw). Totals count up with a "+1" when they rise while
  watching (`countUp`, off if the phone reduces motion). Share offers Picture + link (a canvas drawn by
  `drawScorePicture()`, shared as a PNG file) or Just the text. Colours are named CSS variables (`--page`, `--surface`,
  `--ink`, `--muted`, `--line`...) with a dark set in `@media (prefers-color-scheme: dark)` (follows the phone).
  The sun button turns on Sunlight mode (`body.sunlight`, saved per phone as `tripcup-sunlight`): white, black,
  bold outlines. Empty screens use `makeEmpty()` (icon, title, one line, optional button). Deletes happen
  straight away with an Undo button in the toast (`deleteWithUndo()` keeps a copy of the trip; History and
  saved courses keep their own copy) instead of "Are you sure?". Hole-by-hole screens (group cards, Games)
  use one-tap score buttons (`makeScorePicks()`: eagle, birdie, par, bogey, More), hole dots (`makeHoleDots()`)
  and swipe left/right to change hole (`addSwipe()`). Edit setup opens with the captain's checklist
  (`drawChecklist()`, worked out from the trip; hidden per phone with `tripcup-checklist`). Text sizes come
  from a fixed scale: 11, 12, 13, 15, 17, 20, 22, 28, 34, 48 (72 for the big total); numbers use tabular figures.
- Scoring tests (`tests/scoring.js`): like check cells in a spreadsheet. Hand-worked scorecards for Nassau, skins, settling up,
  handicaps, the cup, Nines, Wolf and Best ball, run against the scoring functions read straight out of `index.html`
  (listed by name in `FUNCTIONS`: add new scoring functions there). They don't check the screens or live sharing. Keep it a
  command, not a page on the site: `sw.js` saves any page opened there as the phone's offline copy of the app.
- Hosted free on GitHub Pages (repo is public).
- Data saved in the browser (localStorage). Live sharing uses a free Firebase
  Realtime Database (project `tripcup-f81dd`), talked to directly with fetch + EventSource
  (no Firebase library). Trips live at `/trips/<6-letter code>`; the database rules only
  allow reading/writing a trip by its code (no listing). Only changed values are sent,
  and unsent changes are kept on the phone until there's signal.
- The captain can lock trip setup with a PIN (only a hash is stored in the trip; it stops
  accidents and pranks, not a determined hacker). Scoring stays open to anyone with the code.
- A match can't score its first hole (tap buttons, Quick score, starting a group card) until `matchNeeds()` is happy:
  players picked (if the trip has players), handicaps when shots are worked out, stroke index when anyone gets shots.
  `askToFix()` offers Fix it: Edit setup with the boxes outlined (`needed` keys like "hcp:p1", "si:r0:4",
  `markIfNeeded()`, class `needs-input`: dashed amber, not red, so it never looks like Team B or Delete; empty text
  boxes say "Needed" (12px, fits a 320-wide phone), pickers say "Pick"). Games' Start buttons do the same on their setup (`showGameNeeds()`).
- Each phone remembers who is holding it ("I'm ___" on the Matches tab, `tripcup-me`);
  that player's current match is pinned at the top, with a big Quick score button under it: a full
  screen (`makeQuickScreen()`, `quickHere`, `body.on-quick` hides the scoreboard) with the hole number, coloured
  hole dots, the status and three big buttons (Team A / Halved / Team B) that score the hole and move on; a match on a
  group card opens the card instead. This is per phone, not shared.
- Just a round (`roundOnly`, saved and shared in the trip): "Just play a round" on the welcome screen, or the switch at the bottom of
  Edit setup (`makeRoundOnlyPanel()`, offered while no match is scored). `body.round-only` hides the Matches tab, scoreboard, cup,
  checklist, roster, rounds and Finish trip; the app opens on Games; Edit setup shows just the switch, sharing, backup and Start over;
  Share becomes Invite (`shareRoundLink()`, goes live first). Leaders shows the Live feed and the games still going (finished ones
  hidden). The feed stays with the round: game moments carry `game` (`gameNow` in `feedMoments()`) and in round mode only unfinished
  games' moments show. Every game saved to History keeps its moments as text (`gameFeed()`, `feed` on the History copy, shown under
  "Live feed (N)" on its card).
  The round's course (`roundCourse`, picked once at the top of the Games tab in round mode with `makeStrokeIndex`) is copied into
  every game not started yet whenever it changes (`syncRoundCourse()`, `roundCourseSeen`); new games start from it.
  Under it, Who's playing (`makeRoundPlayers()`, `roundPlayers` {<id>: name, hcp, added}, kept by id, shared in the trip):
  names and handicaps typed once; every game suggests them (`knownPlayers()` = rosters + this list, `fillPlayerSuggestions()`)
  and picking one fills in the handicap (`rosterHandicap()`; Nines/Skins/Nassau/Wolf then work out strokes when everyone has one).
  Then Start games for a group (`makeGroupStart()`, shown once 2+ named players; `groupPick` is per phone, not saved): tap 2-4
  players (tap order = pairs, 1&2 v 3&4) and games (`GROUP_GAMES`: Best ball, Nassau, Skins, Nines 3 only, Wolf 4 only), then
  `startGroupGames()`: Best ball puts the group into the round's live Best ball (or a new one; first empty group, else a new group
  number; pairs or a team of 4 by its `size`) and the other games link to that group (`bb`); without Best ball they stand alone with
  each `hcp` from the list. Opens the Best ball group, or a single game's setup.
  Finish round (`makeFinishRound()`, under the live games in round mode) finishes every scored game with one shared `finished`
  time (`markFinished()`, also used by Finish game), so games finished together are one round; End round early before all have 18.
  Leaders in round mode starts with one Settle up for the round's money games (`roundGames()`: the live scored games, or else the
  last batch finished together; `roundMoney()` adds each player's `moneyFor()` by name; `settlePayments()` is shared with a game's
  own Settle up; `makePaymentRows()`), then Share round recap: a picture of each game's result and the payments
  (`drawRoundRecap()`, `roundRecapMessage()`, `shareRoundRecap()`).
- Live feed reactions (every trip, not just rounds): flame / star / laugh line icons under each moment (`makeReactions()`), counts
  only. Stored in the trip as `reactions/<momentKey>/<phone id>` = kind (`momentKey()` hashes time, meta and text; `phoneId()` is
  random per phone in `tripcup-phone`), one per phone per moment so taps never clash; `gameFeed()` keeps the counts in History.
- Welcome screen (`#welcome`): each button has a short line under it saying who it's for (`<small>`); it must fit a 320 x 568 phone
  without scrolling.
- Start over (bottom of Edit setup) clears the trip (round mode, course and reactions too) and shows the welcome screen again
  (`#welcome`: Start a new trip / Join with a code / Just play a round). History is kept.
- Demo trip: "Not sure yet? See how it works" on the welcome screen, a button in Help, or the link `?demo`
  loads a made-up trip partway through (6 v 6, 27 points over four days, first to 14; `demoTrip()`, built fresh so feed times are recent). `enterDemo()` copies
  every `tripcup*` key into `tripcup-demo-stash`, stops live sharing and calls `fillDemo()` (also used to start it again, by
  opening `?demo` twice, or when `DEMO_VERSION` goes up: bump it when the demo's contents change); a slim strip at the top
  (`#demo-strip`) has Tour, Share and Leave demo (`leaveDemo()` puts the keys back exactly and reloads). Sending the demo:
  Share on the strip or Send a friend the demo in Help (`shareDemo()`, sends the `?demo` link).
  The first time it opens, a pop-up offers three choices, not the whole list (`openDemoStart()`, `DEMO_START`: A golf trip,
  A regular round, Just look around). Tour (`openTour()`) lists every feature from `DEMO_TOUR` in four groups and jumps to it:
  **a new feature should get a row there and something in the demo to show it**. The demo has every game type (Best ball, Nassau linked
  to it, Skins linked to the group card, Wolf, a finished Nines), round mode's course and players, reactions, and its own History:
  `fillDemoHistory()` opens each of `demoPastTrips()` in turn and saves it with the app's own snapshot functions.
  Share, join, create a shared trip, Finish trip and Start over are blocked in the demo (`demoBlocked()`); buttons that send a
  picture show it instead (`demoPicture()`).
- TV leaderboard: `?tv` (type the trip code), `?tv=CODE`, or `?tv=DEMO`; on the phone it's Share › Show on a TV (`showOnTv()`), and a Tour row.
  View only: `tvMode` (top of the script) swaps `localStorage` for a blank copy in memory, so it can't touch the trip saved on that device,
  and `syncLocalChanges()`/`sendPending()` stop at once. `drawTrip()` hands over to `drawTv()` before drawing any phone screens.
  `tvRounds()` picks the rounds to show (being played; else last results and who's next, taking turns every 15 seconds), `tvPips()` the
  points bar, `drawTvGames()` replaces the cup in Just a round. Laid out at 1920 x 1080 and scaled (`fitTv()`, long names shrink).
  Lettering is Barlow Condensed from Google Fonts, loaded only on the TV. No flex `gap` there: TV browsers can be old.
  Never shows money. Not built yet: choosing what it shows. The mockup came first (Claude artifact "TripCup TV leaderboard").

## Scoring rules (defaults)

- Two teams, each with an editable name.
- Each match is won by Team A, won by Team B, or halved.
- Win = 1 point, halve = 0.5 points, loss = 0.
- Running team totals show at the top of the screen.
- Show "points needed to win the cup". The captain types the target before the
  trip (matches get set day by day, so the total isn't known up front). If left
  blank, it's worked out as half of the matches set up so far + 0.5.

## Roadmap

Build in this order. Check items off as they're done.

### Phase 1 — Scoreboard (first project)
- [x] Two teams with editable names
- [x] List of matches; tap Team A, Team B or Halved
- [x] Running total at the top
- [x] Turn on GitHub Pages so it opens on my phone (https://sfarrell16.github.io/Tripcup/)
- [x] Save scores so they survive a page refresh
- [x] Player list, and assign players to each match (typed into each match for now; a team roster to pick from comes with Phase 2 pairings)

### Phase 2 — Trip setup
- [x] Rounds/days, each with a format (e.g., four-ball, foursomes/alt shot,
      scramble, singles) — set up on screen; all formats scored as match play
- [x] Captain picks pairings per round (team rosters + player dropdowns on each match)
- [x] Handicaps entered manually per player; apply strokes in matches (stroke index per round). Shots are worked out
      from the roster handicaps (`workOutShots()`, `applyAutoShots()` before every redraw): each round has `shotsMode`
      ("auto", "manual" = captain types, "none") and `allowance` (0 = usual for the format: Singles 100%, Four-ball 90%,
      Foursomes 50% of the pair's total, Scramble 35% low + 15% high); each number is rounded (halves up), then the lowest plays off 0.
      This is the official order (Rules of Handicapping 6.1, 6.2): course handicap with its decimals × %, round once, subtract last;
      games do the same (`setStrokes()`). Stephen decided on it, so don't change the order. The captain
      can type over any box (`match.typed`, outlined; "Use worked out" goes back). Rounds saved before this stay "manual".
      Explained in Help ("How shots are worked out"). Course handicaps: rounds and games can have `slope` and `rating`
      (typed in the Scorecard, `makeStrokeIndex()`; kept in saved courses; a linked game copies its round's). With both valid
      and all 18 pars (`courseNumbers()`), each Index becomes Index × Slope ÷ 113 + (Rating − Par), decimals kept (`courseHandicap()`),
      before the allowance: in `workOutShots`, `strokesFromHandicaps`, `bestShots` and `strokesFromGameHandicaps`. Blank = as typed
- [x] Hole-by-hole match play scoring ("2 up thru 7") — done early, before Phase 1 saving

### Phase 3 — Share it with the group
- [x] One shared trip that every player's phone sees live (anyone with the code can score)
- [x] Simple join link or trip code (no complicated accounts)
- [x] Leaderboard and match status screen (includes player Won-Lost-Halved records)
- [x] Trip history / results page (saved on each phone; Finish trip & save to history; Games tab results are saved too, as text, in `games`). Each past trip opens a results page (`makeResultsPage()`: winner and score, awards, round by round, every match (`makeResultRow()`: Team A's half left, Team B's right like the totals; the winner's half tinted with a bold bar on its outside edge and the badge beside their name), player records, side games, Share results picture `drawResultsPicture()`); `snapshotTrip()` also saves `awards`, `records`, `played` dates, `clinch` and each match's `result` (older saves lack them and those sections are hidden). Finishing a shared trip also puts the snapshot in the trip as `finalResults`, and every connected phone adds it to its History once (`addSharedResults()`; ids it has added are kept in `tripcup-results-got` so a delete sticks). History has a Trips / All-time switch: All-time (`allTimeStats()`, `makeAllTime()`, `makePlayerPage()`, `makeHeadToHead()`) adds up every saved trip, matching players by name (saved matches keep `aPlayers`/`bPlayers`; older saves split "Simmo & CP3"). Single games go to History with Finish game under a game (`makeSaveGameButton()`): it sets the game's `finished` time in the shared trip (hidden from the live Games list; Leaders keeps it with a Finished tag, `.finished-tag`, as others may still be playing; a "Finished games (N)" button at the bottom of the Games tab lists them, `showFinishedGames`; Reopen game sets it back to 0; Undo in the toast; the button only shows once `stillPlaying()` is empty: all 18 scored, or on Best ball every group's slowest team; before that a note says who's still playing and a red End game early asks first) and keeps `snapshotGame()` in `tripcup-game-history` (`saveGameToHistory()`). Every phone that loads the trip adds finished games to its History once (`addFinishedGames()`, `tripcup-games-got` maps "<id>:<created>" to the finished time so a delete sticks; not in the demo; also run from `saveTrip()`, it refreshes a History copy that's still there when a score is fixed after finishing, `saveGameToHistory(id, true)`). Finished games stay in the trip's results (apart from trips, so All-time is unchanged); History's switch is Trips / All-time / Games / Stats (`historyView` "trips", "alltime", "games", "stats"; Stats = `makeSeasonStats()` / `seasonStats()`: every saved game added up by player name with a year picker `statsYear`, from the `stats` rows `snapshotGame()` now keeps: name, total, money, won outright; older saves count as played only; shown once anything is saved): the Games view lists them (`makeGameHistoryCard()`, Delete with Undo), newest first, and the View button after saving a game opens it. Tapping a saved game opens its page (`gameDetail`, `makeGameDetail()`): the Nassau scoreboard, standings, Settle up and both nine-hole cards (Best ball: the leaderboard with every team's card), drawn by the Games tab's own functions from a full copy of the game kept with the History copy (`game`, added by `saveGameToHistory()`; `savedGameCopy()` falls back to the game still in the trip for older saves) and cloned so nothing on it can be tapped

### Later ideas
- [ ] GHIN handicap lookup (need to confirm whether USGA/GHIN allows API
      access for an app like this; manual entry until then). Started: "Paste handicaps from GHIN" under Players reads
      text copied from a screenshot of GHIN's Following list with iPhone Live Text (`readGhinText()`: a name line, then
      the next number line; club lines and app labels skipped), matches names to the roster (`matchGhin()`: remembered,
      full name, unique first name, unique surname, else ask with a 3-letter guess), shows a check screen
      (`drawGhinCheck()`, `#ghin-check`) and updates with Undo. Players keep `ghinName`/`ghinDate` (tag "GHIN · date",
      cleared when the handicap is typed); this phone remembers nicknames in `tripcup-ghin-names`. No OCR library.
      The same button is on every game's Setup (`makeGameGhinButton()`): the check screen works on a list of targets
      (`ghinTargets`: `rosterTargets()` or `gameTargets(id)`, each with `apply()`). Best ball sets each player's `hcp`
      (and `shots` when typing shots); Nines/Skins/Nassau keep a pasted `hcp` per player and set strokes once
      everyone has one (`strokesFromGameHandicaps()`; otherwise a note says who's missing).
      Every game rounds each handicap, then takes off the lowest (`setStrokes()`: 12.6 and 8.4 are 13 and 8, so 5).
      Strokes in every unfinished game follow the handicaps, like the cup's shots (`followHandicaps()` before every redraw; `gameHandicaps()`
      knows where each game's come from). Per player: `auto` true = worked out, false = typed (kept; "Use worked out" on Setup goes back),
      missing = decided by `adoptStrokes()`. `listed` = the handicap was copied from the trip's players, so it follows them.
- [x] Side games: closest to the pin, long drive and custom contests per round (winners only, tally on the Leaderboard, no money). Skins per round: pick each hole's skin winner or a tie; ties carry over; totals on the Leaderboard (no score entry needed)
- [x] Group scorecard: "Score as a group" on a round picks the matches playing together; gross scores are typed once per hole (`round.cards/<id>.scores`, keyed by player "a:p1", or "m0a" per side in Foursomes/Scramble) and each match's `holes` string is worked out from them before every redraw. Tap buttons stay for matches not on a card. Side games can be linked to a card (+ Skins / + Nassau / + Nines on the card): the game keeps `card` and each player's `key`, and `syncLinkedGames()` copies the card's scores, stroke index and pars into it before every redraw; strokes start from roster handicaps (minus the lowest). Not offered on Foursomes/Scramble cards (one score per side). If the card is stopped, its games keep their scores
- [ ] Course data / scorecards (started: each round has pars, stroke index, Slope and Course Rating, filled by typing or by pasting a row copied from a scorecard photo with iPhone Live Text; saved courses keep them on the phone; built-in courses for every phone go in `BUILT_IN_COURSES` (one entry per tees, read from scorecard photos; shown first in the picker via `allCourses()`, can't be deleted); yardages not yet)
- [x] Games tab (one-round side games, not part of the cup): Skins (2-4 players; carryovers on/off, nothing won after 18; any back nine hole can be ×2 or ×3, set while playing) and Nassau (2-4; front/back/18 bets in units, no money; 4 = 1&2 v 3&4 best net ball, 3 = everyone v everyone; manual presses plus optional automatic press at 2 down, worked out from the scores). Automatic presses are always 9-hole presses: they end at the end of the nine they start in (`nineEnd()`). The Press button on the 18-hole bet during the front 9 asks: 9-hole press (to hole 9) or 18-hole press (to hole 18). A scoreboard at the top of a Nassau game (`makeNassauLead()`, one card per match) shows the 18-hole score big ("3 UP", "Thru 11"), Front 9 / Back 9 / 18 underneath, then one row per press (`.nl-press`, finished ones stay, marked final): its name ("Auto press · Front 9" / "· 18 holes" from the bet that set it off, kept as `of`; "Auto re-press" when a press set it off; "Press" when tapped), holes and thru, and a tag ("1 UP", "AS", "Won 1 UP", "Halved", "–") in the leader's colour with their names. Play for money (Nassau and Skins Setup, off by default: `money`, `unit` like "5"; `unitValue()`, `moneyFor()`: Skins = every other player pays each skin's winner; `moneyText()`) shows dollars beside the units and, after 18, a Settle up card (`settleUp()`: biggest loser pays biggest winner first). With automatic presses off, `pressHint()` adds a line under each scoreboard card when a side is 2+ down in an open bet ("… are 3 down on the front 9 and the 18. They can press."), hidden once a press starts after they went 2 down. Share Nassau (under the card, once a hole is scored) sends a picture of the scoreboard (`drawNassauPicture()`, presses that don't fit become "+ N more"; 3 matches shrink to fit) plus text (`nassauMessage()`). Each game has a `type`. The Leaders tab lists every Skins, Nassau and Nines with scores under Side games (`drawSideGameResults()`, `sideGameLines()`: one row per Nassau pairing with the 18-hole tag, front/back and presses; totals for Skins/Nines); tapping a row opens the game.
- [x] Nines (5-3-1) for 3 players: on the Games tab, one round, not part of the cup. Games are saved in the trip under `nines/<game id>` (ids, not list positions, so groups starting games at once don't clash) and shared live with it; which game and hole a phone is on is per phone (`tripcup-nines-here`). Players type their strokes (handicap minus the lowest); sweep (beat both by 2+ net takes all 9); any back nine hole can be ×2 or ×3.
- [x] Wolf on the Games tab (type `wolf`, 4 players, points only, no money): players take turns as the Wolf (player 1 on hole 1 ...);
      on 17 and 18 the last-place player is the Wolf (a tie: whoever's turn comes first). Each hole the Wolf taps a partner, Lone wolf or
      Blind wolf (`makeWolfPick()`, saved as `wolf[h]` = "p<index>", "lone", "blind" or ""; Save needs a pick); best net ball per side.
      Points each winner gets (`WOLF_POINTS`): partner win 2 / beat them 3, Lone 4 / 1, Blind 6 / 2; a tie scores nothing.
      `wolfResults()` replays the holes (who was Wolf, pick, `wolfHole()` points); a pick that no longer fits (the 17-18 Wolf changed) asks
      to pick again. The card shades the winners' scores and adds a Wolf row (`addWolfRow()`: Wolf, then partner / 1v3 / Bld). The Live feed
      tells Lone and Blind wolves won or lost. Can be linked to a group card or Best ball group with 4 players like the other games.
- [x] Best ball on the Games tab (type `bestball`, not part of the cup): Pairs (best 1 of 2) or Fours (best 1, 2 or 3 of 4, `count`), any number of groups, one net leaderboard to par (`bestBoard()`, tap a team for its card). Teams are kept by id in `teams/<t…>` (each with `group`, `players` {name, hcp, shots}, `scores`, `times`) so groups score at once without clashing; `ninesHere.group` is the group this phone is scoring (0 = leaderboard). Shots: `allowance` 100 / 85 of each player's own handicap (not off the lowest; plus handicaps play off 0) or 0 = typed (`bestShots()`). Names are typed, with trip players suggested (`<datalist id="trip-players">`, also on the other games), and a trip player's handicap fills in. The Leaders tab shows each game's top 5 (`drawBestBallResults()`), the Live feed adds birdies and a new sole leader, and Share leaderboard sends a picture (`drawBestBallPicture()`) plus text. The demo trip has a Best ball game (`demoBestBall()`) and a Nassau linked to its group 1 (`demoNassau()`). Each group's heading in Setup has Send link (`sendGroupLink()`, gone once the group finishes; shares the trip first if needed): `?trip=CODE&game=<id>&group=N` joins the trip and `openGroupFromLink()` offers "Score Group N?" from `bestNextHole()`. A shortcut, not a lock: anyone in the trip can score any group. Side games can be linked to a Best ball group ("Side games in this group" on a group's screen, `makeBestGroupGames()`): the game keeps `bb: { game, group }` and each player's `key` "<team id>:<n>"; `syncBestBallLink()` (inside `syncLinkedGames()`) copies Best ball's saved scores, stroke index, pars, Slope and Rating into it before every redraw, so a foursome scores once on Best ball. Strokes start from Best ball's typed handicaps minus the lowest (`strokesFromBestBall()`). Scores can go in on either game: a linked game with every player of the Best ball teams it uses (`canScoreIntoBestBall()`) has its own score buttons, and saving or changing a hole there writes into those teams (`writeToBestBall()`), with a Best ball group N › link; otherwise it's read-only per hole (`makeLinkedHole()`, Score on Best ball ›), the group screen shows a "this hole" line per linked game (`bestLinkedHoleText()`), and `isLinked()` covers both kinds of link. If the Best ball game is deleted, the side game keeps its scores and stands alone. A Skins/Nassau/Nines started on its own whose players' names (any case) are all in one Best ball group gets asked on Start, before any scores: Link to Best ball group N or Keep it separate (`findBestBallGroupFor()`, `linkToBestBall()`: players keep their order and typed strokes; blank strokes come from Best ball). A No isn't asked again that visit (`linkDeclined`).
- [ ] Trophy, photos, trash talk feed (started: 🏆 Trip awards card on the Leaderboard — score, MVP, biggest win, skins king, side games star)

## Product principles

- Setup in under 5 minutes for the captain.
- Players should never need instructions.
- Big tap targets; usable outdoors with one hand.
- Fewer features done well beats a Golf Genius feature list.
