const HOME_TRACKS=[
 {name:"Homer let the Barts out",src:"assets/audio/flashcards-homer.mp3"},
 {name:"Lava Chichen",src:"assets/audio/lava-chichen.mp3"},
 {name:"Raining Tacos",src:"assets/audio/raining-tacos.mp3"},
 {name:"Peaches",src:"assets/audio/peaches.mp3"},
 {name:"Shooting Stars",src:"assets/audio/shooting-stars.mp3"},
 {name:"Brainrot Rap",src:"assets/audio/brainrot-rap.mp3"}
];
let homeAudio=null,homeTrack=0,homePlaying=false,homeStarting=false,homeGeneration=0;
let homeMotionRequested=false,homeMotionListening=false,homeMotionMessage="",homePlayMessage="";
let homeMotionLast=null,homeShakeHit=0,homeShakeCooldown=0;
function homeMusicMarkup(){return `<div class="home-music" aria-label="Spelletjes en muziek"><div class="home-music-buttons"><button class="btn home-game-launch" id="openSnakeGame" type="button" aria-label="Slangenspel openen" title="Slangenspel">🐍</button><button class="btn home-game-launch" id="open2048Game" type="button" aria-label="2048 openen" title="2048">🔢</button><button class="btn" id="homeMusicPlay" aria-pressed="false">▶️ Music</button><button class="btn" id="homeMusicPause" aria-label="Pauzeren" title="Pauzeren">⏸️</button><button class="btn" id="homeMusicNext" aria-label="Volgend nummer" title="Volgend nummer">⏭️</button></div></div>`}
function openHomeGame(game){
 if(!homeMusicAllowed())return;
 const settings=game==="snake"?{title:"🐍 Snake",src:"assets/games/snake/index.html?v=1.095"}:{title:"🔢 2048",src:"assets/games/2048/index.html?v=1.095"};
 document.getElementById("homeGameOverlay")?.remove();
 const overlay=document.createElement("div");overlay.className="home-game-overlay";overlay.id="homeGameOverlay";
 overlay.innerHTML=`<section class="home-game-dialog" role="dialog" aria-modal="true" aria-labelledby="homeGameTitle"><header class="home-game-heading"><strong id="homeGameTitle">${settings.title}</strong><button class="btn home-game-close" id="homeGameClose" type="button">Sluiten ✕</button></header><iframe class="home-game-frame" src="${settings.src}" title="${settings.title}" allow="gamepad"></iframe></section>`;
 document.body.appendChild(overlay);
 const close=()=>{overlay.remove();document.getElementById(game==="snake"?"openSnakeGame":"open2048Game")?.focus({preventScroll:true})};
 document.getElementById("homeGameClose").addEventListener("click",close);
 overlay.addEventListener("click",event=>{if(event.target===overlay)close()});
 overlay.addEventListener("keydown",event=>{if(event.key==="Escape"){event.preventDefault();close()}});
 document.getElementById("homeGameClose").focus({preventScroll:true})
}
function homeMusicUpdate(){
 const button=document.getElementById("homeMusicPlay");if(!button)return;
 button.setAttribute("aria-pressed",String(homePlaying));button.setAttribute("aria-busy",String(homeStarting));
 button.title=homePlayMessage||homeMotionMessage||"Afspelen · schud voor het volgende nummer";
 button.setAttribute("aria-label",homePlayMessage||"Muziek afspelen");
 document.getElementById("homeMusicPause").disabled=!homePlaying&&!homeStarting
}
function homeMusicAllowed(){return state.view==="home"&&!document.hidden&&!state.modal}
function homeMusicPause(){
 homeGeneration++;homePlaying=false;homeStarting=false;homePlayMessage="";homeMotionLast=null;homeShakeHit=0;
 if(homeAudio)homeAudio.pause();homeMusicUpdate()
}
function homeMusicPlay(){
 if(!homeMusicAllowed())return;
 const generation=++homeGeneration;
 if(!homeAudio){homeAudio=new Audio();homeAudio.preload="none";homeAudio.loop=true;
  homeAudio.addEventListener("error",()=>{homePlaying=false;homeStarting=false;homePlayMessage="Laden mislukt. Tik op ▶️ om opnieuw te proberen.";homeMusicUpdate()});
 }
 const src=HOME_TRACKS[homeTrack].src;
 if(homeAudio.dataset.track!==src){homeAudio.src=src;homeAudio.dataset.track=src}
 homeAudio.volume=MUSIC_LEVELS[audioSettings.musicLevel].volume;homeAudio.loop=true;
 homeStarting=true;homePlayMessage="";homeMusicUpdate();
 // Call play directly within the tap; do not await motion permission first.
 homeAudio.play().then(()=>{if(generation!==homeGeneration)return;if(!homeMusicAllowed()){homeMusicPause();return}homeStarting=false;homePlaying=true;homeMusicUpdate()}).catch(error=>{
  if(generation!==homeGeneration)return;homeStarting=false;homePlaying=false;
  homePlayMessage=error.name==="NotAllowedError"?"Tik op ▶️ om verder te spelen.":"Laden mislukt. Tik op ▶️ om opnieuw te proberen.";homeMusicUpdate()
 })
}
function homeMusicNext(){if(!homeMusicAllowed())return;homeTrack=(homeTrack+1)%HOME_TRACKS.length;homeMusicPlay()}
function homeMotionEnable(){
 if(homeMotionRequested)return;homeMotionRequested=true;
 if(!window.isSecureContext||!window.DeviceMotionEvent){homeMotionMessage="Gebruik ⏭️ om van nummer te wisselen.";homeMusicUpdate();return}
 const listen=()=>{if(!homeMotionListening){window.addEventListener("devicemotion",homeMotionHandler);homeMotionListening=true}homeMotionMessage="Schud voor het volgende nummer · of tik op ⏭️";homeMusicUpdate()};
 const denied=()=>{homeMotionMessage="Schudden niet beschikbaar. Gebruik ⏭️.";homeMusicUpdate()};
 try{if(typeof DeviceMotionEvent.requestPermission==="function")DeviceMotionEvent.requestPermission().then(result=>result==="granted"?listen():denied()).catch(denied);else listen()}catch(error){denied()}
}
function homeMotionHandler(event){
 if(!homePlaying||!homeMusicAllowed()){homeMotionLast=null;homeShakeHit=0;return}
 const a=event.accelerationIncludingGravity;if(!a||![a.x,a.y,a.z].every(Number.isFinite))return;
 const now=performance.now(),previous=homeMotionLast;homeMotionLast={x:a.x,y:a.y,z:a.z,at:now};
 if(!previous||now-previous.at>300||now<homeShakeCooldown)return;
 const delta=Math.hypot(a.x-previous.x,a.y-previous.y,a.z-previous.z);
 if(delta<15)return;
 if(homeShakeHit&&now-homeShakeHit<650){homeShakeHit=0;homeShakeCooldown=now+2000;homeMusicNext()}else homeShakeHit=now
}
function homeMusicHandlers(){
 if(!homeMusicAllowed()){if(homePlaying||homeStarting)homeMusicPause();return}
 document.getElementById("openSnakeGame")?.addEventListener("click",()=>openHomeGame("snake"));
 document.getElementById("open2048Game")?.addEventListener("click",()=>openHomeGame("2048"));
 document.getElementById("homeMusicPlay")?.addEventListener("click",()=>{if(!homePlaying&&!homeStarting)homeMusicPlay();homeMotionEnable()});
 document.getElementById("homeMusicPause")?.addEventListener("click",homeMusicPause);
 document.getElementById("homeMusicNext")?.addEventListener("click",()=>{homeMusicNext();homeMotionEnable()});homeMusicUpdate()
}
async function homeArcadeBoards(game){
 const allowed=game==="snake"?["easy","medium","hard"]:[null];
 const results=await Promise.all(allowed.map(async difficulty=>{
  let query=db.from("arcade_scores").select("player_name,game,difficulty,score,moves,created_at").eq("game",game).order("score",{ascending:false}).order("created_at",{ascending:true}).limit(5);
  query=difficulty?query.eq("difficulty",difficulty):query.is("difficulty",null);
  const {data,error}=await query;if(error)throw error;
  return [difficulty||"2048",data||[]]
 }));
 return Object.fromEntries(results)
}
window.addEventListener("message",async event=>{
 if(event.origin!==location.origin||event.data?.channel!=="kievit-arcade")return;
 const frame=document.querySelector("#homeGameOverlay .home-game-frame");
 if(!frame||event.source!==frame.contentWindow)return;
 const {action,game,difficulty,requestId,playerName,score,moves}=event.data;
 if(!["snake","2048"].includes(game)||!["load","save"].includes(action))return;
 const reply=payload=>event.source.postMessage({channel:"kievit-arcade",action,requestId,...payload},location.origin);
 try{
  if(action==="save"){
   const name=String(playerName||"").trim().replace(/\s+/g," ");
   const validDifficulty=game==="snake"?["easy","medium","hard"].includes(difficulty):difficulty===null||difficulty===undefined;
   if(!name||Array.from(name).length>20||!Number.isSafeInteger(score)||score<0||!validDifficulty){reply({status:"error",message:"Controleer je naam en score en probeer opnieuw."});return}
   if(game==="2048" && moves!==null && moves!==undefined && (!Number.isSafeInteger(moves)||moves<0||moves>10000000)){reply({status:"error",message:"Controleer het aantal stappen."});return}
   const record={game,difficulty:game==="snake"?difficulty:null,player_name:name,score};
   if(game==="2048" && Number.isSafeInteger(moves)) record.moves=moves;
   const {error}=await db.from("arcade_scores").insert(record);
   if(error)throw error
  }
  reply({status:"ok",boards:await homeArcadeBoards(game)})
 }catch(error){
  console.warn("Arcade leaderboard unavailable:",error);
  reply({status:"error",message:"Ranglijst niet beschikbaar. Voer eerst het meegeleverde Supabase SQL-bestand uit en probeer opnieuw."})
 }
});
document.addEventListener("visibilitychange",()=>{if(document.hidden)homeMusicPause()});
window.addEventListener("pagehide",homeMusicPause);

