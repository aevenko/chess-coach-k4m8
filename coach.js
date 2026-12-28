// Chess coach helpers for Kirill's site: "try your own move" with a browser engine, and voice questions to the coach.
(function(){
const CFG=window.COACH_CFG||{},FIGS={K:"♔",Q:"♕",R:"♖",B:"♗",N:"♘"},$=id=>document.getElementById(id);
const fig=s=>s.replace(/[KQRBN]/g,c=>FIGS[c]);
const FILE={a:"а",b:"бэ",c:"цэ",d:"дэ",e:"е",f:"эф",g:"жэ",h:"аш"},PN={K:"король",Q:"ферзь",R:"ладья",B:"слон",N:"конь"};
function sanSp(s){s=s.replace(/[!?]+$/,"");let suf="";if(s.endsWith("#")){suf=", мат";s=s.slice(0,-1)}else if(s.endsWith("+")){suf=", шах";s=s.slice(0,-1)}
  if(s==="O-O")return"короткая рокировка"+suf;if(s==="O-O-O")return"длинная рокировка"+suf;
  const m=s.match(/^([KQRBN])?([a-h])?([1-8])?(x)?([a-h])([1-8])(=[QRBN])?$/);if(!m)return s;const p=[];
  if(m[1]){p.push(PN[m[1]]);if(m[2])p.push(FILE[m[2]])}else if(m[2])p.push("пешка "+FILE[m[2]]);if(m[4])p.push("берёт на");p.push(FILE[m[5]]+" "+m[6]);return p.join(" ")+suf}
const win=cp=>50+50*(2/(1+Math.exp(-0.00368208*Math.max(-10000,Math.min(10000,cp))))-1);
const evTxt=e=>e.mate!=null?(e.mate>0?"мат белыми в "+e.mate:"мат чёрными в "+(-e.mate)):(e.cp>=0?"+":"")+(e.cp/100).toFixed(1);

// ---------- UI ----------
const host=document.querySelector(".opts")||document.querySelector(".nav");if(!host||typeof coachCtx!=="function")return;
const sty=document.createElement("style");sty.textContent=`.sq.sel::before{content:"";position:absolute;inset:0;background:rgba(60,140,220,.5)}
#board .sq{cursor:default}#board.trying{touch-action:none}#board .pc{cursor:grab}#coach{margin-top:12px;padding:12px;border:1px solid var(--line);border-radius:12px;background:var(--card)}#coach h3{margin:0 0 6px;font-size:1rem}
#coach .row{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px}#coach textarea{width:100%;min-height:84px;font:inherit;padding:8px;border-radius:8px;border:1px solid var(--line);background:var(--bg);color:var(--ink)}
#coach .note{color:var(--mut);font-size:.85rem;margin-top:6px}#coach .res{margin-top:8px;min-height:3em}#cEng{margin-bottom:12px;padding:12px;border:1px solid var(--line);border-radius:12px;background:var(--card)}#cEng h3{margin:0 0 6px;font-size:1rem;display:flex;gap:8px;align-items:baseline}#cDepth{color:var(--mut);font-size:.8rem;font-weight:400;margin-left:auto}#cLines{min-height:5.2em}#cLines .ln{display:flex;gap:8px;align-items:baseline;padding:3px 0;font-variant-numeric:tabular-nums}#cLines .ev{flex:none;min-width:3.6em;text-align:center;border-radius:6px;padding:1px 6px;font-weight:700;font-size:.9rem}#cLines .evw{background:#f3f3f3;color:#1b1b1b;border:1px solid #bbb}#cLines .evb{background:#2a2a2a;color:#fff;border:1px solid #2a2a2a}#cHum{min-height:2.5em}#cHum .hh{color:var(--mut);font-size:.9rem}#cHum .hr{display:flex;gap:10px;align-items:center;padding:3px 0;flex-wrap:wrap}#cHum .hr b{min-width:3.4em}#cHum .hn{color:var(--mut);font-size:.85rem}#cHum .hb{display:inline-flex;width:140px;height:12px;border-radius:6px;overflow:hidden;border:1px solid #999}#cHum .hb i{display:block;height:100%}#cQs .qi{margin-top:10px;padding-top:10px;border-top:1px solid var(--line)}#cQs .qq{font-weight:600}#cQs .qa{margin-top:6px;padding:10px;background:#ffe98a;color:#23211d;border-radius:8px;white-space:pre-wrap}#cQs .qw{color:var(--mut);margin-top:4px}#cNew{background:#ffe98a;color:#23211d;border-radius:8px;padding:6px 10px;margin-top:8px;font-weight:600}#coach .rec{background:#cf3d34;color:#fff;border-color:#cf3d34}`;document.head.appendChild(sty);
const box=document.createElement("div");box.id="coach";box.innerHTML=`
<div id="cHome"><h3>Тренер</h3><div class="row"><button id="cTry" class="pri">А если так? Попробовать свой ход</button><button id="cAsk">Вопрос тренеру</button></div>
<div class="note">Фигуры на доске можно двигать мышкой: просто перетащи. «А если так?» считает шахматный движок прямо в браузере, ответ сразу. На вопрос словами тренер отвечает позже, ответ появится прямо здесь, жёлтым.</div></div>
<div id="cNew" hidden>Тренер ответил на твой вопрос. Ответ ниже.</div><div id="cQs"></div>
<div id="cTryP" hidden><h3>А если так?</h3><div id="cTryS">Сделай ход на доске: перетащи фигуру или нажми на неё, потом на поле.</div><div class="res" id="cRes"></div>
<div class="row"><button id="cReply">Сыграть ответ соперника</button><button id="cUndo">Ход назад</button><button id="cAsk2">Спросить тренера про эту позицию</button><button id="cBack" class="pri">Вернуться к разбору</button></div></div>
<div id="cAskP" hidden><h3>Вопрос тренеру</h3><div class="note" id="cCtx"></div>
<textarea id="cText" placeholder="Скажи или напиши по-русски: что непонятно, какой ход ты бы сыграл и почему."></textarea>
<div class="row"><button id="cMic">Говорить</button><button id="cSend" class="pri">Отправить</button><button id="cCancel">Закрыть</button></div><div class="note" id="cMsg"></div></div>`;
host.insertAdjacentElement("afterend",box);
const engBox=document.createElement("div");engBox.id="cEng";engBox.innerHTML='<h3>Движок Stockfish: три лучших продолжения<span id="cDepth"></span></h3><div id="cLines"></div><div class="note" style="color:var(--mut);font-size:.8rem;margin-top:4px">Плюс значит лучше у белых, минус лучше у чёрных.</div><h3 style="margin-top:12px">Как играли мастера</h3><div id="cHum"></div><div class="note" style="color:var(--mut);font-size:.8rem;margin-top:4px">База партий мастеров Lichess. Полоска: сколько выиграли белые, сколько ничьих, сколько выиграли чёрные.</div>';
const rightCol=document.querySelector(".main")&&document.querySelector(".main").children[1];if(rightCol)rightCol.insertBefore(engBox,rightCol.firstChild);else box.insertAdjacentElement("beforebegin",engBox);
const show=id=>["cHome","cTryP","cAskP"].forEach(x=>$(x).hidden=x!==id);

// ---------- engine ----------
let eng=null,engReady=null,curJob=null;const queue=[],cache={},liveCache={};
function engine(){if(engReady)return engReady;engReady=new Promise((res,rej)=>{try{eng=new Worker("engine/stockfish-19-lite-single.js")}catch(e){rej(e);return}
  eng.onerror=e=>rej(e);eng.onmessage=ev=>{const l=String(ev.data);if(l==="uciok"){eng.postMessage("isready")}else if(l==="readyok"){res()}else if(curJob)onLine(l)};eng.postMessage("uci")});return engReady}
function onLine(l){const c=curJob;if(l.startsWith("info")&&l.includes(" pv ")&&!l.includes("upperbound")&&!l.includes("lowerbound")){const m=l.match(/score (cp|mate) (-?\d+)/);if(!m)return;
    const white=c.fen.split(" ")[1]==="w",v=+m[2]*(white?1:-1),k=+((l.match(/ multipv (\d+)/)||[0,1])[1]),d=+((l.match(/ depth (\d+)/)||[0,0])[1]);
    c.lines[k]={cp:m[1]==="cp"?v:(v>0?10000:-10000),mate:m[1]==="mate"?v:null,pv:l.split(" pv ")[1].trim().split(" "),depth:d};if(c.onInfo)c.onInfo(c)}
  else if(l.startsWith("bestmove")){curJob=null;c.done(c);runQ()}}
function runQ(){if(curJob||!queue.length)return;curJob=queue.shift();curJob.lines={};eng.postMessage("setoption name MultiPV value "+curJob.mpv);eng.postMessage("position fen "+curJob.fen);eng.postMessage(curJob.ms?"go movetime "+curJob.ms:"go depth 20")}
function analyse(fen,ms){if(cache[fen])return Promise.resolve(cache[fen]);return engine().then(()=>new Promise(res=>{
  if(curJob&&curJob.live)eng.postMessage("stop");
  queue.unshift({fen,mpv:1,ms,done(c){const r=c.lines[1]||{cp:0,mate:null,pv:[]};cache[fen]=r;res(r)}});runQ()}))}
// live lines: the three best continuations for the position on the board, like in a chess program
let liveFen="",liveKey="";
function numbered(fen,sans){const p=fen.split(" ");let n=+p[5]||1,w=p[1]==="w";const out=[];sans.forEach((s,i)=>{if(w)out.push(n+"."+s);else{out.push((i===0?n+"... ":"")+s);n++}w=!w});return out.join(" ")}
function drawLive(c){if(c.key!==liveKey||!Chess)return;const box=$("cLines");box.textContent="";let dep=0;
  [1,2,3].forEach(k=>{const L=c.lines[k];if(!L)return;dep=Math.max(dep,L.depth||0);const row=document.createElement("div");row.className="ln";
    const e=document.createElement("span");e.className="ev "+(L.cp>=0?"evw":"evb");e.textContent=L.mate!=null?"#"+Math.abs(L.mate):(L.cp>=0?"+":"")+(L.cp/100).toFixed(2);row.appendChild(e);
    const t=document.createElement("span");t.textContent=fig(numbered(c.fen,pvSan(c.fen,L.pv,9)));row.appendChild(t);box.appendChild(row)});
  $("cDepth").textContent=dep?"глубина "+dep:""}
async function live(fen,qz){const key=fen+(qz?"|q":"");if(key===liveKey)return;liveKey=key;liveFen=fen;
  if(qz){$("cLines").textContent="Здесь задание «найди ход». Сначала найди ход сам, линии движка появятся после ответа.";$("cDepth").textContent="";return}
  if(liveCache[fen]){liveCache[fen].key=key;drawLive(liveCache[fen]);return}
  $("cLines").textContent="Считаю...";$("cDepth").textContent="";
  try{if(!Chess)Chess=(await import("./vendor/chess.js")).Chess;await engine()}catch(e){$("cLines").textContent="Движок не загрузился.";return}
  if(key!==liveKey)return;for(let k=queue.length-1;k>=0;k--)if(queue[k].live)queue.splice(k,1);
  if(curJob&&curJob.live)eng.postMessage("stop");
  queue.push({fen,key,mpv:3,live:true,onInfo:drawLive,done(c){if(c.lines[1]&&(c.lines[1].depth||0)>=16)liveCache[fen]=c;drawLive(c)}});runQ()}
// how people played: master games from the Lichess opening database for the position on the board
const humCache={};let humFen="",humKey="",humT=null;
function drawHum(fen,j){if(fen!==humFen)return;const box=$("cHum");box.textContent="";
  if(j==="quiz"){box.textContent="Сначала найди ход сам.";return}
  if(j==="err"){box.textContent="База партий сейчас не отвечает. Попробуй позже.";return}
  const tot=j.white+j.draws+j.black;if(!tot||!j.moves||!j.moves.length){box.textContent="В базе мастеров такой позиции нет. Здесь уже своя игра: смотри линии движка.";return}
  const h=document.createElement("div");h.className="hh";h.textContent="Партий мастеров с этой позицией: "+tot+".";box.appendChild(h);
  j.moves.slice(0,5).forEach(m=>{const n=m.white+m.draws+m.black,row=document.createElement("div");row.className="hr";
    const a=document.createElement("b");a.textContent=fig(m.san);row.appendChild(a);
    const c=document.createElement("span");c.className="hn";c.textContent=n+" парт.";row.appendChild(c);
    const bar=document.createElement("span");bar.className="hb";[["#f3f3f3",m.white],["#9a9a9a",m.draws],["#2a2a2a",m.black]].forEach(([col,v])=>{const s=document.createElement("i");s.style.cssText="background:"+col+";width:"+(100*v/n)+"%";bar.appendChild(s)});row.appendChild(bar);
    const t=document.createElement("span");t.className="hn";t.textContent="белые "+Math.round(100*m.white/n)+"%, ничья "+Math.round(100*m.draws/n)+"%, чёрные "+Math.round(100*m.black/n)+"%";row.appendChild(t);box.appendChild(row)})}
function human(fen,qz){const key=fen+(qz?"|q":"");if(key===humKey)return;humKey=key;humFen=fen;clearTimeout(humT);
  if(qz){drawHum(fen,"quiz");return}
  if(humCache[fen]){drawHum(fen,humCache[fen]);return}$("cHum").textContent="Смотрю базу партий...";
  humT=setTimeout(async()=>{try{const r=await fetch("https://explorer.lichess.ovh/masters?topGames=0&moves=6&fen="+encodeURIComponent(fen));if(!r.ok)throw 0;const j=await r.json();humCache[fen]=j;drawHum(fen,j)}catch(e){drawHum(fen,"err")}},500)}
function syncLive(){try{const f=tryOn&&game?game.fen():coachCtx().fen,tr=$("train"),pre=!tryOn&&typeof PL!=="undefined"&&typeof cur!=="undefined"&&!vr&&tr&&tr.checked&&PL[cur+1]&&PL[cur+1].quiz&&!solved[cur+1],qz=(!tryOn&&typeof quiz!=="undefined"&&quiz!==null)||!!pre;live(f,qz);human(f,qz)}catch(e){}}

// ---------- try mode ----------
let Chess=null,game=null,sel=null,tryOn=false,busy=false,lastMv=null,startLabel="";
async function startTry(){const c=coachCtx();startLabel=c.label;$("cTryS").textContent="Загружаю движок...";show("cTryP");$("cRes").textContent="";
  try{if(!Chess)Chess=(await import("./vendor/chess.js")).Chess;game=new Chess(c.fen);await engine()}catch(e){$("cTryS").textContent="Движок не загрузился. Проверь интернет и обнови страницу.";return}
  tryOn=true;sel=null;lastMv=null;$("board").classList.add("trying");if(window.speechSynthesis)speechSynthesis.cancel();redraw();prompt();syncLive();const br=$("board").getBoundingClientRect();if(br.top<0||br.top>innerHeight*0.4)$("board").scrollIntoView({block:"start",behavior:"smooth"})}
function prompt(){$("cTryS").textContent=(game.isGameOver()?"Партия в этой позиции закончена.":"Ход "+(game.turn()==="w"?"белых":"чёрных")+". Перетащи фигуру или нажми на неё, потом на поле.")}
function redraw(){window.draw(game.fen(),lastMv&&lastMv.from,lastMv&&lastMv.to);if(sel){const q=document.querySelector('#board [data-s="'+sel+'"]');if(q)q.classList.add("sel")}const a=$("arr");if(a)a.innerHTML=""}
function pvSan(fen,pv,n){const g=new Chess(fen),out=[];for(const u of pv.slice(0,n)){try{const m=g.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]||"q"});out.push(m.san)}catch(e){break}}return out}
async function judge(before,mv){busy=true;$("cRes").textContent="Считаю...";const a=await analyse(before,1500),b=await analyse(game.fen(),1500);busy=false;if(!tryOn)return;
  const white=before.split(" ")[1]==="w",sg=white?1:-1,loss=(win(a.cp)-win(b.cp))*sg,bestU=a.pv[0]||"",played=mv.from+mv.to+(mv.promotion||""),bestS=pvSan(before,a.pv,1)[0]||"";
  let v;if(played===bestU||loss<2)v="Отличный ход.";else if(loss<5)v="Хороший ход.";else if(loss<10)v="Неточность.";else if(loss<20)v="Ошибка.";else v="Грубая ошибка.";
  const better=(played!==bestU&&loss>=5&&bestS)?" Сильнее было "+bestS+".":"";const rep=pvSan(game.fen(),b.pv,6);
  let who=b.mate!=null?"":(Math.abs(b.cp)<30?"Позиция равная.":(b.cp>0?"Лучше у белых.":"Лучше у чёрных."));
  const line=rep.length?" Лучший ответ соперника: "+rep[0]+"."+(rep.length>1?" Дальше возможно: "+rep.slice(1).join(" ")+".":""):"";
  const txt=mv.san+". "+v+better+" Оценка: "+evTxt(b)+". "+who+line;
  $("cRes").textContent=fig(txt);liveKey="";syncLive();const rr=$("cRes").getBoundingClientRect();if(rr.bottom>innerHeight)$("cRes").scrollIntoView({block:"nearest",behavior:"smooth"});
  const au=$("auto");if(au&&au.checked&&typeof window.speak==="function"){window.speak((sanSp(mv.san)+". "+v+(better?" Сильнее было "+sanSp(bestS)+".":"")+" "+who+(rep.length?" Лучший ответ соперника: "+sanSp(rep[0])+".":"")))}}
function userMove(from,to){const before=game.fen();let mv;try{mv=game.move({from,to,promotion:"q"})}catch(e){return false}lastMv=mv;sel=null;redraw();prompt();judge(before,mv);return true}
$("board").addEventListener("click",e=>{if(!tryOn)return;e.stopPropagation();if(busy||skipClick)return;const q=e.target.closest(".sq");if(!q||!q.dataset.s)return;const s=q.dataset.s,p=game.get(s);
  if(sel&&sel!==s&&userMove(sel,s))return;sel=(p&&p.color===game.turn())?s:null;redraw()},true);
$("cTry").onclick=startTry;
$("cUndo").onclick=()=>{if(busy||!game)return;const u=game.undo();if(!u)return;const h=game.history({verbose:true});lastMv=h.length?h[h.length-1]:null;sel=null;redraw();prompt();$("cRes").textContent=""};
$("cReply").onclick=async()=>{if(busy||!game||game.isGameOver())return;busy=true;$("cRes").textContent="Считаю...";const r=await analyse(game.fen(),1500);busy=false;const u=r.pv[0];if(!u)return;
  try{lastMv=game.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]||"q"})}catch(e){return}sel=null;redraw();prompt();$("cRes").textContent=fig("Соперник отвечает "+lastMv.san+". Оценка: "+evTxt(r)+". Твой ход.");syncLive()};
function endTry(){tryOn=false;sel=null;$("board").classList.remove("trying");show("cHome");coachResume()}
// drag and drop: pick a piece up and drop it on a square; dragging outside "try" mode starts it from the position on the board
function quickTry(){const c=coachCtx();startLabel=c.label;game=new Chess(c.fen);tryOn=true;sel=null;lastMv=null;show("cTryP");$("cRes").textContent="";prompt();$("board").classList.add("trying");if(window.speechSynthesis)speechSynthesis.cancel()}
let drag=null,skipClick=false;const BD=$("board");
BD.addEventListener("pointerdown",e=>{if(busy||e.button>0)return;const q=e.target.closest(".sq");if(!q||!q.dataset.s)return;
  const inQuiz=!tryOn&&typeof quiz!=="undefined"&&quiz!==null;
  if(inQuiz){if(e.pointerType==="touch"||!q.querySelector(".pc.b"))return}
  else{if(!tryOn){if(!Chess||e.pointerType==="touch")return;try{quickTry()}catch(err){console.error("quickTry",err);tryOn=false;return}}
    const p=game.get(q.dataset.s);if(!p||p.color!==game.turn())return}
  drag={quiz:inQuiz,from:q.dataset.s,x:e.clientX,y:e.clientY,moved:false,ghost:null,src:q.querySelector(".pc"),size:q.getBoundingClientRect().width};e.preventDefault()});
addEventListener("pointermove",e=>{if(!drag)return;if(!drag.moved){if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<5)return;drag.moved=true;
    const g=document.createElement("div");g.style.cssText="position:fixed;pointer-events:none;z-index:99;display:flex;align-items:center;justify-content:center;container-type:size;width:"+drag.size+"px;height:"+drag.size+"px";
    if(drag.src){g.appendChild(drag.src.cloneNode(true));drag.src.style.opacity=".25"}document.body.appendChild(g);drag.ghost=g}
  drag.ghost.style.left=(e.clientX-drag.size/2)+"px";drag.ghost.style.top=(e.clientY-drag.size/2)+"px"});
function dropAt(e){if(!drag)return;const d=drag;drag=null;if(!d.moved)return;
  if(d.ghost)d.ghost.remove();skipClick=true;setTimeout(()=>{skipClick=false},50);
  const el=document.elementFromPoint(e.clientX,e.clientY),q=el&&el.closest?el.closest("#board .sq"):null,to=q&&q.dataset.s;
  if(d.quiz){if(d.src)d.src.style.opacity="";skipClick=false;if(to&&to!==d.from){const a=document.querySelector('#board [data-s="'+d.from+'"]');if(a)a.click();const b=document.querySelector('#board [data-s="'+to+'"]');if(b)b.click()}return}
  if(!to||to===d.from||!userMove(d.from,to)){sel=null;redraw()}}
addEventListener("pointerup",dropAt);addEventListener("pointercancel",e=>{if(drag){const d=drag;drag=null;if(d.ghost)d.ghost.remove();if(d.quiz){if(d.src)d.src.style.opacity=""}else redraw()}});
$("cBack").onclick=endTry;
addEventListener("keydown",e=>{if(tryOn&&(e.key==="ArrowLeft"||e.key==="ArrowRight")){e.stopImmediatePropagation();e.preventDefault()}},true);
document.querySelectorAll(".nav button,#tabs,#chips,#moves,#graph,[data-go]").forEach(el=>el.addEventListener("click",()=>{if(tryOn){tryOn=false;sel=null;$("board").classList.remove("trying");show("cHome")}},true));

// ---------- ask the coach ----------
let askCtx=null,rec=null,recOn=false,baseTxt="";
function openAsk(){const c=coachCtx();askCtx={label:c.label,fen:c.fen};
  if(tryOn&&game){const h=game.history();askCtx={label:startLabel+(h.length?"; свои ходы: "+h.join(" "):""),fen:game.fen()}}
  $("cCtx").textContent="Вопрос будет про позицию: "+fig(askCtx.label)+".";$("cMsg").textContent="";show("cAskP");$("cText").focus()}
$("cAsk").onclick=openAsk;$("cAsk2").onclick=openAsk;
$("cCancel").onclick=()=>{stopRec();show(tryOn?"cTryP":"cHome")};
const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
if(!SR){$("cMic").hidden=true}
function stopRec(){if(rec&&recOn){try{rec.stop()}catch(e){}}recOn=false;$("cMic").classList.remove("rec");$("cMic").textContent="Говорить"}
$("cMic").onclick=()=>{if(recOn){stopRec();return}if(window.speechSynthesis)speechSynthesis.cancel();
  rec=new SR();rec.lang="ru-RU";rec.interimResults=true;rec.continuous=true;baseTxt=$("cText").value?$("cText").value.trim()+" ":"";
  rec.onresult=ev=>{let fin="",tmp="";for(let i=0;i<ev.results.length;i++){const r=ev.results[i];if(r.isFinal)fin+=r[0].transcript+" ";else tmp+=r[0].transcript}$("cText").value=baseTxt+fin+tmp};
  rec.onerror=ev=>{$("cMsg").textContent=ev.error==="not-allowed"?"Разреши доступ к микрофону в браузере (значок слева от адреса сайта).":"Микрофон не сработал. Можно написать вопрос текстом.";stopRec()};
  rec.onend=()=>{recOn=false;$("cMic").classList.remove("rec");$("cMic").textContent="Говорить"};
  try{rec.start();recOn=true;$("cMic").classList.add("rec");$("cMic").textContent="Стоп (идёт запись)";$("cMsg").textContent="Говори, я записываю."}catch(e){$("cMsg").textContent="Микрофон не запустился."}};
function loadQ(){try{return JSON.parse(localStorage.getItem("coachQ")||"[]")}catch(e){return[]}}
function saveQ(a){try{localStorage.setItem("coachQ",JSON.stringify(a.slice(-100)))}catch(e){}}
async function flush(){if(!CFG.url||window.claude)return;const a=loadQ();for(const q of a){if(q.sent)continue;
  const text=["Вопрос Кирилла тренеру:",q.text,"","Страница: "+q.page,"Позиция: "+q.label,"FEN: "+q.fen,"Номер вопроса: "+q.id,"Время: "+q.at].join("\n");
  try{await fetch(CFG.url,{method:"POST",mode:"no-cors",keepalive:true,headers:{"Content-Type":"text/plain"},body:JSON.stringify({key:CFG.key,id:"chess-"+q.id,subject:"Шахматы: вопрос Кирилла тренеру",text})});q.sent=1;saveQ(a)}catch(e){break}}}
$("cSend").onclick=()=>{stopRec();const text=$("cText").value.trim();if(text.length<3){$("cMsg").textContent="Сначала скажи или напиши вопрос.";return}
  const a=loadQ();a.push({id:String(Date.now()),text,page:document.title,file:location.pathname.split("/").pop()||"index.html",label:askCtx.label,fen:askCtx.fen,at:new Date().toLocaleString("ru-RU")});const qid=a[a.length-1].id;saveQ(a);$("cText").value="";$("cMsg").textContent="Отправляю...";drawQs();
  flush().then(()=>{const ok=loadQ().some(q=>q.id===qid&&q.sent);$("cMsg").textContent=ok?"Вопрос отправлен. Тренер ответит позже. Ответ появится на этой же странице под кнопками тренера, жёлтым цветом. Страницу можно не закрывать и продолжать разбор.":"Нет связи с интернетом. Вопрос сохранён и отправится сам, когда связь появится."});};
addEventListener("online",flush);flush();
// ---------- my questions and answers, shown on the same page ----------
let ANS={},seen=null;
function drawQs(){const box=$("cQs");box.textContent="";const items={};loadQ().forEach(q=>items[q.id]={id:q.id,q:q.text});
  Object.keys(ANS).forEach(id=>{items[id]=Object.assign(items[id]||{id,q:ANS[id].q},{a:ANS[id].a,sp:ANS[id].sp})});
  Object.values(items).sort((x,y)=>Number(y.id)-Number(x.id)).slice(0,8).forEach(it=>{const d=document.createElement("div");d.className="qi";
    const q=document.createElement("div");q.className="qq";q.textContent="Вопрос: "+(it.q||"");d.appendChild(q);
    if(it.a){const a=document.createElement("div");a.className="qa";a.textContent=it.a;d.appendChild(a);
      if(typeof window.speak==="function"){const b=document.createElement("button");b.textContent="Слушать ответ";b.style.marginTop="6px";b.onclick=()=>{if(window.speechSynthesis&&speechSynthesis.speaking){speechSynthesis.cancel()}else window.speak(it.sp||it.a)};d.appendChild(b)}}
    else{const w=document.createElement("div");w.className="qw";w.textContent="Тренер ещё не ответил. Ответ появится здесь.";d.appendChild(w)}
    box.appendChild(d)})}
async function pollAns(){try{const r=await fetch("answers.json?t="+Date.now(),{cache:"no-store"});if(!r.ok)return;ANS=(await r.json()).answers||{};
  const ids=Object.keys(ANS).filter(id=>ANS[id].a);if(seen&&ids.some(id=>!seen.includes(id)))$("cNew").hidden=false;seen=ids;drawQs()}catch(e){}}
drawQs();pollAns();setInterval(pollAns,60000);
// ---------- remember where Kirill stopped on this page ----------
const PKEY="pos:"+location.pathname;
function savePos(){try{const p=typeof li!=="undefined"?{li,st}:{cur};localStorage.setItem(PKEY,JSON.stringify(p))}catch(e){}}
try{const p=JSON.parse(localStorage.getItem(PKEY)||"null");if(p){if(typeof li!=="undefined"&&p.li>=0&&p.li<DATA.lines.length){li=p.li;st=Math.min(p.st,DATA.lines[li].s.length-1)}else if(typeof cur!=="undefined"&&typeof p.cur==="number"){cur=Math.min(p.cur,PL.length-1)}coachResume()}}catch(e){}
addEventListener("click",()=>setTimeout(()=>{savePos();syncLive()},0));addEventListener("keydown",()=>setTimeout(()=>{savePos();syncLive()},0));setTimeout(syncLive,300);
})();
