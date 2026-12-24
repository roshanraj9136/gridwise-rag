import {monthsIn,normalizeMonths} from './energy.js'

// A number in one passage is not evidence for a different month, unit or load.
// Keep this check conservative. Ambiguous claims fall back to the source.
const quantity=/(\u20b9\s*|\binr\s*)?(-?\d+(?:\.\d+)?)(?:\s*((?:[kmgt]?w(?:h|p)?|°c)\b|%))?/gi
function requestedMetric(question){
  const q=question.toLowerCase()
  if(/\b(bills?|price|rate|costs?|savings?|save[ds]?|charge[s]?|peak|tariff|panel[s]?|capacity)\b/.test(q))return ''
  if(/\b(solar|generation|generated|produced)\b/.test(q))return 'solar'
  if(/\b(grid|imports?)\b/.test(q))return 'grid'
  if(/\b(consum(?:ption|e|ed)|usage|used?|kwh)\b/.test(q))return 'usage'
  return ''
}

const energyType=text=>{
  const tags=text.match(/\b(?:solar|generation|generated|produced|grid|imports?|purchased|consum\w+|usage|used|use|total)\b/g)
  const tag=tags?.at(-1)
  if(!tag)return ''
  if(/solar|generat|produced/.test(tag))return 'solar'
  if(/grid|import|purchased/.test(tag))return 'grid'
  return 'usage'
}

function quantities(text,title=''){
  const facts=[]
  let active=monthsIn(title)
  const normalized=normalizeMonths(text).replace(/(?<=\d),(?=\d)/g,'').replaceAll('−','-')
  for(const sentence of normalized.split(/(?<=[.!?])\s+|\n+/)){
    const explicit=monthsIn(sentence)
    if(explicit.length)active=explicit
    let start=0
    for(const match of sentence.matchAll(quantity)){
      const [,currency,value,suffix]=match
      const unit=currency?'₹':suffix||''
      const before=sentence.slice(start,match.index)
      const end=match.index+match[0].length
      const after=sentence.slice(end)
      const month=explicit.length>1
        ? monthsIn(after.match(/^\s+(?:in|during|for)\s+\w+/)?.[0]||'')[0]||monthsIn(sentence.slice(0,match.index)).at(-1)
        : active[0]
      const type=unit==='kwh'?energyType(before)||energyType(after.split(/[,;]/)[0]):''
      facts.push({value:Number(value),unit,month,type})
      if(unit)start=end
    }
  }
  return facts
}

// Do not interpret a meter reading such as 2026 kWh as a calendar year.
export function yearsIn(text){
  return [...new Set(text.match(/(?<![₹\d])\b(?:19|20)\d{2}\b(?!\s*(?:[kmgt]?w(?:h|p)?\b|%))/gi)||[])]
}

export function matchingMonths(source,question,years=yearsIn(question)){
  const title=source.title||''
  const record=title+' '+source.text
  if(years.length){
    // Keep ambiguous multi-year passages out of a year-specific answer.
    const dates=yearsIn(record)
    if(dates.length!==1||years.length!==1||dates[0]!==years[0])return []
  }
  const present=monthsIn(record)
  if(!present.length)return []
  // An entry about solar output alone cannot answer a question about total use.
  const kind=requestedMetric(question)
  if(!kind)return present
  const energy=quantities(source.text,title).filter(f=>f.unit==='kwh')
  if(!energy.length){
    if(/\d\s*[kmgt]?w\b/i.test(source.text))return []
    return energyType(source.text.toLowerCase())===kind?present:[]
  }
  return present.filter(month=>energy.some(f=>f.month===month&&(!f.type||f.type===kind)))
}

export function numbersSupported(answer,sources,question){
  const wanted=monthsIn(question)
  const stated=monthsIn(answer)
  if(wanted.length&&stated.some(m=>!wanted.includes(m)))return false
  if(wanted.length>1&&wanted.some(m=>!stated.includes(m)))return false
  const evidence=sources.flatMap(s=>quantities(s.text,s.title))
  const requestedType=requestedMetric(question)
  return quantities(answer).every(fact=>{
    const month=fact.month||(wanted.length===1?wanted[0]:undefined)
    if(wanted.length>1&&fact.unit&&!month)return false
    const type=fact.type||(fact.unit==='kwh'?requestedType:'')
    if(fact.unit==='kwh'&&requestedType&&type!==requestedType)return false
    return evidence.some(e=>e.value===fact.value&&
      (!fact.unit||e.unit===fact.unit)&&
      (!month||e.month===month)&&
      (!type||!e.type||e.type===type))
  })
}
