// Some duels stand under an omen: one rule that is different this time, the same for both.
export const OMENS=[null,{n:'Thin air',s:'Leaps carry twice as far'},{n:'Ley surge',s:'Mana returns twice as fast'},{n:'Echo',s:'Every spell comes a second time, weaker'},{n:'Glass bones',s:'Every wound is deeper'},{n:'Quick blood',s:'Feet and hands are faster'}];
// Echo never comes by chance: a spell that casts itself again without being asked reads as a fault. It can still be called by name.
const BY_CHANCE=[1,2,4,5];export const drawOmen=()=>Math.random()<.45?0:BY_CHANCE[Math.floor(Math.random()*BY_CHANCE.length)];
