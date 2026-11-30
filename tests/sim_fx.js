const {JSDOM}=require('jsdom'); const fs=require('fs');
let html=fs.readFileSync(process.env.PINPOINT_HTML||'../pinpoint.html','utf8');
const d3src=fs.readFileSync('node_modules/d3/dist/d3.min.js','utf8'), tjsrc=fs.readFileSync('node_modules/topojson-client/dist/topojson-client.min.js','utf8');
html=html.replace(/<script src="[^"]*d3[^"]*"><\/script>/,()=>'<script>'+d3src.replace(/<\/script>/g,'<\\/script>')+'</script>')
         .replace(/<script src="[^"]*topojson[^"]*"><\/script>/,()=>'<script>'+tjsrc.replace(/<\/script>/g,'<\\/script>')+'</script>');
const errors=[], tones=[], buzz=[];
// sound and vibration (2026-11-30): a fake AudioContext and navigator.vibrate record what the game plays
const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'https://example.com/',beforeParse(w){
  w.matchMedia=()=>({matches:false,addListener(){},removeListener(){}}); w.addEventListener('error',e=>errors.push(e.message));
  w.localStorage.setItem('pinpoint:seen','1');
  const param=()=>({setValueAtTime(){},exponentialRampToValueAtTime(){}});
  w.AudioContext=function(){ this.currentTime=0; this.state='running'; this.destination={};
    this.createOscillator=()=>({type:'',frequency:{setValueAtTime(f){ tones.push(f); }},connect(){},start(){},stop(){}});
    this.createGain=()=>({gain:param(),connect(){}}); };
  w.navigator.vibrate=p=>{ buzz.push(p); return true; };
}});
const w=dom.window,doc=w.document,$=id=>doc.getElementById(id);
const click=el=>el.dispatchEvent(new w.MouseEvent('click',{bubbles:true}));
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
// the path of the current answer, when the map name equals the shown name (true for most Easy countries)
const answerPath=()=>[...doc.querySelectorAll('#map path.country:not(.bg)')].find(p=>p.__data__.properties.name===$('qname').textContent);
(async()=>{
  await sleep(200);
  click($('tabMap')); click(doc.querySelector('.seg[data-key="mode"] button[data-v="modern"]')); click(doc.querySelector('#ticks button[data-i="0"]'));
  click($('start')); await sleep(30);
  // move to a question whose answer can be found by its name
  for(let k=0;k<9 && !answerPath();k++){ click($('act')); await sleep(5); click($('act')); await sleep(20); }
  // a wrong tap: any country that is not the answer
  const q=$('qname').textContent;
  const wrongP=[...doc.querySelectorAll('#map path.country:not(.bg)')].find(p=>p.__data__.properties.name!==q && !p.__data__.properties.micro);
  tones.length=0; buzz.length=0; click(wrongP); await sleep(5);
  console.log('wrong tap: tones', JSON.stringify(tones), 'vibrate', JSON.stringify(buzz));
  if(tones[0]!==170 || JSON.stringify(buzz[0])!=='[28,50,28]') errors.push('miss feedback');
  // a right tap on the second try: chime (one note, since it is not first try) + short buzz; then time to the next question
  tones.length=0; buzz.length=0;
  const s0=+$('score').textContent; click(answerPath()); await sleep(5); const ok=+$('score').textContent>s0; const t0=Date.now();
  console.log('right tap:', ok, 'tones', JSON.stringify(tones), 'vibrate', JSON.stringify(buzz));
  if(!ok || tones[0]!==659 || buzz[0]!==18) errors.push('good feedback');
  while($('qname').textContent===q && Date.now()-t0<4000) await sleep(20);
  const wait=Date.now()-t0; console.log('Easy: next question after', wait, 'ms');
  if(wait>1400) errors.push('Easy still slow: '+wait+' ms');
  // switches off: silence
  click($('settingsBtn2')); await sleep(5);
  console.log('settings: sound', $('optSound').checked, '| vibrate', $('optVibrate').checked, '| vibration row shown', !$('optVibrateRow').hidden);
  $('optSound').checked=false; $('optSound').dispatchEvent(new w.Event('change',{bubbles:true}));
  $('optVibrate').checked=false; $('optVibrate').dispatchEvent(new w.Event('change',{bubbles:true}));
  click($('stDone')); await sleep(5);
  tones.length=0; buzz.length=0;
  const q2=$('qname').textContent, wp=[...doc.querySelectorAll('#map path.country:not(.bg)')].find(p=>p.__data__.properties.name!==q2 && !p.__data__.properties.micro);
  click(wp); await sleep(5);
  console.log('off: tones', tones.length, 'vibrate', buzz.length, '| saved', w.localStorage.getItem('pinpoint:cfg'));
  if(tones.length || buzz.length) errors.push('switches off did not silence');
  if(!/"sound":false/.test(w.localStorage.getItem('pinpoint:cfg')||'')) errors.push('sound setting not saved');
  console.log('errors',errors); process.exit(0);
})();
