// Shared with Apps Script. Dates and wall times are Eastern. Eastern switches on March 14 during this schedule.
const studio = {
  first: '2026-12-21', last: '2027-05-31', promoLast:'2027-02-28',
  offset(day){return day>='2027-03-14'?'-04:00':'-05:00';},
  credit: Date.parse('2027-03-01T00:00:00-05:00'),
  consult: 20, weekday: [17,19], weekend: [11,16], long: [12,14],
  hours: {'1hour':1,'3hour':3,fullday:6},
  starts(day,hours,busy,now=Date.now()) {
    if (!busy || ![1,3,6].includes(hours) || day<this.first || day>this.last ||
        !/^\d{4}-\d\d-\d\d$/.test(day) || !Number.isFinite(Date.parse(day)) ||
        new Date(day).toISOString().slice(0,10)!==day) return [];
    const dow=new Date(day).getUTCDay();
    const weekend=[0,6].includes(dow);
    const recovery=day>='2027-01-04';
    const limited=day>='2027-01-05'&&day<='2027-03-10'&&[2,3].includes(dow);
    if(limited&&hours!==1)return [];
    const openMonday=day>='2027-01-04'&&day<='2027-03-08'&&dow===1;
    if(recovery&&((dow===1&&!openMonday) || (dow===2 && hours!==1)))return [];
    const [from,to]=weekend?this.weekend:this.weekday;
    const list=limited?[20]:recovery&&dow===2?[17,18]:hours===6 ? (weekend?this.long:[]) :
      Array.from({length:(to-from)*2+1},(_,i)=>from+i/2);
    return list.map(h=>Date.parse(day+'T00:00:00'+this.offset(day))+h*3600000)
      .filter(t=>t>now && !busy.some(([a,b])=>t<b && t+(hours*60+this.consult)*60000>a));
  }
};
