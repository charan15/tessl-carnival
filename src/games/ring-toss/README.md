# Ring Toss

Land rings on the bottle necks before you run out.

## How to play

- Three rows of five bottles stand at the back of the booth.
- Move the mouse to aim. The cross shows where the ring will land: your hand
  sways a little, so time your throw.
- Click to throw a ring. You throw one ring at a time, and a new throw waits
  until the last ring has landed.
- You have 10 rings. The round ends when the last ring has landed.
- Click again on the game over screen to play another round.

## Scoring

A ring scores when it lands within 12 px of a bottle's neck. Each bottle takes
one ring: a ring that lands on a bottle already ringed scores nothing.

| Row    | Points |
| ------ | ------ |
| Back   | 30     |
| Middle | 20     |
| Front  | 10     |

Your final score is saved to the carnival's score board when the round ends.

## Files

- `game.ts`: the game logic (`createState`, `throwRing`, `step`, `bottleAt`,
  `swayAt`) and the `ringToss` entry, the default export the midway finds.
- `game.test.ts`: tests for the game logic.
