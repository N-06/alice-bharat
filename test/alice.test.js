import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { examples, interpret, detect, assess, mask, parseTime } from '../public/engine.js';
import { riskCopy } from '../public/copy.js';

const today = new Date(2026,10,30,12);
test('cross-app example calculates the reminder and drafts to Project Group', () => {
  const result = interpret(examples[0][1],{},today);
  assert.equal(result.reply,'found');
  assert.equal(result.plan[0].time,'08:30');
  assert.equal(result.plan[0].date,'2026-12-01');
  assert.equal(result.plan[1].contact,'Project Group');
  assert.equal(result.plan[1].title,'I’ll be late.');
});
test('reminder clarification and adjustment preserve the original ID', () => {
  const first = interpret(examples[1][1],{},today);
  assert.equal(first.reply,'askTime');
  const second = interpret('At 10 AM',{pending:first.pending},today);
  assert.equal(second.plan[0].title,'call my professor');
  assert.equal(second.plan[0].time,'10:00');
  const lastReminder = {...second.plan[0],id:'reminder-1'};
  const update = interpret('Make that 30 minutes earlier',{lastReminder},today);
  assert.deepEqual(update.plan,[{...lastReminder,time:'09:30',replace:true}]);
});
test('alarm supports recurrence and valid clock conversion', () => {
  assert.equal(interpret('Set an alarm at 7 AM every weekday',{},today).plan[0].repeat,'weekdays');
  assert.equal(parseTime('at 12 PM'),'12:00');
  assert.equal(parseTime('at 12 AM'),'00:00');
  assert.equal(parseTime('at 25:61'),null);
});
test('all three demo messages and an APK are flagged without fetching links', () => {
  for (const [,message] of examples.slice(2)) {
    const result = interpret(message);
    assert.equal(result.risk.level,'high');
    assert.ok(result.risk.evidence.length >= 2);
  }
  assert.equal(assess('install invoice.apk').level,'high');
  assert.equal(assess('Meeting moved to Tuesday').level,'unknown');
  assert.equal(interpret('Is this a scam?').awaitingRisk,true);
  assert.equal(interpret('Meeting moved to Tuesday',{awaitingRisk:true}).risk.level,'unknown');
});
test('recognizes representative code-mixed commands and Indic scripts', () => {
  const samples = [
    ['hi-IN','कल १० बजे याद दिलाओ call Amma','10:00'],
    ['te-IN','రేపు 10 AM గుర్తు చేయి call Amma','10:00'],
    ['ta-IN','நாளை 10 AM நினைவூட்டு call Amma','10:00'],
    ['kn-IN','ನಾಳೆ 10 AM ನೆನಪಿಸು call Amma','10:00'],
    ['bn-IN','আগামীকাল ১০ AM মনে করিয়ে call Amma','10:00']
  ];
  for (const [locale,command,time] of samples) {
    assert.equal(detect(command),locale);
    assert.equal(interpret(command,{},today).plan[0].time,time);
    assert.notEqual(riskCopy(assess('UPI PIN'),locale).title,'High risk');
  }
});
test('masks mock numbers and links in transcript display', () => {
  assert.equal(mask('OTP 123456 http://parcel.example'),'OTP [number hidden] [link hidden]');
});
test('key-free HTTP handler serves the actual screen, assets and usable defaults', async () => {
  const oldKey = process.env.SARVAM_API_KEY;
  delete process.env.SARVAM_API_KEY;
  try {
    const {handleRequest} = await import('../server.js');
    async function request(url, method = 'GET') {
      const req = Object.assign(Readable.from([]),{url,method,headers:{}});
      const response = {headers:{},setHeader(k,v){this.headers[k]=v;},writeHead(status){this.status=status;},end(data){this.body=data?.toString();}};
      await handleRequest(req,response);
      return response;
    }
    const home = await request('/');
    assert.equal(home.status,200);
    assert.match(home.body,/Hi, I’m Alice/);
    for (const asset of ['style.css','app.js','copy.js','engine.js','voice.js']) {
      assert.equal((await request('/' + asset)).status,200);
    }
    assert.equal(JSON.parse((await request('/api/config')).body).sarvam,false);
    assert.equal((await request('/api/stt','POST')).status,503);
    assert.equal((await request('/.env')).status,404);
  } finally {
    if (oldKey !== undefined) process.env.SARVAM_API_KEY = oldKey;
  }
});
