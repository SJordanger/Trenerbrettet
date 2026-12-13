(() => {
  'use strict';
  // Original Trenerbrettet activities based on the themes and activity mix in NFF's
  // 10–12 plan framework. Dates and progression are suggestions for the team.
  const source='https://tiim.no/plan/planverk-2026-uke-og-manedsplan-10-12-ar';
  const themes={
    advance:{label:'Spille seg framover',variants:[
      ['Se før du får ballen og vend opp når det er plass.','Motta pasning mellom to porter, se over skulderen og før gjennom ledig port.','Spill 3 mot 2 mot to endesoner. Bytt forsvarere og startretning ofte.','Spill 4 mot 4. Bruk endesoner som mål, og se etter pasning framover når den er mulig.'],
      ['Gjør deg spillbar skrått foran eller ved siden av ballfører.','Pasning i trekanter. Flytt deg til ny vinkel etter pasningen.','Spill 3 mot 2 fra én kortside og inn i motsatt ende. Alle bytter roller.','Spill 4 mot 4 mot to mål. Start fra egen ende etter at ballen går ut.'],
      ['Bruk en støttepasning når veien framover er stengt.','Spill to og to. Motta på samme side som pasningen kommer fra, eller vend til motsatt side.','Spill 4 mot 3 mot en sone. Bruk en spiller bak ballen som pasningsalternativ.','Spill 5 mot 5. Prøv både å spille gjennom første press og å spille rundt det.']
    ]},
    finish:{label:'Komme til avslutning og score',variants:[
      ['Bruk førsteberøringen til å gjøre klar for skudd.','Før ballen mot en port og avslutt etter en retningsbestemt berøring. Lag flere stasjoner.','Spill 2 mot 1 mot mål. Ballfører velger mellom pasning og eget skudd.','Spill 4 mot 4 mot mål. Se etter skudd når det er fri bane, og følg opp returer.'],
      ['Beveg deg slik at medspilleren får et pasningsalternativ nær mål.','Parvis pasning i fart og avslutning fra to ulike vinkler. Bytt side ofte.','Spill 3 mot 2 mot mål. Én spiller kan true foran mål, en annen kan støtte bak.','Spill 4 mot 4 med målvakter der det passer. La spillerne velge mellom skudd og pasning.'],
      ['Prøv å avslutte før forsvareren rekker å komme på plass.','Motta en pasning, før på skrå og avslutt. Varier fot og vinkel.','Start 2 mot 2 like utenfor målområdet. Ny ball raskt i spill etter avslutning.','Spill korte runder med 4 mot 4. Start vekselvis sentralt og fra siden.']
    ]},
    regain:{label:'Vinne ball og bremse motspilleren',variants:[
      ['Kom raskt nær ballfører, senk farten og led bort fra målet.','Før ball mot en port. Partneren speiler bevegelsen, så bytter dere roller.','Spill 1 mot 1 mot to porter. Forsvareren forsøker å lede til én side og vinne ballen.','Spill 4 mot 4. Nærmeste spiller presser, og resten gir pasningsalternativer etter ballvinning.'],
      ['Når én presser, hjelper en annen bak og litt på siden.','To spillere speiler hverandre med ball og bytter retning på signal.','Spill 2 mot 2 mot endesoner. Øv på å bytte hvem som presser og hvem som sikrer.','Spill 4 mot 4. Øv på å komme samlet i press når motstander har en vanskelig førstetouch.'],
      ['Den nærmeste reagerer med én gang laget mister ballen.','Pasningslek i trekanter. På signal fører alle ball raskt bort til en ny port.','Spill 3 mot 3 med to endesoner. Fortsett i motsatt retning med en gang ballen vinnes.','Spill 5 mot 5. Spør i korte pauser hvem som var nærmest etter balltap.']
    ]},
    protect:{label:'Hindre avslutning og mål',variants:[
      ['Hold deg mellom ballen og eget mål når motspilleren nærmer seg.','Føring og vending i par. Bytt på å følge en motspillers bevegelser.','Spill 1 mot 1 mot mål. Forsvareren prøver å hindre fri skuddlinje.','Spill 4 mot 4 med mål. Øv på å komme på målsiden når ballen flyttes.'],
      ['Beskytt rommet sentralt og hjelp spilleren som utfordrer ballfører.','Pasning og sideveis forflytning i små grupper. Varier avstand og retning.','Spill 3 mot 2 mot mål. De to forsvarerne bytter mellom press og å dekke skuddrom.','Spill 4 mot 4. Se om laget kan forsvare målet sammen og komme ut med ballen etterpå.'],
      ['Hold kontakt med medspillere når motstanderen flytter ballen fra side til side.','I par, før ballen skrått til siden og vend tilbake. Partneren følger med og skifter retning.','Spill 3 mot 3 med mål. Start vekselvis fra side og midt i banen.','Spill 5 mot 5. Snakk kort om avstanden mellom forsvarerne etter hvert bytte.']
    ]}
  };
  const physical={
    strength:{label:'Styrke med egen kroppsvekt',goal:'Utfør bevegelsene med kontroll og finn en variant alle kan mestre.',
      activities:[
        'Bli varm med gange, lett jogg, sideveis steg og enkle balanseøvelser.',
        'Bytt mellom knebøy til benk, armhevinger mot vegg, seteløft og balanse på én fot. Ta pauser, og øv på bevegelsen før dere gjentar.',
        'Avslutt med rolig bevegelseslek og gåing. Bruk ledig tid til pauser og gjennomgang av teknikk.'
      ],diagrams:['runLoop','strengthStations','runLoop']},
    intervals:{label:'Løping – korte intervaller',goal:'Løp kontrollert og hold et tempo du kan gjenta.',
      activities:[
        'Begynn med rolig gange og jogg. Øk farten gradvis gjennom noen korte drag.',
        'Prøv korte drag mellom kjeglene, for eksempel fire ganger 30 sekunder med rolig gange mellom. Tilpass antallet til gruppa, og stopp dragene før teknikken faller.',
        'Gå eller jogg rolig sammen. Bruk eventuell resttid til lett ball-lek og pauser.'
      ],diagrams:['runLoop','runIntervals','runLoop']},
    easyRun:{label:'Løping – rolig langkjøring',goal:'Hold et rolig tempo der spillerne kan snakke sammen.',
      activities:[
        'Gå sammen før dere går over til lett jogg. Avtal en kort runde og hvor gruppa samles.',
        'Løp korte runder i pratetempo med gåpauser underveis. La alle velge en fart de kan holde komfortabelt.',
        'Avslutt med gange eller rolig ball-lek. Bruk resten av tiden til korte pauser og oppsummering.'
      ],diagrams:['runLoop','runLoop','runLoop']}
  };
  for(const [key,theme] of Object.entries(physical))themes[key]={label:theme.label};
  const sketches={
    advance:[['receiveGates','threeTwoZone','fourFourZone'],['triangle','threeTwoZone','fourFour'],['pairs','fourThreeZone','fiveFive']],
    finish:[['finishLanes','twoOneGoal','fourFour'],['angledFinish','threeTwoGoal','fourFourKeeper'],['angledFinish','twoTwoGoal','fourFour']],
    regain:[['mirror','oneOneGates','fourFour'],['mirror','twoTwoZone','fourFour'],['triangle','threeThreeZone','fiveFive']],
    protect:[['mirror','oneOneGoal','fourFour'],['pairs','threeTwoGoal','fourFour'],['mirror','threeThreeGoal','fiveFive']]
  };
  const diagramFor=(theme,variant,index)=>physical[theme]?.diagrams[index]||sketches[theme]?.[variant]?.[index]||'pairs';
  const defaultMonths=['advance','finish','regain','protect','advance','finish','finish','advance','regain','protect','advance','finish'];
  const typeFor=theme=>Object.hasOwn(physical,theme)?'physical':'football';
  const categoryFor=theme=>theme==='strength'?'strength':typeFor(theme)==='physical'?'running':'football';
  const categoryLabels={football:'Fotballøkt',running:'Fysisk – løping',strength:'Fysisk – styrke'};
  const phaseNamesFor=theme=>physical[theme]?['Oppvarming','Hoveddel','Avslutning']:['Sjef over ballen','Spille med og mot','Smålagsspill'];
  const minutesSinceMidnight=time=>Number(time.slice(0,2))*60+Number(time.slice(3,5));
  const mayReplan=(session,today,now)=>session.date>today||(session.date===today&&session.time>now);
  const isoDate=date=>date.toISOString().slice(0,10);

  function phasesFor(theme,variant,duration){
    if(physical[theme]){
      const {goal,activities}=physical[theme];
      const warmUp=Math.min(12,Math.round(duration/4));
      const practice=Math.min(22,Math.round(duration/2));
      return {goal,phases:activities.map((activity,i)=>({
        minutes:[warmUp,practice,duration-warmUp-practice][i],activity,diagram:diagramFor(theme,variant,i)
      }))};
    }
    const variants=themes[theme].variants;
    const [goal,...activities]=variants[variant%variants.length]||variants[0];
    const warmUp=Math.round(duration*0.25);
    const practice=Math.round(duration/3);
    return {goal,phases:activities.map((activity,i)=>({
      minutes:[warmUp,practice,duration-warmUp-practice][i],activity,diagram:diagramFor(theme,variant,i)
    }))};
  }

  function slotTheme(slot,monthlyTheme,month,date){
    if(slot?.type==='strength')return 'strength';
    if(slot?.type==='running')return Math.floor((Number(date.slice(8,10))-1)/7)%2?'easyRun':'intervals';
    if(slot?.type==='football'&&typeFor(monthlyTheme)==='physical')return defaultMonths[month];
    return monthlyTheme;
  }

  function generatePlan(year, age, slots, pause, monthThemes=defaultMonths){
    const months=[...monthThemes],sessions=[];
    const times=new Map(slots.map(slot=>[slot.day,slot]));
    const monthCounts=Array(12).fill(0);
    for(const date=new Date(Date.UTC(year,0,1));date.getUTCFullYear()===year;date.setUTCDate(date.getUTCDate()+1)){
      const day=isoDate(date),slot=times.get(date.getUTCDay()),month=date.getUTCMonth();
      if(!slot||(pause&&day>=pause.from&&day<=pause.to))continue;
      const theme=slotTheme(slot,months[month],month,day),variant=monthCounts[month]++%3;
      sessions.push({id:day,date:day,time:slot.time,minutes:slot.minutes,month,variant,theme,
        ...phasesFor(theme,variant,slot.minutes),coach:'',notes:'',status:'draft',custom:false});
    }
    return {age,slots,pause,months,sessions};
  }

  function extraSession(id, theme, minutes, source){
    const draft=source||phasesFor(theme,0,minutes);
    return {
      id,date:'',time:source?.time||'18:00',minutes:source?.minutes||minutes,month:null,
      theme:source?.theme||theme,variant:source?.variant||0,
      phases:draft.phases,goal:draft.goal,
      notes:source?.notes||'',coach:'',status:'draft',custom:true,extra:true
    };
  }

  function addExtraSession(plan,session){
    // A retry must not insert the same extra session twice.
    if(plan.sessions.some(item=>item.id===session.id))return plan;
    const sessions=[...plan.sessions,session].sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));
    return {...plan,sessions};
  }

  function changeSchedule(plan,year,from,slots,today,now){
    const inRange=session=>session.date>=from&&mayReplan(session,today,now);
    const locked=session=>session.custom||session.status!=='draft';
    const preserved=plan.sessions.filter(session=>!inRange(session)||locked(session));
    const drafts=new Map(plan.sessions.filter(session=>inRange(session)&&!locked(session)).map(session=>[session.date,session]));
    const reserved=new Set(preserved.filter(session=>!session.extra).map(session=>session.date));
    // A manually moved session reserves its original date too.
    for(const session of preserved){
      if(session.custom&&!session.extra)reserved.add(session.id.slice(0,10));
    }
    const ids=new Set(preserved.map(session=>session.id));
    const result={added:0,changed:0,removed:0,protected:plan.sessions.filter(session=>inRange(session)&&locked(session)).length};
    const next=[...preserved];
    for(const session of generatePlan(year,plan.age,slots,plan.pause,plan.months).sessions){
      if(!inRange(session)||reserved.has(session.date))continue;
      const old=drafts.get(session.date);
      drafts.delete(session.date);
      if(old){
        const sameExercises=old.theme===session.theme&&old.minutes===session.minutes;
        if(sameExercises&&old.time===session.time)next.push(old);
        else {
          const updates=sameExercises?{}:phasesFor(session.theme,old.variant,session.minutes);
          next.push({...old,...updates,theme:session.theme,time:session.time,minutes:session.minutes});
          result.changed++;
        }
        continue;
      }
      let id=session.id;
      for(let suffix=2;ids.has(id);suffix++)id=session.id+'-'+suffix;
      ids.add(id);
      next.push({...session,id});
      result.added++;
    }
    result.removed=drafts.size;
    const scheduleChanges=(plan.scheduleChanges||[]).filter(change=>change.from<from);
    const updated={...plan,scheduleChanges:[...scheduleChanges,{from,slots}],
      sessions:next.sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time))};
    return {plan:updated,result};
  }

  function slotsAt(plan,date){
    return (plan.scheduleChanges||[]).findLast(change=>change.from<=date)?.slots||plan.slots;
  }

  function changeThemes(plan,changes,today,now){
    return {
      ...plan,
      months:plan.months.map((theme,month)=>changes[month]||theme),
      sessions:plan.sessions.map(session=>{
        const focus=changes[session.month];
        if(!focus||!mayReplan(session,today,now)||session.status!=='draft'||session.custom)return session;
        const weekday=new Date(session.date+'T12:00:00Z').getUTCDay();
        const slot=slotsAt(plan,session.date).find(item=>item.day===weekday);
        const theme=slotTheme(slot,focus,session.month,session.date);
        return theme===session.theme?session:{...session,theme,...phasesFor(theme,session.variant,session.minutes)};
      })
    };
  }

  function trainingStaff(access){
    return (access?.members||[]).filter(member=>['admin','coach'].includes(member.role))
      .map(member=>({...member,label:member.training_label||member.name||(member.role==='admin'?'Administrator':'Trener')}));
  }

  function defaultCoach(access){
    const staff=trainingStaff(access);
    return staff.find(member=>member.user_id===access?.training_head_coach)||staff.find(member=>member.role==='admin');
  }

  function nextSession(sessions,today,now){
    const nowMinutes=minutesSinceMidnight(now);
    return sessions.filter(session=>session.status!=='cancelled'&&session.status!=='done'&&
      (session.date>today||(session.date===today&&minutesSinceMidnight(session.time)+session.minutes>nowMinutes)))
      .sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time))[0]||null;
  }

  window.TrainingPlanner={source,themes,defaultMonths,typeFor,categoryFor,categoryLabels,phaseNamesFor,diagramFor,phasesFor,generatePlan,extraSession,addExtraSession,changeSchedule,slotsAt,changeThemes,trainingStaff,defaultCoach,nextSession};
})();
