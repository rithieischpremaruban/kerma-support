// Demo tour: a bar at the bottom of the real product. Next runs each scenario live in the Support Center,
// then moves to the back office. State lives in localStorage so it survives page changes. Staff only.
(function(){
  const KEY="ks_tour";
  const RUN=(t)=>({run:{send:t}});
  const STEPS=[
    {page:"/portal",title:"One place for every support request",text:"Operators paste a round ID or describe the problem in their own language. No forms, no categories.",hl:".composer",run:{fresh:1}},
    {page:"/portal",title:"A game question",text:"Answered from Kerma's game data. Every number is checked against that data before the operator sees it.",...RUN("What's the RTP and max win of Scorching Stampede?")},
    {page:"/portal",title:"A player says a win was not paid",text:"The assistant reads the round and the wallet steps and states the verdict first. The round history and the replay are the proof. The request closes itself.",hl:".verdict",...RUN("Player says round 67827915-1cb5-4118-ba66-78d24fb7e95a was not paid")},
    {page:"/portal",title:"A win the wallet refused",text:"The money is still owed, so the assistant explains why and drafts a request. The operator sends it; a person at Kerma decides how it is settled.",hl:".pv",...RUN("Player says round dc424ded-f5eb-4024-9dda-d57f12c9e5df was not paid")},
    {page:"/portal",title:"A bet that failed",text:"The operator's wallet did not answer in time. The round shows the bet was cancelled and the player was not charged.",hl:".verdict",...RUN("Round cfeef0d0-1338-41d7-86ed-fd7f405bda42 failed, was the player charged?")},
    {page:"/portal",title:"No round ID",text:"When something is missing, the assistant asks for exactly that, the way an engineer would.",...RUN("A player says his win did not arrive")},
    {page:"/portal",title:"Another operator's round",text:"Lookups are limited to the operator's own wallets on the server. A round from someone else is refused before anything is read.",...RUN("Please check round 15c11221-a467-48d7-8386-f9f4c1b70c71")},
    {page:"/portal",title:"A configuration change",text:"The assistant never changes settings. It asks what is missing and turns the message into a complete request for Kerma's tech team.",...RUN("We need a change: RTP for Scorching Stampede")},
    {page:"/portal",title:"A game is down",text:"Outages go to the top of the queue. While one is open, every operator sees it as a known issue and does not need to report it again.",hl:"#known",...RUN("Olympus Rising is not loading for any of our players since 10 minutes")},
    {page:"/portal",title:"Many rounds at once",text:"Up to 25 rounds in one message. Each is checked; only the ones that need a person go to Kerma.",hl:".bulk",...RUN("Please check these rounds: cb3a87e1-613b-4715-b173-ec9e4760581e, fc5ad604-4b47-45db-8991-f59ffdc9f86d, dc424ded-f5eb-4024-9dda-d57f12c9e5df")},
    {page:"/portal",title:"Following a request",text:"After sending, the operator sees where the request stands and when the answer is due, next to what was sent to Kerma.",hl:".track",run:{open:"KS-00002"}},
    {page:"/portal",title:"Closing or reopening",text:"Operators confirm an answer or reopen the request. A reopen sets a new due time and alerts Kerma in Slack.",hl:".fb",run:{open:"KS-00004"}},
    {page:"/portal",title:"Three languages",text:"The Support Center is in English, Spanish and Portuguese. Replies follow the language the operator writes in.",run:{lang:"es"},leave:{lang:"en"}},
    {page:"/console",title:"Kerma's side",text:"Everything that needs a person, ordered by deadline. Each request arrives with the round already checked.",hl:"table,.tt"},
    {page:"/console?t=KS-00002",title:"One request in detail",text:"The round, what the wallet answered and the full history. Kerma approves or edits the reply before anything is sent.",hl:".panel"},
    {page:"/knowledge",title:"Where the answers come from",text:"Built from what Kerma's engineers already answer in Slack and Telegram. New entries wait for approval; internal entries are never shown to operators."},
    {page:"/issues",title:"What the requests add up to",text:"Reports are counted per game and per 1,000 players, so a product problem shows up before it becomes a pile of tickets."},
    {page:"/operators",title:"Channels per operator",text:"The Support Center, Slack and Telegram. In Telegram the system only reads; it never writes there."},
    {page:"/insights",title:"How much the assistant can do alone",text:"Every prepared answer a person sends unchanged, edits or drops is counted per kind of request. A kind may answer on its own only after 20 unchanged answers in a row. Money, settings and outages always stay with a person.",hl:"#review"},
    {page:"/",title:"Summary",text:"Answers backed by round data in seconds. Everything else arrives prepared for a person. Nothing is sent, changed or paid without Kerma."}
  ];
  const get=()=>{try{return JSON.parse(localStorage.getItem(KEY)||"null")}catch(e){return null}};
  const put=v=>{try{v?localStorage.setItem(KEY,JSON.stringify(v)):localStorage.removeItem(KEY)}catch(e){}};
  const here=()=>location.pathname.replace(/\.html$/,"").replace(/\/index$/,"/")||"/";
  const pathOf=p=>p.split("?")[0];
  let st=get(), bar=null, hlTimer=null;

  function css(){
    if(document.getElementById("ks-tour-css"))return;
    const s=document.createElement("style");s.id="ks-tour-css";
    s.textContent=`html.touring body{padding-bottom:76px}
html.touring .shell{height:calc(100dvh - 76px)!important}
#ks-tour{position:fixed;left:0;right:0;bottom:0;z-index:200;background:#fff;border-top:1px solid #1c2430;font-family:var(--font,system-ui);color:#1c2430}
#ks-tour .in{max-width:1180px;margin:0 auto;height:76px;display:grid;grid-template-columns:auto 1fr auto;gap:22px;align-items:center;padding:0 24px}
#ks-tour .n{font-family:var(--mono,ui-monospace);font-size:12px;color:#727c8b;white-space:nowrap}
#ks-tour .n b{color:#1c2430;font-weight:500}
#ks-tour .tx{min-width:0}
#ks-tour .tx b{display:block;font-size:15px;font-weight:600;line-height:1.3}
#ks-tour .tx span{display:block;font-size:13.5px;color:#4a5463;line-height:1.4;overflow:hidden;text-overflow:ellipsis;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
#ks-tour .act{display:flex;gap:8px;align-items:center}
#ks-tour button{font:inherit;font-size:13.5px;height:36px;padding:0 14px;border-radius:4px;cursor:pointer;border:0}
#ks-tour .bk{background:#fff;box-shadow:inset 0 0 0 1px #cdd3db;color:#1c2430}
#ks-tour .nx{background:#1c2430;color:#fff;min-width:88px}
#ks-tour .x{background:none;color:#727c8b;padding:0 8px}
#ks-tour button:disabled{opacity:.4;cursor:default}
#ks-tour .pg{position:absolute;left:0;top:-1px;height:2px;background:#1c2430;transition:width .3s ease}
.ks-hl{outline:2px solid #2d4f8a!important;outline-offset:4px!important;transition:outline-color .2s}
@media(max-width:820px){#ks-tour .in{grid-template-columns:1fr auto;gap:12px;padding:0 14px}#ks-tour .n{display:none}#ks-tour .x{display:none}}
@media(prefers-reduced-motion:reduce){#ks-tour .pg{transition:none}}`;
    document.head.appendChild(s);
  }
  function draw(){
    const s=STEPS[st.i];
    if(!bar){bar=document.createElement("div");bar.id="ks-tour";bar.setAttribute("role","region");bar.setAttribute("aria-label","Demo tour");document.body.appendChild(bar);}
    bar.innerHTML='<div class="pg" style="width:'+((st.i+1)/STEPS.length*100)+'%"></div><div class="in"><span class="n"><b>'+(st.i+1)+"</b> of "+STEPS.length+'</span><div class="tx"><b></b><span></span></div><div class="act"><button class="bk" type="button">Back</button><button class="nx" type="button">'+(st.i===STEPS.length-1?"End tour":"Next")+'</button><button class="x" type="button" aria-label="End tour" title="End tour">End</button></div></div>';
    bar.querySelector(".tx b").textContent=s.title;bar.querySelector(".tx span").textContent=s.text;
    bar.querySelector(".bk").disabled=st.i===0;
    bar.querySelector(".bk").onclick=()=>go(st.i-1);
    bar.querySelector(".nx").onclick=()=>st.i===STEPS.length-1?end():go(st.i+1);
    bar.querySelector(".x").onclick=end;
    document.documentElement.classList.add("touring");
  }
  function clearHl(){clearInterval(hlTimer);document.querySelectorAll(".ks-hl").forEach(e=>e.classList.remove("ks-hl"));}
  function highlight(sel){
    clearHl();if(!sel)return;let n=0;
    hlTimer=setInterval(()=>{
      const all=[...document.querySelectorAll(sel)].filter(e=>e.offsetParent!==null||e.getClientRects().length);
      const e=all[all.length-1];
      if(e){clearInterval(hlTimer);e.classList.add("ks-hl");e.scrollIntoView({block:"center",behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"});}
      else if(++n>120)clearInterval(hlTimer);
    },250);
  }
  function act(s){
    const D=window.KSDemo;const r=s.run||{};
    if(pathOf(s.page)==="/portal"){
      if(!D){setTimeout(()=>act(s),300);return;}
      if(!D.ready()){setTimeout(()=>act(s),400);return;}
      if(r.fresh)D.fresh();
      if(r.send)D.send(r.send);
      if(r.open)D.open(r.open);
      if(r.lang)D.lang(r.lang);
    }
    highlight(s.hl);
  }
  function go(i){
    const prev=STEPS[st.i];
    if(prev&&prev.leave&&prev.leave.lang&&window.KSDemo)window.KSDemo.lang(prev.leave.lang);
    st.i=Math.max(0,Math.min(STEPS.length-1,i));put(st);
    const s=STEPS[st.i];
    const want=s.page, wantPath=pathOf(want), wantQ=want.includes("?")?want.slice(want.indexOf("?")):"";
    if(here()!==wantPath||(wantQ&&location.search!==wantQ)){st.pending=true;put(st);location.href=want;return;}
    draw();act(s);
  }
  function end(){const s=STEPS[st.i];if(s&&s.leave&&s.leave.lang&&window.KSDemo)window.KSDemo.lang(s.leave.lang);put(null);st=null;clearHl();if(bar)bar.remove();bar=null;document.documentElement.classList.remove("touring");}
  const BO=STEPS.findIndex(x=>x.page!=="/portal");
  function start(from){const i=from==="bo"?BO:0;st={i};put(st);go(i);}
  window.KSTour={start,end};
  // The tour only shows once someone is signed in: never on a sign in screen
  const signedIn=()=>{const ok=k=>{try{const v=JSON.parse(localStorage.getItem(k)||"null");return !!(v&&v.exp>Date.now())}catch(e){return false}};
    if(document.body.classList.contains("locked")||document.querySelector(".auth:not([hidden]),#auth:not([hidden]),#oplogin:not([hidden])"))return false;
    return ok("ks_staff")||ok("ks_session");};
  function boot(){
    css();
    if(!signedIn()){setTimeout(boot,700);return;}
    const q=new URLSearchParams(location.search).get("tour");
    if(q==="1"||q==="bo"){history.replaceState(null,"",location.pathname+location.search.replace(/[?&]tour=(1|bo)/,"").replace(/^&/,"?"));start(q==="bo"?"bo":0);return;}
    st=get();if(!st)return;
    draw();
    if(st.pending){st.pending=false;put(st);act(STEPS[st.i]);}
  }
  document.addEventListener("keydown",e=>{if(!st||!bar)return;if(e.target.closest&&e.target.closest("input,textarea,select,[contenteditable]"))return;
    if(e.key==="ArrowRight"){e.preventDefault();st.i===STEPS.length-1?end():go(st.i+1);}else if(e.key==="ArrowLeft"){e.preventDefault();go(st.i-1);}else if(e.key==="Escape"&&!document.querySelector(".menu:not([hidden]),.panel.open"))end();});
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",boot);else boot();
})();
