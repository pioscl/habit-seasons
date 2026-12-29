// Quantities are stored as JSON numbers, calculated in millionths to avoid decimal drift.
export const SCALE=1000000;
export function quantityUnits(value){
 if(typeof value!=='number'||!Number.isFinite(value)||value<0||value>1000000000)return null;
 const units=Math.round(value*SCALE);
 return Number.isSafeInteger(units)&&units/SCALE===value?units:null;
}
export function goalProgress(goal){return goal.progressEvents.reduce((sum,event)=>sum+quantityUnits(event.value),0)/SCALE}
// Round legacy percentage thresholds up to the first attainable millionth.
export function milestoneValue(goal,m){
 if(m.value!==undefined)return m.value;
 const denominator=100n*BigInt(SCALE);
 const numerator=BigInt(quantityUnits(goal.targetValue))*BigInt(quantityUnits(m.percentage));
 return Number((numerator+denominator-1n)/denominator)/SCALE;
}
export function milestoneReached(goal,m){return goalProgress(goal)>=milestoneValue(goal,m)}
export function milestonePaid(goal,m){
 return milestoneReached(goal,m)&&(!m.deadline||m.reachedOn<=m.deadline);
}
export function goalEarned(goal){
 return goal.milestones.reduce((sum,m)=>sum+(milestonePaid(goal,m)?m.points:0),0)+(goalProgress(goal)===goal.targetValue?goal.completionPoints:0);
}
export function goalPercent(goal){
 const current=goalProgress(goal);
 return current===goal.targetValue?100:Math.min(99.99,Math.floor(current/goal.targetValue*10000)/100);
}
