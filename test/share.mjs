import {test} from 'node:test'
import assert from 'node:assert/strict'
import sample from './sample.json' with {type:'json'}

const base = 'http://127.0.0.1:8787'
const send = data => fetch(base + '/api/letters', {
  method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(data)
})
test('reopening a locked letter by URL', async () => {
  const saved = await send(sample)
  assert.equal(saved.status,201)
  const {path} = await saved.json()
  console.log(base + path)
  assert.match(path,/^\/dear-eva\/[0-9a-f]{32}$/)
  assert.notEqual((await (await send(sample)).json()).path,path)
  const url = base + '/api' + path
  assert.deepEqual(await (await fetch(url)).json(),sample)
  for (const method of ['POST','PATCH','PUT','DELETE']) {
    assert.equal((await fetch(url,{method,body:'{}'})).status,405)
  }
  assert.deepEqual(await (await fetch(url)).json(),sample)
  assert.equal((await fetch(base+path,{headers:{Accept:'text/html'}})).status,200)
  assert.equal((await fetch(url+'0')).status,404)
  assert.equal((await fetch(base+'/api/dear-test/'+'0'.repeat(32))).status,404)
})
test('reject invalid input', async () => {
  for (const change of [{dear:' '},{version:2},{strokes:[]},{strokes:[[[0,0,0],[1,2,3],[1,3,2]]]}]) {
    assert.equal((await send({...sample,...change})).status,400)
  }
  assert.equal((await send('a'.repeat(1000001))).status,413)
})
test('long letter', async () => {
  const letter = {...sample,strokes:[Array.from({length:30000},(_,i)=>[i%720,i%1440,i*10])]}
  const {path} = await (await send(letter)).json()
  assert.deepEqual(await (await fetch(base+'/api'+path)).json(),letter)
})
