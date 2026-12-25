// Some duels stand under an omen: one rule that is different this time, the same for both.
export const OMENS=[null,{n:'Thin air',s:'Leaps carry twice as far'},{n:'Ley surge',s:'Mana returns twice as fast'},{n:'Echo',s:'Every spell comes a second time, weaker'},{n:'Glass bones',s:'Every wound is deeper'},{n:'Quick blood',s:'Feet and hands are faster'}];
export const drawOmen=()=>Math.random()<.45?0:1+Math.floor(Math.random()*(OMENS.length-1));
