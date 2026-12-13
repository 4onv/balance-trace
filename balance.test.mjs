import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=name=>readFileSync(new URL(name,import.meta.url),'utf8').trim().replaceAll('\r','');
const html=read('index.html');
const code=html.match(/<script id="engine">([\s\S]*?)<\/script>/)[1];
const {audit,csv,exact}=Function(code+'\nreturn {audit,csv,exact}')();
const sample=read('synthetic.csv');
const log=(data,mode='linear',limit='0')=>audit('time_s,inventory_kg,in_a,out_b\n'+data,mode,limit);

test('the interactive example exposes cancellation despite exact batch closure',()=>{
  assert.equal(html.match(/id="sample">([\s\S]*?)<\/script>/)[1],sample);
  const r=audit(sample,'linear','3');
  assert.equal(r.net,0n);
  assert.equal(r.flagged,2);
  assert.equal(exact(r.largest),'18');
  assert.equal(exact(r.absolute),'42');
  assert.equal(exact(r.offset),'21');
  assert.deepEqual(r.intervals.filter(i=>i.over).map(i=>exact(i.residual)),['18','-18']);
});
test('linear integration and preceding-interval averages differ for a ramp',()=>{
  const s='0,0,0,0\n5,5,2,0\n8,14,4,0';
  assert.equal(log(s).absolute,0n);
  assert.equal(log(s).largest,0n);
  const r=log(s,'average');
  assert.deepEqual(r.intervals.map(i=>exact(i.input)),['10','12']);
  assert.equal(exact(r.net),'8');
});
test('average mode ignores initial rates and counts discharge correctly',()=>{
  const r=log('10,100,45,37\n20,60,1,5','average');
  assert.equal(r.net,0n);
  assert.equal(exact(r.intervals[0].delta),'-40');
});
test('a one-point record or a missing flow cannot appear balanced',()=>{
  for(const data of ['0,0,0,0','0,0,0,0\n1,1,,0','0,0,0,0\n1,1,0','0,0,0,0\n0,0,1,1',
    '1,1,0,0\n0,0,1,1','0,0,0,0\n1,1,-1,0','0,0,1,1\n1,1,NaN,0'])assert.throws(()=>log(data));
});
test('boundary comparison uses exact decimal arithmetic, even at large inventory',()=>{
  const s='0,900000000000,0.1,0\n3,900000000000.2,0.1,0';
  assert.equal(log(s,'linear','0.1').flagged,0);
  assert.equal(log(s,'linear','0.099999').flagged,1);
  assert.equal(exact(log('0,0,0,0\n0.000001,0,0.000001,0').net),'0.0000000000005');
});
test('multiple inputs, tabs and UTF-8 BOM',()=>{
  const r=audit('\uFEFFtime_s\tinventory_kg\tin_water\tin_salt\n0\t3\t1\t2\n2\t9\t1\t2','linear','0');
  assert.equal(r.absolute,0n);
  assert.deepEqual(r.intervals[0].streams.map(exact),['2','4']);
});
test('reject unsupported inputs and repeated streams',()=>{
  for(const header of ['in_x,in_x','out_a,unmapped','in_a,=SUM(A1)','out_b,in_']){
    assert.throws(()=>audit('time_s,inventory_kg,'+header+'\n0,0,0,0\n1,0,0,0','linear','0'));
  }
  assert.throws(()=>audit(sample,'unknown','0'));
  for(const t of ['0.0000001','-1','','Infinity'])assert.throws(()=>audit(sample,'linear',t));
});
test('no activity is distinct from steady through-flow',()=>{
  assert.equal(log('0,10,0,0\n1,10,0,0').activity,false);
  assert.equal(log('0,10,2,2\n1,10,2,2').activity,true);
});
test('export preserves signs, interval boundaries, convention, stream totals and threshold',()=>{
  const r=log('0,10,0,0\n5,12,2,4','average','1');
  const lines=csv(r,'imported').trim().split('\r\n');
  assert.equal(lines[1],'imported,average,1,0,5,10,20,10,20,2,-12,-12,1');
  assert.equal(lines[0].split(',').length,lines[1].split(',').length);
});

test('synthetic counters subtract nonzero baselines across irregular intervals',()=>{
  const meters=read('synthetic-counters.csv');
  assert.equal(html.match(/id="counterSample">([\s\S]*?)<\/script>/)[1],meters);
  const r=audit(meters,'counter','3');
  assert.deepEqual(r.intervals.map(x=>x.streams.map(exact)),[['15','2','5'],['0','0','7'],['5','0','3']]);
  assert.deepEqual(r.intervals.map(x=>exact(x.residual)),['0','-5','5']);
  assert.equal(r.flagged,2);
  assert.equal(r.net,0n);
  assert.equal(exact(r.offset),'5');
  assert.match(csv(r,'synthetic'),/synthetic,counter,3,15,75,0,0,7,0,7,-2,-5,-5,1/);
});
test('counter increments retain microkilograms and equal tolerance does not flag',()=>{
  const r=log('0,10,999999999999.999998,1\n0.01,10,999999999999.999999,1','counter','0.000001');
  assert.equal(exact(r.net),'0.000001');
  assert.equal(r.flagged,0);
  assert.throws(()=>log('1,10,1,2\n1,11,2,2','counter'),/increase/);
});
test('decreases identify the resetting meter and physical row',()=>{
  assert.throws(()=>log('0,1,1,7\n1,1,2,8\n2,1,3,0','counter'),/Row 4, out_b decreased from 8 to 0 kg.*reset/);
  assert.throws(()=>log('0,1,1.1,7\n1,1,1,7','counter'),/Row 3, in_a decreased from 1.1 to 1 kg/);
  assert.doesNotThrow(()=>log('0,1,1.1,7\n1,1,1,7','linear'));
});
test('counter and rate measurements agree for constant flow',()=>{
  const meters=log('0,10,505,9\n5,15,515,14\n12,22,529,21','counter');
  assert.deepEqual(meters.intervals,log('0,10,2,1\n5,15,2,1\n12,22,2,1','linear').intervals);
});
