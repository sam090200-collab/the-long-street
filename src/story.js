// Feng walks the Havenby street each night, turning down one lamp per stop, on his way home.
// The story is trying to make you miss its ending, so it never hurries, never asks you to relax,
// and every line is a safe place to stop.
'use strict';

// lamp: where the lamp hangs in art/street-*.webp (1904 x 1328). who: the resident who is up at that stop.
const STREET = [
  { place: 'the far end of the street', who: null, lamp: [1240, 440], lines: [
    'Every night, when the street has finished with the day, Feng takes his lantern and goes out.',
    'He does not say much. He says that as long as a lamp is still lit, he is still here.',
    'He starts at the far end, where the wires cross, and the first lamp hangs a little crooked.',
    'Nobody has ever fixed it. By now, it would look strange if it were straight.',
    'He reaches up, and turns it down.' ] },
  { place: 'Nova\'s wall', who: 'nova', lamp: [1345, 545], lines: [
    'Next is a low wall, and behind the wall is Nova, who is not hiding.',
    'She has put out a saucer for the cats. She does not like crowds, but a cat is not a crowd.',
    'One cat came. Then it sat down, not too near, the way she likes it.',
    'Feng nods. Nova nods. That is a whole conversation, and a good one.',
    'He turns the lamp down, and the saucer turns into a small moon.' ] },
  { place: 'Pomi\'s flowerpots', who: 'pomi', lamp: [1480, 640], lines: [
    'Here are the flowerpots. There are more of them than yesterday. There always are.',
    'Pomi is saying good night to each one, by name, and none of the names are short.',
    'The apple on her head lets out a sigh. It is a comfortable sort of sigh.',
    'The leaves have stopped growing for today. They have done enough.',
    'Down goes the lamp, and the flowerpots lean together in the dark.' ] },
  { place: 'the door that Seth is mending', who: 'seth', lamp: [1608, 685], lines: [
    'Seth is mending a door. Nobody asked him to. He says it is a terrible nuisance.',
    'The hinge used to squeak. Now it makes no sound at all, so he opens it again, to be sure.',
    'Open. Closed. Open. Closed.',
    'He puts the screwdriver back in his long coat, where it lives.',
    'Feng turns down the lamp. Behind him, a door closes, and nobody hears it.' ] },
  { place: 'Kro\'s window', who: 'kro', lamp: [1715, 330], lines: [
    'High up in this window sits Kro, who is a demon, and who is knitting a hat.',
    'It is a large hat. It was going to be a small one, but he was enjoying himself.',
    'Over, and under, and through. Over, and under, and through.',
    'He says he will stay up, so that nobody else has to. He says it every night.',
    'Feng turns the lamp down, but not all the way, because of the knitting.' ] },
  { place: 'Cherry\'s step', who: 'cherry', lamp: [900, 610], lines: [
    'Cherry is sitting out on her step. All day, people have been telling her things.',
    'She has kept every one of them, carefully, like buttons in a tin.',
    'Now she puts the lid on the tin. It will all still be there in the morning.',
    'Feng does not tell her anything. He just stands there for a while, and so does the evening.',
    'Then he turns the lamp down.' ] },
  { place: 'the balcony where Luci is resting', who: 'luci', lamp: [680, 450], lines: [
    'There are two lamps on this balcony, and under them is Luci, who has wings, and also horns.',
    'By day she says she is an angel. By night she says she is a demon. Around now, she is mostly tired.',
    'Her ribbon is crooked. She knows. It is staying that way.',
    'She folds one wing, and then the other one, like somebody closing a big soft book.',
    'Feng turns down one lamp for the angel, and one lamp for the demon.' ] },
];

// The ending is real. You hear it only if you are still up at the last lamp.
const ENDING = [
  'And now there is one lamp left, beside an old front door, with everyone\'s shoes outside it.',
  'Feng does not turn this one down. This one stays on all night, in case somebody comes home late.',
  'That was the ending. You stayed up for it. Good night.',
];

const LINES = STREET.flatMap(({ place, lines }, stop) =>
  lines.map((text, i) => ({ stop, place, text, first: i === 0, last: i === lines.length - 1 })));

const CLOSING = {
  ending: ENDING,
  settled: ['That is far enough.', 'You will not hear the ending tonight. Good night.'],
  timer: ['It is late, and Feng is going home.', 'The ending will keep. Good night.'],
};

const again = (place) => `Last time, we stopped at ${place}.`;

module.exports = { STREET, LINES, CLOSING, again };
