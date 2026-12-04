// Snapshot of the Kerma PROD back office, read on 4 Dec 2026 (read only queries: rounds, transactions). Player IDs left out.
window.KS = window.KS || {};
KS.SNAPSHOT = "4 Dec 2026, 18:05 Colombo time";
const W = (bet, win, cur, reason) => [["withdraw", bet, cur, "finished", ""], ["deposit", win, cur, "failed", reason]];
KS.ROUNDS = {
"67827915-1cb5-4118-ba66-78d24fb7e95a":{game:"spooky-mines",status:"finished",created:1794951277697,completed:1794951285815,wallet:"ayg",operator:"ayg",brand:"Aprieta y Gana",tx:[["withdraw",10,"VES","finished",""],["deposit",15.9,"VES","finished","NETWORK_ERROR on first try, then accepted"]]},
"42112735-1a37-4969-a404-38731fbb35de":{game:"big-bad-spins",status:"unpaid",created:1795746173879,completed:1795746260621,wallet:"gogoroyal",operator:"gogoroyal",brand:"gogoroyal",tx:W(30,151501.5,"VES","Transaction verification failed")},
"15c11221-a467-48d7-8386-f9f4c1b70c71":{game:"big-bad-spins",status:"unpaid",created:1796150732776,completed:1796150804086,wallet:"trivelta",operator:"axion",brand:"axion",tx:W(760,35530,"ARS","UNKNOWN")},
"c99dbc3e-1127-4966-aa87-1d1cdc1b1f64":{game:"big-bad-spins",variant:"92",status:"unpaid",created:1795928240390,completed:1796014670413,wallet:"alea-social",operator:"334",brand:"2654",tx:W(100,7310,"ALEA_GC","SESSION_EXPIRED")},
"6504a34c-7c42-4013-925d-79022b0e6fab":{game:"virtual-craps",status:"unpaid",created:1795969583707,completed:1796056063552,wallet:"ayg",operator:"ayg",brand:"Aprieta y Gana",tx:W(2250,2250,"VES","SESSION_EXPIRED")},
"04671bc4-4ad3-43ac-b7ec-bae63adbeedd":{game:"kerma-blackjack",variant:"92",status:"unpaid",created:1794940262561,completed:1794940327802,wallet:"alea-social",operator:"164",brand:"1850",tx:[["withdraw",20,"ALEA_SC","finished",""],["withdraw",10,"ALEA_SC","finished",""],["withdraw",10,"ALEA_SC","cancelled",""],["deposit",0,"ALEA_SC","failed","UNKNOWN"]]},
"e49a88f2-406b-4e62-b228-c8f818344d86":{game:"kerma-baccarat",status:"unpaid",created:1794883204289,completed:1794883204424,wallet:"ayg",operator:"ayg",brand:"Aprieta y Gana",tx:[["withdraw",0,"VES","finished",""],["deposit",0,"VES","failed","SESSION_EXPIRED"]]},
"cfeef0d0-1338-41d7-86ed-fd7f405bda42":{game:"3-blazin-chillies-calientes",status:"failed",created:1795814447090,failed:1795814453650,failReason:"error during withdrawal (Casino request Timed Out)",wallet:"alea-social",operator:"209",brand:"1888",tx:[["withdraw",0.1,"ALEA_SC","cancel","Casino request timed out"]]},
"838dfae7-fe64-4094-a909-b05729a3c6b4":{game:"3-chillies-calientes",status:"failed",created:1796253860899,failed:1796340261026,failReason:"no wagers generated",wallet:"alea-social",operator:"209",brand:"1888",tx:[["withdraw",3,"ALEA_SC","cancel",""]]},
"e0df839d-d3da-435b-bb9a-33e510bb6ad4":{game:"kerma-blackjack",status:"failed",created:1791665119332,failed:1791665122033,failReason:"error during withdrawal (Couldn't fetch from wallet)",wallet:"alea-social",operator:"388",brand:"2814",tx:[["withdraw",1,"ALEA_SC","cancel",""]]},
"e0b4a609-731f-4aa3-a59d-abfaeb5f3fb3":{game:"scorching-stampede",status:"unpaid",created:1796300473228,completed:1796300494699,wallet:"trivelta",operator:"axion",brand:"axion",tx:W(200,50,"ARS","UNKNOWN")},
"0a1498ba-924f-4d7c-ad70-79abec02d1a0":{game:"big-bad-spins",status:"unpaid",created:1796300467829,completed:1796300472411,wallet:"trivelta",operator:"axion",brand:"axion",tx:W(100,40,"ARS","UNKNOWN")},
"1831aa08-5507-4443-b9bf-b09359593ca9":{game:"lil-baby-dice",status:"unpaid",created:1796266020168,completed:1796352420888,wallet:"ayg",operator:"ayg",brand:"Aprieta y Gana",tx:W(50,100,"VES","SESSION_EXPIRED")},
"7bf7488b-4bf6-460f-9bd6-6f1e92c45833":{game:"7-clovers",status:"unpaid",created:1796262406159,completed:1796348806617,wallet:"ayg",operator:"ayg",brand:"Aprieta y Gana",tx:W(20,10,"VES","SESSION_EXPIRED")},
"f2fcd5ca-af6a-4e8c-807b-5f61490023a5":{game:"sweetie-rush",status:"unpaid",created:1796262297672,completed:1796348698478,wallet:"ayg",operator:"ayg",brand:"Aprieta y Gana",tx:W(25,37.5,"VES","SESSION_EXPIRED")},
"84a0debf-aa86-4ea1-9321-553608afa122":{game:"spooky-mines",status:"unpaid",created:1796235436960,completed:1796321837729,wallet:"ayg",operator:"ayg",brand:"Aprieta y Gana",tx:W(25,27.25,"VES","SESSION_EXPIRED")},
"dc424ded-f5eb-4024-9dda-d57f12c9e5df":{game:"olympus",status:"unpaid",created:1796197641931,completed:1796284082594,wallet:"alea",operator:"309",brand:"2571",tx:W(600,30.3,"USD","SESSION_EXPIRED")},
"f3ad345c-d087-4994-a371-114c20950f11":{game:"3-blazin-chillies-calientes",status:"unpaid",created:1796181848851,completed:1796268250843,wallet:"ayg",operator:"ayg",brand:"Aprieta y Gana",tx:W(31.25,887.5,"VES","SESSION_EXPIRED")},
"9f6f39ca-ab3d-4ca9-9176-958fc1cb9fea":{game:"mine-gems",status:"unpaid",created:1796165958937,completed:1796252360193,wallet:"ayg",operator:"ayg",brand:"Aprieta y Gana",tx:W(100,109,"VES","SESSION_EXPIRED")},
"8429ea5d-663d-4ad7-a4b1-7192e0643003":{game:"snoop-olympus",status:"unpaid",created:1796152176826,completed:1796152182192,wallet:"trivelta",operator:"axion",brand:"axion",tx:W(1000,1350,"ARS","UNKNOWN")},
"4e1e05ce-8d68-4594-aa51-99337c9ef0eb":{game:"jade-dragon",status:"unpaid",created:1796152183529,completed:1796152190854,wallet:"trivelta",operator:"axion",brand:"axion",tx:W(100,200,"ARS","UNKNOWN")},
"d124e940-f45a-4b6c-b2e1-1ba5e413df5f":{game:"scorching-stampede",status:"unpaid",created:1796152180328,completed:1796152184664,wallet:"trivelta",operator:"axion",brand:"axion",tx:W(100,80,"ARS","UNKNOWN")},
"835ffc2f-66b3-4e08-ac24-0a015b70ac90":{game:"7-clovers",status:"unpaid",created:1796152179776,completed:1796152187881,wallet:"trivelta",operator:"axion",brand:"axion",tx:W(100,30,"ARS","UNKNOWN")},
"d1132ac1-f04e-4891-9481-7de9364c64c3":{game:"big-bad-spins",status:"unpaid",created:1796152192531,completed:1796152197529,wallet:"trivelta",operator:"axion",brand:"axion",tx:W(20,8,"ARS","UNKNOWN")},
"5c91d43e-b93c-4d9d-bcbe-8e89b808e1f3":{game:"7-clovers",status:"unpaid",created:1796150792977,completed:1796150797374,wallet:"trivelta",operator:"axion",brand:"axion",tx:W(100,75,"ARS","UNKNOWN")},
"cd8d09a8-9e81-4bfd-a1a0-fe11282986d0":{game:"kerma-roulette",status:"unpaid",created:1796150788793,completed:1796150799460,wallet:"trivelta",operator:"axion",brand:"axion",tx:W(100,200,"ARS","UNKNOWN")},
"ec1b2f4e-4528-43b2-a437-80f7abc9ffea":{game:"sweetie-rush",status:"unpaid",created:1796150786094,completed:1796150792143,wallet:"trivelta",operator:"axion",brand:"axion",tx:W(100,100,"ARS","UNKNOWN")}
};
KS.TIMEOUTS = [["2026-11-18T11:53","neon-dealer"],["2026-11-18T11:53","neon-dealer"],["2026-11-18T20:40","neon-dealer"],["2026-11-18T20:40","7-clovers"],["2026-11-19T12:44","neon-dealer"],["2026-11-27T21:20","3-blazin-chillies-calientes"]];
KS.TOTALS = {
  unpaid:200, refusedWins:112, losses:88, autoClosed24h:166, failedSince10Oct:17,
  byWallet:[["ayg",165,83],["trivelta",21,20],["alea-social",8,6],["alea",2,1],["nextric",2,1],["gogoroyal",1,1],["eurovirtuals",1,0]],
  reasons:[["SESSION_EXPIRED",170],["UNKNOWN",25],["Transaction verification failed",2],["PLAYER_UNAUTHORIZED",2],["no reason given",1]],
  failed:[["Wallet timed out on the bet",7],["No wager placed, closed after 24h",7],["Couldn't fetch from wallet",2],["Wallet returned error (demo wallet)",1]],
  bursts:[["trivelta / axion",19,7,"1 Dec 2026, 18:46 UTC"],["ayg / ayg",83,3,"29 Nov 2026, 02:35 UTC"]]
};
KS.PERSONAS = {
  alea:{label:"Alea",who:"Mireia S., authorised user",wallets:["alea","alea-social"]},
  ayg:{label:"Aprieta y Gana",who:"Ops desk, authorised user",wallets:["ayg"]},
  trivelta:{label:"Trivelta wallet (axion)",who:"Ops desk, authorised user",wallets:["trivelta"]},
  gogoroyal:{label:"GogoRoyal",who:"Ops desk, authorised user",wallets:["gogoroyal"]},
  kerma:{label:"Kerma ops",who:"internal, all wallets",wallets:["*"]}
};
KS.REFUSED_TIMES = {"trivelta/axion":[1795693652450,1795693656982,1795946726105,1796060987151,1796060991297,1796150787302,1796150792143,1796150794268,1796150796256,1796150797374,1796150799460,1796150804086,1796152182192,1796152184664,1796152187881,1796152190854,1796152197529,1796300472411,1796300494699]};
