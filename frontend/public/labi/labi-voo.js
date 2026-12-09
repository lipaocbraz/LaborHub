(function(){
  /* Labi lives on a plane: the floor is the bottom edge of the viewport.
     On the floor he stands (idle / hop); above it he flies (fly / spin). */
  var box=document.getElementById('labi'),sprite=document.getElementById('labiSprite'),hit=document.getElementById('labiHit'),img=document.getElementById('labiImg'),stage=document.getElementById('labiStage'),eyesEl=document.getElementById('labiEyes'),closeBtn=document.getElementById('labiClose');
  try{if(localStorage.getItem('labi-hidden')==='1'){box.style.display='none';return}}catch(e){}
  var vids={},list=sprite.querySelectorAll('video'),i;
  for(i=0;i<list.length;i++)vids[list[i].dataset.clip]=list[i];
  var probe=list[0],ua=navigator.userAgent;
  var ios=/iP(hone|ad|od)/.test(ua)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  var webkit=ios||/^((?!chrome|chromium|android|crios|fxios|edg|opr).)*safari/i.test(ua);
  var reduce=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
  var ct=function(t){try{return probe.canPlayType(t)}catch(e){return''}};
  var canWebm=ct('video/webm; codecs="vp9"')!=='';
  var canMov=ct('video/mp4; codecs="hvc1"')!==''||ct('video/quicktime')!=='';
  var ext=webkit?(canMov?'mov':null):(canWebm?'webm':null);
  var useVideo=!reduce&&!!ext;
  function still(){useVideo=false;for(var k in vids){vids[k].pause();vids[k].hidden=true}img.hidden=false;img.classList.add('on');stage.classList.add('still')}
  if(useVideo)for(var c in vids){vids[c].src=vids[c].dataset.src+'.'+ext;vids[c].addEventListener('error',still);vids[c].load()}
  var W=function(){return box.offsetWidth},H=function(){return box.offsetHeight};
  var FLOOR_PAD=8,NEAR_FLOOR=80;
  var state='idle',air=false,follow=false,descending=false,pendingSpin=false,down=null;
  var pos={x:0,y:0},target={x:0,y:0},vx=0,vy=0,tilt=0,last=0,lastFlyT=0,treatTimer=null,perch=null;

  function clamp(v,a,b){return Math.max(a,Math.min(b,v))}
  function maxX(){return Math.max(0,innerWidth-W())}
  function floorY(){return Math.max(0,innerHeight-H()+FLOOR_PAD)}
  function place(){box.style.transform='translate3d('+pos.x.toFixed(1)+'px,'+pos.y.toFixed(1)+'px,0)';sprite.style.transform='rotate('+tilt.toFixed(2)+'deg)'}
  function save(){try{localStorage.setItem('labi-x',String(maxX()?pos.x/maxX():1))}catch(e){}}
  function restore(){var r=null;try{r=parseFloat(localStorage.getItem('labi-x'))}catch(e){}
    pos.x=clamp(isNaN(r)||r===null?maxX()-18:r*maxX(),0,maxX());pos.y=floorY();target.x=pos.x;target.y=pos.y;place()}
  /* cards are platforms: he can land on the top edge of any card he is released above */
  var PLAT='.card,.proposta,.destaque,.empresa-row,.perfil-card,.notif-item,.filtros,.panel,.area-card,.sector-choice,.job-row,.company-card,.proposal-card,.global-card,.mini-area,.stat,.metric,.category-stat,.route-card,.banner,.hero,.profile-card,.city-detail,.filter-panel,.sidebar-help,.map-panel,.chart-wrap,.empty',FEET=.81;
  function standY(el){return el.getBoundingClientRect().top-FEET*H()+3}
  function platforms(){
    if(document.querySelector('.modal-overlay'))return[];
    var out=[],els=document.querySelectorAll(PLAT),vh=innerHeight,j;
    for(j=0;j<els.length;j++){var r=els[j].getBoundingClientRect();
      if(r.width<90||r.height<40||r.bottom<=0||r.top<90||r.top>=vh-30||r.right<=0||r.left>=innerWidth)continue;out.push(els[j])}
    return out}
  function surfaceBelow(){
    var cx=pos.x+W()/2,feet=pos.y+FEET*H(),best={y:floorY(),el:null},els=platforms(),j;
    for(j=0;j<els.length;j++){var r=els[j].getBoundingClientRect();
      if(cx<r.left+12||cx>r.right-12||r.top<feet-10)continue;
      var y=standY(els[j]);if(y<best.y)best={y:y,el:els[j]}}
    return best}

  function show(name){
    if(!useVideo)return;
    for(var k in vids)vids[k].classList.toggle('on',k===name);
    var v=vids[name];v.currentTime=0;var p=v.play();if(p&&p.catch)p.catch(function(){if(name==='idle')still()});
  }
  function setState(s){state=s;hit.setAttribute('aria-pressed',air?'true':'false')}

  /* ---- transitions ---- */
  function idle(){setState('idle');show('idle');save()}
  function fly(){setState('fly');show('fly')}
  function takeoff(){air=true;box.classList.add('flying');setState('takeoff');if(useVideo)show('takeoff');else setTimeout(onEnded,0)}
  function land(){air=false;follow=false;descending=false;pendingSpin=false;box.classList.remove('flying');setState('land');vx=vy=0;if(perch&&!document.contains(perch))perch=null;pos.y=perch?standY(perch):floorY();target.y=pos.y;if(useVideo)show('land');else setTimeout(onEnded,0)}
  function startFlying(){ // pick up from the floor, or grab him again while he hovers
    follow=true;descending=false;pendingSpin=false;perch=null;target.x=pos.x;target.y=pos.y;
    if(!air||state==='idle'||state==='land'||state==='hop')takeoff();
    else if(state!=='takeoff'&&state!=='fly')fly();
  }
  function release(){ // let go: near the floor he glides down and lands, higher up he keeps hovering
    follow=false;var s=surfaceBelow();
    if(s.y-pos.y<=NEAR_FLOOR){descending=true;perch=s.el;target.x=pos.x;target.y=s.y}
  }
  function descend(){if(!air)return;follow=false;var s=surfaceBelow();descending=true;perch=s.el;target.x=pos.x;target.y=s.y}
  function dropOff(){perch=null;air=true;box.classList.add('flying');setState('fly');show('fly');descend()}
  function onEnded(){
    if(state==='takeoff')fly();
    else if(state==='land'||state==='hop')idle();
    else if(state==='spin')fly();
  }
  for(var k in vids)vids[k].addEventListener('ended',onEnded);

  /* ---- occasional treats: a hop on the floor, a barrel roll in the air ---- */
  function treat(kind){
    if(!useVideo){stage.classList.add('treat-'+kind);setTimeout(function(){stage.classList.remove('treat-'+kind)},1000);return}
    if(kind==='hop'){setState('hop');show('hop')}
    else{pendingSpin=true} // wait for the wing-flap loop to come round so the cut is seamless
  }
  function scheduleTreat(){
    clearTimeout(treatTimer);
    treatTimer=setTimeout(function(){
      if(!document.hidden&&!down){
        if(!air&&state==='idle')treat('hop');
        else if(air&&state==='fly'&&!descending)treat('spin');
      }
      scheduleTreat();
    },7000+Math.random()*8000);
  }

  /* ---- input ---- */
  function aim(e){target.x=clamp(e.clientX-W()/2,0,maxX());target.y=clamp(e.clientY-H()*0.55,0,floorY())}
  hit.addEventListener('pointerdown',function(e){
    e.preventDefault();down={x:e.clientX,y:e.clientY,moved:false,wasFollowing:follow};
    try{hit.setPointerCapture(e.pointerId)}catch(_){}
    if(!follow)startFlying();
  });
  document.addEventListener('pointermove',function(e){
    if(down&&Math.hypot(e.clientX-down.x,e.clientY-down.y)>6)down.moved=true;
    if(follow&&(down||e.pointerType==='mouse'))aim(e);
  });
  hit.addEventListener('pointerup',function(e){
    if(!down)return;var d=down;down=null;
    if(d.wasFollowing||d.moved||e.pointerType==='touch'||e.pointerType==='pen')release();
  });
  hit.addEventListener('pointercancel',function(){down=null;release()});
  hit.addEventListener('keydown',function(e){
    if(e.key==='Enter'||e.key===' '){e.preventDefault();if(follow)release();else if(air)descend();else startFlying()}
    else if(e.key.indexOf('Arrow')===0){e.preventDefault();if(!air||!follow)startFlying();var s=40;
      if(e.key==='ArrowLeft')target.x-=s;if(e.key==='ArrowRight')target.x+=s;if(e.key==='ArrowUp')target.y-=s;if(e.key==='ArrowDown')target.y+=s;
      target.x=clamp(target.x,0,maxX());target.y=clamp(target.y,0,floorY())}
  });
  document.addEventListener('keydown',function(e){if(e.key==='Escape')descend()});
  window.addEventListener('blur',function(){down=null;if(follow)release()});
  document.addEventListener('visibilitychange',function(){if(document.hidden)down=null});
  window.addEventListener('resize',function(){
    pos.x=clamp(pos.x,0,maxX());target.x=clamp(target.x,0,maxX());
    if(air){pos.y=clamp(pos.y,0,floorY());target.y=clamp(target.y,0,floorY())}else{pos.y=perch?standY(perch):floorY();target.y=pos.y}
    place()});
  closeBtn.addEventListener('click',function(){box.classList.add('hidden');setTimeout(function(){box.style.display='none'},260);try{localStorage.setItem('labi-hidden','1')}catch(e){}});

  /* ---- eyes: the clips ship without irises; EYES holds each frame's eye transform
     [xL,yL,xR,yR,rotationDeg,scaleX,scaleY,blink] on the 480px canvas, and the iris is drawn on top, looking at the cursor ---- */
  var EYES={"idle":[[195.6,181.8,288.2,182.8,0,1.005,1.009,1],[195.6,181.6,288.2,182.6,0,1.005,1.01,1],[195.6,181.4,288.3,182.4,0,1.005,1.011,1],[195.5,181.3,288.3,182.3,0,1.006,1.012,1],[195.5,181.1,288.3,182.1,0,1.006,1.012,1],[195.5,181,288.3,182,0,1.007,1.013,1],[195.5,180.9,288.3,181.9,0,1.007,1.014,1],[195.5,180.8,288.3,181.8,0,1.007,1.014,1],[195.5,180.7,288.4,181.7,0,1.007,1.015,1],[195.5,180.6,288.4,181.6,0,1.008,1.015,1],[195.5,180.5,288.4,181.5,0,1.008,1.015,1],[195.5,180.5,288.4,181.5,0,1.008,1.016,1],[195.4,180.4,288.4,181.4,0,1.008,1.016,1],[195.4,180.4,288.4,181.4,0,1.008,1.016,1],[195.4,180.4,288.4,181.4,0,1.008,1.016,1],[195.4,180.4,288.4,181.4,0,1.008,1.016,1],[195.5,180.4,288.4,181.4,0,1.008,1.016,1],[195.5,180.5,288.4,181.5,0,1.008,1.016,1],[195.5,180.5,288.4,181.5,0,1.008,1.015,1],[195.5,180.6,288.4,181.6,0,1.007,1.015,1],[195.5,180.7,288.3,181.7,0,1.007,1.015,1],[195.5,180.8,288.3,181.8,0,1.007,1.014,1],[195.5,180.9,288.3,181.9,0,1.007,1.014,1],[195.5,181,288.3,182,0,1.006,1.013,1],[195.5,181.2,288.3,182.2,0,1.006,1.012,1],[195.5,181.3,288.3,182.3,0,1.006,1.011,1],[195.6,181.5,288.3,182.5,0,1.005,1.011,1],[195.6,181.6,288.2,182.7,0,1.005,1.01,1],[195.6,181.8,288.2,182.8,0,1.004,1.009,1],[195.6,182,288.2,183,0,1.004,1.008,1],[195.6,182.2,288.2,183.2,0,1.003,1.007,1],[195.7,182.4,288.1,183.4,0,1.003,1.006,0.52],[195.7,182.6,288.1,183.6,0,1.002,1.005,0.05],[195.7,182.8,288.1,183.8,0,1.002,1.004,0.24],[195.7,183.1,288.1,184.1,0,1.001,1.003,0.81],[195.8,183.3,288,184.3,0,1.001,1.002,1],[195.8,183.5,288,184.5,0,1,1,1],[195.8,183.7,288,184.7,0,1,0.999,1],[195.8,184,288,185,0,0.999,0.998,1],[195.9,184.2,287.9,185.2,0,0.999,0.997,1],[195.9,184.4,287.9,185.4,0,0.998,0.996,1],[195.9,184.6,287.9,185.6,0,0.997,0.995,1],[195.9,184.8,287.9,185.8,0,0.997,0.994,1],[196,185,287.8,186,0,0.996,0.993,1],[196,185.2,287.8,186.2,0,0.996,0.992,1],[196,185.4,287.8,186.4,0,0.995,0.991,1],[196,185.6,287.8,186.6,0,0.995,0.99,1],[196,185.8,287.7,186.8,0,0.995,0.989,1],[196.1,185.9,287.7,186.9,0,0.994,0.988,1],[196.1,186.1,287.7,187.1,0,0.994,0.988,1],[196.1,186.2,287.7,187.2,0,0.993,0.987,1],[196.1,186.3,287.7,187.3,0,0.993,0.986,1],[196.1,186.4,287.7,187.4,0,0.993,0.986,1],[196.1,186.5,287.6,187.5,0,0.993,0.985,1],[196.1,186.6,287.6,187.6,0,0.992,0.985,1],[196.1,186.7,287.6,187.7,0,0.992,0.985,1],[196.1,186.7,287.6,187.7,0,0.992,0.984,1],[196.2,186.8,287.6,187.8,0,0.992,0.984,1],[196.2,186.8,287.6,187.8,0,0.992,0.984,1],[196.2,186.8,287.6,187.8,0,0.992,0.984,1],[196.2,186.8,287.6,187.8,0,0.992,0.984,1],[196.1,186.8,287.6,187.8,0,0.992,0.984,1],[196.1,186.7,287.6,187.7,0,0.992,0.984,1],[196.1,186.7,287.6,187.7,0,0.992,0.985,1],[196.1,186.6,287.6,187.6,0,0.993,0.985,1],[196.1,186.5,287.7,187.5,0,0.993,0.985,1],[196.1,186.4,287.7,187.4,0,0.993,0.986,1],[196.1,186.3,287.7,187.3,0,0.993,0.986,1],[196.1,186.2,287.7,187.2,0,0.994,0.987,1],[196.1,186,287.7,187,0,0.994,0.988,1],[196.1,185.9,287.7,186.9,0,0.994,0.989,1],[196,185.7,287.7,186.7,0,0.995,0.989,1],[196,185.6,287.8,186.5,0,0.995,0.99,1],[196,185.4,287.8,186.4,0,0.996,0.991,1],[196,185.2,287.8,186.2,0,0.996,0.992,1],[196,185,287.8,186,0,0.997,0.993,1],[195.9,184.8,287.9,185.8,0,0.997,0.994,1],[195.9,184.6,287.9,185.6,0,0.998,0.995,1],[195.9,184.4,287.9,185.4,0,0.998,0.996,1],[195.9,184.1,287.9,185.1,0,0.999,0.997,1],[195.8,183.9,288,184.9,0,0.999,0.998,1],[195.8,183.7,288,184.7,0,1,1,1],[195.8,183.5,288,184.5,0,1,1.001,1],[195.8,183.2,288,184.2,0,1.001,1.002,1],[195.7,183,288.1,184,0,1.001,1.003,1],[195.7,182.8,288.1,183.8,0,1.002,1.004,1],[195.7,182.6,288.1,183.6,0,1.003,1.005,1],[195.7,182.4,288.1,183.4,0,1.003,1.006,1],[195.6,182.2,288.2,183.2,0,1.004,1.007,1],[195.6,182,288.2,183,0,1.004,1.008,1],[195.6,181.8,288.2,182.8,0,1.005,1.009,1],[195.6,181.6,288.2,182.6,0,1.005,1.01,1],[195.6,181.4,288.3,182.4,0,1.005,1.011,1],[195.5,181.3,288.3,182.3,0,1.006,1.012,1],[195.5,181.1,288.3,182.1,0,1.006,1.012,1],[195.5,181,288.3,182,0,1.007,1.013,1],[195.5,180.9,288.3,181.9,0,1.007,1.014,1],[195.5,180.8,288.3,181.8,0,1.007,1.014,1],[195.5,180.7,288.4,181.7,0,1.007,1.015,1],[195.5,180.6,288.4,181.6,0,1.008,1.015,1],[195.5,180.5,288.4,181.5,0,1.008,1.015,1],[195.5,180.5,288.4,181.5,0,1.008,1.016,1],[195.4,180.4,288.4,181.4,0,1.008,1.016,1],[195.4,180.4,288.4,181.4,0,1.008,1.016,1],[195.4,180.4,288.4,181.4,0,1.008,1.016,1],[195.4,180.4,288.4,181.4,0,1.008,1.016,1],[195.5,180.4,288.4,181.4,0,1.008,1.016,1],[195.5,180.5,288.4,181.5,0,1.008,1.016,1],[195.5,180.5,288.4,181.5,0,1.008,1.015,1],[195.5,180.6,288.4,181.6,0,1.007,1.015,1],[195.5,180.7,288.3,181.7,0,1.007,1.015,1],[195.5,180.8,288.3,181.8,0,1.007,1.014,1],[195.5,180.9,288.3,181.9,0,1.007,1.014,1],[195.5,181,288.3,182,0,1.006,1.013,1],[195.5,181.2,288.3,182.2,0,1.006,1.012,1],[195.5,181.3,288.3,182.3,0,1.006,1.011,1],[195.6,181.5,288.3,182.5,0,1.005,1.011,1],[195.6,181.6,288.2,182.7,0,1.005,1.01,1],[195.6,181.8,288.2,182.8,0,1.004,1.009,1],[195.6,182,288.2,183,0,1.004,1.008,1],[195.6,182.2,288.2,183.2,0,1.003,1.007,1],[195.7,182.4,288.1,183.4,0,1.003,1.006,1],[195.7,182.6,288.1,183.6,0,1.002,1.005,1],[195.7,182.8,288.1,183.8,0,1.002,1.004,1],[195.7,183.1,288.1,184.1,0,1.001,1.003,1],[195.8,183.3,288,184.3,0,1.001,1.002,1],[195.8,183.5,288,184.5,0,1,1,1],[195.8,183.7,288,184.7,0,1,0.999,1],[195.8,184,288,185,0,0.999,0.998,1],[195.9,184.2,287.9,185.2,0,0.999,0.997,1],[195.9,184.4,287.9,185.4,0,0.998,0.996,1],[195.9,184.6,287.9,185.6,0,0.997,0.995,1],[195.9,184.8,287.9,185.8,0,0.997,0.994,1],[196,185,287.8,186,0,0.996,0.993,0.53],[196,185.2,287.8,186.2,0,0.996,0.992,0.05],[196,185.4,287.8,186.4,0,0.995,0.991,0.24],[196,185.6,287.8,186.6,0,0.995,0.99,0.81],[196,185.8,287.7,186.8,0,0.995,0.989,1],[196.1,185.9,287.7,186.9,0,0.994,0.988,1],[196.1,186.1,287.7,187.1,0,0.994,0.988,1],[196.1,186.2,287.7,187.2,0,0.993,0.987,1],[196.1,186.3,287.7,187.3,0,0.993,0.986,0.53],[196.1,186.4,287.7,187.4,0,0.993,0.986,0.05],[196.1,186.5,287.6,187.5,0,0.993,0.985,0.24],[196.1,186.6,287.6,187.6,0,0.992,0.985,0.81],[196.1,186.7,287.6,187.7,0,0.992,0.985,1],[196.1,186.7,287.6,187.7,0,0.992,0.984,1],[196.2,186.8,287.6,187.8,0,0.992,0.984,1],[196.2,186.8,287.6,187.8,0,0.992,0.984,1],[196.2,186.8,287.6,187.8,0,0.992,0.984,1],[196.2,186.8,287.6,187.8,0,0.992,0.984,1],[196.1,186.8,287.6,187.8,0,0.992,0.984,1],[196.1,186.7,287.6,187.7,0,0.992,0.984,1],[196.1,186.7,287.6,187.7,0,0.992,0.985,1],[196.1,186.6,287.6,187.6,0,0.993,0.985,1],[196.1,186.5,287.7,187.5,0,0.993,0.985,1],[196.1,186.4,287.7,187.4,0,0.993,0.986,1],[196.1,186.3,287.7,187.3,0,0.993,0.986,1],[196.1,186.2,287.7,187.2,0,0.994,0.987,1],[196.1,186,287.7,187,0,0.994,0.988,1],[196.1,185.9,287.7,186.9,0,0.994,0.989,1],[196,185.7,287.7,186.7,0,0.995,0.989,1],[196,185.6,287.8,186.5,0,0.995,0.99,1],[196,185.4,287.8,186.4,0,0.996,0.991,1],[196,185.2,287.8,186.2,0,0.996,0.992,1],[196,185,287.8,186,0,0.997,0.993,1],[195.9,184.8,287.9,185.8,0,0.997,0.994,1],[195.9,184.6,287.9,185.6,0,0.998,0.995,1],[195.9,184.4,287.9,185.4,0,0.998,0.996,1],[195.9,184.1,287.9,185.1,0,0.999,0.997,1],[195.8,183.9,288,184.9,0,0.999,0.998,1],[195.8,183.7,288,184.7,0,1,1,1],[195.8,183.5,288,184.5,0,1,1.001,1],[195.8,183.2,288,184.2,0,1.001,1.002,1],[195.7,183,288.1,184,0,1.001,1.003,1],[195.7,182.8,288.1,183.8,0,1.002,1.004,1],[195.7,182.6,288.1,183.6,0,1.003,1.005,1],[195.7,182.4,288.1,183.4,0,1.003,1.006,1],[195.6,182.2,288.2,183.2,0,1.004,1.007,1],[195.6,182,288.2,183,0,1.004,1.008,1]],"takeoff":[[195.8,183.6,288,184.6,0,1,1,1],[195.2,188.1,288.6,189.1,0,1.013,0.98,1],[192.9,206.5,291.2,207.4,0,1.067,0.9,1],[192.3,210.6,291.8,211.5,0,1.08,0.88,1],[193.4,201.9,290.6,202.9,0,1.055,0.917,1],[197.8,166.3,285.8,167.3,0,0.955,1.063,1],[198.9,157.6,284.6,158.7,0,0.93,1.1,1],[198.4,160.1,285.2,161.2,0,0.942,1.083,1],[196.3,170.1,287.4,171.1,0,0.988,1.017,1],[195.8,163.6,288,164.6,0,1,1,1],[196,152.4,287.8,153.4,0,0.995,1.007,1],[196.9,143.7,286.8,144.7,0,0.975,1.033,1],[197.1,141.6,286.6,142.6,0,0.97,1.04,1],[197.1,141.6,286.6,142.7,0,0.971,1.039,1],[196.9,142.6,286.8,143.6,0,0.975,1.033,1],[196.5,148.1,287.3,149.1,0,0.985,1.02,1],[196,153.5,287.8,154.5,0,0.995,1.007,1],[195.8,153.6,288,154.6,0,0.999,1.001,1],[195.8,153.6,288,154.6,0,1,1,1],[195.8,152.4,288,153.4,0,0.999,1.001,1],[196,146.9,287.8,147.9,0,0.995,1.007,1],[196.5,131.6,287.3,132.6,0,0.985,1.02,1],[196.9,116.3,286.8,117.3,0,0.975,1.033,1],[197.1,110.8,286.6,111.9,0,0.971,1.039,1],[197.1,109.6,286.6,110.6,0,0.97,1.04,1],[197.1,109.6,286.6,110.6,0,0.971,1.039,1],[196.9,110.2,286.8,111.2,0,0.975,1.033,1],[196.5,116.5,287.3,117.5,0,0.985,1.02,1],[196,122.7,287.8,123.7,0,0.995,1.007,1],[195.8,125.1,288,126.1,0,0.999,1.001,1]],"fly":[[195.8,125.6,288,126.6,0,1,1,1],[195.8,125.1,288,126.1,0,0.999,1.001,1],[196,123.1,287.8,124.1,0,0.995,1.007,1],[196.5,117.6,287.3,118.6,0,0.985,1.02,1],[196.9,112.1,286.8,113.1,0,0.975,1.033,1],[197.1,110.1,286.6,111.1,0,0.971,1.039,1],[197.1,109.6,286.6,110.6,0,0.97,1.04,1],[197.1,110.1,286.6,111.1,0,0.971,1.039,1],[196.9,112.1,286.8,113.1,0,0.975,1.033,1],[196.5,117.6,287.3,118.6,0,0.985,1.02,1],[196,123.1,287.8,124.1,0,0.995,1.007,1],[195.8,125.1,288,126.1,0,0.999,1.001,1],[195.8,125.6,288,126.6,0,1,1,1],[195.8,125.1,288,126.1,0,0.999,1.001,1],[196,123.1,287.8,124.1,0,0.995,1.007,1],[196.5,117.6,287.3,118.6,0,0.985,1.02,1],[196.9,112.1,286.8,113.1,0,0.975,1.033,1],[197.1,110.1,286.6,111.1,0,0.971,1.039,1],[197.1,109.6,286.6,110.6,0,0.97,1.04,1],[197.1,110.1,286.6,111.1,0,0.971,1.039,1],[196.9,112.1,286.8,113.1,0,0.975,1.033,1],[196.5,117.6,287.3,118.6,0,0.985,1.02,1],[196,123.1,287.8,124.1,0,0.995,1.007,1],[195.8,125.1,288,126.1,0,0.999,1.001,1]],"land":[[195.8,125.6,288,126.6,0,1,1,1],[195.8,125.1,288,126.1,0,0.999,1.001,1],[196,123,287.8,124,0,0.995,1.007,1],[196.5,117.4,287.3,118.5,0,0.985,1.02,1],[196.9,111.9,286.8,112.9,0,0.975,1.033,1],[197.1,109.8,286.6,110.8,0,0.971,1.039,1],[197.1,109.6,286.6,110.6,0,0.97,1.04,1],[197.1,110.3,286.6,111.3,0,0.971,1.039,1],[196.9,113.3,286.8,114.3,0,0.975,1.033,1],[196.5,121.6,287.3,122.6,0,0.985,1.02,1],[196,129.9,287.8,130.9,0,0.995,1.007,1],[195.8,132.9,288,133.9,0,0.999,1.001,1],[195.8,133.6,288,134.6,0,1,1,1],[195.8,134.7,288,135.7,0,1,1,1],[195.8,140.2,288,141.2,0,1,1,1],[195.8,153,288,154,0,1,1,1],[195.8,158.5,288,159.5,0,1,1,1],[195.8,159.6,288,160.6,0,1,1,1],[195.8,161.3,288,162.3,0,1,1,1],[195.8,171.6,288,172.6,0,1,1,1],[195.8,181.9,288,182.9,0,1,1,1],[194,195.6,289.9,196.6,0,1.04,0.94,1],[192.3,207.6,291.8,208.5,0,1.08,0.88,1],[193.1,201.6,290.9,202.5,0,1.06,0.91,1],[196.7,177.6,287,178.6,0,0.98,1.03,1],[197.6,171.6,286.1,172.6,0,0.96,1.06,1],[197.3,173.6,286.4,174.6,0,0.967,1.05,1],[196.1,181.6,287.7,182.6,0,0.993,1.01,1],[195.8,183.6,288,184.6,0,1,1,1],[195.8,183.6,288,184.6,0,1,1,0.53],[195.8,183.6,288,184.6,0,1,1,0.05],[195.8,183.6,288,184.6,0,1,1,0.24],[195.8,183.6,288,184.6,0,1,1,0.81]],"hop":[[195.8,183.6,288,184.6,0,1,1,1],[194.3,198,289.7,198.9,0,1.035,0.95,1],[192.7,206.6,291.4,207.5,0,1.07,0.9,1],[193.2,200.2,290.9,201.2,0,1.059,0.915,1],[195.6,164.1,288.2,165.1,0,1.005,0.99,1],[198,128,285.6,129,0,0.951,1.065,1],[198.5,121.6,285.1,122.6,0,0.94,1.08,1],[198.2,124.8,285.4,125.8,0,0.945,1.074,1],[197.1,141.2,286.6,142.2,0,0.97,1.04,1],[196,170.7,287.8,171.7,0,0.995,1.006,1],[195.8,181.7,288,182.7,0,1,1,1],[192.3,207.6,291.8,208.5,0,1.08,0.88,1],[194,200.5,289.9,201.4,0,1.04,0.94,1],[195.8,186.6,288,187.6,0,1,1,1],[193.6,200.4,290.4,201.4,0,1.05,0.92,1],[194.3,182.4,289.7,183.4,0,1.035,0.943,1],[196.9,150.5,286.8,151.5,0,0.975,1.037,1],[197.6,143.6,286.1,144.6,0,0.96,1.06,1],[197.4,145.7,286.2,146.8,0,0.963,1.055,1],[196.7,156.6,287,157.7,0,0.98,1.03,1],[195.9,175.6,287.8,176.6,0,0.997,1.005,1],[195.8,182.4,288,183.4,0,1,1,1],[193.1,199.6,290.9,200.6,0,1.06,0.92,1],[193.6,197,290.4,197.9,0,1.05,0.933,1],[195.4,186.3,288.5,187.3,0,1.01,0.987,1],[195.8,183.6,288,184.6,0,1,1,1],[195.8,183.6,288,184.6,0,1,1,1],[195.8,183.6,288,184.6,0,1,1,0.53],[195.8,183.6,288,184.6,0,1,1,0.05],[195.8,183.6,288,184.6,0,1,1,0.24],[195.8,183.6,288,184.6,0,1,1,0.81],[195.8,183.6,288,184.6,0,1,1,1],[195.8,183.6,288,184.6,0,1,1,1],[195.8,183.6,288,184.6,0,1,1,1],[195.8,183.6,288,184.6,0,1,1,1],[195.8,183.6,288,184.6,0,1,1,1]],"spin":[[195.8,125.6,288,126.6,0,1,1,1],[194.4,126,286.5,125.2,-1.14,0.999,1.001,1],[187,129,278.2,118.8,-7,0.995,1.007,1],[179.2,129.4,268,110.1,-12.86,0.985,1.02,1],[176.9,125.2,264.4,104.4,-14,0.975,1.033,1],[177.7,122.2,265.1,102.8,-13.17,0.971,1.039,1],[181.4,118.9,269.5,103.6,-10.48,0.97,1.04,1],[188.6,114.6,277.8,107,-5.57,0.971,1.039,1],[200.1,110.6,289.9,114.9,2.04,0.975,1.033,1],[216.1,109.9,304.4,131.3,12.98,0.985,1.02,1],[237.4,111.1,318.2,155.3,28.09,0.999,1.011,1],[267.3,115.6,328.8,186.6,48.43,1.019,1.021,1],[304.4,134.6,328.2,229.4,75.28,1.06,1.06,1],[333.9,181.9,298.8,277,109.63,1.099,1.101,1],[324.7,251.1,234.7,300,150.88,1.111,1.124,1],[263,301.8,165.1,274.2,195.12,1.103,1.142,1],[184.8,294.7,130,210.2,236.37,1.092,1.157,1],[138.8,246.7,141.2,146.6,270.72,1.086,1.162,1],[128.3,195.7,175.6,107.7,297.57,1.083,1.161,1],[137.4,157.7,212.2,91.8,317.91,1.081,1.156,1],[153.3,134.9,242.5,90.7,333.02,1.08,1.145,1],[168.9,126.1,265.2,99.6,343.96,1.083,1.122,1],[180.2,123.9,279.4,110.3,351.57,1.087,1.1,1],[187.1,121.7,287.1,116.7,356.48,1.086,1.088,1],[191,120.1,290.8,119.7,359.17,1.083,1.083,1],[192.3,119,291.9,120.1,360,1.08,1.083,1],[195.9,115,294.9,120.2,362.34,1.075,1.087,1],[211.9,103.3,307.8,124.2,371.66,1.064,1.102,1],[217.9,96.9,311.6,121.4,374,1.051,1.113,1],[216.7,96.3,309.6,118.6,372.86,1.036,1.108,1],[207.2,101.2,299.4,113.6,367,1.009,1.082,1],[198.3,108,289,110.9,361.14,0.984,1.053,1],[196.8,111.9,286.9,112.9,360,0.977,1.036,1],[196.5,117.6,287.3,118.6,360,0.985,1.02,1],[196,123.1,287.8,124.1,360,0.995,1.007,1],[195.8,125.1,288,126.1,360,0.999,1.001,1]]};
  /* eye geometry on the 480 px canvas: white (rx, ry), iris and pupil diameters, glints [diameter, dx, dy], max iris travel */
  var EYE={rx:39.2,ry:37.5,iris:41,pupil:26,ga:[8,9,-6],gb:[4,-8,7],max:12};
  var eyeEls=eyesEl.querySelectorAll('.labi-eye'),eyeParts=[],mouse={x:innerWidth/2,y:innerHeight/2},look=[{x:0,y:0},{x:0,y:0}];
  function sz(el,d){el.style.width=el.style.height=d+'px';el.style.margin=(-d/2)+'px 0 0 '+(-d/2)+'px'}
  for(i=0;i<eyeEls.length;i++){
    var P0={el:eyeEls[i],iris:eyeEls[i].querySelector('.iris'),pupil:eyeEls[i].querySelector('.pupil'),ga:eyeEls[i].querySelector('.ga'),gb:eyeEls[i].querySelector('.gb')};
    P0.el.style.width=2*EYE.rx+'px';P0.el.style.height=2*EYE.ry+'px';sz(P0.iris,EYE.iris);sz(P0.pupil,EYE.pupil);sz(P0.ga,EYE.ga[0]);sz(P0.gb,EYE.gb[0]);
    eyeParts.push(P0)}
  document.addEventListener('pointermove',function(e){mouse.x=e.clientX;mouse.y=e.clientY},{passive:true});
  document.addEventListener('pointerdown',function(e){mouse.x=e.clientX;mouse.y=e.clientY},{passive:true});
  function eyesFrame(dt){
    var key=useVideo&&EYES[state]?state:'idle',data=EYES[key],v=vids[key],n=data.length;
    var fi=useVideo&&v?Math.min(n-1,Math.max(0,Math.round(v.currentTime*30))):0,f=data[fi],k=W()/480;
    eyesEl.style.transform='scale('+k+')';eyesEl.classList.add('ready');
    var rot=f[4]*Math.PI/180,cs=Math.cos(rot),sn=Math.sin(rot),sx=f[5],sy=f[6],b=Math.max(f[7],.03);
    for(var e=0;e<2;e++){
      var cx=f[e*2],cy=f[e*2+1],ddx=(mouse.x-(pos.x+cx*k))/k,ddy=(mouse.y-(pos.y+cy*k))/k,d=Math.hypot(ddx,ddy)||1;
      var amt=Math.min(1,d*k/170),wx=ddx/d*EYE.max*amt,wy=ddy/d*EYE.max*amt,lk=look[e],a=1-Math.exp(-dt*12);
      lk.x+=(wx-lk.x)*a;lk.y+=(wy-lk.y)*a;
      var rx=lk.x*cs+lk.y*sn,ry=-lk.x*sn+lk.y*cs,lx=rx/sx,ly=ry/(sy*Math.max(b,.35)),P=eyeParts[e];
      P.el.style.transform='translate('+(cx-EYE.rx).toFixed(1)+'px,'+(cy-EYE.ry).toFixed(1)+'px) rotate('+f[4]+'deg) scale('+sx+','+(sy*b).toFixed(3)+')';
      P.iris.style.transform='translate('+lx.toFixed(2)+'px,'+(ly+1).toFixed(2)+'px)';
      P.pupil.style.transform='translate('+(lx*1.12).toFixed(2)+'px,'+(ly*1.12+1).toFixed(2)+'px)';
      P.ga.style.transform='translate('+(lx*.9+EYE.ga[1]).toFixed(2)+'px,'+(ly*.9+EYE.ga[2]).toFixed(2)+'px)';
      P.gb.style.transform='translate('+(lx*.9+EYE.gb[1]).toFixed(2)+'px,'+(ly*.9+EYE.gb[2]).toFixed(2)+'px)';
    }
  }

  /* ---- frame loop ---- */
  function frame(t){
    var dt=Math.min(.05,(t-last)/1000||.016);last=t;
    if(descending&&perch){if(document.contains(perch))target.y=standY(perch);else{perch=null;target.y=floorY()}}
    if(!air&&perch){var rr=perch.getBoundingClientRect(),cxx=pos.x+W()/2;
      if(!document.contains(perch)||rr.width<1||rr.top<60||rr.top>innerHeight-30||cxx<rr.left+4||cxx>rr.right-4)dropOff();
      else{pos.y=standY(perch);target.y=pos.y}}
    if(air&&(follow||descending)){
      var k=1-Math.exp(-dt*(state==='takeoff'?3:5.5)),nx=pos.x+(target.x-pos.x)*k,ny=pos.y+(target.y-pos.y)*k;
      vx=(nx-pos.x)/dt;vy=(ny-pos.y)/dt;pos.x=nx;pos.y=ny;
    }else{vx*=.8;vy*=.8}
    if(descending&&state==='fly'&&Math.abs(pos.y-target.y)<2.5)land();
    if(pendingSpin&&state==='fly'&&useVideo){
      var ft=vids.fly.currentTime;
      if(ft<lastFlyT){pendingSpin=false;setState('spin');show('spin')}
      lastFlyT=ft;
    }
    var want=air?clamp(vx*.022,-14,14):0;tilt+=(want-tilt)*(1-Math.exp(-dt*9));
    place();eyesFrame(dt);requestAnimationFrame(frame);
  }
  restore();
  if(useVideo){for(var n in vids)vids[n].hidden=false;idle()}else{still()}
  scheduleTreat();
  requestAnimationFrame(frame);
})();