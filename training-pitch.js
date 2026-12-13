(() => {
  'use strict';

  // Coordinates are relative to the pitch, from the players' starting end to the target goal.
  const pairs=[[29,75],[29,35],[70,75],[70,35]];
  const triangles=[[27,76],[44,37],[17,39],[70,76],[87,39],[60,37]];
  const lanes=[[30,77],[70,77]];
  const attackers2=[[35,77],[66,72]];
  const attackers3=[[23,74],[50,81],[76,69]];
  const defenders2=[[39,45],[62,39]];
  const team4=[[20,77],[40,59],[61,77],[77,56]];
  const opposing4=[[24,36],[42,23],[60,37],[80,25]];
  const team5=[[19,74],[34,60],[50,84],[68,58],[82,72]];
  const opposing5=[[16,31],[34,22],[49,39],[65,23],[80,34]];
  const diagrams={
    strengthStations:{name:'Styrke i tre stasjoner',field:'stations',attack:[[23,52],[49,52],[76,52]],runs:[[23,74,46,74],[51,74,74,74]],physical:true},
    runIntervals:{name:'Løp mellom kjegler',field:'stations',attack:[[21,78],[50,78],[78,78]],runs:[[21,72,21,29],[50,72,50,29],[78,72,78,29]],physical:true},
    runLoop:{name:'Rolig runde rundt banen',field:'onTrack',attack:[[23,79],[31,87],[42,87]],runs:[[17,73,17,26],[22,19,73,19],[80,25,80,72],[73,81,25,81]],physical:true},
    receiveGates:{name:'Mottak mellom porter',field:'gates',attack:pairs,runs:[[29,75,48,56],[70,75,87,56]],passes:[[29,35,29,64]]},
    triangle:{name:'Pasning i trekanter',attack:triangles,runs:[[27,74,39,58]],passes:[[27,76,43,42],[70,76,61,43]]},
    pairs:{name:'Pasning og bevegelse i par',attack:pairs,runs:[[29,74,42,57]],passes:[[29,35,29,66],[70,35,70,66]]},
    finishLanes:{name:'Føring og avslutning i to baner',field:'twoTargets',attack:lanes,runs:[[30,77,39,46],[70,77,62,46]],passes:[[39,43,30,16],[62,43,70,16]]},
    angledFinish:{name:'Mottak og skudd fra hver side',field:'goal',attack:[[19,78],[36,56],[81,78],[64,56]],runs:[[36,56,42,36],[64,56,58,36]],passes:[[19,78,34,59],[81,78,66,59]]},
    mirror:{name:'Speilføring og vending i par',field:'gates',attack:[[24,78],[40,68],[60,78],[76,68]],runs:[[24,78,29,54],[40,68,45,44],[60,78,55,54],[76,68,71,44]]},
    threeTwoZone:{name:'3 mot 2 mot endesoner',field:'zones',attack:attackers3,defend:defenders2,runs:[[23,74,18,47],[76,69,79,43]],passes:[[50,81,73,71]]},
    fourThreeZone:{name:'4 mot 3 med støttepasning',field:'zones',attack:[...attackers3,[50,93]],defend:[[35,43],[52,53],[72,39]],runs:[[23,74,16,48],[76,69,83,45]],passes:[[50,81,50,88]]},
    twoOneGoal:{name:'2 mot 1 mot mål',field:'goal',attack:attackers2,defend:[[53,44]],runs:[[66,72,72,39],[35,77,31,49]],passes:[[66,72,40,73]]},
    threeTwoGoal:{name:'3 mot 2 mot mål',field:'goal',attack:attackers3,defend:defenders2,runs:[[23,74,29,46],[76,69,70,36]],passes:[[50,81,73,71]]},
    twoTwoGoal:{name:'2 mot 2 mot mål',field:'goal',attack:attackers2,defend:defenders2,runs:[[66,72,73,47],[39,45,37,62]],passes:[[66,72,40,73]]},
    oneOneGates:{name:'1 mot 1 mot to porter',field:'gates',attack:[[52,79]],defend:[[52,47]],runs:[[52,79,33,38],[52,47,37,51]]},
    oneOneGoal:{name:'1 mot 1 mot mål',field:'goal',attack:[[61,80]],defend:[[51,42]],runs:[[61,80,66,51],[51,42,57,60]]},
    twoTwoZone:{name:'2 mot 2 mot endesoner',field:'zones',attack:attackers2,defend:defenders2,runs:[[39,45,36,65],[62,39,52,51]]},
    threeThreeZone:{name:'3 mot 3 og omstilling',field:'zones',attack:attackers3,defend:[[24,40],[51,37],[74,43]],runs:[[51,37,51,66],[50,81,53,56]],passes:[[51,66,70,48]]},
    threeThreeGoal:{name:'3 mot 3 mot mål',field:'goal',attack:attackers3,defend:[[30,40],[51,32],[72,42]],runs:[[76,69,73,40],[51,32,63,39]],passes:[[50,81,72,70]]},
    fourFourZone:{name:'4 mot 4 mot endesoner',field:'zones',attack:team4,defend:opposing4,runs:[[20,77,15,43],[77,56,81,32]],passes:[[61,77,74,58]]},
    fourFour:{name:'4 mot 4 mot mål',field:'goals',attack:team4,defend:opposing4,runs:[[20,77,23,45],[77,56,76,33]],passes:[[61,77,74,58]]},
    fourFourKeeper:{name:'4 mot 4 med keepere',field:'goals',attack:team4,defend:opposing4,keepers:[[50,9],[50,93]],runs:[[40,59,43,35],[77,56,76,34]],passes:[[61,77,74,58]]},
    fiveFive:{name:'5 mot 5 mot mål',field:'goals',attack:team5,defend:opposing5,runs:[[19,74,23,46],[68,58,64,34]],passes:[[50,84,65,61]]}
  };
  const svgNS='http://www.w3.org/2000/svg';
  let sequence=0;
  function svg(tag,attributes={},value){
    const element=document.createElementNS(svgNS,tag);
    for(const [key,attribute] of Object.entries(attributes))element.setAttribute(key,attribute);
    if(value)element.textContent=value;
    return element;
  }
  const x=value=>17+value*3.06, y=value=>20+value*1.48;
  function rect(root,xPos,yPos,width,height,style){
    root.append(svg('rect',{x:x(xPos),y:y(yPos),width:width*3.06,height:height*1.48,class:style}));
  }
  function arrow(root,marker,move,style){
    const [x1,y1,x2,y2]=move;
    // Stop just short of player markers so the arrowhead remains visible.
    const start=[x(x1),y(y1)],end=[x(x2),y(y2)];
    const length=Math.hypot(end[0]-start[0],end[1]-start[1]);
    const pad=Math.min(10,length/4);
    for(let i=0;i<2;i++){
      const offset=(end[i]-start[i])/length*pad;
      start[i]+=offset;end[i]-=offset;
    }
    root.append(svg('line',{x1:start[0],y1:start[1],x2:end[0],y2:end[1],class:style,'marker-end':`url(#${marker})`}));
  }
  function player(root,point,role){
    const [cx,cy]=[x(point[0]),y(point[1])], style='training-player '+role;
    if(role==='F')root.append(svg('rect',{x:cx-9,y:cy-9,width:18,height:18,rx:3,class:style}));
    else root.append(svg('circle',{cx,cy,r:9,class:style}));
    root.append(svg('text',{x:cx,y:cy,class:'training-player-label','dominant-baseline':'central','text-anchor':'middle'},role));
  }
  function fieldMarks(root,field){
    if(field==='stations')for(const left of [16,43,70])rect(root,left,17,14,4,'training-sketch-zone');
    if(field==='goal'||field==='goals')rect(root,41,-7,18,7,'training-sketch-line');
    if(field==='goals')rect(root,41,100,18,7,'training-sketch-line');
    if(field==='twoTargets')for(const left of [23,63])rect(root,left,-6,14,6,'training-sketch-line');
    if(field==='zones')for(const top of [0,88])rect(root,0,top,100,12,'training-sketch-zone');
    if(field==='gates')for(const left of [18,67])rect(root,left,11,15,3,'training-sketch-zone');
  }
  function render(key){
    const diagram=diagrams[key]||diagrams.pairs;
    const figure=document.createElement('figure');figure.className='training-sketch';
    const root=svg('svg',{viewBox:'0 0 340 188',role:'img','aria-label':diagram.name+'. Stiplet pil viser løpsretning.'});
    const marker='training-sketch-arrow-'+(++sequence);
    const defs=svg('defs');
    const head=svg('marker',{id:marker,viewBox:'0 0 8 8',refX:7,refY:4,markerWidth:6,markerHeight:6,orient:'auto'});
    head.append(svg('path',{d:'M0 0 L8 4 L0 8 Z',class:'training-sketch-arrowhead'}));defs.append(head);root.append(defs);
    rect(root,0,0,100,100,'training-sketch-line');
    fieldMarks(root,diagram.field);
    for(const move of diagram.passes||[])arrow(root,marker,move,'training-sketch-pass');
    for(const move of diagram.runs)arrow(root,marker,move,'training-sketch-run');
    for(const [points,role] of [[diagram.attack,'A'],[diagram.defend,'F'],[diagram.keepers,'K']]){
      for(const point of points||[])player(root,point,role);
    }
    if(!diagram.physical){
      const [bx,by]=diagram.passes?.[0]||diagram.attack[0];
      root.append(svg('circle',{cx:x(bx)+11,cy:y(by)+7,r:3,class:'training-sketch-ball'}));
    }
    const caption=document.createElement('figcaption');
    caption.textContent=[diagram.physical?'A deltaker':'A angrep',diagram.defend?'F forsvar':null,diagram.keepers?'K keeper':null,'Stiplet pil = løp',diagram.passes?'Hel pil = ballretning':null].filter(Boolean).join(' · ');
    figure.append(root,caption);return figure;
  }
  window.TrainingPitch={render,options:()=>Object.entries(diagrams).map(([key,item])=>[key,item.name]),has:key=>Object.hasOwn(diagrams,key)};
})();
