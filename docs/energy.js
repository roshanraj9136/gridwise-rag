// Fictional meter readings. The library, chart and calculations share these rows.
export const months = 'January February March April May June July August September October November December'.split(' ')
const number = new Intl.NumberFormat('en-IN',{maximumFractionDigits:2})
export const format=n=>number.format(n)
export const money=n=>'₹'+format(n)
export const readings=[
  [20200,3200,144], [19600,3500,151], [21800,4000,162],
  [23200,4300,173], [25000,4500,190], [24000,4800,184]
].map(([usage,solar,peak],i)=>{
  const grid=usage-solar, rate=8
  return {month:months[i],usage,solar,peak,grid,rate,cost:grid*rate,saved:solar*rate}
})

export const meterDoc={
  id:'meters', name:'Monthly readings', icon:'pulse',
  sections:readings.map(r=>[r.month+' meter readings',
    r.month+' consumption was '+format(r.usage)+' kWh. Solar supplied '+format(r.solar)+' kWh on site and grid imports were '+format(r.grid)+' kWh. Peak demand was '+r.peak+' kW. At '+money(r.rate)+' per kWh, the grid energy charge was '+money(r.cost)+' and solar avoided '+money(r.saved)+' in purchases. Fixed charges and taxes are excluded.'])
}

export function estimate(units,rate,percent){
  if(![units,rate,percent].every(Number.isFinite)||units<0||units>1e9||rate<0||rate>1e5||percent<0||percent>100)return null
  const saved=units*percent/100
  return {saved,monthly:saved*rate,annual:12*saved*rate,remaining:(units-saved)*rate}
}

const metrics={
  usage:['electricity use','kWh'],solar:['solar generation','kWh'],peak:['peak demand','kW'],
  grid:['grid imports','kWh'],cost:['grid energy charge','₹'],saved:['avoided solar cost','₹']
}
export function metricValue(metric,value){
  return metrics[metric][1]==='₹'?money(value):format(value)+' '+metrics[metric][1]
}
function identify(text){
  if(/\bsolar\b/.test(text)&&/\b(save[ds]?|saving[s]?|avoided|worth)\b/.test(text))return 'saved'
  if(/\b(peak|maximum demand)\b/.test(text))return 'peak'
  if(/\b(bill[s]?|spend|spent|paid|pay|cost[s]?|charge[s]?|expense[s]?)\b/.test(text))return 'cost'
  if(/\bsolar\b/.test(text))return 'solar'
  if(/\b(grid|imports?)\b/.test(text))return 'grid'
  if(/\b(power|electricity|energy|consum\w+|usage|used?|units?|kwh)\b/.test(text))return 'usage'
  return null
}
// The meter lookup and document search must interpret the same dates.
const aliases=new Map(months.flatMap(m=>[m,m.slice(0,3)].map(s=>[s.toLowerCase(),m.toLowerCase()])))
aliases.set('sept','september')
export function normalizeMonths(text){
  return text.toLowerCase()
    .replace(/\b(what|why|how|who|where|when)\s+may\s+/g,'$1 ')
    .replace(/\bmay\s+(?=(?:i|we|you|it|be|have)\b)/g,'')
    .replace(/\b([a-z]+)\b(?:['’]s\b)?/g,(word,base)=>aliases.get(base)??word)
}
export function monthsIn(text){
  const words=normalizeMonths(text).match(/[a-z]+/g)||[]
  return [...new Set(words.filter(word=>aliases.has(word)))]
}
const excluded=' This excludes taxes and fixed fees.'
const metricNames={usage:'Electricity use',solar:'Solar generation',cost:'Grid energy charge',saved:'Solar savings',peak:'Peak demand',grid:'Grid imports'}
export function meterAnswer(question,previous,docs){
  if(!docs.some(d=>d.id==='meters'))return null
  const q=normalizeMonths(question).replace(/[’']/g,'')
  if(/\bkw\b.*\bkwh\b|\bkwh\b.*\bkw\b|\b(define|meaning|definition|stands? for)\b/.test(q))return null
  const requested=monthsIn(q)
  const specified=months.flatMap((m,i)=>requested.includes(m.toLowerCase())?[i]:[])
  const follow=specified.length===1&&/^(and |what about |how about |in |what was it in |what about in )/.test(q)
  let metric=identify(q)||(follow&&identify((previous||'').toLowerCase()))
  const compare=/\b(compare|comparison|versus|vs|difference|changed?|trend[s]?|monthly|month by month|last six months|all months|highest|lowest|average|which month|most|least)\b/.test(q)||specified.length>1
  // Leave troubleshooting, policy questions and personal data to document retrieval.
  if(/\b(why|cause[ds]?|explain|reduce|reduc\w+|my|mine|tips?|cut|how can|when|alert|limit|rate|tariff|per unit|per kwh|schedule|battery|install\w*|clean\w*|breakdown|carbon|emissions?|capacity|spike|night|overnight|lighting|cooling|hvac|office|panels?|server|floor|wing|daily|yesterday|week|day|chiller|share|percentage|percent|sources?|maintenance|price)\b|%|\d{4}/.test(q))return null
  if(!metric&&compare&&specified.length>=2)metric='usage'
  if(!metric&&compare&&/\b(trend|which month|monthly readings)\b/.test(q))metric='usage'
  if(!metric)return null
  if(/\b(equipment|appliances?|devices?|fridge|plug|loads?|heating|air conditioning|ac|gas|water|budget|forecast|next year|weekend|peak hours?)\b/.test(q))return null
  if(docs.some(d=>d.user)&&!/\b(campus|lakeview)\b/.test(q)&&!compare)return null
  if(specified.some(i=>i>=readings.length)){
    if(docs.some(d=>d.user))return null
    return {kind:'empty',text:'The campus meter records cover January through June. Choose a month in that range or add a report for the missing period.',sources:[]}
  }
  if(!compare&&!specified.length&&!['grid','cost'].includes(metric))return null
  if(!compare&&!specified.length&&!/\b(bills?|grid|electricity|energy|power|campus|imports?)\b/.test(q))return null
  if(!compare&&/\b(what is|whats|define|meaning)\s+(a |the )?(electricity |energy )?(bill|grid|power|electricity)\s*\??$/.test(q))return null
  if(/\bsolar\b.*\bgrid\b|\bgrid\b.*\bsolar\b/.test(q))return null
  if(!compare&&metric==='solar'&&!/\b(generate\w*|produ\w*|kwh|generation|output|how much)\b/.test(q)&&!follow)return null
  if(!compare&&metric==='usage'&&!/\b(how much|total|usage|used|consum\w*|kwh|units?|use)\b/.test(q)&&!follow)return null
  const span=/\b(from|between)\b/.test(q)&&specified.length===2
  const idx=span?readings.map((_,i)=>i).filter(i=>i>=specified[0]&&i<=specified[1]):
    specified.length?specified:compare?readings.map((_,i)=>i):[readings.length-1]
  const rows=idx.map(i=>readings[i])
  const first=rows[0],last=rows.at(-1)
  const label=metricNames[metric], unit=n=>metricValue(metric,n)
  const disclaimer=['saved','cost'].includes(metric)?excluded:''
  let text,formula
  if(rows.length===1){
    const r=first
    text=metric==='saved'?'Solar avoided '+unit(r.saved)+' in grid purchases in '+r.month+'.':
      label+' in '+r.month+(metric==='grid'?' were ':' was ')+unit(r[metric])+'.'
    formula={
      cost:format(r.grid)+' kWh × '+money(r.rate)+'/kWh = '+money(r.cost),
      saved:format(r.solar)+' kWh × '+money(r.rate)+'/kWh = '+money(r.saved),
      grid:format(r.usage)+' kWh used − '+format(r.solar)+' kWh solar = '+format(r.grid)+' kWh',
      usage:format(r.grid)+' kWh from the grid + '+format(r.solar)+' kWh from solar',
      solar:format(r.solar/r.usage*100)+'% of '+format(r.usage)+' kWh consumed on site',
      peak:'Maximum demand recorded by the campus meter'
    }[metric]
  }else{
    const min=/\b(lowest|least|minimum|smallest)\b/.test(q)
    const total=rows.reduce((sum,r)=>sum+r[metric],0)
    const high=rows.reduce((a,b)=>a[metric]>=b[metric]?a:b)
    const low=rows.reduce((a,b)=>a[metric]<=b[metric]?a:b)
    const range=rows.map(r=>r.month).join(', ')
    if(min||/\b(highest|most|maximum|largest)\b/.test(q)){
      const chosen=min?low:high
      text=chosen.month+' had the '+(min?'lowest':'highest')+' '+metrics[metric][0]+' at '+unit(chosen[metric])+'.'
    }else if(/\b(average|mean)\b/.test(q)){
      text='Average monthly '+metrics[metric][0]+' was '+unit(total/rows.length)+'.'
      formula=unit(total)+' ÷ '+rows.length+' months'
    }else if(/\b(total|combined|sum)\b/.test(q)&&metric!=='peak'&&!/\b(compare|vs|versus|difference)\b/.test(q)){
      text='Total '+metrics[metric][0]+' across the selected months was '+unit(total)+'.'
      formula=rows.map(r=>unit(r[metric])).join(' + ')
    }else{
      const diff=last[metric]-first[metric]
      text=label+(diff>0?' rose':diff<0?' fell':' was unchanged')+
        (diff?' by '+unit(Math.abs(diff))+' ('+format(Math.abs(diff)/first[metric]*100)+'%)':'')+
        ' from '+unit(first[metric])+' in '+first.month+' to '+unit(last[metric])+' in '+last.month+'.'
      if(rows.length>2&&high!==first&&high!==last)text+=' The highest reading was '+unit(high[metric])+' in '+high.month+'.'
      formula='Percentage change uses '+first.month+' as the baseline.'
    }
    formula??='Months included — '+range
  }
  const sources=idx.map(i=>({name:meterDoc.name,doc:'meters',title:meterDoc.sections[i][0],text:meterDoc.sections[i][1]}))
  return {kind:'meter',text:text+disclaimer,formula,sources,metric,label,rows:rows.map(r=>({month:r.month,value:r[metric]}))}
}
