import {library} from './library.js'
import {icon} from './icons.js'
import {chunkText} from './rag.js'
import {ask,detect,modes,stopWorker} from './engine.js'
import {examples,questions,related} from './assistant.js'
import {format,money,estimate,metricValue} from './energy.js'

const $=id=>document.getElementById(id)
const escapeHTML=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const read=(key,fallback)=>{try{return JSON.parse(sessionStorage.getItem(key))??fallback}catch{return fallback}}
const write=(key,values)=>{try{sessionStorage.setItem(key,JSON.stringify(values))}catch{toast('This tab is out of storage. Changes will last until refresh.')}}
const localReady=detect()
let hasLocal=false, mode=read('gw-mode','extract')
let docs=[...library,...read('gw-files',[])]
const activeDocs=()=>docs.filter(d=>selected.has(d.id))
let selected=new Set(docs.map(d=>d.id))
let chats=read('gw-chats',[]), current=null, controller, timer
const mobile=()=>matchMedia('(max-width: 780px)').matches

for(const el of document.querySelectorAll('[data-icon]')) el.insertAdjacentHTML('afterbegin',icon(el.dataset.icon,el.id==='send'?20:18))
$('home').append($('compose'))
function toast(message){
  clearTimeout(timer)
  $('toast').textContent=message
  $('toast').hidden=false
  timer=setTimeout(()=>$('toast').hidden=true,4400)
}
function popup(title,html){
  $('title').textContent=title
  $('body').innerHTML=html
  if(!$('dialog').open)$('dialog').showModal()
  $('body').scrollTop=0
}
$('dismiss').onclick=()=>$('dialog').close()
$('dialog').onclick=e=>{if(e.target===$('dialog')) $('dialog').close()}
function collapse(){
  $('layout').classList.remove('opened')
  $('toggle').setAttribute('aria-expanded',String(!mobile()&&!$('layout').classList.contains('closed')))
}
$('scrim').onclick=$('hide').onclick=collapse
$('toggle').onclick=()=>{
  $('layout').classList.toggle(mobile()?'opened':'closed')
  $('toggle').setAttribute('aria-expanded',String(mobile()?$('layout').classList.contains('opened'):!$('layout').classList.contains('closed')))
}
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('dialog').open)collapse()})
function renderTools(){
  $('sources').innerHTML=icon('stack',16)+selected.size+' source'+(selected.size===1?'':'s')+icon('down',14)
  $('mode').innerHTML=icon('chip',16)+modes[mode]+icon('down',14)
  $('send').disabled=!controller&&!$('question').value.trim()
}
function renderNav(){
  renderSuggestions()
  $('count').textContent=docs.length
  $('files').innerHTML=docs.map(d=>'<button class="item" data-file="'+d.id+'">'+icon(d.icon)+'<span>'+escapeHTML(d.name)+'</span></button>').join('')
  $('history').innerHTML=chats.map(c=>'<div class="recent'+(c===current?' active':'')+'"><button class="item" data-chat="'+c.id+'">'+ icon('chat',16)+'<span>'+escapeHTML(c.turns[0].question)+'</span></button><button class="plain remove" data-remove="'+c.id+'" aria-label="Delete chat">'+icon('trash',15)+'</button></div>').join('')||'<p class="empty">Your chats will appear here.</p>'
  renderTools()
}
$('files').onclick=e=>{
  const d=docs.find(d=>d.id===e.target.closest('[data-file]')?.dataset.file)
  if(!d)return
  popup(d.name,'<p class="meta">'+(d.user?'Added in this tab':'Sample campus document')+' · '+d.sections.length+' passages</p>'+d.sections.map(([t,s])=>'<article><h3>'+escapeHTML(t)+'</h3><p>'+escapeHTML(s)+'</p></article>').join('')+(d.user?'<button id="deleteFile" class="secondary">Remove document</button>':''))
  $('body').insertAdjacentHTML('afterbegin','<button id="focusFile" class="secondary">'+icon('chat',16)+'Ask this document</button>')
  $('focusFile').onclick=()=>{
    if(controller)return
    selected=new Set([d.id]);$('dialog').close();reset()
  }
  if(d.user)$('deleteFile').onclick=()=>{
    if(controller)return toast('Wait for the answer or stop generation first.')
    docs=docs.filter(x=>x.id!==d.id)
    selected.delete(d.id)
    if(!selected.size)selected.add(docs[0].id)
    write('gw-files',docs.filter(x=>x.user))
    renderNav()
    $('dialog').close()
    toast('Removed from search. Existing chats retain their quoted passages.')
  }
}
$('sources').onclick=()=>{
  popup('Search these sources','<p>Choose which documents to use for your next question.</p>'+docs.map(d=>'<label class="choice"><input type="checkbox" value="'+d.id+'" '+(selected.has(d.id)?'checked':'')+'>'+icon(d.icon)+'<span>'+escapeHTML(d.name)+'</span></label>').join('')+'<button class="primary" id="apply">Apply selection</button>')
  $('body').insertAdjacentHTML('afterbegin','<div class="selectTools"><button class="plain" id="allFiles">Select all</button><button class="plain" id="noFiles">Clear selection</button></div>')
  for(const id of ['allFiles','noFiles'])$(id).onclick=()=>{
    for(const input of $('body').querySelectorAll('input[type="checkbox"]'))input.checked=id==='allFiles'
    $('apply').textContent='Apply selection'
  }
  $('body').onchange=()=>{if($('apply'))$('apply').textContent='Apply selection'}
  $('apply').onclick=()=>{
    const values=[...$('body').querySelectorAll('input:checked')].map(el=>el.value)
    if(!values.length){$('apply').textContent='Select at least one document';return}
    selected=new Set(values);renderChat();$('dialog').close()
  }
}
function engineOptions(){
  const desc={
    local:'Run MiniLM and Qwen2.5 0.5B on this computer using cached weights.',
    browser:'Download MiniLM and Qwen2.5 0.5B into this browser on first use (about 550 MB). Requires a modern browser and enough free memory.',
    extract:'Search instantly with BM25 and quote the best passage. No LLM or model download.'
  }
  popup('Answer mode',Object.keys(desc).filter(k=>hasLocal?k!=='browser':k!=='local').map(k=>'<button class="choice" data-choice="'+k+'">'+icon(k==='extract'?'file':'chip',21)+'<div><strong>'+modes[k]+'</strong><p>'+desc[k]+'</p></div>'+(k===mode?icon('check'): '')+'</button>').join('')+'<p class="meta">Uploaded text and chat history stay in this tab’s session. In local mode, the app also processes them on your computer.</p>')
  for(const btn of $('body').querySelectorAll('[data-choice]')) btn.onclick=()=>{
    if(controller){$('dialog').close();return toast('Finish or stop this answer first.')}
    mode=btn.dataset.choice;write('gw-mode',mode);renderTools();$('dialog').close()
    if(mode!=='browser')stopWorker()
  }
}
$('mode').onclick=engineOptions
$('guide').onclick=()=>{
  popup('How Gridwise answers','<p>Gridwise searches documents from a fictional campus and any files you add. Ask about electricity, solar, cooling or maintenance.</p><article><h3>Monthly comparisons</h3><p>Questions about monthly consumption and costs use meter readings directly. Open each record to check the figures. The savings calculator uses the values you enter.</p></article>'+
  '<article><h3>1. Split the documents</h3><p>Each sample section becomes one passage. Uploaded text is split by paragraph, with a 15-word overlap when a paragraph exceeds 90 words.</p></article>'+
  '<article><h3>2. Retrieve the evidence</h3><p>BM25 ranks exact terms. In Qwen mode, MiniLM also turns each passage and question into 384 numbers. Gridwise combines keyword scores with cosine similarity and keeps up to three relevant passages.</p></article>'+
  '<article><h3>3. Answer and check</h3><p>Qwen receives the question and those passages. Gridwise checks numbers and word overlap before displaying its answer. These checks can miss errors. Source excerpts mode quotes the top match directly.</p></article>'+
  '<article><h3>4. Inspect the result</h3><p>Open any source under an answer to read the passage. Retrieval details shows the search query, scores and timing. A weak match returns an insufficient-evidence message.</p></article>'+
  '<button id="choose" class="primary">Choose answer mode</button>')
  $('choose').onclick=engineOptions
}
$('attach').onclick=$('add').onclick=()=>{
  popup('Add a document','<p>Choose a text, Markdown, CSV or text-based PDF file. It will be available in this browser tab until you close it.</p><p>Use a short document with up to 30,000 characters. PDF reading needs an internet connection to load the reader.</p><button class="primary" id="pick">'+icon('upload')+'Choose file</button><div role="status" id="fileStatus"></div>')
  $('pick').onclick=()=>$('upload').click()
}
async function fileText(file){
  if(!/\.(txt|md|csv|pdf)$/i.test(file.name))throw Error('Use a TXT, Markdown, CSV or PDF file.')
  if(file.size>5000000)throw Error('Choose a file under 5 MB.')
  if(!/\.pdf$/i.test(file.name))return file.text()
  try{
    const pdf=await import('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.min.mjs')
    pdf.GlobalWorkerOptions.workerSrc='https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.worker.min.mjs'
    const pdfDoc=await pdf.getDocument({data:await file.arrayBuffer(),isEvalSupported:false}).promise
    if(pdfDoc.numPages>40)throw Error()
    const pages=[]
    for(let n=1;n<=pdfDoc.numPages;n++){
      const page=await pdfDoc.getPage(n)
      pages.push((await page.getTextContent()).items.map(i=>i.str).join(' '))
    }
    await pdfDoc.destroy()
    return pages.join('\n\n')
  }catch{throw Error('Couldn’t read the PDF. Check your connection or use a text file or a shorter PDF (up to 40 pages).')}
}
$('upload').onchange=async()=>{
  const file=$('upload').files[0]
  if(!file)return
  const status=$('fileStatus')
  status.textContent='Reading document…'
  $('upload').value=''
  try{
    const text=(await fileText(file)).trim()
    if(!text || text.includes('\0'))throw Error('No readable text found. Try a text-based document.')
    const sections=chunkText(text)
    if(text.length>30000||sections.some(s=>s[1].length>4000)||docs.reduce((n,d)=>n+d.sections.length,sections.length)>120)throw Error('This document exceeds the limit. Try fewer passages or remove an earlier upload.')
    if(docs.some(d=>d.name===file.name))throw Error('A document with this name is already in the library.')
    const id=crypto.randomUUID()
    docs.push({id,name:file.name,icon:'file',sections,user:true})
    selected.add(id);write('gw-files',docs.filter(d=>d.user))
    renderNav();collapse()
    if(status.isConnected)$('dialog').close()
    toast('Added '+file.name+'. Ask a question or type “Summarize my latest upload”.')
  }catch(e){status.textContent=e.message}
}
function submitQuestion(text){
  if(controller)return
  $('question').value=text
  renderTools()
  $('form').requestSubmit()
}
function renderSuggestions(){
  const active=activeDocs()
  const list=questions(active)
  const icons=['pulse','chart','bolt']
  if(active.length===1)list.push('Show key passages')
  const suggestions=[...new Set(list)].slice(0,3)
  $('suggestions').innerHTML=suggestions.map((text,i)=>'<button>'+icon(icons[i])+escapeHTML(text)+'</button>').join('')+
    (list.length>3?'<button id="browse">Browse all questions</button>':'')
  $('welcome').querySelector('p').textContent=active.length===1?'Searching '+active[0].name+'. Use the sources button to include more files.':
    selected.has('meters')?'Compare campus bills, explore solar savings or ask about your own files.':'Ask a question about your selected sources or add a new file.'
}
function browse(){
  const active=activeDocs()
  popup('Questions you can ask',active.map(d=>{
    const items=examples[d.id]||['Summarize my latest upload']
    if(d.user&&active.filter(x=>x.user).at(-1)!==d)return ''
    return '<article><h3>'+escapeHTML(d.name)+'</h3>'+items.map(q=>'<button class="askItem">'+icon('chat',16)+escapeHTML(q)+'</button>').join('')+'</article>'
  }).join(''))
  for(const button of $('body').querySelectorAll('.askItem'))button.onclick=()=>{$('dialog').close();submitQuestion(button.textContent)}
}
function meterChart(answer){
  if(!answer.rows)return ''
  const max=Math.max(...answer.rows.map(r=>r.value),1)
  const bars=answer.rows.length<2?'':'<div class="trend" role="group" aria-label="'+escapeHTML(answer.label)+'">'+answer.rows.map(row=>
    '<div class="reading"><span>'+escapeHTML(row.month)+'</span><div class="track"><div style="width:'+100*row.value/max+'%"></div></div><strong>'+escapeHTML(metricValue(answer.metric,row.value))+'</strong></div>'
  ).join('')+'</div>'
  return bars+(answer.formula?'<p class="math">'+escapeHTML(answer.formula)+'</p>':'')
}
function calculator(){
  popup('Savings calculator',
    '<p>Enter your monthly grid usage and electricity rate to see what a reduction could save. The starting values use the June campus example.</p>'+
    '<div class="inputs"><label>Grid use (kWh)<input id="units" type="number" step="any" min="0" max="1000000000" value="19200"></label>'+
    '<label>Rate (₹ per kWh)<input id="rate" type="number" step="any" min="0" max="100000" value="8"></label></div>'+
    '<label class="target" for="percent">Reduction target <strong id="pct"></strong></label>'+
    '<input id="percent" type="range" min="0" max="100" value="10">'+
    '<div class="calcResult" id="result" role="status"></div>'+
    '<p class="meta">The yearly estimate assumes the same savings each month. It excludes fixed charges, taxes and demand fees. Your entries stay in this calculator.</p>')
  const update=()=>{
    const percent=$('percent').valueAsNumber
    $('pct').textContent=percent+'%'
    const r=estimate($('units').valueAsNumber,$('rate').valueAsNumber,percent)
    $('result').innerHTML=!r?'Enter valid, nonnegative figures in both fields.':
      '<span>Estimated monthly savings</span><strong>'+money(r.monthly)+'</strong><p>'+format(r.saved)+' kWh less each month</p>'+
      '<div>Estimated yearly savings <b>'+money(r.annual)+'</b></div><div>New monthly charge <b>'+money(r.remaining)+'</b></div>'
  }
  for(const id of ['units','rate','percent'])$(id).oninput=update
  update()
}
$('calculator').onclick=calculator
function timing(ms){return ms<1000?ms+' ms':(ms/1000).toFixed(1)+' s'}
function renderChat(){
  const active=!!current
  $('welcome').hidden=$('suggestions').hidden=active
  $('messages').hidden=!active
  $(active?'bottom':'home').append($('compose'))
  $('messages').innerHTML=(current?.turns||[]).map((t,i)=>{
    const answer=t.answer
    const chips=answer?.sources.map((s,j)=>{
      const duplicate=answer.sources.some((other,k)=>k!==j&&other.doc===s.doc)
      const label=answer.rows?.length>1?answer.rows[j].month:duplicate?s.title:s.name
      return '<button class="cite" data-source="'+j+'" title="'+escapeHTML(s.title)+'"><b>'+(j+1)+'</b>'+escapeHTML(label)+'</button>'
    }).join('')
    const label=({ai:'Qwen2.5',extract:'Source excerpt',empty:'No match',meter:'Meter calculation',highlights:'Key passages'})[answer?.kind]||''
    const next=answer&&i===current.turns.length-1?related(activeDocs(),t.question,answer):[]
    const actions=answer?.kind==='meter'||answer?.calculator?'<button class="plain" data-calc>'+icon('bolt',15)+'Savings calculator</button>':
      answer?.count!==undefined?'<button class="plain" data-trace>'+icon('search',15)+'Retrieval details</button>':''
    const follow=next.length?'<div class="next">'+next.map(q=>'<button data-ask>'+escapeHTML(q)+'</button>').join('')+'</div>':''
    return '<div class="turn" data-turn="'+i+'"><div class="question">'+escapeHTML(t.question)+'</div><div class="answer"><div class="byline"><img src="./mark.svg" width="25" alt="">Gridwise <small>'+label+'</small></div>'+
    (answer?'<div class="response">'+escapeHTML(answer.text)+'</div>'+meterChart(answer)+(answer.warning?'<p class="warn">'+escapeHTML(answer.warning)+'</p>':'')+
      (chips?'<div class="citations">'+chips+'</div>':'')+
      '<div class="actions">'+actions+'<button class="plain" data-copy aria-label="Copy answer">'+icon('copy',15)+'</button></div>'+follow+'</div>':
      '<div class="loading" id="loading">Searching your documents…</div>')+'</div>'
  }).join('')
  renderNav()
  $('send').innerHTML=icon(controller?'stop':'send',20)
  $('send').setAttribute('aria-label',controller?'Stop generation':'Send question')
  $('question').placeholder=active?'Ask a follow-up question…':'Ask a question about your documents…'
  requestAnimationFrame(()=>{
    const last=$('messages').lastElementChild
    const area=$('scroll')
    const top=last?last.getBoundingClientRect().top-area.getBoundingClientRect().top+area.scrollTop-14:0
    area.scrollTop=Math.max(0,Math.min(top,area.scrollHeight-area.clientHeight))
  })
}
$('messages').onclick=async e=>{
  const button=e.target.closest('button')
  if(!button)return
  const a=current.turns[Number(button.closest('[data-turn]').dataset.turn)].answer
  if(button.hasAttribute('data-ask'))return submitQuestion(button.textContent)
  if(button.hasAttribute('data-calc'))return calculator()
  if(button.hasAttribute('data-copy')){
    try{await navigator.clipboard.writeText(a.text);toast('Copied answer')}catch{toast('Select the answer text to copy it.')}
  }else if(button.hasAttribute('data-source')){
    const s=a.sources[button.dataset.source]
    popup(s.name,'<article><h3>'+escapeHTML(s.title)+'</h3><p>'+escapeHTML(s.text)+'</p></article><p class="meta">Retrieved passage '+(Number(button.dataset.source)+1)+' of '+a.sources.length+'</p>')
  }else{
    popup('Retrieval details','<h3>Search query</h3><p>'+escapeHTML(a.query)+'</p><p>'+a.count+' passages searched in '+timing(a.search)+'. '+(a.hybrid?'48% normalized BM25 and 52% cosine similarity.':'Normalized BM25 keyword search.')+' Scores indicate relevance, not probability.</p>'+
    a.sources.map((s,i)=>'<article><h3>'+(i+1)+'. '+escapeHTML(s.title)+'</h3><p class="meta">'+escapeHTML(s.name)+'</p><div class="bar"><div style="width:'+Math.round(s.score*100)+'%"></div></div><p class="meta">Score '+s.score.toFixed(3)+' · BM25 '+s.lexical.toFixed(3)+(a.hybrid?' · Cosine '+s.cosine.toFixed(3):'')+'</p><p>'+escapeHTML(s.text)+'</p></article>').join('')+'<p class="meta">Total answer time '+timing(a.elapsed)+'</p>')
  }
}
function cancel(){
  if(!controller)return
  controller.abort()
  current.turns.pop()
  if(!current.turns.length){chats=chats.filter(c=>c!==current);current=null}
  controller=null
}
function reset(){
  cancel();current=null
  $('question').value=''
  $('question').style.height=''
  collapse();renderChat();$('question').focus()
}
$('new').onclick=reset
$('history').onclick=e=>{
  const b=e.target.closest('button')
  if(!b)return
  cancel()
  if(b.dataset.remove){
    chats=chats.filter(c=>c.id!==b.dataset.remove)
    if(current?.id===b.dataset.remove)current=null
    write('gw-chats',chats)
  }else{current=chats.find(c=>c.id===b.dataset.chat)||null;collapse()}
  renderChat()
}
$('question').oninput=()=>{
  $('question').style.height='auto'
  $('question').style.height=Math.min(160,$('question').scrollHeight)+'px'
  renderTools()
}
$('question').onkeydown=e=>{
  if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){
    e.preventDefault()
    if(!controller)$('form').requestSubmit()
  }
}
$('suggestions').onclick=e=>{
  const btn=e.target.closest('button')
  if(btn?.id==='browse')return browse()
  if(btn)submitQuestion(btn.textContent)
}
$('send').onclick=e=>{if(controller){e.preventDefault();cancel();renderChat()}}
$('form').onsubmit=async e=>{
  e.preventDefault()
  const question=$('question').value.trim()
  if(controller||!question)return
  const pending=new AbortController()
  controller=pending
  current??={id:crypto.randomUUID(),turns:[]}
  chats=[current,...chats.filter(c=>c!==current)].slice(0,16)
  const previous=current.turns.at(-1)?.question
  const turn={question}
  current.turns.push(turn)
  $('question').value=''
  $('question').style.height=''
  renderChat()
  try{
    await initialized
    if(pending.signal.aborted)return
    turn.answer=await ask({question,previous,docs:activeDocs(),mode,signal:pending.signal,
      progress:msg=>{if(!pending.signal.aborted && $('loading'))$('loading').textContent=msg}})
    if(pending.signal.aborted)return
    controller=null
    write('gw-chats',chats)
    renderChat()
  }catch(error){
    if(pending.signal.aborted)return
    cancel();$('question').value=question;renderChat()
    toast('Couldn’t finish this answer. Please retry or select Source excerpts.')
  }
}
const initialized=localReady.then(ready=>{
  hasLocal=ready
  if(read('gw-mode',null)!=='extract')mode=ready?'local':mode==='browser'?'browser':'extract'
  renderTools()
})
renderChat()
collapse()
