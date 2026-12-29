// NCAA men's Division I uses two regulation halves and 5-minute overtimes.
export const regulationPeriods=league=>league==='ncaam'?2:4;
export function periodLabel(period,league='nba'){
 const n=Number(period),reg=regulationPeriods(league);
 if(!Number.isInteger(n)||n<1)return '—';
 return n<=reg?(league==='ncaam'?'H':'Q')+n:'OT'+(n-reg);
}
export const periodName=league=>league==='ncaam'?'Half':'Quarter';
