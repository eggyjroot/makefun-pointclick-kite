import{ G }from './state.js';
export const QUESTS=[
{ id: 'get_paper',label: 'Get kite paper at the market',gloss: 'kertas warna di pasar',done:()=> !!G.flags.paperGiven },
{ id: 'find_glue',label: 'Find the glue behind the stall',gloss: 'cari lem di peti',done:()=> !!G.flags.glueGiven },
{ id: 'get_needle',label: 'Get a needle from Grandmother',gloss: 'dapatkan jarum',done:()=> !!G.flags.needleGiven },
{ id: 'mend_kite',label: "Mend Grandfather's kite",gloss: 'tambal + jahit',done:()=> !!G.flags.kiteMended },
{ id: 'read_flags',label: 'Read the three wind flags',gloss: 'baca bendera angin',done:()=> !!G.flags.readFlags },
{ id: 'fit_tail',label: 'Fit the tail that matches the wind',gloss: 'pasang ekor yang pas',done:()=> G.tailLength===2 },
{ id: 'write_kite',label: 'Write words on the kite',gloss: 'tulis kata di layangan',done:()=> !!G.flags.kiteWords },
{ id: 'gust',label: 'Catch the rising gust at the summit',gloss: 'tangkap hembusan naik',done:()=> !!G.flags.gustCaught },
{ id: 'launch',label: 'Launch the kite from the summit',gloss: 'terbangkan di puncak',done:()=> !!G.flags.launched },
];
export const ACHIEVEMENTS=[
{ id: 'no_hint',label: 'No Hints',gloss: 'tanpa petunjuk',test:()=>(G.stats.hints||0)===0 },
{ id: 'wind_reader',label: 'Wind Reader',gloss: 'pembaca angin',test:()=> !!G.flags.readFlags&&(G.tailTries||0)<=1 },
{ id: 'fair_trade',label: 'Fair Trade',gloss: 'tukar yang adil',test:()=> !!G.flags.trade_marbles },
{ id: 'patient',label: 'Patient Winder',gloss: 'sabar menggulung',test:()=> !!G.flags.trade_windHelp },
{ id: 'strong_arms',label: 'Strong Arms',gloss: 'tangan kuat',test:()=> !!G.flags.crateDone },
{ id: 'keen_eye',label: 'Keen Eye',gloss: 'mata tajam',test:()=> !!G.flags.glueGiven },
{ id: 'swift',label: 'Swift Hands',gloss: 'tangan cepat',test:()=>(G.stats.elapsed||999)<=120 },
{ id: 'gust_rider',label: 'Gust Rider',gloss: 'penunggang hembusan',test:()=> !!G.flags.gustCaught&&(G.flags.gustTries||0)<=1 },
{ id: 'ribbon_dancer',label: 'Ribbon Dancer',gloss: 'penari pita',test:()=> !!G.flags.ribbonTied },
{ id: 'whole',label: 'Whole Story',gloss: 'cerita utuh',test:()=> QUESTS.every((q)=> q.done())},
];
export function runRank(){
const hints=G.stats.hints||0;
const tries=(G.tailTries||0)+(G.flags.gustTries||0);
const secs=G.stats.elapsed||999;
if(hints===0&&tries<=1&&secs<=240)return 'S';
if(hints<=2&&tries<=3)return 'A';
return 'B';
}
export const ITEM_DESC={
marbles: 'Blue Marbles — Sinta\'s favourite marble. Grandmother keeps it safe. (Kelereng biru kesayangan.)',
paper: 'Kite Paper — light, strong coloured paper for the patch. (Kertas layangan warna untuk tambalan.)',
glue: 'Glue — kite glue from Pak Bimo\'s dusty crate. (Lem layangan dari peti Pak Bimo.)',
needle: 'Needle — for mending Grandfather\'s kite. (Jarum untuk menjahit layangan Kakek.)',
thread: 'Thread — kite thread, wound neat and strong. (Benang layangan yang kuat.)',
sewingKit: 'Sewing Kit — needle and thread, ready. Use it on the kite. (Set jahit siap pakai.)',
tail: 'Kite Tail — its right length depends on today\'s wind. (Panjang ekor mengikuti angin.)',
spool: 'Thread Spool — Grandfather\'s kite string, still strong. (Gulungan benang Kakek.)',
ribbon: 'Market Ribbon — a free festival ribbon for the kite\'s tail. (Pita festival untuk ekor layangan.)',
};
export function endingVariant(){
if(G.flags.ribbonTied)return{
n: 3,title: 'Ribbon Dancer',
epilogue: 'The market ribbon streams from the kite\'s tail — the whole festival looks up as it dances.',
gloss: 'Pita pasar berkibar di ekor layangan — seluruh festival menengadah saat ia menari.',
};
if(G.flags.trade_windHelp)return{
n: 2,title: 'Patient Winder',
epilogue: 'Three patient turns of thread, one flying kite — your patience is what lifted it.',
gloss: 'Tiga putaran benang, satu layangan terbang — kesabaranmu yang menerbangkannya.',
};
return{
n: 1,title: 'Wind Weaver',
epilogue: 'The blue marble stays in Grandmother\'s drawer — and Grandfather\'s kite dances over Bukit Angin again.',
gloss: 'Kelereng biru tetap di laci Nenek — layangan Kakek menari lagi di langit Bukit Angin.',
};
}
const SAVE_KEY='kite-maker-save-v1';
export function saveGame(){
try{
localStorage.setItem(SAVE_KEY,JSON.stringify({
flags: G.flags,inventory: G.inventory,scene: G.scene,chapter: G.chapter,
objective: G.objective,stats: G.stats,tailLength: G.tailLength,
windSpoolCount: G.windSpoolCount,
}));
}catch(e){ }
}
export function loadGame(){
try{
const raw=localStorage.getItem(SAVE_KEY);
return raw?JSON.parse(raw):null;
}catch(e){ return null;}
}
export function applySave(save){
if(!save)return false;
G.flags=save.flags||{};
G.inventory=save.inventory||[];
G.scene=save.scene||'workshop';
G.chapter=save.chapter||1;
G.objective=save.objective||G.objective;
G.stats=save.stats||G.stats;
G.tailLength=save.tailLength||0;
G.windSpoolCount=save.windSpoolCount||0;
G.onboarding=false;
return true;
}
let hotspotsLit=false;
export function toggleHotspots(){ hotspotsLit=!hotspotsLit;return hotspotsLit;}
export function areHotspotsLit(){ return hotspotsLit;}
let journalOpen=false;
export function setJournalOpen(v){ journalOpen=!!v;return journalOpen;}
export function toggleJournal(){ journalOpen=!journalOpen;return journalOpen;}
export function isJournalOpen(){ return journalOpen;}
export function questProgress(){
const done=QUESTS.filter((q)=> q.done()).length;
return{ done,total: QUESTS.length,pct: Math.round((done/QUESTS.length)*100)};
}
export function questSignature(){
return QUESTS.map((q)=>(q.done()?'1':'0')).join('');
}
export function earnedAchievements(){
return ACHIEVEMENTS.filter((a)=>{ try{ return a.test();}catch(e){ return false;}});
}
export function renderJournal(){
const p=questProgress();
const counter=document.getElementById('quest-progress');
if(counter)counter.textContent='Puzzles '+p.done+'/'+p.total+' · '+p.pct+'%';
const panel=document.getElementById('journal-panel');
if(!panel)return;
panel.style.display=journalOpen?'block':'none';
if(!journalOpen)return;
const bar=document.getElementById('journal-bar-fill');
if(bar)bar.style.width=p.pct+'%';
const head=document.getElementById('journal-progress');
if(head)head.textContent='Puzzles '+p.done+'/'+p.total+' · '+p.pct+'%';
const list=document.getElementById('journal-list');
if(list){
const subs=[
['Examine the torn kite',!!G.flags.sawTear],
['Stack the crates small → medium → large',!!G.flags.crateDone],
['Choose a patch colour',!!G.flags.paperColorName],
['Ask about glue, search the back crates',!!G.flags.glueGiven],
['Show the mended kite to Grandmother',!!G.flags.showedKite],
['Tie the market ribbon to the tail',!!G.flags.ribbonTied],
];
const item=(label,done,sub)=> '<li class="'+(done?'quest-done':'')+(sub?' quest-sub':'')+'"><span class="quest-mark">'+(done?'✓':'○')+'</span> '+label+'</li>';
list.innerHTML=QUESTS.map((q)=> item(q.label+' <span class="quest-gloss">('+q.gloss+')</span>',q.done(),false)).join('')
+ '<li class="quest-head">Steps along the way</li>'
+ subs.map((s)=> item(s[0],s[1],true)).join('')
+ '<li class="quest-head">Choices remembered</li>'
+(G.stats.choices.length?G.stats.choices.map((c)=> item(c,true,true)).join(''):item('none yet',false,true));
}
}
