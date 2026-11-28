export const VETERAN_MEDALS=Object.freeze([
 {id:'hundred',name:'百战',field:'wins',threshold:100,label:'胜场',condition:'参战胜利'},
 {id:'elite',name:'精锐',field:'flawless',threshold:5,label:'无折损',condition:'参战无折损胜利'},
]);

const MAX_WINS=1e9;
const count=value=>Number.isSafeInteger(value)&&value>=0&&value<=MAX_WINS;

export function validVeteranRecord(record){
 return !!record&&typeof record==='object'&&!Array.isArray(record)&&count(record.wins)&&count(record.flawless)&&record.flawless<=record.wins;
}

export function recordVeteranVictory(previous,flawless){
 const wins=Math.min(MAX_WINS,(previous?.wins??0)+1);
 const flawlessWins=Math.min(wins,(previous?.flawless??0)+Number(flawless));
 return {wins,flawless:flawlessWins};
}

export function earnedVeteranMedals(record){
 return VETERAN_MEDALS.filter(medal=>(record?.[medal.field]??0)>=medal.threshold);
}
