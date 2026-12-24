// How each person carries themselves: what they are busy with until someone comes near, whether they stand up to greet
// them, and what their hands do with the words. Keyed like FACES in presets.js, so words can change here without
// touching bodies, and the other way round: a phrase that is no longer in the line is simply not acted out.
//
// busy: [x,y,z]            where the eyes rest while nobody is near
// rise: 'meet' | 'end'     stands up when approached, or once most of the line has been said; sits down again afterwards
// says: [phrase, act, place, side]
//   heart  a hand on the chest          hold   a hand laid on a place, and left there
//   show   an open hand toward a place  quiet  small movements only      still  the hands stay where they rest
export const MANNERS = {
  'ana/Mateo': { rise: 'meet', busy: [0.4, 0.8, 0.5], says: [[/do you have a minute/, 'quiet'], [/It’s nothing/, 'heart']] },
  'peter/Dana': { busy: [0.7, 0.8, -1.4], says: [[/your father/, 'quiet']] },
  'peter/Nurse': { busy: [-1.35, 0.95, -0.6], says: [[/prop his door/, 'show', [1.6, 1.2, -4.4]]] },
  'tomas/Ilse': { busy: [0.5, 0.6, 0.36], rise: 'end', says: [[/Play one/, 'show', [0.5, 0.6, 0.36]]] },
  'tomas/Lena': { says: [[/heard you/, 'quiet']] },
  'samuel/Mrs Okafor': { says: [[/Sit a minute/, 'show', [-1.3, 0.5, 0.5]]] },
  'samuel/Young nurse': { busy: [0.72, 0.1, 0.3], says: [[/lost someone/, 'still'], [/same corridor/, 'quiet']] },
  'samuel/Kofi': { busy: [0.4, 0.8, -0.3], says: [[/Three quarters/, 'hold', [0.47, 0.8, -0.26]]] },
  'nina/Colleague': { busy: [1.3, 0.5, -0.2], rise: 'meet' },
  'esther/Ward sister': { busy: [0, 0.8, -0.2], says: [[/a rubber just there/, 'show', [0, 0.8, -0.2]], [/frame it/, 'show', [0, 0.8, -0.2]]] },
  'david/Priya': { busy: [0, 0.8, -0.3], says: [[/It’s fine/, 'still'], [/Thank you/, 'heart']] },
  'ibrahim/Young man': { busy: [-0.6, 0.6, -0.5], says: [[/Nobody ever/, 'quiet'], [/You came/, 'quiet']] },
  'ibrahim/Karim': { says: [[/was passing/, 'quiet'], [/wasn’t passing/, 'heart']] },
  'ben/Your brother': { busy: [1.5, 1.1, -2.6], says: [[/Go in, Ben/, 'show', [1.5, 1.1, -2.6]], [/easier/, 'heart']] },
  'julia/Marguerite': { busy: [0.3, 0.8, 0.2], says: [[/results/, 'quiet'], [/hold your bag/, 'still'], [/Thank you/, 'heart'], [/brought tea/, 'quiet']] },
  'olga/Girl next door': { busy: [1.6, 0.4, -0.8], says: [[/Are those seeds/, 'show', [0.2, 0.5, -1.1]], [/I promise/, 'heart']] },
  'rosa/Boy': { busy: [-2, 0.55, -1.2], says: [[/mine has a leaf/, 'show', [1, 0.3, 0]]] },
  'rosa/Your daughter': { says: [[/I’m here/, 'still'], [/I’m here/, 'hold', [-0.03, 0.56, -0.64]], [/Mamá\?/, 'hold', [-0.03, 0.56, -0.64]]] },
  Lia: { says: [[/walk with you|stay with you|love|welcome/i, 'heart', null, 'R']] },
  Jo: { says: [[/tree/, 'show', [-35.3, 5.2, -7.4], 'R']] },
}
