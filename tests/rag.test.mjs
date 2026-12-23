import {test} from 'node:test'
import assert from 'node:assert/strict'
import {library} from '../docs/library.js'
import {rank,indexDocs,chunkText,supported,prompt,expand} from '../docs/rag.js'
const index=indexDocs(library)
for(const [query,expected] of [
  ['What caused the overnight power spike?', 'log-0'],
  ['How much did solar save in June?', 'solar-0'],
  ['What is the HVAC schedule?', 'hvac-0'],
  ['When does a demand alert trigger?', 'hvac-3'],
  ['When were the panels cleaned?', 'solar-3'],
  ['What is the peak demand?', 'energy-3'],
  ['What is solar capacity?', 'solar-2'],
  [expand('How was it fixed?', 'What caused the overnight power spike?'),'log-1']
]){
  test('retrieval — '+query,()=>assert.equal(rank(index,query)[0]?.id,expected))
}
test('abstain for unknown and empty input',()=>{
  for(const q of ['Who won the cricket world cup?', 'How tall is Mount Everest?', '   ', 'the?']) assert.deepEqual(rank(index,q),[])
})
test('overlap preserves words at boundaries',()=>{
  const words=Array.from({length:192},(_,i)=>'t'+i)
  const chunks=chunkText(words.join(' ')+'\n\nnew paragraph')
  assert.equal(chunks.length,4)
  assert.equal(chunks[1][1].split(' ')[0],'t75')
  assert.ok(chunks[2][1].endsWith('t191'))
  assert.equal(chunks[3][1],'new paragraph')
})
test('numeric hallucinations and off-topic answers fail the simple check',()=>{
  const hits=rank(index,'solar savings')
  assert.ok(supported('Solar saved ₹38,400 in June.',hits))
  assert.ok(!supported('Solar saved ₹100,000 in June.',hits))
  assert.ok(!supported('Blueberries taste great',hits))
})
test('prompt contains only selected evidence',()=>{
  const hits=rank(indexDocs([library[2]]),'solar savings')
  const req=prompt('How much?',hits)
  assert.match(req.user,/38,400/)
  assert.doesNotMatch(req.user,/chiller/)
})
test('hybrid scores reflect the supplied embeddings',()=>{
  const docs=index.slice(0,2)
  const best=rank(docs,'nighttime operation',[[1,0],[1,0],[0,1]])[0]
  assert.equal(best.cosine,1)
  assert.equal(best.score,0.48*best.lexical+0.52)
})
test('new documents are indexed without changing the model',()=>{
  const custom={id:'note',name:'Water audit',sections:chunkText('The fountain pump consumes 230 watts.')}
  assert.equal(rank(indexDocs([...library,custom]),'fountain pump')[0].doc,'note')
})