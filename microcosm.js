/* Interactive conceptual microbiology; deliberately not a quantitative model. */
(() => {
  'use strict';
  let W = 1000, H = 620;
  const TAU = Math.PI * 2;
  const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
  const rand = (a, b) => a + Math.random() * (b - a);
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const lerp = (a, b, t) => a + (b - a) * t;
  const $ = id => document.getElementById(id);
  const tr = () => document.documentElement.lang !== 'en';
  const lang = (a, b) => tr() ? a : b;
  const color = { host: '#78cdb1', cellulose: '#78d2d6', phage: '#b3c8fc', infected: '#e9aa7e', lysis: '#ffbe9e', gold: '#eac782' };
  const messages = {
    ready: ['Fajı bir konak üzerine sürükle ya da önce fajı, ardından konağı seç.', 'Drag a phage onto a host, or select a phage and then a host.'],
    selected: ['Faj seçildi. Uygun yeşil konak bakteriye bırak veya tıkla.', 'Phage selected. Drop it onto or click a susceptible green host.'],
    attach: ['01 · Adsorpsiyon: faj, uygun konak yüzeyine tutundu.', '01 · Adsorption: a phage has attached to a susceptible host.'],
    inject: ['02 · Genom aktarımı: fajın genetik materyali hücreye geçiyor.', '02 · Genome delivery: phage genetic material enters the cell.'],
    replicate: ['03 · Çoğalma: konak hücrede yeni faj bileşenleri birikiyor.', '03 · Replication: new phage components accumulate inside the host.'],
    burst: ['04 · Lizis: hücre zarı parçalandı ve yeni fajlar serbest kaldı.', '04 · Lysis: the cell ruptured and progeny phages escaped.'],
    mismatch: ['Bu bakteri bu litik faj için uygun konak değil. Yeşil konağı seç.', 'This bacterium is not a susceptible host for this phage. Choose a green host.'],
    occupied: ['Bu konak zaten enfekte. Başka bir yeşil bakteri seç.', 'This host is already infected. Choose another green bacterium.'],
    secrete: ['Selülaz hücre dışına salgılanıyor ve selüloz lifine yöneliyor.', 'Cellulase is secreted outside the cell and moves toward cellulose.'],
    cleave: ['Selüloz zincirleri hidrolizle daha küçük şekerlere ayrılıyor.', 'Cellulose chains are hydrolysed into smaller sugars.'],
    uptake: ['Küçük altın renkli şekerler hücre zarından içeri alınıyor.', 'Small golden sugars are being taken up through the membrane.'],
    add: ['Gözlem alanına yeni bir litik faj eklendi.', 'A new lytic phage was added to the field.'],
    nohost: ['Henüz uygun boş konak yok. Yeni konaklar birazdan belirir.', 'No susceptible host is available. Fresh hosts will appear shortly.'],
    cellulose: ['Selülaz salgısı → liflerin hidrolizi → glukoz → hücreye alım.', 'Cellulase secretion → fibre hydrolysis → glucose → uptake.'],
    modePhage: ['Litik döngü: bir fajı yeşil konak üzerine sürükle.', 'Lytic cycle: drag a phage onto a green host.'],
    modeMixed: ['İki süreç aynı gözlem alanında. Bir fajı veya bakteriyi sürükleyebilirsin.', 'Two processes in one field. Drag a phage or a bacterium.'],
    host: ['Yeşil bakteriler litik faj için uygun konaklardır.', 'Green bacteria are susceptible hosts for the lytic phage.'],
    producer: ['Mavi bakteriler hücre dışına selülaz salgılar.', 'Blue bacteria secrete extracellular cellulase.'],
    paused: ['Animasyon duraklatıldı; nesneleri yine sürükleyebilirsin.', 'Animation paused; objects can still be dragged.']
  };

  function hex(ctx, x, y, r, angle = 0) {
    ctx.beginPath();
    for (let k = 0; k < 6; k++) { const a = angle + k * TAU / 6; const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r; if (!k) ctx.moveTo(px,py); else ctx.lineTo(px,py); }
    ctx.closePath();
  }
  function capsule(ctx, x, y, w, h) {
    const r = Math.min(w,h)/2;
    ctx.beginPath();ctx.moveTo(x+r,y);ctx.lineTo(x+w-r,y);ctx.arcTo(x+w,y,x+w,y+r,r);ctx.arcTo(x+w,y+h,x+w-r,y+h,r);ctx.lineTo(x+r,y+h);ctx.arcTo(x,y+h,x,y+h-r,r);ctx.arcTo(x,y,x+r,y,r);ctx.closePath();
  }
  function line(ctx, x1,y1,x2,y2) {ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();}
  function dot(ctx,x,y,r,fill) {ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.fillStyle=fill;ctx.fill();}
  function normalize(x,y) { const d=Math.hypot(x,y)||1;return {x:x/d,y:y/d}; }
  function moveToward(obj,x,y,speed,dt) {const dx=x-obj.x,dy=y-obj.y,d=Math.hypot(dx,dy)||1;const len=Math.min(d,speed*dt);obj.x+=dx/d*len;obj.y+=dy/d*len;return d;}
  function segmentPoint(cell,angle,extra=0) {
    const local=angle-cell.angle,rx=cell.length/2,ry=cell.width/2;
    const r=1/Math.sqrt((Math.cos(local)/rx)**2+(Math.sin(local)/ry)**2);
    return {x:cell.x+Math.cos(angle)*(r+extra),y:cell.y+Math.sin(angle)*(r+extra)};
  }
  function insideCell(cell,x,y,pad=0) {
    const dx=x-cell.x,dy=y-cell.y,cs=Math.cos(cell.angle),sn=Math.sin(cell.angle);
    const u=dx*cs+dy*sn,v=-dx*sn+dy*cs,r=cell.width/2+pad;
    const cap=Math.max(0,cell.length/2-cell.width/2), d=Math.hypot(Math.max(0,Math.abs(u)-cap),v);
    return d<=r;
  }

  class MicroScene {
    constructor(canvas, kind='lab') {
      this.canvas=canvas;this.ctx=canvas.getContext('2d',{alpha:true});this.kind=kind;this.ambient=kind==='ambient';this.mode='mixed';this.selected=null;this.drag=null;this.status='ready';this.time=0;this.resize();this.reset();
    }
    resize() {
      const rect=this.canvas.getBoundingClientRect(),oldW=this.cw,oldH=this.ch;
      this.cw=Math.max(1,rect.width);this.ch=Math.max(1,rect.height);W=this.cw;H=this.ch;
      const dpr=Math.min(window.devicePixelRatio||1,1.5);
      this.canvas.width=Math.max(1,Math.round(this.cw*dpr));this.canvas.height=Math.max(1,Math.round(this.ch*dpr));this.dpr=dpr;
      this.scale=1;this.ox=0;this.oy=0;
      const layout=document.querySelector('.header-inner')?.getBoundingClientRect();
      this.gutter=Math.max(24,Math.min(layout?.left??45,this.cw-(layout?.right??this.cw-45)));
      this.sideWidth=Math.max(86,this.gutter);this.zoom=clamp(this.gutter/255,.50,1.25);this.top=Math.min(118,H*.17);this.bottom=Math.max(this.top+100,H-48);
      if(this.cells){if(Math.abs(oldW-W)>10||Math.abs(oldH-H)>20)this.reset();else this.draw();}
    }
    leftX(f){const pad=Math.min(48,this.sideWidth*.29);return pad+(this.sideWidth-2*pad)*f;}
    rightX(f){return W-this.leftX(f);}
    fieldY(f){return lerp(this.top,this.bottom,f);}
    reset(mode=this.mode) {
      this.mode=mode;this.time=0;this.cells=[];this.phages=[];this.fibres=[];this.enzymes=[];this.sugars=[];this.debris=[];this.rings=[];this.selected=null;this.drag=null;
      this.stats={infections:0,lysis:0,sugar:0};this.nextInfection=1.1;this.nextRefill=0;this.nextSugarNotice=0;this.noticeAt=0;this.priorityUntil=0;
      this.dust=Array.from({length:this.gutter>140?100:40},(_,i)=>({x:i%2?rand(0,this.sideWidth):W-rand(0,this.sideWidth),y:rand(this.top,H),r:rand(.55,1.8),a:rand(.12,.44),phase:rand(0,TAU)}));
      if(this.ambient) {
        const z=this.zoom,wide=this.gutter>150;
        [[.28,.12,-.65],[.73,.32,.35],[.25,.55,-.8],[.72,.77,.55],[.34,.91,.26]].slice(0,wide?5:4).forEach(([x,y,a])=>this.newCell('host',this.leftX(x),this.fieldY(y),a,z));
        [[.72,.13,.45],[.28,.38,-.8],[.73,.60,.45],[.30,.86,-.48]].slice(0,wide?4:3).forEach(([x,y,a])=>this.newCell('producer',this.rightX(x),this.fieldY(y),a,z));
        const fibreScale=Math.min(this.sideWidth*.79,205*z);
        [[.45,.24,-.47],[.53,.49,.8],[.44,.74,-.50],[.62,.92,.32]].slice(0,wide?4:3).forEach(([x,y,a],i)=>this.addFibre(this.rightX(x),this.fieldY(y),a,fibreScale*(i%2?.87:1),wide?3:2));
        [[.10,.04],[.70,.06],[.75,.19],[.18,.25],[.40,.37],[.16,.47],[.86,.48],[.72,.63],[.20,.71],[.50,.85],[.85,.94],[.15,.95]].slice(0,wide?12:7).forEach(([x,y])=>this.newPhage(this.leftX(x),this.fieldY(y),z));
      } else if(mode==='phage') {
        [[255,160,-.65],[530,155,.35],[795,190,-.3],[215,405,.3],[490,385,-.5],[810,465,.4]].forEach(([x,y,a])=>this.newCell('host',x,y,a,1.12));
        [[125,90],[400,88],[710,90],[125,278],[390,275],[650,320],[900,370],[365,535],[690,545]].forEach(([x,y])=>this.newPhage(x,y,1.1));
      } else if(mode==='cellulose') {
        [[240,170,-.5],[730,160,.45],[180,440,.6],[780,445,-.5],[530,470,.2]].forEach(([x,y,a])=>this.newCell('producer',x,y,a,1.14));
        this.addFibre(505,265,.18,490,4);this.addFibre(505,365,-.2,390,3);this.addFibre(520,105,-.17,245,2);
      } else {
        [[170,185,-.54],[365,300,.5],[150,465,.37],[365,490,-.35]].forEach(([x,y,a])=>this.newCell('host',x,y,a,1));
        [[685,165,.48],[855,340,-.56],[695,485,.35]].forEach(([x,y,a])=>this.newCell('producer',x,y,a,1.06));
        this.addFibre(680,295,.25,260,4);this.addFibre(835,210,-.8,180,3);this.addFibre(875,490,.55,180,3);
        [[68,87],[265,80],[435,165],[80,320],[280,365],[420,440],[250,555]].forEach(([x,y])=>this.newPhage(x,y,1));
      }
      this.setStatus(mode==='cellulose'?'cellulose':mode==='phage'?'modePhage':'modeMixed');this.draw();
    }
    setStatus(key, manual=false) {if(!manual&&this.priorityUntil>this.time&&['cleave','uptake','secrete'].includes(key))return;this.status=key;if(manual||this.time>=this.noticeAt||!this.noticeAt){this.noticeAt=this.time+1.05;updateStatus(this);} }
    newCell(type,x,y,angle,scale=1) {
      const c={type,x,y,angle,length:rand(98,125)*scale,width:rand(42,49)*scale,scale,phase:'healthy',clock:0,born:this.time,baseAngle:angle,phaseSeed:rand(0,TAU),vx:rand(-3.5,3.5),vy:rand(-3.5,3.5),nextEnzyme:this.time+rand(.35,1.9),energy:0,tag:null};
      c.granules=Array.from({length:23},()=>({x:rand(-.35,.35),y:rand(-.30,.3),r:rand(.65,1.9),a:rand(.35,.9)}));this.cells.push(c);return c;
    }
    newPhage(x,y,scale=1,burst=false) {
      if(this.phages.length>=(this.gutter>150?34:20))return null;
      const a=rand(0,TAU),p={x,y,angle:a,scale:scale*rand(.8,1.1),vx:Math.cos(a)*rand(3,10),vy:Math.sin(a)*rand(4,11),target:null,host:null,state:'free',phase:rand(0,TAU),cooldown:this.time+(burst?rand(2,4):0),age:0,escape:burst?rand(.3,.8):0};
      if(burst){p.vx=Math.cos(a)*rand(48,115);p.vy=Math.sin(a)*rand(48,115);}this.phages.push(p);return p;
    }
    addFibre(x,y,angle,length,rows=3) {
      const cos=Math.cos(angle),sin=Math.sin(angle),n=Math.max(8,Math.round(length/17));
      const f={x,y,angle,length,n,rows,chains:[],emptyAt:null};
      for(let row=0;row<rows;row++){const offset=(row-(rows-1)/2)*12;const units=[];for(let i=0;i<n;i++){const along=(i-(n-1)/2)*17;units.push({x:x+cos*along-sin*offset,y:y+sin*along+cos*offset,alive:true,reserved:false,fibre:f,row,i});}f.chains.push(units);}this.fibres.push(f);return f;
    }
    healthyHosts(){return this.cells.filter(c=>c.type==='host'&&c.phase==='healthy');}
    freePhages(){return this.phages.filter(p=>p.state==='free'&&p!==this.drag?.object);}
    startInfection(p,c,manual=false) {
      if(!p||!c)return false;
      if(c.type!=='host'){this.setStatus('mismatch',manual);return false;}
      if(c.phase!=='healthy'||p.state!=='free'){this.setStatus('occupied',manual);return false;}
      c.phase='attached';c.clock=0;c.tag=p;c.attachAngle=Math.atan2(p.y-c.y,p.x-c.x);if(!Number.isFinite(c.attachAngle))c.attachAngle=-Math.PI/2;
      p.state='bound';p.host=c;p.target=null;p.vx=p.vy=0;this.selected=null;this.stats.infections++;if(manual)this.priorityUntil=this.time+8.5;this.setStatus('attach',manual);this.positionBound(p,c);return true;
    }
    positionBound(p,c){const v=segmentPoint(c,c.attachAngle,35*p.scale);p.x=v.x;p.y=v.y;p.angle=c.attachAngle+Math.PI/2;}
    chooseInfection(manual=false){
      const hosts=this.healthyHosts();if(!hosts.length){if(manual)this.setStatus('nohost',true);return false;}
      let free=this.freePhages();if(!free.length){this.newPhage(hosts[0].x-90,hosts[0].y-70,1);free=this.freePhages();}
      const p=manual&&this.selected?.state==='free'?this.selected:free.filter(q=>manual||(q.cooldown<=this.time&&q!==this.selected&&!q.target))[0];if(!p)return false;
      const c=hosts.reduce((a,b)=>distance(p,a)<distance(p,b)?a:b);if(manual)return this.startInfection(p,c,true);p.target=c;return true;
    }
    spawnManual(){const p=this.newPhage(this.leftX(rand(.12,.86)),this.fieldY(rand(.08,.94)),this.zoom*1.05);if(p){this.selected=p;this.setStatus('add',true);} }
    rupture(c){
      c.phase='dead';c.clock=0;const old=c.tag;if(old)this.phages=this.phages.filter(p=>p!==old);c.tag=null;this.stats.lysis++;this.setStatus('burst');
      const count=this.ambient?5:7;for(let i=0;i<count;i++){const a=i*TAU/count+rand(-.22,.22);const p=this.newPhage(c.x+Math.cos(a)*rand(4,17),c.y+Math.sin(a)*rand(4,15),c.scale*.76,true);if(p){p.angle=a;p.vx=Math.cos(a)*rand(48,102);p.vy=Math.sin(a)*rand(48,102);}}
      for(let i=0;i<(this.ambient?15:31);i++){const a=rand(0,TAU),v=rand(24,125),life=rand(.65,2.1);this.debris.push({x:c.x+rand(-10,10),y:c.y+rand(-9,9),vx:Math.cos(a)*v,vy:Math.sin(a)*v,angle:a,r:rand(2,8),life,max:life,color:i%4===0?'#f9d9a0':'#e69c88'});}
      this.rings.push({x:c.x,y:c.y,age:0,life:1.25,r:5,kind:'lysis'});if(this.debris.length>140)this.debris.splice(0,this.debris.length-140);
    }
    releaseEnzyme(c,manual=false){
      if(this.enzymes.length>23)return false;
      const available=this.fibres.flatMap(f=>f.chains.flat()).filter(u=>u.alive&&!u.reserved);
      if(!available.length)return false;
      let pool=available.sort((a,b)=>distance(c,a)-distance(c,b)).slice(0,Math.min(12,available.length));let target=pool[Math.floor(rand(0,pool.length))];target.reserved=true;
      const angle=Math.atan2(target.y-c.y,target.x-c.x),start=segmentPoint(c,angle,4);
      this.enzymes.push({x:start.x,y:start.y,c,target,age:0,phase:'travel',clock:0,spin:rand(0,TAU),scale:c.scale});
      this.rings.push({x:start.x,y:start.y,age:0,life:.65,r:3,kind:'enzyme'});if(manual)this.setStatus('secrete',true);return true;
    }
    secreteManual(){const c=this.cells.filter(c=>c.type==='producer').sort((a,b)=>a.nextEnzyme-b.nextEnzyme)[0];if(c){this.releaseEnzyme(c,true);c.nextEnzyme=this.time+1;}}
    cleave(e){
      const u=e.target;if(!u.alive)return;u.alive=false;u.reserved=false;
      // A schematic intermediate: released oligomer fragments are converted to smaller glucose units.
      const chain=u.fibre.chains[u.row];const adj=[chain[u.i-1],chain[u.i+1]].find(a=>a?.alive&&!a.reserved);if(adj&&Math.random()<.48){adj.alive=false;}
      const count=adj&&!adj.alive?2:1;for(let i=0;i<count;i++)this.sugars.push({x:u.x+rand(-8,8),y:u.y+rand(-8,8),vx:rand(-20,20),vy:rand(-20,20),age:0,delay:rand(.2,.8),state:'oligo',target:e.c,phase:rand(0,TAU),trail:[]});
      this.rings.push({x:u.x,y:u.y,age:0,life:.65,r:3,kind:'enzyme'});this.setStatus('cleave');if(this.sugars.length>70)this.sugars.splice(0,this.sugars.length-70);
    }
    replenish(){
      for(const f of this.fibres){const alive=f.chains.flat().filter(u=>u.alive).length;if(alive<=f.rows*2 && f.emptyAt===null)f.emptyAt=this.time;if(f.emptyAt!==null&&this.time-f.emptyAt>4){for(const u of f.chains.flat()){u.alive=true;u.reserved=false;}f.emptyAt=null;}}
      const dead=this.cells.filter(c=>c.phase==='dead'&&c.clock>3.0);
      for(const c of dead){this.cells.splice(this.cells.indexOf(c),1);const x=this.leftX(rand(.12,.85)),y=this.fieldY(rand(.12,.9));this.newCell('host',x,y,rand(-.8,.8),c.scale);}
      this.phages=this.phages.filter(p=>p.state==='bound'||p===this.selected||p===this.drag?.object||p.age<52||this.freePhages().length<=8);
    }
    step(dt){
      this.time+=dt;const drag=this.drag?.object;
      for(const c of this.cells){c.clock+=dt;c.energy=Math.max(0,c.energy-dt*.8);
        if(c.phase==='healthy'&&c!==drag){const wave=Math.sin(this.time*.52+c.phaseSeed);c.x+=c.vx*dt+wave*.8*dt;c.y+=c.vy*dt+Math.cos(this.time*.45+c.phaseSeed)*.8*dt;c.angle=c.baseAngle+Math.sin(this.time*.42+c.phaseSeed)*.12;
          const pad=Math.min(44,this.sideWidth*.29);const xlo=c.type==='host'?pad:W-this.sideWidth+pad,xhi=c.type==='host'?this.sideWidth-pad:W-pad;
          if(c.x<xlo||c.x>xhi){c.vx*=-1;c.x=clamp(c.x,xlo,xhi);}if(c.y<this.top||c.y>this.bottom){c.vy*=-1;c.y=clamp(c.y,this.top,this.bottom);}}
        if(c.phase==='attached'&&c.clock>.85){c.phase='injecting';c.clock=0;this.setStatus('inject');}
        else if(c.phase==='injecting'&&c.clock>1.55){c.phase='replicating';c.clock=0;this.setStatus('replicate');}
        else if(c.phase==='replicating'&&c.clock>4.45){c.phase='lysing';c.clock=0;}
        else if(c.phase==='lysing'&&c.clock>.62){this.rupture(c);}
        if(c.type==='producer'&&c.phase==='healthy'&&this.time>c.nextEnzyme){this.releaseEnzyme(c);c.nextEnzyme=this.time+rand(1.0,2.2);}
      }
      if(this.time>this.nextInfection&&this.mode!=='cellulose'){this.chooseInfection();this.nextInfection=this.time+rand(this.ambient?4.0:5.3,this.ambient?6.8:7.6);}
      for(const p of this.phages){p.age+=dt;if(p===drag)continue;
        if(p.state==='bound'){if(p.host?.phase!=='dead')this.positionBound(p,p.host);continue;}
        if(p.target?.phase!=='healthy')p.target=null;
        if(p.target){const c=p.target,a=Math.atan2(p.y-c.y,p.x-c.x),end=segmentPoint(c,a,36*p.scale);p.angle=a+Math.PI/2;const d=moveToward(p,end.x,end.y,this.ambient?65:95,dt);if(d<13)this.startInfection(p,c);}
        else {p.escape=Math.max(0,p.escape-dt);const damp=p.escape?Math.pow(.86,dt):Math.pow(.15,dt);p.vx*=damp;p.vy*=damp;p.vx+=(Math.cos(this.time*.7+p.phase)*8-p.vx)*dt*.22;p.vy+=(Math.sin(this.time*.66+p.phase)*8-p.vy)*dt*.22;p.x+=p.vx*dt;p.y+=p.vy*dt;p.angle+=Math.sin(this.time*.45+p.phase)*.14*dt;
          const xMin=18*this.zoom,xMax=this.sideWidth-18*this.zoom;if(p.x<xMin||p.x>xMax){p.vx*=-1;p.x=clamp(p.x,xMin,xMax);}if(p.y<this.top-10||p.y>this.bottom+12){p.vy*=-1;p.y=clamp(p.y,this.top-10,this.bottom+12);}}
      }
      for(const e of this.enzymes){e.age+=dt;e.spin+=dt*1.8;e.clock+=dt;if(!e.target.alive){e.phase='done';continue;}if(e.phase==='travel'){const d=moveToward(e,e.target.x,e.target.y,66,dt);if(d<7){e.phase='bound';e.clock=0;}}else if(e.phase==='bound'&&e.clock>.62){this.cleave(e);e.phase='done';}}
      this.enzymes=this.enzymes.filter(e=>e.phase!=='done'&&e.age<20);
      for(const s of this.sugars){s.age+=dt;if(s.state==='oligo'){s.x+=s.vx*dt;s.y+=s.vy*dt;if(s.age>s.delay)s.state='glucose';}
        else {const c=s.target;if(!c||c.phase==='dead'){s.done=true;continue;}const dx=c.x-s.x,dy=c.y-s.y,d=Math.hypot(dx,dy)||1;s.trail.push({x:s.x,y:s.y});if(s.trail.length>5)s.trail.shift();s.x+=dx/d*64*dt+Math.cos(this.time*8+s.phase)*8*dt;s.y+=dy/d*64*dt+Math.sin(this.time*8+s.phase)*8*dt;if(insideCell(c,s.x,s.y,0)){c.energy=1.25;s.done=true;this.stats.sugar++;this.rings.push({x:s.x,y:s.y,age:0,life:.5,r:2,kind:'enzyme'});if(this.time>this.nextSugarNotice){this.setStatus('uptake');this.nextSugarNotice=this.time+3;}}}}
      this.sugars=this.sugars.filter(s=>!s.done&&s.age<19);
      for(const d of this.debris){d.life-=dt;d.x+=d.vx*dt;d.y+=d.vy*dt;d.vx*=Math.pow(.48,dt);d.vy*=Math.pow(.48,dt);d.angle+=dt;}
      this.debris=this.debris.filter(d=>d.life>0);for(const r of this.rings){r.age+=dt;r.r+=(r.kind==='lysis'?105:22)*dt;}this.rings=this.rings.filter(r=>r.age<r.life);
      if(this.time>this.nextRefill){this.replenish();this.nextRefill=this.time+.9;}
    }

    scenePoint(e){const r=this.canvas.getBoundingClientRect();return {x:(e.clientX-r.left-this.ox)/this.scale,y:(e.clientY-r.top-this.oy)/this.scale};}
    hit(point){const ps=this.phages.filter(p=>p.state==='free').filter(p=>distance(p,point)<29*p.scale+5/this.scale).sort((a,b)=>distance(a,point)-distance(b,point));if(ps.length)return {kind:'phage',object:ps[0]};const cs=this.cells.filter(c=>c.phase!=='dead'&&insideCell(c,point.x,point.y,7));return cs.length?{kind:'cell',object:cs[0]}:null;}
    pointerDown(e,hit){const p=this.scenePoint(e);if(!hit)hit=this.hit(p);if(!hit){this.selected=null;this.draw();return false;}
      this.drag={...hit,id:e.pointerId,start:p,offset:{x:hit.object.x-p.x,y:hit.object.y-p.y},moved:false};if(hit.kind==='phage'){hit.object.target=null;hit.object.vx=hit.object.vy=0;this.selected=hit.object;this.setStatus('selected',true);}else if(!this.selected)this.setStatus(hit.object.type==='host'?'host':'producer',true);
      this.draw();return true;
    }
    pointerMove(e){if(!this.drag||e.pointerId!==this.drag.id)return;const p=this.scenePoint(e),d=this.drag;if(distance(p,d.start)>5/this.scale)d.moved=true;if(!d.moved)return;
      const o=d.object;o.x=clamp(p.x+d.offset.x,12,W-12);o.y=clamp(p.y+d.offset.y,38,H-30);if(d.kind==='phage'){o.angle=0;o.target=null;o.vx=o.vy=0;}else {o.vx=o.vy=0;if(o.tag)this.positionBound(o.tag,o);}this.draw();
    }
    pointerUp(e,cancel=false){if(!this.drag||this.drag.id!==e.pointerId)return;const d=this.drag;this.drag=null;if(cancel){this.draw();return;}
      if(d.kind==='phage'&&d.moved){const p=d.object;const target=this.cells.filter(c=>c.phase!=='dead'&&insideCell(c,p.x,p.y,30*p.scale)).sort((a,b)=>distance(a,p)-distance(b,p))[0];if(target)this.startInfection(p,target,true);else this.setStatus('selected',true);}
      else if(d.kind==='cell'&&!d.moved&&this.selected){this.startInfection(this.selected,d.object,true);}else if(d.kind==='phage'){this.selected=d.object;this.setStatus('selected',true);}this.draw();
    }

    drawPhage(p,mini=false){
      const c=this.ctx;const scale=(mini?.38:1)*p.scale;c.save();c.translate(p.x,p.y);c.rotate(p.angle);c.scale(scale,scale);
      const pale=document.documentElement.dataset.theme!=='dark';const stroke=pale?'#497695':'#b7d0ff', dark=pale?'#739eaf':'#4d7897';
      if(this.selected===p&&!mini){c.save();c.strokeStyle='#f0daa1';c.lineWidth=2;c.setLineDash([4,4]);c.beginPath();c.arc(0,6,27,0,TAU);c.stroke();c.restore();}
      const grad=c.createLinearGradient(-13,-15,13,16);grad.addColorStop(0,pale?'#b5cad7':'#d2def5');grad.addColorStop(.5,pale?'#82a5b9':'#87aacc');grad.addColorStop(1,pale?'#7895a6':'#50718f');
      hex(c,0,-9,14,Math.PI/6);c.fillStyle=grad;c.fill();c.strokeStyle=stroke;c.lineWidth=1.5;c.stroke();
      c.beginPath();c.moveTo(0,-23);c.lineTo(0,5);c.moveTo(-12,-16);c.lineTo(12,-2);c.moveTo(12,-16);c.lineTo(-12,-2);c.strokeStyle=pale?'#4c7386aa':'#d7e8ff95';c.lineWidth=.9;c.stroke();
      if(p.state!=='bound'||p.host?.phase==='attached'){c.beginPath();c.moveTo(-7,-13);c.bezierCurveTo(9,-17,-9,-5,5,-4);c.bezierCurveTo(12,-3,-1,2,-6,-6);c.strokeStyle=pale?'#dae9d9':'#fbfbf0';c.lineWidth=1.65;c.lineCap='round';c.stroke();}
      c.fillStyle=dark;c.strokeStyle=stroke;c.lineWidth=1.25;c.fillRect(-5,4,10,4);c.strokeRect(-5,4,10,4);c.fillRect(-3,8,6,22);c.strokeRect(-3,8,6,22);
      c.strokeStyle=stroke;c.lineWidth=.8;for(let y=10;y<30;y+=4)line(c,-3,y,3,y+3);
      c.fillStyle=dark;c.strokeStyle=stroke;c.lineWidth=1.2;c.beginPath();c.moveTo(-7,29);c.lineTo(7,29);c.lineTo(9,34);c.lineTo(-9,34);c.closePath();c.fill();c.stroke();
      c.strokeStyle=stroke;c.lineWidth=1.5;c.lineCap='round';c.lineJoin='round';c.beginPath();c.moveTo(-6,33);c.lineTo(-16,43);c.lineTo(-20,40);c.moveTo(6,33);c.lineTo(16,43);c.lineTo(20,40);c.moveTo(-3,33);c.lineTo(-7,45);c.moveTo(3,33);c.lineTo(7,45);c.moveTo(0,34);c.lineTo(0,43);c.stroke();
      if(p.state==='bound'&&p.host?.phase==='injecting'){c.strokeStyle='#f3d3a0';c.lineWidth=2.5;c.shadowColor='#f5da91';c.shadowBlur=8;c.beginPath();c.moveTo(0,4);c.lineTo(0,38);c.stroke();c.shadowBlur=0;dot(c,0,8+30*(p.host.clock/1.55),3,'#fff1b6');}
      c.restore();
    }

    drawCell(cell){
      if(cell.phase==='dead')return;const c=this.ctx,infected=cell.phase!=='healthy',pale=document.documentElement.dataset.theme!=='dark';
      const progress=cell.phase==='replicating'?clamp(cell.clock/4.45,0,1):cell.phase==='lysing'?1:0;
      const swelling=infected?1+progress*.15+(cell.phase==='lysing'?Math.sin(cell.clock*27)*.07:0):1;
      const L=cell.length*(1+progress*.065),h=cell.width*swelling;
      c.save();c.translate(cell.x,cell.y);c.rotate(cell.angle);c.lineWidth=1.5;
      const main=infected?(pale?'#bd745f':'#e7a57f'):cell.type==='producer'?(pale?'#488e97':'#76cdd0'):(pale?'#4e9275':'#87d4af');
      const glow=infected?'#d18a6a':cell.type==='producer'?'#76d2d2':'#99d7aa';
      c.shadowColor=pale?'transparent':glow;c.shadowBlur=pale?0:12+(infected?progress*10:0);capsule(c,-L/2-3,-h/2-3,L+6,h+6);c.strokeStyle=main+'65';c.lineWidth=2.8;c.stroke();c.shadowBlur=0;
      const grad=c.createLinearGradient(0,-h/2,0,h/2);if(infected){grad.addColorStop(0,pale?'#e5baa4':'#814f46');grad.addColorStop(1,pale?'#b78f84':'#432f39');}else if(cell.type==='producer'){grad.addColorStop(0,pale?'#b2d1cc':'#35787c');grad.addColorStop(1,pale?'#8db6b3':'#173f49');}else{grad.addColorStop(0,pale?'#bfd7b9':'#366e5e');grad.addColorStop(1,pale?'#92baa2':'#183d42');}
      capsule(c,-L/2,-h/2,L,h);c.fillStyle=grad;c.fill();c.strokeStyle=main;c.lineWidth=2.2;c.stroke();
      capsule(c,-L/2+4,-h/2+4,L-8,h-8);c.strokeStyle=main+'85';c.lineWidth=1;c.stroke();
      c.save();capsule(c,-L/2+6,-h/2+6,L-12,h-12);c.clip();
      for(const g of cell.granules)dot(c,g.x*L,g.y*h,g.r*cell.scale,main+Math.round(g.a*160+40).toString(16).padStart(2,'0'));
      c.lineCap='round';c.lineJoin='round';c.strokeStyle=infected?'#f5c59eb8':pale?'#6c938e':'#c4e3b5b8';c.lineWidth=2;
      c.beginPath();const wave=Math.sin(this.time*.7+cell.phaseSeed)*2;
      c.moveTo(-L*.27,0);c.bezierCurveTo(-L*.24,-h*.40,L*.06,-h*.35,L*.05,wave);c.bezierCurveTo(L*.34,h*.50,L*.28,-h*.38,L*.05,-h*.12);c.bezierCurveTo(-L*.17,h*.50,-L*.08,-h*.38,-L*.27,0);c.stroke();
      if(infected){const n=cell.phase==='replicating'||cell.phase==='lysing'?Math.floor(2+progress*10):1;for(let i=0;i<n;i++){const x=-L*.37+(i%5)*L*.18,y=(Math.floor(i/5)-.7)*h*.29;if(i%2===0){hex(c,x,y,3.6*cell.scale,Math.PI/6);c.fillStyle='#e4c7bf';c.fill();c.strokeStyle='#f9d8b5';c.lineWidth=.8;c.stroke();}else{c.strokeStyle='#f7cea7';c.lineWidth=1.1;line(c,x-3,y-2,x+3,y+2);}}}
      c.restore();
      if(cell.energy>0){c.save();c.globalAlpha=Math.min(1,cell.energy);c.strokeStyle='#f0d891';c.lineWidth=3;capsule(c,-L/2-2,-h/2-2,L+4,h+4);c.stroke();c.restore();}
      if(cell.phase==='lysing'){c.strokeStyle='#ffe1ab';c.lineWidth=2;c.beginPath();c.moveTo(-L*.22,-h/2);c.lineTo(-L*.17,-h*.10);c.lineTo(-L*.24,h*.15);c.lineTo(-L*.12,h/2);c.moveTo(L*.17,-h/2);c.lineTo(L*.22,-h*.06);c.lineTo(L*.12,h/2);c.stroke();}
      // A short flagellar curve on uninfected cells.
      if(!infected){c.strokeStyle=main+'a5';c.lineWidth=1.4;c.beginPath();c.moveTo(-L/2,0);c.bezierCurveTo(-L/2-15,Math.sin(this.time*2+cell.phaseSeed)*12,-L/2-26,14,-L/2-35,-5);c.stroke();}
      c.restore();
      if(this.gutter>150&&cell.phase!=='healthy'){const labels={attached:lang('TUTUNMA','ATTACHMENT'),injecting:lang('GENOM AKTARIMI','GENOME DELIVERY'),replicating:lang('ÇOĞALMA','REPLICATION'),lysing:lang('LİZİS','LYSIS')};if(labels[cell.phase]){c.font='600 10px ui-monospace, monospace';c.textAlign='center';c.fillStyle=pale?'#9b594b':'#f3bf92';c.fillText(labels[cell.phase],clamp(cell.x,65,this.sideWidth-60),cell.y+Math.max(48,cell.width*.9));}}
    }

    drawFibre(f){
      const c=this.ctx,pale=document.documentElement.dataset.theme!=='dark';c.save();c.lineWidth=2;c.lineCap='round';
      for(const chain of f.chains){let prev=null;for(const u of chain){if(!u.alive){prev=null;continue;}if(prev){c.strokeStyle=pale?'#8eaa8890':'#b6c39983';line(c,prev.x,prev.y,u.x,u.y);}c.fillStyle=pale?'#c0cba6':'#678d79';c.strokeStyle=pale?'#7b9b86':'#bbd3a5';c.lineWidth=1.2;hex(c,u.x,u.y,6.1,f.angle+Math.PI/6);c.fill();c.stroke();prev=u;}}
      c.restore();
    }
    drawEnzyme(e){const c=this.ctx,pale=document.documentElement.dataset.theme!=='dark';c.save();c.translate(e.x,e.y);c.rotate(e.spin);c.scale(e.scale,e.scale);const col=pale?'#c8a552':'#e5c27c';c.shadowColor=pale?'transparent':col;c.shadowBlur=pale?0:7;c.fillStyle=col;c.strokeStyle=pale?'#a6884d':'#ffe7af';c.lineWidth=1.15;c.beginPath();c.moveTo(0,-8);c.bezierCurveTo(11,-13,14,0,6,3);c.bezierCurveTo(10,12,-5,14,-7,5);c.bezierCurveTo(-17,0,-9,-12,0,-8);c.fill();c.stroke();c.shadowBlur=0;c.beginPath();c.arc(3,-2,3.4,-.6,Math.PI+1);c.strokeStyle=pale?'#866843':'#785c46';c.lineWidth=2;c.stroke();c.restore();}
    drawSugar(s){const c=this.ctx,pale=document.documentElement.dataset.theme!=='dark';if(s.trail.length>1){c.beginPath();for(let i=0;i<s.trail.length;i++){const t=s.trail[i];if(!i)c.moveTo(t.x,t.y);else c.lineTo(t.x,t.y);}c.strokeStyle=pale?'#b69b5d60':'#eac77b65';c.lineWidth=1.5*this.zoom;c.stroke();}c.shadowColor=pale?'transparent':'#edce87';c.shadowBlur=pale?0:6;c.fillStyle=pale?'#d9b34e':'#e5c378';c.strokeStyle=pale?'#ad8842':'#fff0be';c.lineWidth=1.05;hex(c,s.x,s.y,(s.state==='oligo'?4.8:3.5)*this.zoom,Math.PI/6);c.fill();c.stroke();if(s.state==='oligo'){hex(c,s.x+5,s.y-3,3.7*this.zoom,Math.PI/6);c.fill();c.stroke();}c.shadowBlur=0;}

    draw(){
      const c=this.ctx;if(!c||!this.cells)return;c.setTransform(this.dpr,0,0,this.dpr,0,0);c.clearRect(0,0,this.cw,this.ch);if(this.cw<10||this.ch<10)return;
      if(!this.ambient){const base=c.createRadialGradient(this.cw*.56,this.ch*.44,10,this.cw*.5,this.ch*.5,this.cw*.75);base.addColorStop(0,'#1d3943');base.addColorStop(.6,'#132e39');base.addColorStop(1,'#0b2029');c.fillStyle=base;c.fillRect(0,0,this.cw,this.ch);}
      c.save();c.translate(this.ox,this.oy);c.scale(this.scale,this.scale);c.lineCap='round';c.lineJoin='round';
      if(this.ambient){const dark=document.documentElement.dataset.theme==='dark';c.globalAlpha=this.gutter>150?(dark?.87:.78):(dark?.37:.24);if(this.gutter>150){c.save();c.globalAlpha=.60;c.font='600 10px ui-monospace, monospace';c.textAlign='left';c.fillStyle=dark?'#89b9ad':'#4d7c73';c.fillText('01  /  '+lang('LİTİK DÖNGÜ','LYTIC CYCLE'),24,this.top-14);c.textAlign='right';c.fillText('02  /  '+lang('SELÜLOZ HİDROLİZİ','CELLULOSE HYDROLYSIS'),W-24,this.top-14);c.strokeStyle=dark?'#8ab9a144':'#708b7240';c.lineWidth=1;c.setLineDash([2,5]);line(c,24,this.top-4,this.gutter-22,this.top-4);line(c,W-this.gutter+22,this.top-4,W-24,this.top-4);c.restore();}}
      else {c.strokeStyle='#80b3b41b';c.lineWidth=.8;for(let x=48;x<W;x+=36)for(let y=48;y<H;y+=36){c.beginPath();c.moveTo(x-1.5,y);c.lineTo(x+1.5,y);c.moveTo(x,y-1.5);c.lineTo(x,y+1.5);c.stroke();}
        c.strokeStyle='#83b0b129';c.setLineDash([4,8]);c.lineWidth=1;for(const [x,y,r] of [[250,310,240],[750,310,225]]){c.beginPath();c.arc(x,y,r,0,TAU);c.stroke();}c.setLineDash([]);
        if(this.mode==='mixed'){c.strokeStyle='#a1b5ba36';c.setLineDash([4,9]);line(c,502,70,502,560);c.setLineDash([]);}
        if(this.cw>560){c.font='600 12px ui-monospace, monospace';c.fillStyle='#8cbbb1';c.textAlign='left';if(this.mode!=='cellulose')c.fillText('01 / '+lang('LİTİK DÖNGÜ','LYTIC CYCLE'),40,64);if(this.mode!=='phage')c.fillText((this.mode==='mixed'?'02 / ':'')+lang('SELÜLOZ HİDROLİZİ','CELLULOSE HYDROLYSIS'),this.mode==='mixed'?548:40,64);}
      }
      for(const d of this.dust){c.globalAlpha=(this.gutter>150?.7:.18)*d.a;dot(c,d.x,d.y+Math.sin(this.time*.25+d.phase)*3,d.r,'#92aca9');}c.globalAlpha=this.gutter>150?(document.documentElement.dataset.theme==='dark'?.87:.78):(document.documentElement.dataset.theme==='dark'?.37:.24);
      for(const f of this.fibres)this.drawFibre(f);for(const r of this.rings){c.save();c.globalAlpha*=Math.max(0,1-r.age/r.life);c.strokeStyle=r.kind==='lysis'?'#f0ae8e':'#edca7a';c.lineWidth=r.kind==='lysis'?3:1.7;c.beginPath();c.arc(r.x,r.y,r.r,0,TAU);c.stroke();c.restore();}
      for(const cell of this.cells)this.drawCell(cell);for(const e of this.enzymes)this.drawEnzyme(e);for(const s of this.sugars)this.drawSugar(s);
      for(const d of this.debris){c.save();c.globalAlpha*=clamp(d.life/d.max,0,1);c.translate(d.x,d.y);c.rotate(d.angle);c.strokeStyle=d.color;c.lineWidth=Math.max(1,d.r*.36);c.beginPath();c.arc(0,0,d.r,0,Math.PI*.8);c.stroke();c.restore();}
      for(const p of this.phages)this.drawPhage(p);c.restore();
    }
  }

  const ambientCanvas=$('micro-ambient'), controls=$('micro-controls');
  if(!ambientCanvas||!controls||!ambientCanvas.getContext)return;
  const ambient=new MicroScene(ambientCanvas,'ambient');
  let reduced=matchMedia('(prefers-reduced-motion: reduce)'), paused=reduced.matches, speed=1, raf=0, last=0, elapsed=0;
  try{const saved=localStorage.getItem('yu-micro-paused');if(saved!==null)paused=saved==='true';}catch(_){}
  function updateStatus(scene){const el=$('micro-lab-status');if(el&&scene&&!controls.hidden){const m=messages[scene.status]||messages.ready;const txt=lang(m[0],m[1]);if(el.textContent!==txt)el.textContent=txt;}}
  function updateStats(){if(controls.hidden)return;const values=[['micro-stat-infected',ambient.stats.infections],['micro-stat-lysis',ambient.stats.lysis],['micro-stat-sugar',ambient.stats.sugar]];for(const [id,value]of values){const el=$(id);if(el&&el.textContent!==String(value))el.textContent=String(value);}}
  function updateControls(){document.documentElement.dataset.microPaused=String(paused);for(const b of document.querySelectorAll('[data-micro-pause]')){b.setAttribute('aria-pressed',String(paused));const i=b.querySelector('[data-micro-pause-icon]');if(i)i.textContent=paused?'▶':'Ⅱ';const label=paused?lang('Animasyonları oynat','Play animations'):lang('Animasyonları duraklat','Pause animations');b.setAttribute('aria-label',label);b.title=label;}$('micro-speed').textContent=speed+'×';updateStatus(ambient);updateStats();}
  function setPaused(value,persist=true){paused=value;if(persist)try{localStorage.setItem('yu-micro-paused',String(paused));}catch(_){}updateControls();if(paused){cancelAnimationFrame(raf);raf=0;last=0;elapsed=0;ambient.draw();}else schedule();}
  function schedule(){if(!raf&&!paused&&!document.hidden){last=0;elapsed=0;raf=requestAnimationFrame(tick);}}
  function tick(now){raf=0;if(paused||document.hidden)return;if(!last)last=now;elapsed+=Math.min(.07,(now-last)/1000);last=now;
    if(elapsed>=1/30){const dt=Math.min(elapsed,.08)*speed;elapsed=0;ambient.step(dt);ambient.draw();updateStats();}raf=requestAnimationFrame(tick);}
  new ResizeObserver(()=>ambient.resize()).observe(ambientCanvas);
  new MutationObserver(()=>{updateControls();ambient.draw();}).observe(document.documentElement,{attributes:true,attributeFilter:['lang','data-theme']});
  reduced.addEventListener?.('change',e=>{if(e.matches)setPaused(true,false);});document.addEventListener('visibilitychange',()=>{if(document.hidden){cancelAnimationFrame(raf);raf=0;last=0;}else schedule();});
  function allowed(e){return !e.target.closest?.('.shell,.site-header,button,a,dialog,input,textarea,select,summary,.micro-dock');}
  document.addEventListener('pointerdown',e=>{if((e.pointerType==='mouse'&&e.button!==0)||!allowed(e))return;const hit=ambient.hit(ambient.scenePoint(e));if(hit&&ambient.pointerDown(e,hit)){document.body.classList.add('micro-dragging');e.preventDefault();}},true);
  document.addEventListener('pointermove',e=>{if(ambient.drag){ambient.pointerMove(e);e.preventDefault();}else if(e.pointerType==='mouse'){document.body.classList.toggle('micro-pickable',allowed(e)&&!!ambient.hit(ambient.scenePoint(e)));}},true);
  document.addEventListener('pointerup',e=>{if(ambient.drag){ambient.pointerUp(e);document.body.classList.remove('micro-dragging');updateStats();}},true);
  document.addEventListener('pointercancel',e=>{ambient.pointerUp(e,true);document.body.classList.remove('micro-dragging');},true);
  window.addEventListener('blur',()=>{if(ambient.drag){ambient.drag=null;document.body.classList.remove('micro-dragging');ambient.draw();}});
  function toggleControls(show){controls.hidden=!show;for(const b of document.querySelectorAll('[data-micro-open]'))b.setAttribute('aria-expanded',String(show));if(show){updateStats();updateStatus(ambient);}}
  for(const b of document.querySelectorAll('[data-micro-pause]'))b.addEventListener('click',()=>setPaused(!paused));
  for(const b of document.querySelectorAll('[data-micro-open]'))b.addEventListener('click',()=>toggleControls(controls.hidden));
  $('micro-close-controls').addEventListener('click',()=>toggleControls(false));document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!controls.hidden)toggleControls(false);});
  $('micro-reset').addEventListener('click',()=>{ambient.reset();updateControls();});$('micro-speed').addEventListener('click',()=>{speed=speed===1?2:speed===2?.5:1;updateControls();});
  $('micro-infect').addEventListener('click',()=>{ambient.chooseInfection(true);ambient.draw();updateStats();});$('micro-secrete').addEventListener('click',()=>{ambient.secreteManual();ambient.draw();});$('micro-add').addEventListener('click',()=>{ambient.spawnManual();ambient.draw();});
  updateControls();ambient.draw();schedule();
})();
