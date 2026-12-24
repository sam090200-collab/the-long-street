// One street, one lamp per stop. The story is trying to make you miss its ending, so it never hurries,
// never asks you to relax, and every line is a safe place to stop.
'use strict';

const STREET = [
  { place: 'the corner by the bakery', lines: [
    'The lamplighter begins at the corner, where the bakery still smells of bread.',
    'The ovens are cooling. They tick, now and then, the way warm things do.',
    'She lifts her pole, and turns the first lamp down.' ] },
  { place: 'the house with the blue door', lines: [
    'Next is the house with the blue door. Someone has left their boots on the step.',
    'They are good boots. They have been a long way today, and they are finished now.',
    'She turns the lamp down, and the blue door becomes a grey one.' ] },
  { place: 'the tailor\'s window', lines: [
    'In the tailor\'s window, a coat is waiting for its second sleeve.',
    'It can wait. A coat with one sleeve is in no hurry.',
    'The lamp goes low, and the pins stop shining.' ] },
  { place: 'the little bridge', lines: [
    'The street crosses a stream here, on a bridge about four steps long.',
    'She always takes it slowly. One. Two. Three. Four.',
    'Under the bridge, the water carries the last of the light away.' ] },
  { place: 'the school gate', lines: [
    'The school is dark already. A single mitten sits on top of the gatepost.',
    'Somebody put it there so it would be found, and tomorrow it will be.',
    'She turns the lamp down, and the mitten keeps its place.' ] },
  { place: 'the house of the clock mender', lines: [
    'The clock mender owns forty clocks, and no two of them agree.',
    'At night she lets them argue softly among themselves, and nobody has to be right.',
    'The lamp goes down at some time or other.' ] },
  { place: 'the pear tree', lines: [
    'Then there is a pear tree, leaning over a wall as if to listen.',
    'Its leaves turn over once, all together, and settle.',
    'She lowers the lamp until the tree is only a shape.' ] },
  { place: 'the post office', lines: [
    'At the post office, tomorrow\'s letters are lying in their sacks.',
    'Every one of them has already been written. There is nothing left to add.',
    'The lamp goes out over the brass slot in the door.' ] },
  { place: 'the house with too many cats', lines: [
    'There are five cats on this windowsill, or possibly six.',
    'One of them opens an eye, sees that it is only the lamplighter, and closes it.',
    'She turns the lamp down very gently, for the cats.' ] },
  { place: 'the boat builder\'s yard', lines: [
    'In the boat builder\'s yard, half a boat is resting on its wooden legs.',
    'It has never seen the water. It dreams about it, the way boats do.',
    'The lamp sinks, and the yard fills up with quiet like a harbour.' ] },
  { place: 'the bench', lines: [
    'Here is a bench, and here the lamplighter sits for a moment.',
    'Behind her, the street is dark, all the way back to the bakery.',
    'She did that. One lamp, and then one lamp. She gets up, and turns this one down too.' ] },
  { place: 'the library steps', lines: [
    'The library has eleven steps, and a stone lion who has read everything.',
    'All the books are closed. The people inside them are resting where they were left.',
    'She turns the lamp down, and the lion does not mind.' ] },
  { place: 'the greenhouse', lines: [
    'The greenhouse holds on to the afternoon a little longer than anywhere else.',
    'The glass is misted over. Inside, small things are growing without being watched.',
    'The lamp goes low, and the glass goes dark, one pane at a time.' ] },
  { place: 'the hill', lines: [
    'Now the street climbs a hill, but not a steep one.',
    'From here she can see the lamps still ahead of her, going on and on, like beads.',
    'She does not count them. She turns down the one she is standing under.' ] },
];

// The ending is real. You hear it only if you are still up at the last lamp.
const ENDING = [
  'At the top of the street, there is one last lamp.',
  'She does not turn this one down. It is beside her own front door, and she is home.',
  'That was the ending. You stayed up for it. Good night.',
];

const LINES = STREET.flatMap(({ place, lines }, stop) =>
  lines.map((text, i) => ({ stop, place, text, first: i === 0, last: i === lines.length - 1 })));

const CLOSING = {
  ending: ENDING,
  settled: ['That is far enough.', 'You will not hear the ending tonight. Good night.'],
  timer: ['It is late, and the lamplighter is going home.', 'The ending will keep. Good night.'],
};

const again = (place) => `Last time, we stopped at ${place}.`;

module.exports = { STREET, LINES, CLOSING, again };
