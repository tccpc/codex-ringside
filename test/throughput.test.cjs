'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {createReader, createMeter} = require('../src/throughput.cjs');
const { id, event: line, start, settings, batch, count, done, measure } = require('./throughput-fixtures.cjs');
test('separate tiers from turn_context and models within one turn',()=>{
  const first=start(1000)+settings(1000,'m','openai','default')+batch(3000,20)+done(3000);
  const next=first+start(5000)+settings(5000,'m','openai','fast')+batch(7000,100);
  assert.equal(measure(next).speed,'50.0');
  assert.equal(measure(next+batch(9000,200,'other')).speed,'100.0');
  assert.equal(measure(next+settings(7000,'m','openai','default')+batch(9000,40)).speed,'15.0');
  assert.equal(measure(next+settings(7000,'m','openai','priority')+batch(9000,40)).speed,'35.0');
  assert.equal(measure(next+settings(7000,'m','openai','ultrafast')+batch(9000,40)).speed,'20.0');
});
test('mixed counts retain earlier fallback and deduplicate usage snapshots',()=>{
  const record=batch(5000,60,'m',{response_id:'r'});
  const mixed=start(1000)+settings(1000)+count(3000,40,40)+record+record+count(5000,100,60)+count(6000,100,60);
  assert.equal(measure(mixed).n,100);
  assert.equal(measure(mixed+count(7000,130,30)).n,130);
});
test('weighted interval, ten batches, expiry and parallel tools',()=>{
  let text=start(1000);
  for(let i=1;i<=12;i++)text+=batch(1000+i*1000,i*10);
  assert.equal(measure(text).history,'75.0');
  assert.equal(measure(text).steps,10);
  assert.equal(measure(text+done(13000)+start(900000)).speed,null);
  assert.equal(measure(start(1000)+batch(11000,100)+batch(16000,200)).speed,'25.0');
  const tool=(s,type,call_id)=>line(s,{type,call_id},'response_item');
  const result=measure(start(1000)+batch(7000,100)+tool(7000,'function_call','a')+tool(8000,'custom_tool_call','b')+
    tool(9000,'function_call_output','a')+tool(11000,'custom_tool_call_output','b')+batch(16000,200)+done(16000,1000));
  assert.equal(result.tool,4);
  assert.equal(result.active,10000);
  assert.equal(result.avg,'30.0');
  assert.equal(result.live,false);
});
async function setup(t) {
  const home=await fs.mkdtemp(path.join(require('node:os').tmpdir(),'rs-meter-'));
  t.after(()=>fs.rm(home,{recursive:true,force:true}));
  const folder=path.join(home,'sessions/2026/01/01');
  await fs.mkdir(folder,{recursive:true});
  return {home,file:path.join(folder,'rollout-test-'+id+'.jsonl')};
}
const header=creator_account_id=>line(0,{id,creator_account_id},'session_meta');
test('active turn survives a large tool result and incremental appends',async t=>{
  const {home,file}=await setup(t);
  const read=createReader(home);
  await fs.writeFile(file,header('a')+start(1000)+line(2000,{type:'custom_tool_call',call_id:'x'},'response_item')+
    line(4000,{type:'custom_tool_call_output',call_id:'x',output:'x'.repeat(8*1024*1024)},'response_item')+batch(5000,100));
  assert.equal((await read(id,'a')).speed,'50.0');
  await fs.appendFile(file,batch(6000,20)+done(6000));
  assert.equal((await read(id,'a')).n,120);
  assert.equal(await read(id,'b'),null);
  assert.equal(await read(id,null),null);
  await fs.writeFile(file,header('b')+start(1000)+batch(3000,20));
  assert.equal(await read(id,'a'),null);
  assert.equal((await read(id,'b')).n,20);
});
test('discover a newly created rollout on the next poll',async t=>{
  const {home,file}=await setup(t);
  const read=createReader(home);
  assert.equal(await read(id),null);
  await fs.writeFile(file,header(null)+start(1000)+batch(3000,20));
  await new Promise(resolve=>setTimeout(resolve,1100));
  assert.equal((await read(id)).speed,'10.0');
});
test('account changes invalidate reads and disabling the meter stops polling',async t=>{
  const {home,file}=await setup(t);
  await fs.writeFile(file,header('a')+start(1000)+batch(3000,20)+line(4000,{type:'task_complete',last_agent_message:'private'}));
  const scripts=[];
  const sessions=new Map([[1,{evaluate:async script=>{
    scripts.push(script);
    return {result:{value:{id,group:JSON.stringify(['m','standard'])}}};
  }}]]);
  let enabled=false;
  const meter=createMeter(home,{sessions},()=>enabled);
  await meter.poll();
  assert.equal(scripts.length,0);
  enabled=true;
  meter.reset('a');
  await meter.poll();
  assert.match(scripts.at(-1),/"speed":"10.0"/);
  assert.doesNotMatch(scripts.at(-1),/private/);
  meter.reset('b');
  await meter.poll();
  assert.match(scripts.at(-1),/,null\]\)$/);
});

test('display preference is opt-in and ignores non-boolean values', () => {
  const { normalizeBackground } = require('../src/background.cjs');
  assert.equal(normalizeBackground({throughput: true}).throughput, true);
  for (const value of [undefined, false, 'true', 1]) {
    assert.equal(normalizeBackground({throughput: value}).throughput, undefined);
  }
});

const item = (type, ms, turn = '1000') => line(5000, {
  type: 'item_completed', turn_id: turn, item: { type, content: ['not retained'] },
  started_at_ms: 1001000 + ms, completed_at_ms: 1005000
});

test('first reply estimate is available before completion, then official TTFT wins exactly once', () => {
  const pending = start(1000) + item('AgentMessage', 3162) + item('AgentMessage', 3500) + batch(6000, 90);
  const live = measure(pending);
  assert.equal(live.firstMessage - live.startedAt, 3162);
  assert.equal(live.ttft, null);
  assert.equal(live.reasoningFirst, false);
  assert.equal(live.active, 5000);
  assert.equal(live.avg, '18.0');
  const final = measure(pending + done(7000, 3199));
  assert.equal(final.ttft, 3199);
  assert.equal(final.active, 1801);
  assert.equal(final.avg, '50.0');
  assert.equal(final.speed, '50.0');
  assert.equal(measure(pending + done(7000, 0)).ttft, 0);
});

test('never infer TTFT from reasoning, late tools, foreign turns or implausible clocks', () => {
  const thinking = start(1000) + item('Reasoning', 300) + item('AgentMessage', 2000);
  const result = measure(thinking);
  assert.equal(result.reasoningFirst, true);
  assert.equal(result.firstMessage - result.startedAt, 2000);
  assert.equal(measure(thinking + start(10000)).firstMessage, undefined);
  for (const prefix of [batch(2000, 20), line(2000, { type: 'function_call', call_id: 'a' }, 'response_item')]) {
    assert.equal(measure(start(1000) + prefix + item('AgentMessage', 3000)).firstMessage, undefined);
  }
  for (const bad of [item('AgentMessage', 1000, 'other'), item('AgentMessage', -1), item('AgentMessage', 6000)]) {
    assert.equal(measure(start(1000) + bad).firstMessage, undefined);
  }
  assert.equal(measure(start(1000) + line(2000, { type: 'turn_aborted' })).ttft, null);
});

test('old thread counts only requests started in the confirmed interval and rejects unmatched rates', async t => {
  const { home, file } = await setup(t);
  const now = Date.now();
  t.mock.method(Date, 'now', () => now);
  const event = (offset, payload, type='event_msg') =>
    JSON.stringify({ timestamp: new Date(now+offset), type, payload })+'\n';
  const request = (turn, offset, n) =>
    event(offset, { type:'task_started', turn_id:turn }) +
    event(offset, { model:'m', service_tier:'default'}, 'turn_context') +
    event(offset+2000, {usage:{output_tokens:n}},'token_usage_record') +
    event(offset+2000, {type:'task_complete',time_to_first_token_ms:0});
  await fs.writeFile(file, event(-10000, {id, creator_account_id:'old', model_provider:'openai'},'session_meta') +
    request('old',-9000,800)+request('crossing',-1000,200));
  const group = JSON.stringify(['m','standard']);
  let target = {id,group}, result;
  const session = {async evaluate(code) {
    if (code.includes('target()')) return { result:{ value:target } };
    if (code.includes('render(')) result=JSON.parse(code.slice(code.indexOf('...')+3,-1))[1];
  }};
  const meter=createMeter(home,{sessions:new Map([[1,session]])},()=>true,()=>now-3000);
  meter.reset('current');
  await meter.poll();
  assert.equal(result,null);
  Date.now.mock.mockImplementation(()=>now+6000);
  await fs.appendFile(file,request('fresh',2000,100));
  await meter.poll();
  assert.equal(result.speed,'50.0');
  assert.equal(result.inferred,undefined);
  assert.equal(result.steps,1);
  target = {id,group:JSON.stringify(['m','fast'])};
  await meter.poll();
  assert.equal(result,null);
  target = {id,group};
  await fs.appendFile(file,event(5500,{type:'task_started',turn_id:'pending'}));
  await meter.poll();
  assert.equal(result.n, 0);
  assert.equal(result.speed, '50.0');
  assert.equal(result.live, true);
  meter.reset('second');
  await meter.poll();
  assert.equal(result, null);
});
