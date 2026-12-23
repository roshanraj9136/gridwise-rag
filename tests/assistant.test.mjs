import {test} from 'node:test'
import assert from 'node:assert/strict'
import {ask} from '../docs/engine.js'
import {library} from '../docs/library.js'
import {readings,estimate} from '../docs/energy.js'
import {examples,questions,related} from '../docs/assistant.js'

const query=(question,docs=library,previous)=>ask({question,docs,mode:'extract',previous})
const upload={user:true,id:'upload',name:'Site notes',sections:[['Note','The pool uses 300 kWh per month.'],['Schedule','Cleaning is on Fridays.']]}

test('common greetings and informal questions produce guidance without loading a model',async()=>{
  for(const question of ['hello','what is this chatbot about?', 'whats this chat bout about','what can i ask?', 'tell me about yourself','how are you?']){
    const result=await ask({question,docs:library,mode:'browser'})
    assert.equal(result.kind,'help',question)
    assert.match(result.text,/Gridwise/)
    assert.ok(related(library,question,result).length)
  }
})
test('each suggested question works globally and within its document',async()=>{
  for(const doc of library)for(const question of examples[doc.id]){
    for(const docs of [library,[doc]]){
      const result=await query(question,docs)
      assert.ok(result.sources.length,question)
      assert.ok(result.sources.every(s=>docs.some(d=>d.id===s.doc)))
    }
  }
})
test('energy balance and savings are consistent in every sample month',()=>{
  for(const r of readings){
    assert.equal(r.grid+r.solar,r.usage)
    assert.equal(r.cost+r.saved,r.usage*r.rate)
  }
})
test('month comparison uses actual grid charges and cites the selected rows',async()=>{
  const answer=await query('Compare campus electricity bills for May and June')
  assert.equal(answer.kind,'meter')
  assert.deepEqual(answer.rows.map(r=>r.value),[164000,153600])
  assert.equal(answer.sources.length,2)
  assert.match(answer.text,/10,400 \(6.34%\)/)
  assert.match(answer.text,/excludes taxes/)
})
test('monthly aggregations handle range, average, highest and lowest',async()=>{
  assert.match((await query('Show the monthly solar trend')).text,/50%/)
  assert.equal((await query('Compare energy from March to June')).rows.length,4)
  assert.match((await query('What was the average monthly usage?')).text,/22,300/)
  assert.match((await query('Which month used the most electricity?')).text,/May/)
  assert.match((await query('Which month had the lowest bill?')).text,/February/)
  assert.match((await query('Total electricity use for all months')).text,/1,33,800/)
})
test('follow-up month inherits the metric',async()=>{
  const a=await query('What about May?',library,'How much did solar save in June?')
  assert.equal(a.metric,'saved')
  assert.match(a.text,/36,000/)
})
test('energy terms and advice go to relevant records',async()=>{
  assert.match((await query('What is HVAC?')).text,/heating, ventilation/)
  assert.match((await query('What is the difference between kW and kWh?')).text,/2 kW appliance/)
  assert.match((await query('How do I reduce my electricity bill?')).text,/start with cooling/)
  assert.match((await query('What is the meaning of kWh?')).text,/kilowatt-hour/)
})
test('no sample meter calculations for missing months or deselected readings',async()=>{
  assert.equal((await query('What was the September electricity bill?')).kind,'empty')
  assert.equal((await query('Compare May and June usage',[upload])).kind,'empty')
  assert.equal((await query('How much is my bill?')).calculator,true)
  assert.equal((await query('How much did my fridge consume?')).kind,'empty')
  assert.equal((await query('Who won the cricket World Cup?')).kind,'empty')
})
test('the savings calculator checks input and computes annualized costs',()=>{
  assert.deepEqual(estimate(400,7.5,10),{saved:40,monthly:300,annual:3600,remaining:2700})
  assert.equal(estimate(400,7.5,100).remaining,0)
  assert.equal(estimate(19200,8,0).monthly,0)
  for(const input of [[-1,1,1],[10,NaN,50],[50,0,101],[1,2,-1]])assert.equal(estimate(...input),null)
})
test('upload highlights and suggestions respect document selection',async()=>{
  const answer=await query('Summarize my latest upload',[...library,upload])
  assert.equal(answer.kind,'highlights')
  assert.equal(answer.sources.length,2)
  assert.ok(answer.sources.every(s=>s.doc==='upload'))
  assert.match(answer.text,/300 kWh/)
  assert.deepEqual(questions([upload]),['Summarize my latest upload'])
  assert.equal((await query('Summarize my latest upload')).kind,'help')
})
