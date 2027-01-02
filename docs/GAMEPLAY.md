# Gameplay guide

What each game is as a game: what a player does every few seconds, what the group is trying to finish, and what brings them back for another round. Then where it still sags, so the next improvement starts there. Rules and hooks are in the [README](../README.md); who the games are for is in [PRODUCT.md](PRODUCT.md).

Numbers come from bots and pretend players on a computer (Dec 26, 2026), not from watching people. Update a game's part when you change how it plays, and say what you measured.

## What makes a change worth it

- **Shorter waits.** In the crew games, the longest time somebody stands there with nothing to press is the number to bring down.
- **Nobody is a spare part.** Every press by every player should move the shared goal, from the best player to the smallest child.
- **Nobody can stop the group.** A phone on the sofa must never freeze a round, block a bonus or cost the others anything.
- **A reason for one more.** End a round on what the group did and what is just out of reach.

## The crew games (nobody loses)

**Crosswalk Crew, Teamwork.** Hold a sign so the cars stop for the others, cross, bring the lost things back. Finish the street together. About 2 minutes, for a keen crew and also for people who only tap or only hop forward (Dec 28, 2026: two who only push forward went from 13 minutes to 2). The sign you hold helps everybody but you, which is the heart of it. The sign that needs somebody has a ring.
Soft spot: two small children who wander at random still take about 7 minutes with two helpers.

**Crosswalk Crew, One button.** Lift the sign, walk out, call the crew over. Under a minute with quick presses. The longest time the guard has nothing to press is about 4 seconds, down from 15.
Soft spot: a street plays the same each time; only the number of lanes and the places of the lost things change.

**Fire Truck Crew, Teamwork.** Walk to a fire, hold the water, go where a second hose is needed. Five streets, 4 to 6 minutes. Each extra hose makes a fire go out faster, up to twice as fast, and a fire waits a moment for somebody one step away: with six bots, walks to a fire that is already out fell from 16% to 7% (Dec 28). Phones light the arrow toward the fire that needs you, and bots that only follow it finish as fast as the others. Stars bring pets for the truck. One button has five streets too, 4 to 5 minutes.
Soft spot: when the whole crew runs to the same fire, most of their water is wasted.

**Home Run Crew, Teamwork.** One well-timed press to swing, to run and to catch. Three rounds, 3 to 4 and a half minutes. While one bats, a press gets the others set, so they run faster on the hit; home early, they can go round again. A catch pressed too soon gets a second go, and a giant ball for everybody ends the second catching half. After a home run everybody can press to jog in. The end card says how far the next star is.
Measured with pretend players (Dec 28, 2026), four and six on Medium: usual wait 4 seconds (was 5), longest 19 and 22 (were 23 and 26). Getting set is worth about 7 points of 88.
Soft spot: the longest wait is the change from batting to catching, with nothing useful to press.

**Skewer Crew.** One station is yours: chop, grill, sauce or serve. Keep the food moving for one 3-minute night. Every phone runs a station of its own, up to six people, and good work by anybody lights three lanterns that make every customer cheer (3 to 6 times a night). Eight kinds of night take turns.
Measured Dec 28, 2026 with pretend players (`tools/skewer-sim.mjs`): a quick player waits 19 to 41% of the night, down from 32 to 54, and three stars can be reached from every station (at the Grill it was impossible). In an ordinary crew of four, nobody's longest wait is much over 9 seconds, down from 15.
Soft spot: Serve still waits the most, and sharing one is not possible, so a crew of five or six doubles up elsewhere.

**Tinsel Time.** Everybody answers at once and one tree fills up, with each player's own face in the ornaments they earned. 3 to 4 minutes.
Soft spot: 44 Christmas questions, so repeats come after a few games.

## The puzzle and music games

**Sprout Swap.** Find a swap that makes a match, meet the goals before the moves run out (16 to 40 a level, 24 levels). A quiet player gets a hint of their own after 7 seconds, and it is the swap that helps most: a bot that follows every hint wins 70 to 100 in 100, where random swaps win 5 to 60 on most levels. Two lost tries in a row earn 3 more moves a go, up to 9. In Teamwork the moves are shared, and a Ladybug lands each time everybody has made a swap, so a quick player needs the slow one.
Soft spot: Teamwork is easy when everybody joins in. Two half-good bots taking turns win about 9 in 10 or more on the levels tried (8 in 10 without the Ladybug). Nothing in it is for a keen group yet.

**Riff Pals.** Hear a line, play it back. A song is about 70 to 90 seconds. With phones, up to six pups trade lines: one each with two or three players, pairs from four up, and everybody together on every fourth line and the last. A press counts from when the finger went down, however slow the Wi-Fi. "Any arrow" lets the smallest hands play with just the beat. Practice plays every line twice (not on Hard), then shows how much the second try helped and offers the next tempo.
Soft spot: with six, each pup plays about half the lines and only watches the others. No Rivals yet.

**Sew Many.** Drag through matching numbers and they sew into a bigger one; the panel always shows the next patch to reach for. Every link sounds one note higher, so a long line plays a tune. No clock. A Medium quilt lasts about 230 to 330 sewings and a Hard one about 140 (bots, Dec 31, 2026), Easy never ends, and a quilt waits where it was left.
Soft spot: one line at a time, so on the TV the others can only point. No phones or Teamwork yet.

## The runners and the shooter (you can lose)

**House Horde.** Slide, shoot, pick the better gate, send the helper when it is ready. A level is 20 to 90 seconds, then an upgrade. In Teamwork a rush comes down both sides at once, once or twice a level, so the crew has to split up and cover both. (In Runner and Stew it comes along the way: a crew usually beats the boss as it arrives.)
Each boss has a trick: the Queen sways and calls bunnies from wall to wall, the Meatball rolls out giants twice, the King sends socks down the middle. A helper who is charged and waiting saves the house once a level. After a loss the card says how much was left, enemies are a little softer and helpers start a third charged, more with each loss (up to three). A Teamwork level ends with a different thank-you badge for everyone, for what they did most of.
Measured Dec 28, 2026 with `tools/horde/walls.js`: levels 10 and 11 of Runner were a wall (alone, 5 of 5 first tries lost and about 3 losses each) because the gate in front of the boss was a sliver. It is now always wide enough to aim at, and enemies got a little tougher on Normal and Hard, so losses are rare, spread out from about level 11 on (level 9 in Stew), and usually beaten on the next try.
Soft spot: a good player still keeps the house at 100 on most levels, and Advance on Normal hardly ever loses.

**Fence Hoppers.** Dodge for 11 seconds, then hop the fence on the beat. A run is 4 to 7 minutes. Hopping together pays more each time in a row, and three stars earn the Big Hop; missing it costs one star. A rider hops too, and five caps grabbed from a teammate's back get them down early. A phone that was put down stays out of the way.
Soft spot: a small child is still carried for about a sixth of the run (it was nearly a quarter; bots on Easy and Normal, Dec 28), and with two small children only about four Big Hop tries in ten work.

**Leap Street.** One hop at a time, and look before the next. The checkered line shows the score to beat. The first dozen rows are easy (single lanes, slow cars, long logs, no trains), and every 20 hops is a street with a new look. In Relay six hoppers take turns down one street, each starting where the last one crashed, so a small child's four hops still count. Everybody's hops, the one-button mode's too, add up to "Together today".
Measured Dec 28, 2026 with pretend players (`tools/leap-sim.mjs`): a child's middle run went from 7 to 13 seconds and a grown-up's from 7 to 15, and runs over in under 10 seconds fell from 2 in 3 to about 3 in 10.
Soft spot: still one player at a time. Phones can't join, and the others watch until it's their turn.

**Clunker Dash** is in its own repo, with its own `docs/PRODUCT.md`.

## Tried and dropped

- House Horde, Dec 26: letting a car nobody drives steer itself in the middle of a Teamwork level. Bots showed no gain (levels took as long, and two people did slightly worse), so a quiet car just keeps shooting straight ahead.
