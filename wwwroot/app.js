const $ = (id) => document.getElementById(id);
const home = $('home'), practice = $('practice'), rationalLearning = $('rational-learning'), primeLearning = $('prime-learning'), reverseLearning = $('reverse-learning'), overview = $('overview');
const apiBase = location.pathname.toLowerCase().startsWith('/calculus') ? '/Calculus' : '';
let player = localStorage.getItem('calculus-player') || '';
let duration = 120, remaining = 120, limit = 10, multiplicationMode = '10', correct = 0, incorrect = 0, a = 1, b = 1, timerId = null, active = false, savedResult = null;
$('player-name').value = player;

function formatTime(seconds) { return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`; }
function formatPerMinute(record) {
  if (!record.seconds) return '–';
  const minutes = record.seconds / 60;
  const correctRate = (record.correct / minutes).toLocaleString('de-DE', { maximumFractionDigits: 1 });
  const incorrectRate = (record.incorrect / minutes).toLocaleString('de-DE', { maximumFractionDigits: 1 });
  return `${correctRate} richtig / ${incorrectRate} falsch pro Minute`;
}
function activityTone(name) { const normalized=(name||'').trim().toLocaleLowerCase('de-DE');return normalized==='lena'?'activity-lena':normalized==='lukas'?'activity-lukas':''; }
function activityDayKey(value) { const date=new Date(value);return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`; }
function formatActivityDay(value) { const date=new Date(value),weekday=date.toLocaleDateString('de-DE',{weekday:'long'}),day=String(date.getDate()).padStart(2,'0'),month=String(date.getMonth()+1).padStart(2,'0'),year=String(date.getFullYear()).slice(-2);return `${weekday} ${day}.${month}.${year}`; }
function formatActivityAction(action) { if(action.startsWith('Einmaleins'))return '1 x 1';if(action==='Primfaktorzerlegung')return 'PFZ';if(action==='Rationale Zahlen multiplizieren und dividieren')return 'Rationale Zahlen × / ÷';return action; }
function formatMultiplicationMode(mode, selectedLimit) {
  if(mode==='squares')return 'Quadratzahlen bis 20';
  if(mode==='mixed')return 'Faktor bis 10 und 20';
  return selectedLimit===10?'Kleines Einmaleins':'Großes Einmaleins';
}
function groupActivitiesByDay(records) {
  const groups=new Map();
  for(const record of records){const key=activityDayKey(record.at);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(record);}
  return [...groups.entries()].sort(([a],[b])=>b.localeCompare(a)).map(([,items])=>items.sort((a,b)=>new Date(a.at)-new Date(b.at)));
}
function showPractice() { home.classList.add('hidden'); rationalLearning.classList.add('hidden'); primeLearning.classList.add('hidden'); reverseLearning.classList.add('hidden'); practice.classList.remove('hidden'); $('leaderboard-panel').classList.add('hidden'); $('hello-name').textContent = player || 'Profi'; loadHistory(); window.scrollTo({top:0,behavior:'smooth'}); }
function showRationalLearning() { home.classList.add('hidden'); practice.classList.add('hidden'); primeLearning.classList.add('hidden'); reverseLearning.classList.add('hidden'); overview.classList.add('hidden'); rationalLearning.classList.remove('hidden'); window.scrollTo({top:0,behavior:'smooth'}); }
function showPrimeLearning() { home.classList.add('hidden'); practice.classList.add('hidden'); rationalLearning.classList.add('hidden'); reverseLearning.classList.add('hidden'); primeLearning.classList.remove('hidden'); window.scrollTo({top:0,behavior:'smooth'}); }
function showReverseLearning() { home.classList.add('hidden'); practice.classList.add('hidden'); rationalLearning.classList.add('hidden'); primeLearning.classList.add('hidden'); overview.classList.add('hidden'); reverseLearning.classList.remove('hidden'); window.scrollTo({top:0,behavior:'smooth'}); }
function showOverview() { stopClock(); cancelRationalSession(); home.classList.add('hidden'); practice.classList.add('hidden'); rationalLearning.classList.add('hidden'); primeLearning.classList.add('hidden'); reverseLearning.classList.add('hidden'); overview.classList.remove('hidden'); loadOverview(); window.scrollTo({top:0,behavior:'smooth'}); }
function showHome() { stopClock(); cancelReverseSession(); cancelRationalSession(); practice.classList.add('hidden'); rationalLearning.classList.add('hidden'); primeLearning.classList.add('hidden'); reverseLearning.classList.add('hidden'); overview.classList.add('hidden'); home.classList.remove('hidden'); $('settings').classList.remove('hidden'); $('game').classList.add('hidden'); $('results').classList.add('hidden'); $('leaderboard-panel').classList.add('hidden'); window.scrollTo({top:0,behavior:'smooth'}); }
async function api(url, options={}) { const response = await fetch(`${apiBase}${url}`,{headers:{'Content-Type':'application/json'},...options}); if(!response.ok) throw new Error('Speichern gerade nicht möglich.'); return response.json(); }
async function loadHistory() { try { const data = await api(`/api/history/${encodeURIComponent(player)}`); renderHistory((data.history || []).slice(0,20)); showBest(data.best); } catch { renderHistory([]); } }
function showBest(best) { if(!best) { $('best-score').textContent='–'; $('best-date').textContent='Noch kein Rekord'; return; } $('best-score').textContent=`${best.correct} ✓`; $('best-date').textContent=new Date(best.at).toLocaleDateString('de-DE',{day:'numeric',month:'short',year:'numeric'}); }
function renderHistory(records) {
  const list=$('history-list');
  list.replaceChildren();
  if(!records.length){const empty=document.createElement('p');empty.className='empty-history';empty.textContent='Deine Runden erscheinen hier. Leg gleich los! 🌟';list.append(empty);return;}
  for(const day of groupActivitiesByDay(records)){
    const group=document.createElement('section');group.className='activity-day';
    const heading=document.createElement('h3');heading.className='activity-day-heading';heading.textContent=formatActivityDay(day[0].at);group.append(heading);
    day.forEach((record,index)=>{
      const row=document.createElement('div');row.className=`history-row activity-entry ${activityTone(record.name||player)}`.trim();
      const number=document.createElement('span');number.className='activity-entry-number';number.textContent=`${index+1}.`;
      const time=document.createElement('time');time.textContent=new Date(record.at).toLocaleTimeString('de-DE',{hour:'2-digit',minute:'2-digit'});
      const score=document.createElement('span');score.className='history-score';score.textContent=`✓ ${record.correct} richtig`;
      const wrong=document.createElement('span');wrong.className='history-wrong';wrong.textContent=`✕ ${record.incorrect}`;
      const rates=document.createElement('small');rates.className='history-rates';rates.textContent=`${formatMultiplicationMode(record.mode,record.limit)} · ${formatPerMinute(record)}`;
      row.append(number,time,score,wrong,rates);group.append(row);
    });
    list.append(group);
  }
}
$('name-form').addEventListener('submit', async (event)=>{ event.preventDefault(); const entered=$('player-name').value.trim(); if(!entered)return; try { const data=await api('/api/user',{method:'POST',body:JSON.stringify({name:entered})}); player=data.name; } catch { player=entered.slice(0,32); } localStorage.setItem('calculus-player',player); $('task-pick').scrollIntoView({behavior:'smooth',block:'center'}); });
$('multiplication-card').addEventListener('click',()=>{ if(!player){$('player-name').focus();$('player-name').scrollIntoView({behavior:'smooth',block:'center'});return;} showPractice(); });
$('rational-card').addEventListener('click',()=>{ if(!player){$('player-name').focus();$('player-name').scrollIntoView({behavior:'smooth',block:'center'});return;} showRationalLearning(); });
$('rational-back-home').addEventListener('click',showHome);
$('reverse-card').addEventListener('click',()=>{ if(!player){$('player-name').focus();$('player-name').scrollIntoView({behavior:'smooth',block:'center'});return;} showReverseLearning(); });
$('reverse-back-home').addEventListener('click',showHome);
$('prime-card').addEventListener('click',()=>{ if(!player){$('player-name').focus();$('player-name').scrollIntoView({behavior:'smooth',block:'center'});return;} showPrimeLearning(); });
$('prime-back-home').addEventListener('click',showHome);
$('overview-link').addEventListener('click',(event)=>{event.preventDefault();showOverview();});
$('overview-back-home').addEventListener('click',showHome);
$('back-home').addEventListener('click',showHome); $('result-home').addEventListener('click',showHome); $('again-button').addEventListener('click',startGame);
function nextQuestion(){
  const smallFactors=[2,3,4,5,6,7,8,9],mixedSmallFactors=[...smallFactors,10],highFactors=[11,12,13,14,15,16,17,18,19,20],largeFactors=[...smallFactors,...highFactors];
  if(multiplicationMode==='squares'){a=largeFactors[Math.floor(Math.random()*largeFactors.length)];b=a;}
  else if(multiplicationMode==='mixed'){a=mixedSmallFactors[Math.floor(Math.random()*mixedSmallFactors.length)];b=highFactors[Math.floor(Math.random()*highFactors.length)];if(Math.random()<0.5)[a,b]=[b,a];}
  else{const allowedFactors=limit===10?smallFactors:largeFactors;a=allowedFactors[Math.floor(Math.random()*allowedFactors.length)];b=allowedFactors[Math.floor(Math.random()*allowedFactors.length)];}
  $('factor-a').textContent=a;$('factor-b').textContent=b;$('answer').value='';$('question-number').textContent=correct+incorrect+1;$('answer').focus();
}
function stopClock(){ if(timerId){clearInterval(timerId);timerId=null;} active=false; }
function updateClock(){ $('timer').textContent=formatTime(remaining); $('timer').classList.toggle('urgent',remaining<=15); $('progress-fill').style.width=`${Math.max(0,remaining/duration*100)}%`; }
function startGame(){ if(!player){showHome();return;} stopClock(); const minutes=Number($('duration').value);if(!Number.isInteger(minutes)||minutes<1||minutes>30){$('duration').focus();return;}duration=minutes*60;remaining=duration;multiplicationMode=document.querySelector('input[name="limit"]:checked').value;limit=multiplicationMode==='10'?10:20;correct=0;incorrect=0;active=true;savedResult=null;$('correct-count').textContent=0;$('incorrect-count').textContent=0;$('timer').classList.remove('urgent');$('settings').classList.add('hidden');$('results').classList.add('hidden');$('leaderboard-panel').classList.add('hidden');$('game').classList.remove('hidden');updateClock();nextQuestion();timerId=setInterval(()=>{remaining--;updateClock();if(remaining<=0)finishGame();},1000); }
$('start-button').addEventListener('click',startGame);
$('answer-form').addEventListener('submit',(event)=>{event.preventDefault();if(!active)return;const value=$('answer').value.trim();if(value==='')return;if(Number(value)===a*b){correct++;$('game-hint').textContent=['Yes! Genau richtig! ✨','Stark gerechnet! 🌟','Weiter so, du bist schnell! ⚡'][Math.floor(Math.random()*3)];$('game-hint').style.color='#49a27c';}else{incorrect++;$('game-hint').textContent=`Knapp daneben – ${a} × ${b} = ${a*b}. Gleich die nächste!`; $('game-hint').style.color='#ce8677';} $('correct-count').textContent=correct;$('incorrect-count').textContent=incorrect;nextQuestion();});
async function finishGame(){if(!active)return;stopClock();$('game').classList.add('hidden');$('results').classList.remove('hidden');$('result-correct').textContent=correct;$('result-incorrect').textContent=incorrect;$('result-title').textContent=correct>=20?'Du bist ein Mathe-Superstar!':correct>=10?'Richtig stark gemacht!':'Gut trainiert!';$('best-score').textContent='…';$('best-date').textContent='';try{savedResult=await api('/api/result',{method:'POST',body:JSON.stringify({name:player,limit,mode:multiplicationMode,seconds:duration,correct,incorrect})});showBest(savedResult.best);renderHistory(savedResult.history||[]);}catch{$('best-score').textContent='–';$('best-date').textContent='Ergebnis konnte nicht gespeichert werden';} await loadLeaderboard(); }
$('leaderboard-panel').classList.add('hidden');
async function loadLeaderboard(){const panel=$('leaderboard-panel'),list=$('leaderboard-list');panel.classList.remove('hidden');list.innerHTML='<p class="empty-history">Lade Spielergebnisse …</p>';try{const users=await api('/api/leaderboard');list.replaceChildren();if(!users.length){list.innerHTML='<p class="empty-history">Noch keine gespeicherten Runden.</p>';return;}for(const user of users){const row=document.createElement('div');row.className=`leaderboard-row ${activityTone(user.name)}`.trim();const playerCell=document.createElement('div');playerCell.className='leaderboard-player';const nameButton=document.createElement('button');nameButton.className='leaderboard-name';nameButton.textContent=user.name;nameButton.title=`Gesamte Historie von ${user.name} ansehen`;nameButton.addEventListener('click',()=>openPlayerHistory(user.name));const attempts=document.createElement('span');attempts.className='attempt-count';attempts.textContent=`${user.attempts} ${user.attempts===1?'Versuch':'Versuche'}`;playerCell.append(nameButton,attempts);const bestCell=document.createElement('div');bestCell.className='leaderboard-best';const score=document.createElement('b');score.textContent=`✅ ${user.best.correct} richtig　❌ ${user.best.incorrect} falsch`;const detail=document.createElement('small');detail.textContent=`${formatMultiplicationMode(user.best.mode,user.best.limit)} · ${formatTime(user.best.seconds)} · ${new Date(user.best.at).toLocaleString('de-DE',{dateStyle:'medium',timeStyle:'short'})}`;const rates=document.createElement('small');rates.className='leaderboard-rates';rates.textContent=formatPerMinute(user.best);bestCell.append(score,detail,rates);row.append(playerCell,bestCell);list.append(row);}}catch{list.innerHTML='<p class="empty-history">Der Spielervergleich konnte gerade nicht geladen werden.</p>';}}
async function loadOverview(){
  const list=$('activity-list');list.replaceChildren();
  const loading=document.createElement('tr'),loadingCell=document.createElement('td');loadingCell.colSpan=5;loadingCell.className='activity-message';loadingCell.textContent='Lade Aktivitäten …';loading.append(loadingCell);list.append(loading);
  try{
    const activities=await api('/api/overview');list.replaceChildren();
    if(!activities.length){const row=document.createElement('tr'),cell=document.createElement('td');cell.colSpan=5;cell.className='activity-message';cell.textContent='Noch keine Aktivitäten gespeichert.';row.append(cell);list.append(row);return;}
    for(const day of groupActivitiesByDay(activities)){
      const heading=document.createElement('tr');heading.className='activity-day-row';
      const headingCell=document.createElement('th');headingCell.colSpan=5;headingCell.scope='rowgroup';headingCell.textContent=formatActivityDay(day[0].at);heading.append(headingCell);list.append(heading);
      const sortedDay=[...day].sort((a,b)=>a.name.localeCompare(b.name,'de',{sensitivity:'base'})||new Date(a.at)-new Date(b.at));
      sortedDay.forEach((activity,index)=>{
        const row=document.createElement('tr');row.className=activityTone(activity.name);
        const date=document.createElement('td');date.textContent=`${index+1}. ${new Date(activity.at).toLocaleTimeString('de-DE',{hour:'2-digit',minute:'2-digit'})}`;
        const name=document.createElement('td');name.textContent=activity.name;
        const action=document.createElement('td');action.textContent=formatActivityAction(activity.action);
        const details=document.createElement('td');details.textContent=activity.details;
        const rate=document.createElement('td');rate.textContent=activity.correctPerMinute===null||activity.correctPerMinute===undefined?'–':`${activity.correctPerMinute.toLocaleString('de-DE',{maximumFractionDigits:1})} richtig / ${activity.incorrectPerMinute.toLocaleString('de-DE',{maximumFractionDigits:1})} falsch`;
        row.append(date,name,action,details,rate);list.append(row);
      });
    }
  }catch{list.replaceChildren();const row=document.createElement('tr'),cell=document.createElement('td');cell.colSpan=5;cell.className='activity-message';cell.textContent='Die Gesamtübersicht konnte gerade nicht geladen werden.';row.append(cell);list.append(row);}
}
async function openPlayerHistory(name){
  const dialog=$('user-history-dialog'),list=$('dialog-history-list');$('dialog-player-name').textContent=name;list.innerHTML='<p class="empty-history">Lade Historie …</p>';dialog.showModal();
  try{
    const data=await api(`/api/history/${encodeURIComponent(name)}`);list.replaceChildren();
    if(!data.history.length){list.innerHTML='<p class="empty-history">Für diesen Spieler gibt es noch keine Runden.</p>';return;}
    for(const day of groupActivitiesByDay(data.history)){
      const group=document.createElement('section');group.className='activity-day';
      const heading=document.createElement('h3');heading.className='activity-day-heading';heading.textContent=formatActivityDay(day[0].at);group.append(heading);
      day.forEach((run,index)=>{
        const row=document.createElement('div');row.className=`dialog-history-row activity-entry ${activityTone(name)}`.trim();
        const number=document.createElement('span');number.className='activity-entry-number';number.textContent=`${index+1}.`;
        const date=document.createElement('time');date.textContent=new Date(run.at).toLocaleTimeString('de-DE',{hour:'2-digit',minute:'2-digit'});
        const mode=document.createElement('span');mode.textContent=`${formatMultiplicationMode(run.mode,run.limit)} · ${formatTime(run.seconds)}`;
        const result=document.createElement('b');result.textContent=`✅ ${run.correct}　❌ ${run.incorrect}`;
        row.append(number,date,mode,result);group.append(row);
      });
      list.append(group);
    }
  }catch{list.innerHTML='<p class="empty-history">Die Historie konnte gerade nicht geladen werden.</p>';}
}
$('close-history-dialog').addEventListener('click',()=>$('user-history-dialog').close());
$('clear-history').addEventListener('click',async()=>{if(!player)return;try{await api(`/api/history/${encodeURIComponent(player)}`,{method:'DELETE'});renderHistory([]);showBest(null);if(!$('leaderboard-panel').classList.contains('hidden'))await loadLeaderboard();}catch{alert('Die History konnte gerade nicht gelöscht werden.');}});
let installPrompt=null;const installButton=$('install-app');window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();installPrompt=event;installButton.classList.remove('hidden');});installButton.addEventListener('click',async()=>{if(!installPrompt)return;installPrompt.prompt();await installPrompt.userChoice;installPrompt=null;installButton.classList.add('hidden');});window.addEventListener('appinstalled',()=>installButton.classList.add('hidden'));
if('serviceWorker' in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('sw.js?v=__APP_VERSION__').catch(()=>{}));

let primeTarget=0,primeCurrent=0,primeFactors=[],primeActive=false,primeSessionActive=false,primeDuration=120,primeRemaining=120,primeMaximum=5000,primeAvailableTargets=[],primeTimerId=null,primeCorrect=0,primeIncorrect=0,primeSessionSaving=false,pendingPrimeLogs=Promise.resolve();
function isPrimeNumber(value){if(value<2)return false;for(let divisor=2;divisor*divisor<=value;divisor++)if(value%divisor===0)return false;return true;}
const primeComposites=Array.from({length:14997},(_,index)=>index+4).filter(value=>!isPrimeNumber(value));
function smallestPrimeFactor(value){for(let candidate=2;candidate<=value;candidate++)if(isPrimeNumber(candidate)&&value%candidate===0)return candidate;return value;}
function formatPrimeClock(seconds){return `${Math.floor(seconds/60)}:${String(seconds%60).padStart(2,'0')}`;}
function updatePrimeClock(){$('prime-timer').textContent=formatPrimeClock(primeRemaining);$('prime-timer').classList.toggle('urgent',primeRemaining<=15);}
function createPrimeChoices(){const choices=$('prime-choice-list');for(let number=2;number<=127;number++)if(isPrimeNumber(number)){const button=document.createElement('button');button.type='button';button.dataset.prime=number;button.textContent=number;button.addEventListener('click',()=>choosePrimeFactor(number));choices.append(button);}}
function updatePrimeScore(){$('prime-correct-count').textContent=primeCorrect;$('prime-incorrect-count').textContent=primeIncorrect;}
let primeSessionResults=[];
function renderPrimeResults(){
  const list=$('prime-result-list');list.replaceChildren();
  if(!primeSessionResults.length){const empty=document.createElement('p');empty.className='prime-result-empty';empty.textContent='Gelöste Zahlen erscheinen hier.';list.append(empty);return;}
  for(const day of groupActivitiesByDay(primeSessionResults)){
    const group=document.createElement('section');group.className='activity-day';
    const heading=document.createElement('h3');heading.className='activity-day-heading';heading.textContent=formatActivityDay(day[0].at);group.append(heading);
    day.forEach((result,index)=>{
      const row=document.createElement('div');row.className=`prime-result-row activity-entry ${activityTone(player)}`.trim();
      const number=document.createElement('span');number.className='activity-entry-number';number.textContent=`${index+1}.`;
      const equation=document.createElement('span');equation.textContent=`${result.number} = ${result.factors.join(' × ')}`;
      const range=document.createElement('small');range.textContent=`Zahlen bis ${result.maximum.toLocaleString('de-DE')} · ${new Date(result.at).toLocaleTimeString('de-DE',{hour:'2-digit',minute:'2-digit'})}`;
      row.append(number,equation,range);group.append(row);
    });
    list.append(group);
  }
}
function addPrimeResult(number,factors){primeSessionResults.push({number,factors,maximum:primeMaximum,at:new Date()});renderPrimeResults();}
function startPrimeQuestion(){primeTarget=primeAvailableTargets[Math.floor(Math.random()*primeAvailableTargets.length)];primeCurrent=primeTarget;primeFactors=[];primeActive=true;$('prime-number').textContent=primeCurrent;$('prime-progress').textContent='Finde den kleinsten Primfaktor';$('prime-prompt').textContent=`Welche kleinste Primzahl teilt ${primeCurrent} ohne Rest?`;$('prime-feedback').textContent=`Wähle den kleinsten Primfaktor. Zahlen gehen bis ${primeMaximum.toLocaleString('de-DE')}.`;$('prime-feedback').className='prime-feedback';$('prime-factor-line').innerHTML='<span class="factor-placeholder">Deine Primfaktoren erscheinen hier</span>';document.querySelectorAll('#prime-choice-list button').forEach(button=>button.disabled=false);}
function startPrimeSession(){if(primeSessionActive||primeSessionSaving)return;const minutes=Number($('prime-duration').value),maximum=Number($('prime-maximum').value);if(!Number.isInteger(minutes)||minutes<1||minutes>30){$('prime-duration').focus();return;}if(!Number.isInteger(maximum)||maximum<4||maximum>15000){$('prime-maximum').focus();return;}if(primeTimerId)clearInterval(primeTimerId);primeMaximum=maximum;primeAvailableTargets=primeComposites.filter(number=>number<=primeMaximum);primeDuration=minutes*60;primeRemaining=primeDuration;primeCorrect=0;primeIncorrect=0;primeSessionResults=[];primeSessionActive=true;primeSessionSaving=false;pendingPrimeLogs=Promise.resolve();updatePrimeScore();renderPrimeResults();$('prime-duration').disabled=true;$('prime-maximum').disabled=true;$('prime-new-round').classList.add('hidden');$('prime-session-settings').classList.add('running');$('prime-timer').classList.remove('urgent');updatePrimeClock();$('prime-prompt').textContent=`Starte die Runde und zerlege Zahlen bis ${primeMaximum.toLocaleString('de-DE')}.`;startPrimeQuestion();primeTimerId=setInterval(()=>{primeRemaining--;updatePrimeClock();if(primeRemaining<=0)finishPrimeSession();},1000);}
async function finishPrimeSession(){if(!primeSessionActive||primeSessionSaving)return;primeSessionActive=false;primeSessionSaving=true;primeActive=false;if(primeTimerId){clearInterval(primeTimerId);primeTimerId=null;}primeRemaining=0;updatePrimeClock();$('prime-number').textContent='✓';$('prime-progress').textContent='Trainingszeit vorbei';$('prime-prompt').textContent=`Zahlen bis ${primeMaximum.toLocaleString('de-DE')}: ${primeCorrect} Zerlegungen richtig, ${primeIncorrect} Fehlversuche.`;$('prime-feedback').textContent='Speichere deine Runde …';$('prime-feedback').className='prime-feedback';document.querySelectorAll('#prime-choice-list button').forEach(button=>button.disabled=true);$('prime-duration').disabled=false;$('prime-maximum').disabled=false;$('prime-session-settings').classList.remove('running');await pendingPrimeLogs;try{await api('/api/prime-session-result',{method:'POST',body:JSON.stringify({name:player,maximum:primeMaximum,seconds:primeDuration,correct:primeCorrect,incorrect:primeIncorrect})});$('prime-feedback').textContent='Runde gespeichert! Starte gern noch eine.';$('prime-feedback').className='prime-feedback right';}catch{$('prime-feedback').textContent='Die Runde konnte nicht protokolliert werden. Prüfe deine Internetverbindung.';$('prime-feedback').className='prime-feedback wrong';}finally{$('prime-new-round').classList.remove('hidden');$('prime-new-round').innerHTML='Nochmal spielen <span>↻</span>';primeSessionSaving=false;}}
function logPrimeExercise(number,factors){pendingPrimeLogs=pendingPrimeLogs.then(async()=>{try{await api('/api/prime-result',{method:'POST',body:JSON.stringify({name:player,number,maximum:primeMaximum,factors})});}catch{$('prime-feedback').textContent='Die Zerlegung war richtig, konnte aber nicht protokolliert werden.';$('prime-feedback').className='prime-feedback wrong';}});}
function choosePrimeFactor(chosen){if(!primeActive||!primeSessionActive)return;const correctFactor=smallestPrimeFactor(primeCurrent);if(chosen!==correctFactor){primeIncorrect++;updatePrimeScore();$('prime-feedback').textContent=`Noch nicht! Der kleinste Primfaktor von ${primeCurrent} ist ${correctFactor}. Prüfe, welche Primzahl ohne Rest teilt.`;$('prime-feedback').className='prime-feedback wrong';return;}primeFactors.push(chosen);primeCurrent/=chosen;if(primeCurrent>1&&isPrimeNumber(primeCurrent)){primeFactors.push(primeCurrent);primeCurrent=1;}if(primeCurrent===1){primeCorrect++;updatePrimeScore();const factors=[...primeFactors],number=primeTarget;addPrimeResult(number,factors);logPrimeExercise(number,factors);$('prime-number').textContent=primeTarget;$('prime-progress').textContent='Zerlegung geschafft!';$('prime-prompt').textContent='Alle Faktoren sind Primzahlen. Super zerlegt!';$('prime-feedback').textContent='Richtig kombiniert – du hast die Primfaktorzerlegung gefunden! 🎉';$('prime-feedback').className='prime-feedback right';document.querySelectorAll('#prime-choice-list button').forEach(button=>button.disabled=true);startPrimeQuestion();return;}$('prime-number').textContent=primeCurrent;$('prime-progress').textContent=`Restzahl: ${primeCurrent}`;$('prime-prompt').textContent=`Welcher kleinste Primfaktor teilt ${primeCurrent} ohne Rest?`;$('prime-factor-line').textContent=`${primeTarget} = ${primeFactors.join(' × ')}${primeCurrent>1?` × ${primeCurrent}`:''}`;$('prime-feedback').textContent=`Genau! ${chosen} ist der kleinste Primfaktor. Weiter mit ${primeCurrent}.`;$('prime-feedback').className='prime-feedback right';}
createPrimeChoices();
$('prime-new-round').addEventListener('click',startPrimeSession);

let reverseDuration=120,reverseRemaining=120,reverseTimerId=null,reverseActive=false,reverseSaving=false,reverseCorrect=0,reverseIncorrect=0,reverseTarget=0,reverseFirstFactor=null;
function updateReverseClock(){$('reverse-timer').textContent=formatPrimeClock(reverseRemaining);$('reverse-timer').classList.toggle('urgent',reverseRemaining<=15);}
function startReverseQuestion(preserveFeedback=false){
  let first,second,product;
  do{first=Math.floor(Math.random()*9)+1;second=Math.floor(Math.random()*9)+1;product=first*second;}while(product<9);
  reverseTarget=product;reverseFirstFactor=null;$('reverse-target').textContent=reverseTarget;$('reverse-prompt').textContent='Tippe nacheinander auf die zwei passenden Zahlen.';if(!preserveFeedback){$('reverse-feedback').textContent='Wähle zwei Zahlen. Die Reihenfolge ist egal.';$('reverse-feedback').className='reverse-feedback';}
  document.querySelectorAll('#reverse-factor-picks button').forEach(button=>{button.disabled=false;button.classList.remove('selected');});
}
function createReverseChoices(){
  const choices=$('reverse-factor-picks');
  for(let number=1;number<=9;number++){
    const button=document.createElement('button');button.type='button';button.textContent=number;button.setAttribute('aria-label',`Faktor ${number}`);button.addEventListener('click',()=>chooseReverseFactor(number,button));choices.append(button);
  }
}
function chooseReverseFactor(factor,button){
  if(!reverseActive||reverseSaving)return;
  if(reverseFirstFactor===null){reverseFirstFactor=factor;button.classList.add('selected');$('reverse-feedback').textContent=`${factor} ausgewählt – tippe den zweiten Faktor.`;$('reverse-feedback').className='reverse-feedback';return;}
  const first=reverseFirstFactor;
  if(first*factor===reverseTarget){reverseCorrect++;$('reverse-feedback').textContent=`Richtig: ${first} × ${factor} = ${reverseTarget}! 🎉`;$('reverse-feedback').className='reverse-feedback right';}
  else{reverseIncorrect++;$('reverse-feedback').textContent=`Das passt nicht: ${first} × ${factor} = ${first*factor}. Nächste Zahl!`;$('reverse-feedback').className='reverse-feedback wrong';}
  $('reverse-correct').textContent=reverseCorrect;$('reverse-incorrect').textContent=reverseIncorrect;startReverseQuestion(true);
}
function cancelReverseSession(){
  if(reverseTimerId){clearInterval(reverseTimerId);reverseTimerId=null;}
  if(reverseActive){reverseActive=false;reverseSaving=false;$('reverse-duration').disabled=false;$('reverse-session-settings').classList.remove('running');$('reverse-start').classList.remove('hidden');$('reverse-start').innerHTML='Runde starten <span>→</span>';}
}
async function finishReverseSession(){
  if(!reverseActive||reverseSaving)return;
  reverseActive=false;reverseSaving=true;if(reverseTimerId){clearInterval(reverseTimerId);reverseTimerId=null;}reverseRemaining=0;updateReverseClock();
  $('reverse-target').textContent='✓';$('reverse-prompt').textContent='Die Trainingszeit ist vorbei!';$('reverse-feedback').textContent='Speichere deine Runde …';$('reverse-feedback').className='reverse-feedback';document.querySelectorAll('#reverse-factor-picks button').forEach(button=>button.disabled=true);
  $('reverse-duration').disabled=false;$('reverse-session-settings').classList.remove('running');
  try{await api('/api/reverse-session-result',{method:'POST',body:JSON.stringify({name:player,seconds:reverseDuration,correct:reverseCorrect,incorrect:reverseIncorrect})});$('reverse-feedback').textContent='Runde gespeichert! Starte gern noch eine.';$('reverse-feedback').className='reverse-feedback right';}
  catch{$('reverse-feedback').textContent='Die Runde konnte nicht protokolliert werden. Prüfe deine Internetverbindung.';$('reverse-feedback').className='reverse-feedback wrong';}
  finally{$('reverse-start').classList.remove('hidden');$('reverse-start').innerHTML='Nochmal spielen <span>↻</span>';reverseSaving=false;}
}
function startReverseSession(){
  if(reverseActive||reverseSaving)return;
  const minutes=Number($('reverse-duration').value);if(!Number.isInteger(minutes)||minutes<1||minutes>30){$('reverse-duration').focus();return;}
  if(reverseTimerId)clearInterval(reverseTimerId);reverseDuration=minutes*60;reverseRemaining=reverseDuration;reverseCorrect=0;reverseIncorrect=0;reverseActive=true;reverseSaving=false;
  $('reverse-correct').textContent='0';$('reverse-incorrect').textContent='0';$('reverse-duration').disabled=true;$('reverse-session-settings').classList.add('running');$('reverse-start').classList.add('hidden');$('reverse-timer').classList.remove('urgent');updateReverseClock();startReverseQuestion();
  reverseTimerId=setInterval(()=>{reverseRemaining--;updateReverseClock();if(reverseRemaining<=0)finishReverseSession();},1000);
}
createReverseChoices();
$('reverse-start').addEventListener('click',startReverseSession);

let rationalDuration=120,rationalRemaining=120,rationalTimerId=null,rationalActive=false,rationalSaving=false,rationalCorrect=0,rationalIncorrect=0,rationalExercise=null,rationalAnswerTimeout=null,rationalAnswerPending=false;
function rationalGcd(a,b){a=a<0n?-a:a;b=b<0n?-b:b;while(b!==0n)[a,b]=[b,a%b];return a||1n;}
function makeRational(n,d=1n){n=BigInt(n);d=BigInt(d);if(d===0n)throw new RangeError('Nenner darf nicht null sein.');if(d<0n){n=-n;d=-d;}const gcd=rationalGcd(n,d);return{n:n/gcd,d:d/gcd};}
function addRationals(a,b,operation){return operation==='·'?makeRational(a.n*b.n,a.d*b.d):makeRational(a.n*b.d,a.d*b.n);}
function equalRationals(a,b){return a.n===b.n&&a.d===b.d;}
function parseRationalAnswer(input){
  const value=input.trim().replace(/\s+/g,'');
  const fraction=value.match(/^([+-]?\d+)\/([+-]?\d+)$/);
  if(fraction){if(BigInt(fraction[2])===0n)return null;return makeRational(BigInt(fraction[1]),BigInt(fraction[2]));}
  const decimal=value.match(/^([+-]?)(\d*)(?:[.,](\d+))?$/);
  if(!decimal||(!decimal[2]&&!decimal[3]))return null;
  const places=decimal[3]||'',denominator=10n**BigInt(places.length);
  let numerator=BigInt((decimal[2]||'0')+places);
  if(decimal[1]==='-')numerator=-numerator;
  return makeRational(numerator,denominator);
}
function formatRationalOperand(rawNumerator,rawDenominator,kind){
  const numerator=BigInt(rawNumerator),denominator=BigInt(rawDenominator),sign=numerator<0n?'-':'+',magnitude=numerator<0n?-numerator:numerator;
  let body;
  if(kind==='fraction')body=`${magnitude}/${denominator}`;
  else if(kind==='integer')body=magnitude.toString();
  else{
    const digits=Math.max(0,denominator.toString().length-1),scaled=magnitude*10n**BigInt(digits)/denominator;
    const full=scaled.toString().padStart(digits+1,'0'),fraction=digits?full.slice(-digits).replace(/0+$/,''):'';
    body=digits?`${full.slice(0,-digits)}${fraction?`,${fraction}`:''}`:full;
  }
  return{value:makeRational(numerator,denominator),label:`(${sign}${body})`};
}
function randomInt(min,max){return Math.floor(Math.random()*(max-min+1))+min;}
function randomSign(){return Math.random()<0.5?-1:1;}
function rationalExerciseFor(index){
  const level=index<10?'integer':index<19?'decimal':'fraction';
  const operation=Math.random()<0.5?'·':':';
  let left,right;
  if(level==='integer'){
    if(operation==='·'){
      left=formatRationalOperand(randomSign()*randomInt(2,90),1,'integer');
      right=formatRationalOperand(randomSign()*randomInt(2,90),1,'integer');
    }else{
      const divisor=randomSign()*randomInt(2,15),quotient=randomSign()*randomInt(2,30);
      left=formatRationalOperand(divisor*quotient,1,'integer');right=formatRationalOperand(divisor,1,'integer');
    }
  }else if(level==='decimal'){
    if(operation==='·'){
      left=formatRationalOperand(randomSign()*randomInt(11,99),10,'decimal');
      right=formatRationalOperand(randomSign()*randomInt(11,99),10,'decimal');
    }else{
      const divisorNumerator=randomSign()*randomInt(5,99),quotientNumerator=randomSign()*randomInt(2,99);
      left=formatRationalOperand(divisorNumerator*quotientNumerator,100,'decimal');
      right=formatRationalOperand(divisorNumerator,10,'decimal');
    }
  }else{
    if(operation==='·'){
      left=formatRationalOperand(randomSign()*randomInt(1,12),randomInt(2,15),'fraction');
      right=formatRationalOperand(randomSign()*randomInt(1,12),randomInt(2,15),'fraction');
    }else{
      const divisorNumerator=randomSign()*randomInt(1,12),divisorDenominator=randomInt(2,15);
      const quotientNumerator=randomSign()*randomInt(1,12),quotientDenominator=randomInt(2,15);
      left=formatRationalOperand(divisorNumerator*quotientNumerator,divisorDenominator*quotientDenominator,'fraction');
      right=formatRationalOperand(divisorNumerator,divisorDenominator,'fraction');
    }
  }
  const answer=addRationals(left.value,right.value,operation);
  return{left,right,operation,answer,level};
}
function formatRationalResult(value){
  if(value.d===1n)return value.n.toString();
  let remainder=value.d,twos=0,fives=0;
  while(remainder%2n===0n){remainder/=2n;twos++;}
  while(remainder%5n===0n){remainder/=5n;fives++;}
  if(remainder!==1n)return`${value.n}/${value.d}`;
  const digits=Math.max(twos,fives),scale=10n**BigInt(digits),absolute=value.n<0n?-value.n:value.n;
  const scaled=absolute*scale/value.d,full=scaled.toString().padStart(digits+1,'0'),fraction=full.slice(-digits).replace(/0+$/,'');
  return`${value.n<0n?'-':''}${full.slice(0,-digits)}${fraction?`,${fraction}`:''}`;
}
function showRationalExercise(){
  const index=rationalCorrect+rationalIncorrect;
  rationalExercise=rationalExerciseFor(index);
  $('rational-left').textContent=rationalExercise.left.label;$('rational-right').textContent=rationalExercise.right.label;$('rational-operator').textContent=rationalExercise.operation;
  $('rational-level').textContent=rationalExercise.level==='integer'?'Stufe 1 · Ganze Zahlen':rationalExercise.level==='decimal'?'Stufe 2 · Kommazahlen':'Stufe 3 · Brüche';
  $('rational-answer').value='';$('rational-answer').disabled=false;$('rational-check').disabled=false;
  if(!rationalAnswerPending)$('rational-answer').focus();
}
function updateRationalClock(){$('rational-timer').textContent=formatTime(rationalRemaining);$('rational-timer').classList.toggle('urgent',rationalRemaining<=15);}
function checkRationalAnswer(event){
  event.preventDefault();
  if(!rationalActive||rationalSaving||rationalAnswerPending)return;
  const answer=parseRationalAnswer($('rational-answer').value);
  if(answer===null){$('rational-feedback').textContent='Gib bitte eine Zahl oder einen Bruch wie 3/4 ein.';$('rational-feedback').className='rational-feedback wrong';return;}
  const correct=equalRationals(answer,rationalExercise.answer);
  if(correct){rationalCorrect++;$('rational-feedback').textContent='Richtig gerechnet! 🌟';$('rational-feedback').className='rational-feedback right';}
  else{rationalIncorrect++;$('rational-feedback').textContent=`Leider falsch. Das Ergebnis ist ${formatRationalResult(rationalExercise.answer)}.`;$('rational-feedback').className='rational-feedback wrong';}
  $('rational-correct').textContent=rationalCorrect;$('rational-incorrect').textContent=rationalIncorrect;
  rationalAnswerPending=true;$('rational-answer').disabled=true;$('rational-check').disabled=true;
  rationalAnswerTimeout=setTimeout(()=>{rationalAnswerPending=false;rationalAnswerTimeout=null;if(rationalActive)showRationalExercise();},650);
}
function toggleRationalSign(){
  const input=$('rational-answer'),value=input.value.trim();
  input.value=value.startsWith('-')?value.slice(1):value.startsWith('+')?`-${value.slice(1)}`:`-${value}`;
  input.focus();
}
function cancelRationalSession(){
  if(rationalTimerId){clearInterval(rationalTimerId);rationalTimerId=null;}
  if(rationalAnswerTimeout){clearTimeout(rationalAnswerTimeout);rationalAnswerTimeout=null;}
  rationalAnswerPending=false;
  if(rationalActive){rationalActive=false;rationalSaving=false;$('rational-duration').disabled=false;$('rational-answer').disabled=false;$('rational-check').disabled=false;$('rational-session-settings').classList.remove('running');$('rational-start').classList.remove('hidden');$('rational-start').innerHTML='Runde starten <span>→</span>';}
}
async function finishRationalSession(){
  if(!rationalActive||rationalSaving)return;
  rationalActive=false;rationalSaving=true;if(rationalTimerId){clearInterval(rationalTimerId);rationalTimerId=null;}
  if(rationalAnswerTimeout){clearTimeout(rationalAnswerTimeout);rationalAnswerTimeout=null;}rationalAnswerPending=false;rationalRemaining=0;updateRationalClock();
  $('rational-level').textContent='Runde beendet';$('rational-answer-form').classList.add('hidden');$('rational-round-results').classList.remove('hidden');$('rational-final-correct').textContent=rationalCorrect;$('rational-final-incorrect').textContent=rationalIncorrect;$('rational-answer').value='';$('rational-answer').disabled=true;$('rational-check').disabled=true;
  $('rational-feedback').textContent='Speichere dein Ergebnis …';$('rational-feedback').className='rational-feedback';$('rational-duration').disabled=false;$('rational-session-settings').classList.remove('running');
  try{
    await api('/api/rational-session-result',{method:'POST',body:JSON.stringify({name:player,seconds:rationalDuration,correct:rationalCorrect,incorrect:rationalIncorrect})});
    $('rational-feedback').textContent=`Runde gespeichert: ${rationalCorrect} richtig, ${rationalIncorrect} falsch.`;$('rational-feedback').className='rational-feedback right';
  }catch{$('rational-feedback').textContent='Die Runde konnte nicht protokolliert werden. Prüfe deine Internetverbindung.';$('rational-feedback').className='rational-feedback wrong';}
  finally{$('rational-start').classList.remove('hidden');$('rational-start').innerHTML='Nochmal spielen <span>↻</span>';rationalSaving=false;}
}
function startRationalSession(){
  if(rationalActive||rationalSaving)return;
  const minutes=Number($('rational-duration').value);
  if(!Number.isInteger(minutes)||minutes<1||minutes>30){$('rational-duration').focus();return;}
  if(rationalTimerId)clearInterval(rationalTimerId);
  rationalDuration=minutes*60;rationalRemaining=rationalDuration;rationalCorrect=0;rationalIncorrect=0;rationalActive=true;rationalSaving=false;
  $('rational-correct').textContent='0';$('rational-incorrect').textContent='0';$('rational-duration').disabled=true;$('rational-session-settings').classList.add('running');$('rational-start').classList.add('hidden');$('rational-timer').classList.remove('urgent');$('rational-round-results').classList.add('hidden');$('rational-answer-form').classList.remove('hidden');
  $('rational-feedback').textContent='Vorzeichen beachten: gleiche Vorzeichen ergeben ein positives Ergebnis.';$('rational-feedback').className='rational-feedback';updateRationalClock();showRationalExercise();
  rationalTimerId=setInterval(()=>{rationalRemaining--;updateRationalClock();if(rationalRemaining<=0)finishRationalSession();},1000);
}
$('rational-answer-form').addEventListener('submit',checkRationalAnswer);
$('rational-sign').addEventListener('click',toggleRationalSign);
$('rational-start').addEventListener('click',startRationalSession);
