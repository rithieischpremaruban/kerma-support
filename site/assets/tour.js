// Demo tour: a callout with an arrow points at the exact part of the real product it explains, and the rest is dimmed.
// Next walks through the points of a scenario, then runs the next scenario live. State lives in localStorage so it
// survives page changes. Shown to signed in people only.
(function(){
  const KEY="ks_tour";
  const P=(sel,text,o)=>Object.assign({sel,text},o||{});
  const STEPS=[
    {page:"/portal",title:"One place for every support request",run:{fresh:1},pts:[
      P("#form","Operators write here: a round ID, or the problem in their own words, in any language. There is no form and no category to pick."),
      P("#topics","The most common requests are one click away. In this demo each card runs a real scenario against real round data.",{opt:1}),
      P("#tickets","Every request of this operator with its status and when the answer is due. Nothing gets lost in a chat channel.",{opt:1})]},
    {page:"/portal",title:"A game question",run:{send:"What's the RTP and max win of Scorching Stampede?"},pts:[
      P(".m-bot","Answered in seconds from Kerma's game sheet. The figures are quoted from the data, and every number is checked against it before the operator sees the answer."),
      P(".sugg","Likely follow up questions, one click each.",{opt:1})]},
    {page:"/portal",title:"A player says a win was not paid",run:{send:"Player says round 67827915-1cb5-4118-ba66-78d24fb7e95a was not paid"},pts:[
      P(".verdict","The verdict comes first: this round was settled. The operator has the answer in one line."),
      P(".rcard","The round as Kerma recorded it: game, bet, win and result, read live when the operator asked."),
      P(".rhist","The proof. Each wallet step of the round and what the operator's wallet answered. Click to open it.",{opt:1}),
      P("#tickets .req[aria-current=\"true\"]","Nothing is owed, so the request is logged as solved. No person at Kerma had to touch it.",{opt:1,pick:"first"})]},
    {page:"/portal",title:"A win the wallet refused",run:{send:"Player says round dc424ded-f5eb-4024-9dda-d57f12c9e5df was not paid"},pts:[
      P(".verdict","Here the verdict is different: the win is still owed, because the operator's wallet refused the credit."),
      P(".pv","Money is involved, so the assistant does not decide. It drafts a request with the round facts already filled in. Nothing is sent yet."),
      P(".pv-q","The questions an engineer would otherwise ask back, answered with one click before sending.",{opt:1}),
      P(".pv-a .go","The operator sends it. From here a person at Kerma decides how the credit is settled.")]},
    {page:"/portal",title:"A bet that failed",run:{send:"Round cfeef0d0-1338-41d7-86ed-fd7f405bda42 failed, was the player charged?"},pts:[
      P(".verdict","The operator's wallet did not answer in time, so the bet was cancelled."),
      P(".rhist","The wallet steps show it: the bet was rolled back and the player was not charged.",{opt:1})]},
    {page:"/portal",title:"No round ID",run:{send:"A player says his win did not arrive"},pts:[
      P(".m-bot","When something is missing the assistant asks for exactly that, the way an engineer would. It does not guess and it does not open an empty ticket."),
      P(".sugg","Typical answers the operator can click, including \"I don't have the round ID\".",{opt:1})]},
    {page:"/portal",title:"Another operator's round",run:{send:"Please check round 15c11221-a467-48d7-8386-f9f4c1b70c71"},pts:[
      P(".m-bot","This round belongs to another operator. Lookups are limited to the operator's own wallets on the server, so it is refused before anything is read.")]},
    {page:"/portal",title:"A configuration change",run:{send:"We need a change: RTP for Scorching Stampede"},pts:[
      P(".m-bot","The assistant never changes a setting. It names the current value from the game data and asks for what is missing: which RTP, which brands."),
      P(".sugg","The valid answers come from Kerma's data, so the operator picks instead of typing.",{opt:1})]},
    {page:"/portal",title:"A game is down",run:{send:"Olympus Rising is not loading for any of our players since 10 minutes"},pts:[
      P(".pv","An outage is drafted at once, even with details missing. It goes to the top of Kerma's queue."),
      P(".pv-q","Two questions set the priority. \"All players\" makes it a P1 with a 15 minute deadline.",{opt:1}),
      P("#known","While an outage is open, every operator sees it here and does not need to report it again.",{opt:1})]},
    {page:"/portal",title:"Many rounds at once",run:{send:"Please check these rounds: cb3a87e1-613b-4715-b173-ec9e4760581e, fc5ad604-4b47-45db-8991-f59ffdc9f86d, dc424ded-f5eb-4024-9dda-d57f12c9e5df"},pts:[
      P(".bulk","Up to 25 rounds in one message. Each one is checked and gets its own verdict."),
      P(".pv","Only the rounds that need a person go to Kerma, together in one request.",{opt:1})]},
    {page:"/portal",title:"Following a request",run:{open:"KS-00002"},pts:[
      P(".track","After sending, the operator sees where the request stands and when the answer is due."),
      P(".sent","Exactly what Kerma received, so nobody has to ask what was reported.",{opt:1}),
      P("#teta","The operator can close the request the moment it is solved on their side.",{opt:1})]},
    {page:"/portal",title:"Closing or reopening",run:{open:"KS-00004"},pts:[
      P(".fb","The operator confirms the answer or reopens the request. A reopen sets a new due time and alerts Kerma in Slack.")]},
    {page:"/portal",title:"Three languages",run:{lang:"es"},leave:{lang:"en"},pts:[
      P("#tickets","The whole Support Center switches to Spanish or Portuguese. Replies follow the language the operator writes in.")]},
    {page:"/console",title:"Kerma's side: the queue",pts:[
      P("#stats","What matters right now: how many requests need a person, the open P1 and P2, the next deadline, and how many the assistant solved alone."),
      P("#list tbody tr","One row per request that needs a person, ordered by deadline. The round is already checked when it arrives.",{pick:"first"}),
      P("#filters","One click to see only what waits for approval or only the critical ones.",{opt:1}),
      P("#blocked","Attempts to look up another operator's round are logged here.",{opt:1})]},
    {page:"/console?t=KS-00002",title:"One request in detail",pts:[
      P("#pbody .now","The three things anyone needs first: who the request waits on, when the answer is due, and who owns it."),
      P("#pbody table","The issue with its proof: the wallet steps of the round and the wallet's own answer. Nobody has to open ClickHouse."),
      P("#pbody .note.warn","What to do now, in plain steps. Money is involved, so nothing reaches the operator until a person approves.",{opt:1,pick:"first"}),
      P("#prep","The answer the assistant prepared. Edit it here if it is not right."),
      P("#psave","Only this click sends it to the operator. Slack has the same button.")]},
    {page:"/knowledge",title:"Where the answers come from",pts:[
      P("#kstats","The assistant answers only from entries that are live. New ones found in Slack, Telegram and ClickHouse wait here."),
      P("#list .kok","A person reads the entry and approves it. From that moment the assistant uses it.",{opt:1,pick:"first"}),
      P("#new","The team can add its own entries. Entries marked internal are never shown to an operator.",{opt:1})]},
    {page:"/issues",title:"What the requests add up to",pts:[
      P("#kpis","Every report is counted, whatever channel it came from."),
      P("#bygame","Per game, so a product problem shows up before it becomes a pile of tickets.",{opt:1}),
      P("#xls","Export for the product and tech teams.",{opt:1})]},
    {page:"/operators",title:"Channels per operator",pts:[
      P(".tt .trow","Each operator with its wallets and channels: Support Center, Slack and Telegram. In Telegram the system only reads; it never writes there.",{pick:"first"}),
      P("#newop","A new operator is set up here, with the wallets it is allowed to look up.",{opt:1})]},
    {page:"/insights",title:"How much the assistant can do alone",pts:[
      P("#review tbody tr","Every prepared answer a person sends unchanged, edits or drops is counted here, per kind of request. A kind may answer on its own only after 20 unchanged answers in a row.",{pick:"first"}),
      P("#review tbody tr:nth-child(2)","Money, settings and outages are fixed in the code: always checked by a person, whatever the numbers say.",{opt:1,pick:"first"})]},
    {page:"/",title:"Summary",pts:[
      P("#need","What needs a person right now, on one page.",{opt:1}),
      {text:"Answers backed by round data in seconds. Everything else arrives prepared for a person. Nothing is sent, changed or paid without Kerma."}]}
  ];
  const get=()=>{try{return JSON.parse(localStorage.getItem(KEY)||"null")}catch(e){return null}};
  const put=v=>{try{v?localStorage.setItem(KEY,JSON.stringify(v)):localStorage.removeItem(KEY)}catch(e){}};
  const here=()=>location.pathname.replace(/\.html$/,"").replace(/\/index$/,"/")||"/";
  const pathOf=p=>p.split("?")[0];
  const calm=()=>matchMedia("(prefers-reduced-motion: reduce)").matches;
  let st=get(), card=null, spot=null, tick=null, target=null, waitT=null, token=0, justRan=false, picked=false;

  function css(){
    if(document.getElementById("ks-tour-css"))return;
    const s=document.createElement("style");s.id="ks-tour-css";
    s.textContent=`#ks-spot{position:fixed;z-index:9998;pointer-events:none;border-radius:8px;box-shadow:0 0 0 2px #1c2430,0 0 0 5px #fff,0 0 0 200vmax rgba(28,36,48,.5);transition:left .22s ease,top .22s ease,width .22s ease,height .22s ease,opacity .2s;opacity:0}
#ks-card{position:fixed;z-index:9999;width:348px;max-width:calc(100vw - 16px);box-sizing:border-box;background:#1c2430;color:#fff;border-radius:8px;padding:16px 18px 14px;font-family:var(--font,system-ui);box-shadow:0 12px 32px rgba(28,36,48,.28);transition:left .22s ease,top .22s ease}
#ks-card .k{display:flex;justify-content:space-between;font-family:var(--mono,ui-monospace);font-size:11.5px;color:#9aa6b8;margin-bottom:8px}
#ks-card h4{margin:0 0 6px;font-size:15.5px;font-weight:600;line-height:1.3;color:#fff}
#ks-card p{margin:0;font-size:14px;line-height:1.5;color:#dfe5ee}
#ks-card .w{display:flex;align-items:center;gap:8px;margin-top:10px;font-size:13px;color:#9aa6b8}
#ks-card .w i{width:12px;height:12px;border-radius:50%;border:2px solid #9aa6b8;border-top-color:transparent;animation:ks-spin .8s linear infinite}
@keyframes ks-spin{to{transform:rotate(360deg)}}
#ks-card .act{display:flex;gap:8px;align-items:center;margin-top:14px}
#ks-card button{font:inherit;font-size:13.5px;height:34px;padding:0 14px;border-radius:4px;cursor:pointer;border:0}
#ks-card .bk{background:none;box-shadow:inset 0 0 0 1px #56627a;color:#fff}
#ks-card .nx{background:#fff;color:#1c2430;font-weight:600;min-width:84px}
#ks-card .x{background:none;color:#9aa6b8;padding:0 6px;margin-left:auto}
#ks-card button:disabled{opacity:.35;cursor:default}
#ks-card .dots{display:flex;gap:4px;margin-top:12px}
#ks-card .dots i{height:3px;flex:1;border-radius:2px;background:#3a4558}
#ks-card .dots i.on{background:#fff}
#ks-card .ar{position:absolute;width:16px;height:16px;background:#1c2430;transform:rotate(45deg);border-radius:2px}
#ks-card[data-side=right] .ar{left:-7px}
#ks-card[data-side=left] .ar{right:-7px}
#ks-card[data-side=bottom] .ar{top:-7px}
#ks-card[data-side=top] .ar{bottom:-7px}
#ks-card[data-side=none] .ar,#ks-card[data-side=in] .ar{display:none}
@media(max-width:700px){#ks-card{width:auto;left:8px!important;right:8px;top:auto!important;bottom:8px}#ks-card .ar{display:none}}
@media(prefers-reduced-motion:reduce){#ks-spot,#ks-card{transition:none}#ks-card .w i{animation:none}}`;
    document.head.appendChild(s);
  }
  function ui(){
    if(card)return;
    spot=document.createElement("div");spot.id="ks-spot";spot.setAttribute("aria-hidden","true");
    card=document.createElement("div");card.id="ks-card";card.setAttribute("role","dialog");card.setAttribute("aria-label","Demo tour");card.dataset.side="none";
    document.body.append(spot,card);
    document.documentElement.classList.add("touring");
    tick=setInterval(place,160);
    addEventListener("scroll",place,true);addEventListener("resize",place);
  }
  const visible=e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0&&getComputedStyle(e).visibility!=="hidden"};
  const busy=()=>[...document.querySelectorAll(".working")].some(visible);
  function find(pt){
    const all=[...document.querySelectorAll(pt.sel)].filter(visible);
    if(!all.length)return null;
    return (pt.pick||(here()==="/portal"?"last":"first"))==="last"?all[all.length-1]:all[0];
  }
  function render(waiting){
    const s=STEPS[st.i],pt=s.pts[st.p],last=st.i===STEPS.length-1&&st.p===s.pts.length-1;
    card.innerHTML='<span class="ar"></span><div class="k"><span>Step '+(st.i+1)+" of "+STEPS.length+"</span><span>"+(s.pts.length>1?(st.p+1)+" / "+s.pts.length:"")+'</span></div><h4></h4><p></p>'+(waiting?'<div class="w"><i></i>Running this live on real data</div>':"")+'<div class="dots">'+s.pts.map((_,i)=>'<i class="'+(i<=st.p?"on":"")+'"></i>').join("")+'</div><div class="act"><button class="bk" type="button">Back</button><button class="nx" type="button">'+(last?"End tour":"Next")+'</button><button class="x" type="button">End</button></div>';
    card.querySelector("h4").textContent=s.title;card.querySelector("p").textContent=pt.text;
    card.querySelector(".bk").disabled=st.i===0&&st.p===0;
    card.querySelector(".bk").onclick=back;card.querySelector(".nx").onclick=next;card.querySelector(".x").onclick=end;
  }
  function place(){
    if(!card)return;
    const vw=innerWidth,vh=innerHeight,cw=card.offsetWidth,ch=card.offsetHeight,m=16,cl=(v,a,b)=>Math.max(a,Math.min(b,v));
    const none=()=>{spot.style.opacity=0;card.dataset.side="none";card.style.left=Math.max(8,(vw-cw)/2)+"px";card.style.top=Math.max(8,vh-ch-28)+"px";};
    // A page that redraws replaces the element: find it again
    if(target&&!document.contains(target)&&st){const pt=STEPS[st.i].pts[st.p];target=pt.sel?find(pt):null;}
    if(!target||!visible(target)){none();return;}
    const b=target.getBoundingClientRect();
    const r={l:Math.max(b.left-6,4),t:Math.max(b.top-6,4),r:Math.min(b.right+6,vw-4),b:Math.min(b.bottom+6,vh-4)};
    // Stay inside the scrolling area the element lives in, so the frame never runs over the header or the message box
    for(let q=target.parentElement;q&&q!==document.body;q=q.parentElement){const o=getComputedStyle(q);if(/auto|scroll|hidden/.test(o.overflowY+o.overflowX)){const c=q.getBoundingClientRect();r.l=Math.max(r.l,c.left);r.t=Math.max(r.t,c.top);r.r=Math.min(r.r,c.right);r.b=Math.min(r.b,c.bottom);}}
    if(r.b-r.t<8||r.r-r.l<8){none();return;}
    spot.style.left=r.l+"px";spot.style.top=r.t+"px";spot.style.width=(r.r-r.l)+"px";spot.style.height=(r.b-r.t)+"px";spot.style.opacity=1;
    if(vw<=700){card.dataset.side="none";return;}
    const cx=(r.l+r.r)/2,cy=(r.t+r.b)/2;let side,x,y;
    if(vw-r.r>=cw+m+12){side="right";x=r.r+m;y=cy-ch/2;}
    else if(r.l>=cw+m+12){side="left";x=r.l-m-cw;y=cy-ch/2;}
    else if(vh-r.b>=ch+m+12){side="bottom";x=cx-cw/2;y=r.b+m;}
    else if(r.t>=ch+m+12){side="top";x=cx-cw/2;y=r.t-m-ch;}
    else{side="in";x=r.r-cw-14;y=r.b-ch-14;}
    x=cl(x,8,vw-cw-8);y=cl(y,8,vh-ch-8);
    card.style.left=x+"px";card.style.top=y+"px";card.dataset.side=side;
    const ar=card.querySelector(".ar");if(!ar)return;
    ar.style.left=ar.style.top="";
    if(side==="right"||side==="left")ar.style.top=cl(cy-y-8,14,ch-30)+"px";
    else if(side==="top"||side==="bottom")ar.style.left=cl(cx-x-8,14,cw-30)+"px";
  }
  // Find the part of the page this point explains. After a live scenario, wait until the answer is complete.
  function show(dir){
    const my=++token;target=null;clearTimeout(waitT);
    const s=STEPS[st.i],pt=s.pts[st.p];
    if(!pt.sel){render(false);place();return;}
    const ran=justRan,t0=Date.now(),lead=ran?800:0,quiet=lead+(pt.opt?1600:ran?12000:5000);
    render(ran);place();
    (function poll(){
      if(my!==token||!card)return;
      const el=Date.now()-t0,e=el<lead||busy()?null:find(pt);
      if(e){
        justRan=false;target=e;
        e.scrollIntoView({block:e.offsetHeight>innerHeight*.55?"start":"center",inline:"nearest",behavior:calm()?"auto":"smooth"});
        if(ran)render(false);place();return;
      }
      if(el>30000||(!busy()&&el>quiet)){
        justRan=false;
        if(pt.opt){dir<0?back():next();}else{render(false);place();}
        return;
      }
      waitT=setTimeout(poll,200);
    })();
  }
  function act(s){
    const D=window.KSDemo;const r=s.run||{};
    if(pathOf(s.page)==="/portal"){
      // The tour runs as the demo operator: pick it if the operator list is showing, and stay hidden until the Support Center is open
      if(!D||!D.ready()){if(card)card.style.visibility="hidden";const b=!picked&&document.querySelector('#ops [data-op="demo"]');if(b){picked=true;b.click();}setTimeout(()=>act(s),350);return false;}
      if(card)card.style.visibility="";
      if(r.fresh)D.fresh();
      if(r.send)D.send(r.send);
      if(r.open)D.open(r.open);
      if(r.lang)D.lang(r.lang);
      justRan=!!(r.send||r.open);
    }
    show(1);return true;
  }
  function go(i){
    const prev=STEPS[st.i];
    if(prev&&prev.leave&&prev.leave.lang&&window.KSDemo)window.KSDemo.lang(prev.leave.lang);
    st.i=Math.max(0,Math.min(STEPS.length-1,i));st.p=0;put(st);
    const s=STEPS[st.i];
    const want=s.page,wantPath=pathOf(want),wantQ=want.includes("?")?want.slice(want.indexOf("?")):"";
    if(here()!==wantPath||(wantQ&&location.search!==wantQ)){st.pending=true;put(st);location.href=want;return;}
    ui();target=null;token++;render(!!(s.run&&(s.run.send||s.run.open)));place();act(s);
  }
  function next(){const s=STEPS[st.i];if(st.p<s.pts.length-1){st.p++;put(st);show(1);}else if(st.i===STEPS.length-1)end();else go(st.i+1);}
  function back(){if(st.p>0){st.p--;put(st);show(-1);}else if(st.i>0)go(st.i-1);}
  function end(){
    const s=st&&STEPS[st.i];if(s&&s.leave&&s.leave.lang&&window.KSDemo)window.KSDemo.lang(s.leave.lang);
    put(null);st=null;token++;clearTimeout(waitT);clearInterval(tick);removeEventListener("scroll",place,true);removeEventListener("resize",place);
    if(card)card.remove();if(spot)spot.remove();card=spot=target=null;document.documentElement.classList.remove("touring");
  }
  const BO=STEPS.findIndex(x=>x.page!=="/portal");
  function start(from){const i=from==="bo"?BO:0;st={i,p:0};put(st);go(i);}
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
    st.i=Math.max(0,Math.min(STEPS.length-1,st.i||0));st.p=Math.max(0,Math.min(STEPS[st.i].pts.length-1,st.p||0));
    ui();
    if(st.pending){st.pending=false;put(st);render(false);place();act(STEPS[st.i]);}
    else if(pathOf(STEPS[st.i].page)==="/portal"&&!(window.KSDemo&&window.KSDemo.ready())){render(false);place();act({page:"/portal"});}
    else show(1);
  }
  document.addEventListener("keydown",e=>{if(!st||!card)return;const f=e.target.closest&&e.target.closest("input,textarea,select,[contenteditable]");if(f&&(f.value||f.tagName==="SELECT"||f.isContentEditable))return;
    if(e.key==="ArrowRight"){e.preventDefault();next();}else if(e.key==="ArrowLeft"){e.preventDefault();back();}else if(e.key==="Escape"&&!document.querySelector(".menu:not([hidden]),.panel.open"))end();});
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",boot);else boot();
})();
