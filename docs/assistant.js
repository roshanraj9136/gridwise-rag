import {meterAnswer} from './energy.js'

export const examples = {
  log:['What caused the overnight power spike?', 'How was the chiller override fixed?', 'When was the meter inspected?'],
  meters:['Compare the electricity bills for May and June', 'Show the monthly solar trend', 'Which month used the most electricity?', 'Show monthly grid imports', 'What was the average monthly consumption?', 'How much did solar save in June?'],
  guide:['How can I reduce my electricity bill?', 'What is the difference between kW and kWh?', 'How do I reduce peak demand?', 'What is HVAC?', 'How do I run an energy audit?'],
  energy:['What is the electricity consumption breakdown?', 'What was the peak demand?', 'What was the total consumption in June?'],
  solar:['How much did solar save in June?', 'What is the solar capacity?', 'When were the panels cleaned?'],
  hvac:['What is the HVAC schedule?', 'When does a demand alert trigger?', 'What is the cooling temperature?']
}

export function questions(docs){
  const chosen=new Set(docs.map(d=>d.id))
  const groups=Object.entries(examples).filter(([key])=>chosen.has(key))
  const list=[]
  for(let i=0;i<6;i++)for(const [,items] of groups)if(items[i])list.push(items[i])
  if(docs.some(d=>d.user))list.unshift('Summarize my latest upload')
  return [...new Set(list)]
}

export function related(docs,question,answer){
  const id=answer.sources[0]?.doc
  const relevant=answer.kind==='meter'?examples.meters:examples[id]
  const follow=[]
  if(id==='log'&&answer.sources[0].title==='Cause of the overnight spike')follow.push('How was it fixed?')
  if(id==='guide'&&docs.some(d=>d.id==='energy'))follow.push(examples.energy[0])
  if(id==='solar'&&docs.some(d=>d.id==='meters'))follow.push('Compare solar generation in May and June')
  if(answer.kind==='meter'&&docs.some(d=>d.id==='guide'))follow.push(examples.guide[0])
  const candidates=[...follow,...(docs.some(d=>d.id===id)?relevant||[]:[]),...questions(docs)]
  return [...new Set(candidates)].filter(q=>q.toLowerCase()!==question.toLowerCase()).slice(0,answer.kind==='empty'||answer.kind==='help'?3:2)
}

function highlights(docs){
  const items=[]
  for(let i=0;items.length<3;i++){
    const before=items.length
    for(const doc of docs){
      if(!doc.sections[i]||items.length>=3)continue
      const [title,text]=doc.sections[i]
      items.push({doc:doc.id,name:doc.name,title,text})
    }
    if(before===items.length)break
  }
  const text=items.map((s,i)=>{
    const phrase=s.text.split(/(?<=[.!?])\s+/)[0]
    return '['+(i+1)+'] '+(phrase.length>240?phrase.slice(0,237)+'…':phrase)
  }).join('\n\n')
  return {kind:'highlights',text,sources:items}
}

export function quickAnswer(question,previous,docs){
  const q=question.toLowerCase().replace(/[’']/g,'').replace(/[^\p{L}\p{N}\s]/gu,' ').trim().replace(/\s+/g,' ')
  const help=text=>({kind:'help',text,sources:[]})
  const greeting=/^(hi+|hey+|hello+|hi there|hello there|good morning|good afternoon|good evening|yo|namaste)( gridwise)?$/.test(q)
  const purpose=/^(help|start|what can i ask( you)?|how does (it|this|gridwise) work|who are you|what are you|what do you do|what can you do( for me)?|how can you help( me)?|how (do|can) i use (this|it|gridwise)( app| chatbot)?|what is this|whats this|what is rag)$/.test(q)
    || /^(what|whats|tell me|explain|describe|who|how).*\b(gridwise|chat ?bot|chat ?bout|this (chat|bot|app|website|assistant|tool|project)|your purpose|you about)\b/.test(q)
    || /^whats? (is )?(this|it|the bot|this all) (all )?(about|for)$/.test(q)
  if(greeting||purpose||/^(tell me about yourself|introduce yourself|whats? (is )?your name|what is this for|help me|how to use (this|it)|what do you know|what can i ask here|how are you)$/.test(q)){
    const topics=docs.some(d=>d.id==='meters')?'I can compare January to June electricity use, estimate grid charges and explain solar savings using sample Lakeview Campus records.':'I can find answers in the sources you selected and show the passages behind them.'
    return help((greeting?'Hi! ':'')+'I’m Gridwise, an energy assistant. '+topics+' Add your own document to search it, or open the savings calculator to try your own numbers.')
  }
  if(/^(thanks|thank you|ty|thank you so much|ok|okay|cool)$/.test(q))return help('You’re welcome. You can ask a follow-up or start a new topic below.')
  if(/\b(calculator|estimate my bill|calculate my bill|my monthly savings)\b/.test(q)||
    (!docs.some(d=>d.user)&&/\bmy\b.*\b(bill|usage|consumption)\b/.test(q)&&!/\b(reduce|cut|save|lower|why|high)\b/.test(q))){
    return {...help('Open the savings calculator and enter your monthly grid use in kWh and rate in rupees. Adjust the reduction target to see your estimated monthly charge and yearly savings.'),calculator:true}
  }
  if(/^(what|which|list|show|name|how many).*\b(sources|documents|files|reports)\b( are (selected|available|there)| do you have| can you (use|see|read)| are you using)?$/.test(q)){
    return help('I can search '+docs.length+' selected '+(docs.length===1?'document':'documents')+'.\n\n'+docs.map(d=>'• '+d.name).join('\n')+'\n\nUse the sources button to change this list.')
  }
  if(/^(how|where|can i|upload|add).*\b(upload|attach|add|uploading|pdf|file)\b/.test(q)&&!/\b(usage|energy|cost|bill)\b/.test(q)){
    return help('Use the paperclip to add a TXT, Markdown, CSV or text-based PDF. Open the file in the sidebar and choose “Ask this document” to limit answers to that file. Uploads last for this tab’s session.')
  }
  if(/^(please )?(summari[sz]e|summary|give me (a |an )?(summary|overview)|show (key passages|highlights)|key points|tldr)\b/.test(q)){
    const uploads=docs.filter(d=>d.user)
    if(/\b(my|uploaded|upload|latest)\b/.test(q)){
      return uploads.length?highlights(uploads.slice(-1)):help('Add a document with the paperclip and select it in Sources to see its key passages.')
    }
    const named=docs.find(d=>q.includes(d.name.toLowerCase()))
    if(named)return highlights([named])
    if(/^(please )?(summari[sz]e|summary|give me (a |an )?(summary|overview)|show (key passages|highlights)|key points|tldr)( of)?( the| this| these| all| selected)?( documents?| sources?| files?| reports?| data| it| this| everything)?$/.test(q))return highlights(docs)
  }
  return meterAnswer(question,previous,docs)
}
