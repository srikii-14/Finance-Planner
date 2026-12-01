export type RecurringItem={id:string;description:string;amount:number;type:"income"|"expense";category:string;day_of_month:number;active:boolean};
export function dueRecurring(items:RecurringItem[],month:string,today:number,existingKeys:Set<string>,daysInMonth=31){return items.filter(item=>item.active&&Math.min(item.day_of_month,daysInMonth)<=today&&!existingKeys.has(`${item.id}:${month}`));}
