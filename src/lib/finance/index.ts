export type Tx = { date: string; amount: number; type: "income" | "expense"; category: string };
export type Goal = { name: string; target_amount: number; saved_amount: number; target_months: number };
export const FIXED = ["Rent", "Bills"] as const;
export const VARIABLE = ["Food", "Transport", "Shopping", "Entertainment", "Others"] as const;
export function indiaDateParts(date=new Date()){const p=new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Kolkata",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(date);return{year:p.find(x=>x.type==="year")!.value,month:p.find(x=>x.type==="month")!.value,day:Number(p.find(x=>x.type==="day")!.value)};}
export function indiaMonth(date=new Date()){const p=indiaDateParts(date);return `${p.year}-${p.month}`;}
export function indiaToday(date=new Date()){const p=indiaDateParts(date);return `${p.year}-${p.month}-${String(p.day).padStart(2,"0")}`;}
export function monthDays(month: string) { const [y,m]=month.split("-").map(Number); return new Date(y,m,0).getDate(); }
const inMonth = (date:string, month:string) => date.slice(0,7)===month;
export function predictMonthEnd(args:{history:Tx[];current:Tx[];openingBalance:number;month:string;today:number}) {
  const historyMonths=[...new Set(args.history.map(x=>x.date.slice(0,7)))].sort();
  if(historyMonths.length<2) return { sufficient:false as const, message:"Add entries for at least 2 complete months to see a reliable month-end estimate." };
  const incomeByMonth=historyMonths.map(m=>args.history.filter(x=>x.type==="income"&&inMonth(x.date,m)).reduce((n,x)=>n+x.amount,0));
  const expenseByMonth=historyMonths.map(m=>args.history.filter(x=>x.type==="expense"&&inMonth(x.date,m)).reduce((n,x)=>n+x.amount,0));
  const avgIncome=incomeByMonth.reduce((a,b)=>a+b,0)/historyMonths.length;
  const fixedAverage=FIXED.reduce((sum,c)=>sum+historyMonths.reduce((s,m)=>s+args.history.filter(x=>x.type==="expense"&&x.category===c&&inMonth(x.date,m)).reduce((a,x)=>a+x.amount,0),0)/historyMonths.length,0);
  const paidFixed=FIXED.reduce((s,c)=>s+args.current.filter(x=>x.type==="expense"&&x.category===c).reduce((a,x)=>a+x.amount,0),0);
  const unpaidFixed=Math.max(fixedAverage-paidFixed,0);
  const variableSpend=args.history.filter(x=>x.type==="expense"&&!FIXED.includes(x.category as typeof FIXED[number])).reduce((s,x)=>s+x.amount,0);
  const historyDays=historyMonths.reduce((s,m)=>s+monthDays(m),0); const dailyVariableRate=historyDays?variableSpend/historyDays:0;
  const daysLeft=Math.max(monthDays(args.month)-args.today,0); const expectedVariable=dailyVariableRate*daysLeft;
  const incomeSoFar=args.current.filter(x=>x.type==="income").reduce((s,x)=>s+x.amount,0);
  const spentSoFar=args.current.filter(x=>x.type==="expense").reduce((s,x)=>s+x.amount,0);
  const expectedIncome=incomeSoFar>0?0:avgIncome;
  const currentBalance=args.openingBalance+incomeSoFar-spentSoFar;
  const predictedMonthEndBalance=currentBalance+expectedIncome-unpaidFixed-expectedVariable;
  const avgExpenses=expenseByMonth.reduce((a,b)=>a+b,0)/historyMonths.length;
  return { sufficient:true as const, historyMonths,avgIncome,avgExpenses,fixedAverage,paidFixed,unpaidFixed,variableSpend,historyDays,dailyVariableRate,daysLeft,expectedVariable,incomeSoFar,spentSoFar,expectedIncome,currentBalance,predictedMonthEndBalance,savingsRate:avgIncome?((avgIncome-avgExpenses)/avgIncome)*100:0 };
}
export function budgetAlert(spent:number,limit:number,category:string,day:number,days:number) {
  if(limit<=0) return spent>0?{status:"exceeded",pct:0,message:`You have spent ₹${fmt(spent)} with no ${category} budget set.`}:{status:"none",pct:0,message:""};
  const pct=spent/limit*100;
  if(pct>100)return{status:"exceeded",pct,message:`${category} is over budget by ₹${fmt(spent-limit)}.`};
  if(pct===100)return{status:"fully used",pct,message:`You have used your full ${category} budget.`};
  if(pct>=90)return{status:"consider limiting spending",pct,message:`Consider limiting ${category} spending for the rest of the month.`};
  if(pct>=75)return{status:"keep an eye on it",pct,message:`Keep an eye on your ${category} budget.`};
  if(!FIXED.includes(category as typeof FIXED[number])&&day>0&&spent/day*days>limit)return{status:"pace warning",pct,message:`At this pace you will spend about ₹${fmt(spent/day*days)}, above your ₹${fmt(limit)} budget.`};
  return{status:"on track",pct,message:""};
}
export function planGoal(goal:Goal,surplus:number){const remaining=Math.max(goal.target_amount-goal.saved_amount,0);if(!remaining)return{remaining:0,monthlyNeeded:0,share:0,verdict:"Already achieved",monthsAtFullSurplus:0};const monthlyNeeded=remaining/goal.target_months;if(surplus<=0)return{remaining,monthlyNeeded,share:Infinity,verdict:"Not realistic (no monthly surplus)",monthsAtFullSurplus:null};const share=monthlyNeeded/surplus*100;return{remaining,monthlyNeeded,share,verdict:share<=50?"Comfortable":share<=100?"Tight but possible":"Not realistic in this time",monthsAtFullSurplus:Math.ceil(remaining/surplus)};}
export function savingsHealth(rate:number){return rate>=20?"Healthy":rate>=10?"Fair":"Needs attention";}
export function whatIf(args:{income:number;spending:Record<string,number>;salaryChange:number;categoryChanges:Record<string,number>;goals:Goal[]}){const before=args.income-Object.values(args.spending).reduce((s,x)=>s+x,0);const after=args.income+args.salaryChange-Object.entries(args.spending).reduce((s,[c,x])=>s+x+(args.categoryChanges[c]??0),0);const delta=after-before;return{before,after,difference:delta,projectedBalanceAfterOneMonth:after,goals:args.goals.map(g=>({...g,before:planGoal(g,before),after:planGoal(g,after)}))};}
export function observations(input:{prediction:ReturnType<typeof predictMonthEnd>;budgets:{category:string;limit:number;spent:number}[];previous:Record<string,number>;current:Record<string,number>;day?:number;days?:number;goals?:Goal[];surplus?:number}){
  const out:{type:string;category?:string;severity:"info"|"watch"|"alert";numbers:Record<string,number>;message:string}[]=[];
  for(const b of input.budgets){const a=budgetAlert(b.spent,b.limit,b.category,input.day??1,input.days??30);if(["exceeded","fully used","consider limiting spending","keep an eye on it","pace warning"].includes(a.status))out.push({type:"budget",category:b.category,severity:a.status==="exceeded"?"alert":"watch",numbers:{spent:b.spent,limit:b.limit,pct:a.pct},message:a.message});}
  for(const [category,spent]of Object.entries(input.current)){const previous=input.previous[category]??0;if(previous>0&&Math.abs(spent-previous)/previous>=.1){const change=(spent-previous)/previous*100;out.push({type:"month_change",category,severity:change>0?"watch":"info",numbers:{current:spent,previous,changePct:change},message:`You spent ${Math.abs(Math.round(change))}% ${change>0?"more":"less"} on ${category} this month vs last month.`});}}
  if(input.prediction.sufficient){const p=input.prediction;out.push({type:"prediction_summary",severity:p.predictedMonthEndBalance<0?"alert":"info",numbers:{currentBalance:p.currentBalance,expectedIncome:p.expectedIncome,unpaidFixed:p.unpaidFixed,expectedVariable:p.expectedVariable,predictedBalance:p.predictedMonthEndBalance},message:`Your current month-end estimate is ₹${fmt(p.predictedMonthEndBalance)}; expected income is ₹${fmt(p.expectedIncome)}, unpaid fixed costs are ₹${fmt(p.unpaidFixed)}, and expected variable spending is ₹${fmt(p.expectedVariable)}.`});}
  if(input.prediction.sufficient&&input.prediction.predictedMonthEndBalance<0)out.push({type:"forecast",severity:"alert",numbers:{balance:input.prediction.predictedMonthEndBalance},message:"Your month-end estimate is below zero."});
  if(!input.prediction.sufficient)out.push({type:"low_data",severity:"info",numbers:{},message:input.prediction.message});
  const surplus=input.surplus??0;for(const goal of input.goals??[]){const p=planGoal(goal,surplus);out.push({type:"goal_feasibility",severity:p.verdict.startsWith("Not realistic")?"watch":"info",numbers:{monthlyNeeded:p.monthlyNeeded,surplus,share:p.share,remaining:p.remaining},message:`A goal needs ₹${fmt(p.monthlyNeeded)} per month and is ${p.verdict.toLowerCase()}.`});}
  if((input.goals??[]).length>1){const needed=input.goals!.reduce((sum,g)=>sum+planGoal(g,surplus).monthlyNeeded,0);if(needed>surplus)out.push({type:"combined_goals",severity:"watch",numbers:{combinedMonthlyNeeded:needed,surplus},message:"Your goals together are above the estimated monthly surplus. Consider extending deadlines or planning one goal at a time."});}
  return out;
}
export const fmt=(n:number)=>new Intl.NumberFormat("en-IN",{maximumFractionDigits:0}).format(Math.round(n));
