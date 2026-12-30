// The keys as the player is told them (core/input.js is where they are read), and which of
// them open and close which window.
export const CONTROLS = [
  ['On foot', [[['W', 'A', 'S', 'D'], 'walk', 'left stick'], [['Mouse'], 'look', 'right stick'], [['E'], 'use, pick, hold to cut or scan', 'X'], [['F'], 'scan the area', 'Y'], [['O'], 'what you are looking for', 'LB + Y'], [['Space'], 'hold to run, tap to jump', 'RB, A'], [['Space', 'X'], 'swim up, down', 'A, LT'], [['C'], 'sit', 'R3'], [['Tab'], 'compass, hold', 'LB'], [['M'], 'map', 'back'], [['T'], 'hold: back to the ship', 'down'], [['H'], 'hoverbike', 'left'], [['G'], 'lamp', ''], [['V'], 'first or third person', 'L3'], [['1', '2', '3'], 'take out a weapon, again: put it away', 'RT, left, right, down'], [['4', '5', '6'], 'take a form, again: change back', ''], [['Mouse', 'R', 'Q', 'Shift'], 'in a fight: hit and shoot, second shot, throw back, dash', 'X, RT, LT, B, RB'], [['X', 'Z'], 'drink a potion', 'in a fight: up, R3']]],
  ['In the ship', [[['W', 'S'], 'throttle up, down. It stays where you set it', 'left stick, RT'], [['Mouse'], 'steer', 'right stick'], [['A', 'D'], 'roll in space, turn near the ground', 'left stick'], [['Space'], 'hold to boost', 'RB'], [['R', 'X'], 'up, down', 'A, LT'], [['E'], 'go to target', 'X'], [['Tab'], 'keep hold of a target, again: the next', 'LB'], [['L'], 'land, lift off', 'down'], [['M'], 'map, again for the star chart', 'back'], [['1', '2', '3'], 'view: cockpit, clear cockpit, outside', ''], [['V'], 'next view', 'L3'], [['C'], 'hold to look around', 'R3']]],
  ['Anywhere', [[['I'], 'satchel', 'up'], [['K'], 'arsenal', 'up, RB'], [['J'], 'log', 'right'], [['Q'], 'back', 'B'], [['Esc'], 'pause', 'start']]],
];
// the same for thumbs on glass: the round buttons say what they do, so only what they do not say
export const THUMBS = [
  ['On foot', [['Left thumb', 'walk'], ['Right thumb', 'look'], ['run', 'hold to run'], ['use', 'pick, hold to cut or scan'], ['scan', 'scan the area'], ['way', 'compass'], ['map', 'map, go to the ship or a base'], ['ship', 'hold: back to the ship'], ['weapon', 'take it out, the pictures below change it'], ['strike', 'in a fight: hit. The other buttons shoot, dash, throw back'], ['bottle', 'drink the potion']]],
  ['In the ship', [['Left thumb', 'up, down: throttle, it stays. Sideways: roll, turn'], ['faster', 'hold to boost'], ['Right thumb', 'steer'], ['go', 'go to target'], ['Tap a world', 'keep hold of it'], ['map', 'map, star chart']]],
];
export const HOT = { KeyI: 'satchel', KeyB: 'satchel', KeyK: 'arsenal', KeyJ: 'worlds' };
const DIR = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' };
export const dirOf = (code) => DIR[code] || null;
