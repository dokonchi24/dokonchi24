// Стиль «живая касса»: чековая лента, штрих-коды, LED-табло, счётчики-барабаны.
// Палитра — фирменная индиго-гамма продукта. Фон — бухгалтерская клетка.
export const LANDING_CSS = `
:root{
  --ink:#0f172a; --deep:#1e1b4b; --indigo:#4f46e5; --ind2:#6366f1; --vio:#8b5cf6;
  --lav:#c4b5fd; --lav2:#a5b4fc; --mist:#eef2ff; --line:#e2e8f0; --muted:#64748b;
  --paper:#fdfdfd; --ledger:#f6f7fb;
}
html{scroll-behavior:smooth;}
.landing{
  min-height:100vh;color:var(--ink);overflow-x:hidden;
  font-family:Inter,system-ui,sans-serif;
  background:var(--ledger);
  background-image:
    linear-gradient(rgba(99,102,241,.055) 1px,transparent 1px),
    linear-gradient(90deg,rgba(99,102,241,.055) 1px,transparent 1px);
  background-size:32px 32px;
}
.landing ::selection{background:var(--lav);color:var(--deep);}
.landing *{box-sizing:border-box;margin:0;padding:0;}
.disp{font-family:var(--font-disp),Inter,sans-serif;}
.mono{font-family:var(--font-mono),ui-monospace,SFMono-Regular,Menlo,monospace;}

/* ---------- keyframes ---------- */
@keyframes l-marq{to{transform:translateX(-50%);}}
@keyframes l-laser{0%{left:-4%;opacity:0;}8%{opacity:1;}92%{opacity:1;}100%{left:102%;opacity:0;}}
@keyframes l-blink{0%,100%{opacity:1;}50%{opacity:.25;}}
@keyframes l-shake{0%,100%{transform:translateX(0);}25%{transform:translateX(-7px);}75%{transform:translateX(7px);}}
@keyframes l-rowIn{from{opacity:0;transform:translateX(-12px);}to{opacity:1;transform:translateX(0);}}
@keyframes l-popIn{from{transform:scale(.4);opacity:0;}to{transform:scale(1);opacity:1;}}
@keyframes l-totalPop{0%{transform:scale(1);}40%{transform:scale(1.12);}100%{transform:scale(1);}}
@keyframes l-scanTile{from{left:-30%;}to{left:110%;}}
@keyframes l-hintRing{0%{box-shadow:0 0 0 0 rgba(99,102,241,.45);}100%{box-shadow:0 0 0 14px rgba(99,102,241,0);}}
@keyframes l-printLine{from{opacity:0;transform:translateY(6px);filter:blur(1px);}to{opacity:1;transform:translateY(0);filter:none;}}
@keyframes l-tear{to{transform:translateY(-115%) rotate(-2deg);opacity:0;}}
@keyframes l-stampIn{0%{opacity:0;transform:scale(1.7) rotate(-8deg);}60%{opacity:1;transform:scale(.94) rotate(-3deg);}100%{opacity:1;transform:scale(1) rotate(-3deg);}}
@keyframes l-wordIn{from{opacity:0;transform:translateY(16px);}to{opacity:1;transform:translateY(0);}}
@keyframes l-ledGlow{0%,100%{text-shadow:0 0 6px rgba(165,180,252,.8);}50%{text-shadow:0 0 14px rgba(165,180,252,1);}}

/* ---------- nav ---------- */
.l-nav{position:sticky;top:0;z-index:50;background:rgba(253,253,253,.92);backdrop-filter:blur(10px);border-bottom:1px solid var(--line);}
.l-nav .in{max-width:1140px;margin:0 auto;padding:0 24px;height:62px;display:flex;align-items:center;justify-content:space-between;}
.l-nav .logo{display:flex;align-items:center;gap:10px;text-decoration:none;}
.l-nav .logo .mark{width:34px;height:34px;display:flex;align-items:center;justify-content:center;}
.l-nav .logo .mark img{width:100%;height:100%;object-fit:contain;}
.l-nav .logo b{font-weight:700;font-size:17px;color:var(--ink);letter-spacing:-.01em;}
.nav-links{display:flex;gap:26px;}
.nav-link{color:var(--muted);font-size:14px;text-decoration:none;transition:color .15s;}
.nav-link:hover{color:var(--indigo);}
.l-nav .kirish{padding:8px 14px;font-size:14px;color:var(--muted);text-decoration:none;font-weight:500;transition:color .15s;}
.l-nav .kirish:hover{color:var(--ink);}
.l-nav .start{padding:10px 20px;background:var(--indigo);color:#fff;border-radius:10px;font-weight:700;font-size:14px;text-decoration:none;display:inline-block;transition:background .2s,transform .2s;}
.l-nav .start:hover{background:#4338ca;transform:translateY(-1px);}
@media(max-width:768px){
  .nav-links{display:none;}
  .l-nav .in{padding:0 12px;}
  .l-nav .logo b,.l-nav .kirish{display:none;}
  .l-nav .start{padding:9px 12px;font-size:12px;}
}

/* ---------- LED-тикер продаж ---------- */
.led{background:var(--deep);border-bottom:2px solid #312e81;overflow:hidden;padding:9px 0;position:relative;}
.led::before,.led::after{content:'';position:absolute;top:0;bottom:0;width:60px;z-index:2;pointer-events:none;}
.led::before{left:0;background:linear-gradient(90deg,var(--deep),transparent);}
.led::after{right:0;background:linear-gradient(-90deg,var(--deep),transparent);}
.led .run{display:flex;width:max-content;animation:l-marq 30s linear infinite;}
.led:hover .run{animation-play-state:paused;}
.led span{font-family:var(--font-mono),monospace;font-size:12.5px;letter-spacing:.14em;color:var(--lav2);white-space:nowrap;padding:0 26px;animation:l-ledGlow 3s ease-in-out infinite;text-transform:uppercase;}
.led span b{color:#4ade80;font-weight:600;}
.led span i{font-style:normal;color:#6d6aa8;}

/* ---------- hero ---------- */
#hero{position:relative;padding:clamp(48px,6vw,84px) 24px;}
#hero .in{max-width:1140px;margin:0 auto;display:grid;grid-template-columns:1.15fr .85fr;gap:clamp(32px,5vw,72px);align-items:center;}
@media(max-width:900px){#hero .in{grid-template-columns:1fr;}}
.h-badge{display:inline-flex;align-items:center;gap:8px;padding:6px 14px;border-radius:8px;background:#fff;border:1px solid var(--line);font-size:13px;color:var(--muted);font-weight:500;box-shadow:0 2px 8px rgba(15,23,42,.05);}
.h-badge .dot{width:7px;height:7px;border-radius:50%;background:#4ade80;animation:l-blink 1.8s ease-in-out infinite;}
#hero h1{font-size:clamp(36px,4.6vw,58px);line-height:1.12;font-weight:700;letter-spacing:-.03em;margin:22px 0 18px;color:var(--ink);}
#hero h1 .w{display:inline-block;opacity:0;}
#hero.go h1 .w{animation:l-wordIn .6s cubic-bezier(.2,.7,.3,1) forwards;}
#hero.go h1 .w:nth-child(1){animation-delay:.05s;}
#hero.go h1 .w:nth-child(2){animation-delay:.15s;}
#hero.go h1 .w:nth-child(3){animation-delay:.25s;}
#hero.go h1 .w:nth-child(4){animation-delay:.4s;}
#hero.go h1 .w:nth-child(6){animation-delay:.9s;}
#hero h1 .stamp{display:inline-block;opacity:0;color:var(--indigo);border:3px solid var(--indigo);border-radius:10px;padding:1px 14px 3px;text-transform:uppercase;transform:rotate(-3deg);position:relative;top:-2px;
  mask-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='60'%3E%3Crect width='120' height='60' fill='white'/%3E%3C/svg%3E");}
#hero.go h1 .stamp{animation:l-stampIn .5s cubic-bezier(.3,1.4,.4,1) .68s forwards;}
#hero p.sub{font-size:clamp(15px,1.5vw,17px);line-height:1.7;color:var(--muted);max-width:460px;margin-bottom:30px;}
.appear{opacity:0;transform:translateY(14px);transition:opacity .7s cubic-bezier(.2,.7,.3,1),transform .7s cubic-bezier(.2,.7,.3,1);}
#hero.go .appear{opacity:1;transform:translateY(0);}
#hero.go .appear.d1{transition-delay:1s;}
#hero.go .appear.d2{transition-delay:1.15s;}
#hero.go .appear.d3{transition-delay:1.35s;}
.hero-btns{display:flex;gap:12px;flex-wrap:wrap;margin-bottom:44px;}
.btn{display:inline-flex;align-items:center;gap:8px;border-radius:12px;font-size:15px;font-weight:700;padding:14px 28px;cursor:pointer;border:none;font-family:inherit;transition:transform .2s cubic-bezier(.2,.7,.3,1),box-shadow .2s,background .2s;text-decoration:none;}
.btn.solid{background:var(--indigo);color:#fff;box-shadow:0 6px 20px rgba(79,70,229,.3);}
.btn.solid:hover{background:#4338ca;transform:translateY(-2px);box-shadow:0 10px 26px rgba(79,70,229,.4);}
.btn.paper{background:#fff;color:var(--ink);border:1px solid var(--line);font-weight:600;}
.btn.paper:hover{border-color:var(--lav2);transform:translateY(-2px);}
.btn.white{background:#fff;color:var(--indigo);box-shadow:0 6px 20px rgba(0,0,0,.2);}
.btn.white:hover{transform:translateY(-2px);}
.btn:active{transform:scale(.97);}

/* счётчики-барабаны */
.h-stats{display:flex;gap:clamp(18px,3vw,40px);flex-wrap:wrap;}
.h-stats .st .n{font-family:var(--font-mono),monospace;font-size:clamp(22px,2.4vw,30px);font-weight:600;color:var(--ink);letter-spacing:-.02em;display:flex;align-items:baseline;}
.h-stats .st .l{font-size:12.5px;color:var(--muted);margin-top:3px;}
.odo{display:inline-flex;overflow:hidden;height:1.15em;}
.odo .col{display:inline-block;transition:transform 1.6s cubic-bezier(.2,.8,.2,1);transform:translateY(0);}
.odo .col span{display:block;height:1.15em;line-height:1.15;}
.on .odo .col,.go .odo .col{transform:translateY(calc(var(--d)*-1.15em));}
.odo .col:nth-child(2){transition-delay:.12s;}
.odo .col:nth-child(3){transition-delay:.24s;}
.odo .col:nth-child(4){transition-delay:.36s;}

/* ---------- живой чек (hero) ---------- */
.printer{position:relative;max-width:368px;margin:0 auto;width:100%;}
/* стопка старых чеков позади принтера — заполняет воздух справа */
.printer::before,.printer .stack2{content:'';position:absolute;top:76px;bottom:44px;left:-22px;right:20px;background:#fff;border:1px solid #ececf3;box-shadow:0 10px 30px rgba(15,23,42,.06);transform:rotate(-3.2deg);z-index:0;}
.printer .stack2{left:22px;right:-20px;transform:rotate(2.4deg);top:96px;bottom:60px;}
.printer .paper-wrap{position:relative;z-index:2;}
.printer .slot{background:var(--deep);border-radius:14px;padding:12px 16px;display:flex;align-items:center;justify-content:space-between;position:relative;z-index:3;box-shadow:0 10px 30px rgba(30,27,75,.35);}
.printer .slot .t{font-family:var(--font-mono),monospace;font-size:11px;letter-spacing:.18em;color:var(--lav2);text-transform:uppercase;}
.printer .slot .lamp{width:8px;height:8px;border-radius:50%;background:#4ade80;animation:l-blink 1.4s ease-in-out infinite;}
.printer .paper-wrap{position:relative;margin:0 14px;overflow:hidden;padding-bottom:14px;min-height:390px;}
.receipt{position:relative;background:var(--paper);border:1px solid #ececf3;border-top:none;box-shadow:0 18px 44px rgba(15,23,42,.13);padding:18px 18px 22px;font-family:var(--font-mono),monospace;color:#1e293b;}
.receipt.tearing{animation:l-tear .6s cubic-bezier(.6,0,.8,.4) forwards;}
.receipt::after{content:'';position:absolute;left:0;right:0;bottom:-11px;height:12px;
  background:linear-gradient(-45deg,var(--paper) 8px,transparent 0),linear-gradient(45deg,var(--paper) 8px,transparent 0);
  background-size:16px 12px;background-repeat:repeat-x;filter:drop-shadow(0 3px 3px rgba(15,23,42,.08));}
.receipt .rhead{text-align:center;border-bottom:1px dashed #cbd5e1;padding-bottom:10px;margin-bottom:10px;}
.receipt .rhead .nm{font-weight:600;font-size:14px;letter-spacing:.06em;}
.receipt .rhead .meta{font-size:10.5px;color:#94a3b8;margin-top:3px;letter-spacing:.05em;}
.receipt .ln{display:flex;justify-content:space-between;gap:10px;font-size:12.5px;padding:4px 0;opacity:0;}
.receipt .ln.prt{animation:l-printLine .3s ease-out forwards;}
.receipt .ln .dots{flex:1;border-bottom:1px dotted #cbd5e1;margin-bottom:4px;}
.receipt .ln b{font-weight:600;}
.receipt .rtotal{border-top:1px dashed #cbd5e1;margin-top:8px;padding-top:9px;display:flex;justify-content:space-between;font-size:14px;font-weight:600;opacity:0;}
.receipt .rtotal.prt{animation:l-printLine .3s ease-out forwards;}
.receipt .rtotal .sum{color:var(--indigo);}
.receipt .rpay{font-size:10.5px;color:#94a3b8;letter-spacing:.14em;text-align:center;margin-top:8px;opacity:0;}
.receipt .rpay.prt{animation:l-printLine .3s ease-out forwards;}
.receipt .rbar{position:relative;height:34px;margin-top:10px;opacity:0;overflow:hidden;
  background:repeating-linear-gradient(90deg,#1e293b 0 2px,transparent 2px 5px,#1e293b 5px 6px,transparent 6px 10px,#1e293b 10px 13px,transparent 13px 16px);}
.receipt .rbar.prt{animation:l-printLine .3s ease-out forwards;}
.receipt .rbar.prt::after{content:'';position:absolute;top:-4px;bottom:-4px;left:-4%;width:3px;background:#f43f5e;box-shadow:0 0 10px 2px rgba(244,63,94,.65);animation:l-laser 1.1s ease-in-out .25s;}
.receipt .rthanks{text-align:center;font-size:11px;letter-spacing:.3em;color:#94a3b8;margin-top:10px;opacity:0;}
.receipt .rthanks.prt{animation:l-printLine .3s ease-out forwards;}
.pay-chips{display:flex;justify-content:center;gap:8px;margin-top:20px;position:relative;z-index:2;}
.pay-chips span{font-family:var(--font-mono),monospace;font-size:10.5px;letter-spacing:.12em;color:#64748b;background:#fff;border:1px solid var(--line);border-radius:8px;padding:6px 12px;text-transform:uppercase;}
.pay-chips b{color:#16a34a;font-weight:600;}

/* ---------- shared section ---------- */
.l-sec{padding:clamp(52px,6.5vw,84px) 24px;position:relative;}
.l-in{max-width:1140px;margin:0 auto;}
.eyebrow{font-family:var(--font-mono),monospace;font-size:11.5px;font-weight:600;color:var(--indigo);letter-spacing:.22em;text-transform:uppercase;text-align:center;margin-bottom:14px;}
h2.l-title{font-size:clamp(27px,3.4vw,42px);font-weight:700;letter-spacing:-.03em;text-align:center;margin-bottom:14px;color:var(--ink);}
p.l-lead{color:var(--muted);font-size:16px;text-align:center;max-width:520px;margin:0 auto;}
.rv{opacity:0;transform:translateY(22px);transition:opacity .8s cubic-bezier(.2,.7,.3,1),transform .8s cubic-bezier(.2,.7,.3,1);}
.rv.on{opacity:1;transform:translateY(0);}
/* линия отрыва между секциями */
.tear-sep{max-width:1140px;margin:0 auto;border:none;border-top:2px dashed #d9ddef;position:relative;}
.tear-sep::before,.tear-sep::after{content:'';position:absolute;top:-8px;width:14px;height:14px;border-radius:50%;background:var(--ledger);border:1px solid #d9ddef;}
.tear-sep::before{left:-7px;}
.tear-sep::after{right:-7px;}

/* ---------- движки платформы ---------- */
@keyframes l-scanBar{from{left:-34%;}to{left:104%;}}
.eng-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:16px;margin-top:52px;}
@media(max-width:1000px){.eng-grid{grid-template-columns:1fr 1fr;}}
@media(max-width:540px){.eng-grid{grid-template-columns:1fr;}}
.eng-card{position:relative;background:#fff;border:1px solid var(--line);border-radius:16px;padding:22px;display:flex;flex-direction:column;transition:transform .25s cubic-bezier(.2,.7,.3,1),box-shadow .25s;}
.eng-card:hover{transform:translateY(-4px);box-shadow:0 14px 40px rgba(30,27,75,.12);}
.eng-card.live{border-top:4px solid var(--indigo);}
.eng-card.soon{border:1.5px dashed #c9cfec;background:rgba(255,255,255,.65);}
.eng-card.soon:hover{border-color:var(--lav2);}
.eng-card .code{font-family:var(--font-mono),monospace;font-size:10.5px;letter-spacing:.18em;color:#b6bce0;margin-bottom:14px;display:flex;justify-content:space-between;align-items:center;text-transform:uppercase;}
.eng-badge{font-family:var(--font-mono),monospace;font-size:10px;font-weight:600;letter-spacing:.1em;padding:3px 9px;border-radius:6px;text-transform:uppercase;flex-shrink:0;}
.eng-badge.lv{background:#f0fdf4;color:#16a34a;border:1px solid #bbf7d0;}
.eng-badge.cs{color:var(--indigo);border:1.5px dashed var(--lav2);transform:rotate(2deg);animation:l-blink 2.4s ease-in-out infinite;}
.eng-card .ic{width:46px;height:46px;border-radius:12px;background:linear-gradient(135deg,#ede9fe,#e0e7ff);display:flex;align-items:center;justify-content:center;color:var(--indigo);margin-bottom:14px;transition:transform .25s cubic-bezier(.3,1.6,.4,1);}
.eng-card.soon .ic{background:#f2f3fa;color:#8f96c8;}
.eng-card:hover .ic{transform:scale(1.08) rotate(-4deg);}
.eng-card h3{font-weight:700;font-size:15.5px;margin-bottom:4px;color:var(--ink);}
.eng-card.soon h3{color:#475569;}
.eng-card .sub{font-size:12.5px;color:#94a3b8;margin-bottom:12px;}
.eng-card ul{list-style:none;display:flex;flex-direction:column;gap:7px;margin-bottom:18px;}
.eng-card li{font-size:13px;color:var(--muted);display:flex;gap:8px;align-items:baseline;line-height:1.45;}
.eng-card li::before{content:'✓';font-family:var(--font-mono),monospace;color:#16a34a;font-size:11px;flex-shrink:0;}
.eng-card.soon li::before{content:'▸';color:var(--lav2);}
.eng-status{margin-top:auto;border-top:1px dashed #e2e5f2;padding-top:12px;font-family:var(--font-mono),monospace;font-size:10px;letter-spacing:.14em;text-transform:uppercase;display:flex;align-items:center;gap:9px;color:#94a3b8;}
.eng-status .dot{width:7px;height:7px;border-radius:50%;background:#4ade80;animation:l-blink 1.6s ease-in-out infinite;flex-shrink:0;}
.eng-status .bar{flex:1;height:3px;background:#eceef7;border-radius:2px;overflow:hidden;position:relative;}
.eng-status .bar::after{content:'';position:absolute;top:0;bottom:0;left:-34%;width:32%;background:var(--lav2);border-radius:2px;animation:l-scanBar 1.9s ease-in-out infinite;}
.eng-card.soon .eng-status .bar:nth-child(odd)::after{animation-delay:.5s;}

/* ---------- try kassa ---------- */
#try .frame{max-width:960px;margin:40px auto 0;background:#fff;border:1px solid var(--line);border-radius:18px;overflow:hidden;box-shadow:0 24px 60px rgba(30,27,75,.12);}
#try .statbar{display:flex;flex-wrap:wrap;align-items:center;gap:8px 22px;padding:11px 20px;background:var(--deep);font-family:var(--font-mono),monospace;font-size:12px;letter-spacing:.08em;color:var(--lav2);text-transform:uppercase;}
#try .statbar b{font-weight:600;color:#fff;}
#try .statbar .grn{color:#4ade80;}
#try .grid{display:grid;grid-template-columns:1fr 290px;}
@media(max-width:760px){#try .grid{grid-template-columns:1fr;}}
#try .tiles{padding:18px;display:grid;grid-template-columns:repeat(3,1fr);gap:10px;border-right:1px solid #f1f5f9;align-content:start;}
@media(max-width:500px){#try .tiles{grid-template-columns:repeat(2,1fr);}}
.p-tile{position:relative;overflow:hidden;background:#fff;border:1px solid var(--line);border-radius:12px;padding:13px 12px;cursor:pointer;text-align:left;font-family:inherit;transition:border-color .2s,transform .2s cubic-bezier(.2,.7,.3,1),box-shadow .2s;user-select:none;}
.p-tile:hover{border-color:var(--lav2);transform:translateY(-2px);box-shadow:0 8px 20px rgba(99,102,241,.12);}
.p-tile:active{transform:scale(.96);}
.p-tile .nm{font-size:13px;color:#475569;margin-bottom:5px;}
.p-tile .pr{font-family:var(--font-mono),monospace;font-size:13.5px;font-weight:600;color:var(--indigo);}
.p-tile.hint{animation:l-hintRing 1.6s ease-out infinite;}
.p-tile.flash{border-color:var(--ind2);background:rgba(99,102,241,.06);}
.p-tile.flash::after{content:'';position:absolute;top:0;bottom:0;left:-30%;width:26%;background:linear-gradient(90deg,transparent,rgba(99,102,241,.28),transparent);animation:l-scanTile .45s ease-out;}
#try .cart{background:#fafbff;padding:16px;display:flex;flex-direction:column;position:relative;min-height:330px;}
#try .cart .cap{font-family:var(--font-mono),monospace;font-size:10.5px;color:#94a3b8;font-weight:600;letter-spacing:.22em;text-transform:uppercase;margin-bottom:10px;}
#try .cart .empty{flex:1;display:flex;align-items:center;justify-content:center;color:#a5adc0;font-size:13px;text-align:center;line-height:1.6;}
.c-row{display:flex;justify-content:space-between;align-items:center;padding:8px 0;border-bottom:1px dotted #d3d8ea;animation:l-rowIn .35s cubic-bezier(.2,.7,.3,1);}
.c-row .n{font-size:13px;color:var(--ink);font-weight:500;}
.c-row .q{font-family:var(--font-mono),monospace;font-size:11px;color:#94a3b8;}
.c-row .s{font-family:var(--font-mono),monospace;font-size:12.5px;font-weight:600;color:#475569;}
.c-row .x{background:none;border:none;color:#cbd5e1;font-size:15px;cursor:pointer;padding:2px 6px;line-height:1;transition:color .15s;}
.c-row .x:hover{color:#ef4444;}
#try .totrow{margin-top:auto;padding-top:12px;}
#try .totrow .t{display:flex;justify-content:space-between;align-items:baseline;padding:8px 0;font-size:13px;color:var(--muted);border-top:1px dashed #cbd5e1;}
#try .totrow .t b{font-family:var(--font-mono),monospace;font-size:16px;font-weight:600;color:var(--ink);display:inline-block;}
#try .totrow .t b.pop{animation:l-totalPop .35s cubic-bezier(.2,.7,.3,1);}
#try .paybtn{width:100%;background:var(--indigo);border:none;border-radius:10px;padding:13px;text-align:center;font-size:14px;font-weight:700;color:#fff;cursor:pointer;font-family:inherit;transition:transform .2s,box-shadow .2s,background .2s;}
#try .paybtn:hover{background:#4338ca;box-shadow:0 8px 24px rgba(79,70,229,.35);transform:translateY(-1px);}
#try .paybtn:active{transform:scale(.97);}
#try .cart.shake{animation:l-shake .26s;}
#try .paid{position:absolute;inset:0;background:rgba(240,253,244,.97);display:flex;flex-direction:column;align-items:center;justify-content:center;z-index:2;}
#try .paid .ok{width:56px;height:56px;border-radius:50%;background:#16a34a;display:flex;align-items:center;justify-content:center;color:#fff;font-size:26px;margin-bottom:12px;animation:l-popIn .4s cubic-bezier(.3,1.6,.4,1);}
#try .paid .t1{font-size:15px;font-weight:700;color:#166534;}
#try .paid .t2{font-family:var(--font-mono),monospace;font-size:13px;color:#16a34a;margin-top:4px;font-weight:600;}

/* ---------- features (ценники) ---------- */
.features-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:16px;}
@media(max-width:768px){.features-grid{grid-template-columns:1fr 1fr;}}
@media(max-width:500px){.features-grid{grid-template-columns:1fr;}}
.feature-card{position:relative;overflow:hidden;background:#fff;border:1px solid var(--line);border-radius:16px;padding:26px;transition:box-shadow .25s,transform .25s cubic-bezier(.2,.7,.3,1),border-color .25s;}
.feature-card:hover{box-shadow:0 14px 40px rgba(30,27,75,.12);transform:translateY(-4px);border-color:#c7d2fe;}
.feature-card .no{font-family:var(--font-mono),monospace;font-size:11px;color:#b6bce0;letter-spacing:.16em;margin-bottom:14px;display:flex;align-items:center;justify-content:space-between;}
.feature-card .no .bc{width:54px;height:14px;background:repeating-linear-gradient(90deg,#d4d8ee 0 2px,transparent 2px 4px,#d4d8ee 4px 5px,transparent 5px 8px);position:relative;overflow:hidden;}
.feature-card:hover .no .bc::after{content:'';position:absolute;top:-3px;bottom:-3px;left:-6%;width:2px;background:#f43f5e;box-shadow:0 0 8px 1px rgba(244,63,94,.6);animation:l-laser .7s ease-in-out;}
.feature-card .ic{width:44px;height:44px;border-radius:12px;background:linear-gradient(135deg,#ede9fe,#e0e7ff);display:flex;align-items:center;justify-content:center;color:var(--indigo);margin-bottom:16px;transition:transform .25s cubic-bezier(.3,1.6,.4,1);}
.feature-card:hover .ic{transform:scale(1.08) rotate(-4deg);}
.feature-card h3{font-weight:700;font-size:16px;margin-bottom:9px;color:var(--ink);}
.feature-card p{font-size:14px;color:var(--muted);line-height:1.7;}

/* ---------- auto demo (browser tour) ---------- */
.demo-frame{background:#fff;border:1px solid var(--line);border-radius:16px;overflow:hidden;box-shadow:0 20px 60px rgba(30,27,75,.12);}
.demo-panel{position:absolute;top:0;left:0;width:100%;height:100%;}
@keyframes dp1{0%,27%{opacity:1}30%,97%{opacity:0}100%{opacity:1}}
@keyframes dp2{0%,30%{opacity:0}33%,61%{opacity:1}64%,100%{opacity:0}}
@keyframes dp3{0%,64%{opacity:0}67%,94%{opacity:1}97%,100%{opacity:0}}
@keyframes cpos-l{0%,2%{left:50%}5%{left:13%}10%{left:37%}15%{left:60%}21%,100%{left:86%}}
@keyframes cpos-t{0%,2%{top:50%}5%{top:26%}10%{top:26%}15%{top:26%}21%,100%{top:88%}}
@keyframes cvis{0%,3%{opacity:0}4%,27%{opacity:1}30%,100%{opacity:0}}
@keyframes cclk{0%,4.8%{transform:scale(1)}5.2%{transform:scale(0.55)}5.8%{transform:scale(1)}9.8%{transform:scale(1)}10.2%{transform:scale(0.55)}10.8%{transform:scale(1)}14.8%{transform:scale(1)}15.2%{transform:scale(0.55)}15.8%{transform:scale(1)}20.8%{transform:scale(1)}21.2%{transform:scale(0.55)}21.8%{transform:scale(1)}}
@keyframes ph1{0%,4%{border-color:#e2e8f0;background:#fff}5%,7%{border-color:#6366f1;background:rgba(99,102,241,0.06)}8%,100%{border-color:#e2e8f0;background:#fff}}
@keyframes ph2{0%,9%{border-color:#e2e8f0;background:#fff}10%,12%{border-color:#6366f1;background:rgba(99,102,241,0.06)}13%,100%{border-color:#e2e8f0;background:#fff}}
@keyframes ph3{0%,14%{border-color:#e2e8f0;background:#fff}15%,17%{border-color:#6366f1;background:rgba(99,102,241,0.06)}18%,100%{border-color:#e2e8f0;background:#fff}}
@keyframes cr1{0%,5%{opacity:0;transform:translateX(-10px)}7%,27%{opacity:1;transform:translateX(0)}30%,100%{opacity:0}}
@keyframes cr2{0%,10%{opacity:0;transform:translateX(-10px)}12%,27%{opacity:1;transform:translateX(0)}30%,100%{opacity:0}}
@keyframes cr3{0%,15%{opacity:0;transform:translateX(-10px)}17%,27%{opacity:1;transform:translateX(0)}30%,100%{opacity:0}}
@keyframes ctot{0%,16%{opacity:0}19%,27%{opacity:1}30%,100%{opacity:0}}
@keyframes cpay{0%,21%{opacity:0;transform:scale(0.9)}22.5%,27%{opacity:1;transform:scale(1)}30%,100%{opacity:0}}
@keyframes bg1{0%,32%{transform:scaleY(0)}38%,62%{transform:scaleY(1)}65%,100%{transform:scaleY(0)}}
@keyframes bg2{0%,33%{transform:scaleY(0)}39%,62%{transform:scaleY(1)}65%,100%{transform:scaleY(0)}}
@keyframes bg3{0%,34%{transform:scaleY(0)}40%,62%{transform:scaleY(1)}65%,100%{transform:scaleY(0)}}
@keyframes bg4{0%,35%{transform:scaleY(0)}41%,62%{transform:scaleY(1)}65%,100%{transform:scaleY(0)}}
@keyframes bg5{0%,36%{transform:scaleY(0)}42%,62%{transform:scaleY(1)}65%,100%{transform:scaleY(0)}}
@keyframes bg6{0%,37%{transform:scaleY(0)}43%,62%{transform:scaleY(1)}65%,100%{transform:scaleY(0)}}
@keyframes bg7{0%,38%{transform:scaleY(0)}44%,62%{transform:scaleY(1)}65%,100%{transform:scaleY(0)}}
@keyframes ir1{0%,65%{opacity:0;transform:translateY(6px)}68%,94%{opacity:1;transform:translateY(0)}97%,100%{opacity:0}}
@keyframes ir2{0%,68%{opacity:0;transform:translateY(6px)}71%,94%{opacity:1;transform:translateY(0)}97%,100%{opacity:0}}
@keyframes ir3{0%,71%{opacity:0;transform:translateY(6px)}74%,94%{opacity:1;transform:translateY(0)}97%,100%{opacity:0}}
@keyframes ir4{0%,74%{opacity:0;transform:translateY(6px)}77%,94%{opacity:1;transform:translateY(0)}97%,100%{opacity:0}}
@keyframes lowblink{0%,100%{opacity:1}50%{opacity:0.3}}
@keyframes ti1{0%,27%{background:#6366f1;width:24px}30%,97%{background:#cbd5e1;width:8px}100%{background:#6366f1;width:24px}}
@keyframes ti2{0%,30%{background:#cbd5e1;width:8px}33%,61%{background:#6366f1;width:24px}64%,100%{background:#cbd5e1;width:8px}}
@keyframes ti3{0%,64%{background:#cbd5e1;width:8px}67%,94%{background:#6366f1;width:24px}97%,100%{background:#cbd5e1;width:8px}}
@media(max-width:768px){.demo-inner{grid-template-columns:1fr !important;}}

/* ---------- отзывы-чеки ---------- */
.t-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:28px;max-width:1080px;margin:44px auto 0;}
@media(max-width:820px){.t-grid{grid-template-columns:1fr;max-width:420px;}}
.t-receipt{position:relative;background:var(--paper);border:1px solid #ececf3;padding:20px 20px 24px;font-family:var(--font-mono),monospace;box-shadow:0 14px 36px rgba(15,23,42,.1);transition:transform .3s cubic-bezier(.2,.7,.3,1),box-shadow .3s;}
.t-receipt::after{content:'';position:absolute;left:0;right:0;bottom:-11px;height:12px;
  background:linear-gradient(-45deg,var(--paper) 8px,transparent 0),linear-gradient(45deg,var(--paper) 8px,transparent 0);
  background-size:16px 12px;background-repeat:repeat-x;filter:drop-shadow(0 3px 3px rgba(15,23,42,.07));}
.t-receipt.r1{transform:rotate(-1.6deg);}
.t-receipt.r2{transform:rotate(1.2deg);}
.t-receipt.r3{transform:rotate(-.8deg);}
.t-receipt:hover{transform:rotate(0) translateY(-6px);box-shadow:0 22px 48px rgba(15,23,42,.16);z-index:2;}
.t-receipt .th{text-align:center;font-size:10.5px;letter-spacing:.22em;color:#94a3b8;border-bottom:1px dashed #cbd5e1;padding-bottom:9px;margin-bottom:12px;text-transform:uppercase;}
.t-receipt .stars{text-align:center;color:#f59e0b;font-size:13px;letter-spacing:4px;margin-bottom:12px;}
.t-receipt .q{font-family:Inter,sans-serif;font-size:13.5px;line-height:1.7;color:#475569;margin-bottom:14px;}
.t-receipt .who{border-top:1px dashed #cbd5e1;padding-top:10px;font-size:11.5px;color:#64748b;display:flex;justify-content:space-between;gap:8px;}
.t-receipt .who b{color:var(--ink);font-weight:600;}
.t-receipt .bc{height:22px;margin-top:12px;background:repeating-linear-gradient(90deg,#334155 0 2px,transparent 2px 5px,#334155 5px 6px,transparent 6px 9px);opacity:.75;}

/* ---------- тарифы-чеки ---------- */
.pricing-grid{display:grid;grid-template-columns:1fr 1fr;gap:36px;max-width:840px;margin:44px auto 0;}
@media(max-width:700px){.pricing-grid{grid-template-columns:1fr;max-width:400px;}}
.price-receipt{position:relative;background:var(--paper);border:1px solid #ececf3;padding:0 0 26px;box-shadow:0 18px 44px rgba(15,23,42,.1);transition:transform .3s cubic-bezier(.2,.7,.3,1),box-shadow .3s;}
.price-receipt::after{content:'';position:absolute;left:0;right:0;bottom:-11px;height:12px;
  background:linear-gradient(-45deg,var(--paper) 8px,transparent 0),linear-gradient(45deg,var(--paper) 8px,transparent 0);
  background-size:16px 12px;background-repeat:repeat-x;filter:drop-shadow(0 3px 3px rgba(15,23,42,.08));}
.price-receipt:hover{transform:translateY(-6px);box-shadow:0 26px 56px rgba(30,27,75,.16);}
.price-receipt .ph{padding:18px 26px 14px;border-bottom:1px dashed #cbd5e1;display:flex;align-items:center;justify-content:space-between;}
.price-receipt .ph .k{font-family:var(--font-mono),monospace;font-size:11px;letter-spacing:.2em;color:#94a3b8;text-transform:uppercase;}
.price-receipt .ph .tag{font-family:var(--font-mono),monospace;font-size:12px;font-weight:600;color:var(--indigo);border:2px solid var(--indigo);border-radius:7px;padding:2px 10px;transform:rotate(3deg);text-transform:uppercase;}
.price-receipt .amount{padding:20px 26px 4px;display:flex;align-items:baseline;gap:8px;}
.price-receipt .amount .v{font-family:var(--font-mono),monospace;font-size:clamp(34px,3.4vw,44px);font-weight:600;letter-spacing:-.03em;color:var(--ink);}
.price-receipt .amount .u{font-size:14px;color:#94a3b8;}
.price-receipt .desc{padding:0 26px 16px;font-size:13.5px;color:#94a3b8;}
.price-receipt ul{list-style:none;padding:14px 26px 22px;border-top:1px dashed #cbd5e1;display:flex;flex-direction:column;gap:10px;}
.price-receipt li{display:flex;align-items:baseline;font-size:13.5px;color:#475569;gap:8px;}
.price-receipt li .dots{flex:1;border-bottom:1px dotted #cbd5e1;margin-bottom:3px;min-width:16px;}
.price-receipt li .ok{font-family:var(--font-mono),monospace;color:#16a34a;font-weight:600;flex-shrink:0;}
.price-receipt .cta{margin:0 26px;display:block;text-align:center;padding:13px;border-radius:10px;font-weight:700;text-decoration:none;font-size:14.5px;transition:transform .2s,box-shadow .2s,background .2s;}
.price-receipt .cta.ghost{border:1px solid var(--line);color:#475569;}
.price-receipt .cta.ghost:hover{border-color:var(--lav2);transform:translateY(-1px);}
.price-receipt .cta.solid{background:var(--indigo);color:#fff;box-shadow:0 6px 18px rgba(79,70,229,.3);}
.price-receipt .cta.solid:hover{background:#4338ca;transform:translateY(-1px);}
.price-receipt.pro{border-top:5px solid var(--indigo);}

/* ---------- faq ---------- */
#faq-list{max-width:740px;margin:40px auto 0;}
.faq-item{border-bottom:1px dashed #d3d8ea;background:transparent;}
.faq-item:first-child{border-top:1px dashed #d3d8ea;}
.faq-q{display:flex;justify-content:space-between;align-items:center;width:100%;padding:20px 6px;cursor:pointer;font-size:16px;font-weight:600;color:var(--ink);gap:14px;background:none;border:none;text-align:left;font-family:inherit;}
.faq-q .pl{font-family:var(--font-mono),monospace;width:24px;height:24px;border-radius:6px;background:#fff;border:1px solid var(--line);display:flex;align-items:center;justify-content:center;flex-shrink:0;color:var(--indigo);transition:transform .3s cubic-bezier(.2,.7,.3,1),background .3s;font-size:14px;font-weight:600;line-height:1;}
.faq-item.open .pl{transform:rotate(45deg);background:#ede9fe;}
.faq-a{display:grid;grid-template-rows:0fr;transition:grid-template-rows .45s cubic-bezier(.2,.7,.3,1);}
.faq-item.open .faq-a{grid-template-rows:1fr;}
.faq-a>div{overflow:hidden;}
.faq-a p{padding:0 6px 20px;font-size:14px;color:var(--muted);line-height:1.75;}

/* ---------- cta / footer ---------- */
#cta{background:var(--deep);text-align:center;overflow:hidden;}
#cta .panel{max-width:640px;margin:0 auto 30px;background:#171531;border:2px solid #312e81;border-radius:14px;padding:14px 0;overflow:hidden;position:relative;box-shadow:inset 0 2px 14px rgba(0,0,0,.5);}
#cta .panel .run{display:flex;width:max-content;animation:l-marq 14s linear infinite;}
#cta .panel span{font-family:var(--font-mono),monospace;font-size:15px;letter-spacing:.24em;color:var(--lav);white-space:nowrap;padding:0 30px;text-transform:uppercase;animation:l-ledGlow 2.4s ease-in-out infinite;}
#cta h2{font-size:clamp(28px,3.8vw,42px);font-weight:700;letter-spacing:-.03em;margin-bottom:14px;color:#fff;}
#cta p{color:#8f96c8;font-size:15.5px;line-height:1.75;margin-bottom:34px;}
.l-footer{background:var(--ink);padding:32px 24px;}
.l-footer .in{max-width:1140px;margin:0 auto;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:16px;}
@media(max-width:640px){.l-footer .in{flex-direction:column;}}
.l-footer a{font-size:13px;color:#64748b;text-decoration:none;transition:color .15s;}
.l-footer a:hover{color:#cbd5e1;}
.l-footer .cr{font-family:var(--font-mono),monospace;font-size:12px;color:#334155;letter-spacing:.06em;}

@media (prefers-reduced-motion: reduce){
  .landing *{animation:none !important;transition:none !important;}
  html{scroll-behavior:auto !important;}
  .appear,.rv,#hero h1 .w,#hero h1 .stamp,.receipt .ln,.receipt .rtotal,.receipt .rpay,.receipt .rbar,.receipt .rthanks{opacity:1 !important;transform:none !important;}
  .odo .col{transform:translateY(calc(var(--d)*-1.15em)) !important;}
}
`;
