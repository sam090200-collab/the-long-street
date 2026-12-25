// Luci walks the Havenby street each night turning down the lamps, and tells you about the war between heaven
// and hell. In Havenby she fought to keep light and dark in balance, and calls herself both; the episodes are new.
// The story is trying to make you miss its ending, so nothing here is sudden, nobody is hurt, she never asks you
// to relax, and every line is a safe place to stop.
'use strict';

// who: the resident who is up at that stop, and stands in Luci's pop-up book.
const STREET = [
  { place: "the far end of the street", who: null, lines: [
    "I used to fight in the war between heaven and hell. I will tell you who won. It is at the end.",
    "By day I was on the angels' side. By night I was on the demons' side. The hours were terrible.",
    "It went on for about as long as there have been people. So there is no need to hurry.",
    "These days I look after the lamps. Every night, I take my lantern, and I turn them down, one by one.",
    "This is the first. It has always hung a little crooked. Down it goes." ] },
  { place: "Nova's wall", who: "nova", lines: [
    "The first great battle was in a fog. Both armies lined up, very early, and nobody could see anybody.",
    "So we waited for it to lift. Ten thousand angels. Ten thousand demons. All of us being extremely quiet.",
    "After a while, someone on the other side sneezed, and someone on our side said, bless you.",
    "By the time the fog had gone, so had most of the armies.",
    "That is Nova, by the wall, with a saucer for the cats. She would have liked that battle. Nobody had to talk.",
    "I turn this lamp down, so the cats can have the dark." ] },
  { place: "Pomi's flowerpots", who: "pomi", lines: [
    "Once, we were supposed to fight in a field, but somebody had planted it.",
    "Beans, I think. Small ones, just coming up, in very straight rows.",
    "The general of the demons looked at the beans. The general of the angels looked at the beans.",
    "We all agreed to come back after the harvest. And it was a good year, so then there was another harvest.",
    "Pomi likes that one. She is saying good night to her flowerpots, by name, and none of the names are short.",
    "Down goes the lamp, and the leaves stop for the night." ] },
  { place: "the door that Seth is mending", who: "seth", lines: [
    "There was a siege, too. A siege is mostly waiting, with a wall in the middle.",
    "We were outside for the first year. Then it rained, and they let us in, and after that it was hard to say whose siege it was.",
    "The gate squeaked. Every night, somebody from one side or the other got up and oiled it.",
    "Seth is mending a door over there. Nobody asked him to. He says it is a terrible nuisance.",
    "Open. Closed. Open. Closed. There. Not a sound.",
    "And down goes the lamp." ] },
  { place: "Kro's window", who: "kro", lines: [
    "On the longest night of the war, I had to guard one end of a bridge, and a demon had to guard the other.",
    "It was cold. He had a blanket. It was quite a wide blanket.",
    "So we guarded the middle.",
    "In the morning, we each reported that the bridge had been held. And it had.",
    "That is Kro, up at the window, knitting a hat. Over, and under, and through. Over, and under, and through.",
    "I turn his lamp down low. He says he can knit in the dark." ] },
  { place: "Cherry's step", who: "cherry", lines: [
    "Near the end, somebody decided that we should write down what we were fighting about.",
    "It took a long time. Every so often, someone would read out a page, and the other side would say, oh, we think that too.",
    "They put all the pages in a box, and tied it up with string, and it was a very good knot.",
    "Cherry is out on her step. People tell her things all day, and she keeps them just as carefully.",
    "She is putting the lid on now. It will all still be there in the morning.",
    "So will this lamp. Down it goes." ] },
  { place: "the balcony where Feng keeps watch", who: "shen", lines: [
    "And then there was the last morning, which looked like all the other mornings.",
    "I had my armour on. One side was white, and one side was black, and both sides were heavy.",
    "So I took it off, and put it down on the grass. I remember how light my arms were.",
    "All along the hill, I could hear other people putting theirs down, too.",
    "Feng is keeping watch on the balcony. He says he is not tired. He has sat down, though.",
    "There are two lamps here. One for the angel. One for the demon. Down, and down." ] },
];

// The ending is real. You hear it only if you are still up at the last lamp.
const ENDING = [
  "This is our own front door, and this is the lamp I leave on. So. You wanted to know who won.",
  "Nobody won. Both sides were me, and I wanted to go home.",
  "That was the ending. You stayed up for it. Good night.",
];

const LINES = STREET.flatMap(({ place, lines }, stop) =>
  lines.map((text, i) => ({ stop, place, text, first: i === 0, last: i === lines.length - 1 })));

const CLOSING = {
  ending: ENDING,
  settled: ["That is far enough.", "You will not find out who won tonight. Good night."],
  timer: ["It is late, and I am going home.", "The war will keep. Good night."],
};

// What she says when you move.
const STIR = [
  "Still awake?",
  "I saw that.",
  "Oh. You are still here. Good.",
  "The dragon thinks you moved.",
  "No. That was not the ending.",
];

const again = (place) => `Last time, we stopped at ${place}.`;

// Settling takes about two minutes. Too near the end there is not enough story left for that, so Luci loses her place.
const FAR = 4, BACK_TO = 3;
const LOST = "I have lost my place. Let us go back a little, to the door that Seth is mending.";
function resume(line) {
  const lost = LINES[line].stop >= FAR;
  return { line: lost ? LINES.findIndex((l) => l.stop === BACK_TO) : line, lost };
}

module.exports = { STREET, LINES, CLOSING, STIR, LOST, again, resume };
