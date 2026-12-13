(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const planner=window.TrainingPlanner;
  const pitch=window.TrainingPitch;
  const table='tb_training_years', columns='plan,revision,updated_at';
  const days=['Søndag','Mandag','Tirsdag','Onsdag','Torsdag','Fredag','Lørdag'];
  const defaultDays=[1,3,5,2,4,6,0];
  const months=['Januar','Februar','Mars','April','Mai','Juni','Juli','August','September','Oktober','November','Desember'];
  const trainingTypes={football:'Fotballtrening',physical:'Fysisk trening'};
  const slotTypes={'':'Følg månedsfokus',...planner.categoryLabels};
  const states={draft:'Utkast',ready:'Klar',done:'Gjennomført',cancelled:'Avlyst'};
  const dateFormat=new Intl.DateTimeFormat('nb-NO',{weekday:'short',day:'numeric',month:'short',timeZone:'Europe/Oslo'});
  const dateISO=new Intl.DateTimeFormat('sv-SE',{year:'numeric',month:'2-digit',day:'2-digit',timeZone:'Europe/Oslo'});
  const localTime=new Intl.DateTimeFormat('nb-NO',{hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZone:'Europe/Oslo'});
  let app,owner,teams=[],record=null,staff=null,selectedMonth=0,editing=null,adding=false,context=0,saving=false;
  let planning=false;
  const canEdit=()=>teams.some(team=>team.id===$('trainingTeam').value&&!team.archived_at&&['admin','coach'].includes(team.role));
  const status=message=>{$('trainingStatus').textContent=message;};
  const validYear=year=>Number.isInteger(year)&&year>=2000&&year<=2100;
  const asYearMonth=date=>Number(date.slice(5,7))-1;
  const yearOfToday=()=>Number(dateISO.format(new Date()).slice(0,4));
  const messageFor=error=>error?.code==='42P01'||error?.code==='PGRST205'
    ?'Treningsplanen er ennå ikke aktivert på serveren.':error?.message||'Noe gikk galt.';
  function element(tag,text,className){
    const node=document.createElement(tag);
    if(text!=null)node.textContent=text;
    if(className)node.className=className;
    return node;
  }
  function button(text,action,css='btn'){
    const node=element('button',text,css);node.type='button';node.onclick=action;return node;
  }
  function themeOptions(selected,type){
    if(type)return Object.entries(planner.themes)
      .filter(([key])=>planner.typeFor(key)===type)
      .map(([key,theme])=>new Option(theme.label,key,false,key===selected));
    return Object.entries(trainingTypes).map(([key,label])=>{
      const group=element('optgroup');group.label=label;
      group.append(...themeOptions(selected,key));
      return group;
    });
  }
  function field(label,control){
    const caption=element('label',label);caption.append(control);return caption;
  }
  function monthFocus(month,initialTheme,showMonth=false){
    const type=element('select'),theme=element('select');
    const initialType=planner.typeFor(initialTheme);
    type.append(...Object.entries(trainingTypes).map(([key,label])=>new Option(label,key,false,key===initialType)));
    const selectedByType={[initialType]:initialTheme};
    const selectThemes=()=>{
      const selected=selectedByType[type.value];
      const options=type.value==='football'?themeOptions(selected,'football'):Object.entries({
        [selected==='easyRun'?'easyRun':'intervals']:'Løping',strength:'Styrke'
      }).map(([key,label])=>new Option(label,key,false,key===selected));
      theme.replaceChildren(...options);
    };
    theme.onchange=()=>{selectedByType[type.value]=theme.value;};
    type.onchange=selectThemes;
    selectThemes();
    theme.dataset.month=month;theme.dataset.theme=initialTheme;
    const group=element('fieldset',null,'training-month-focus');
    if(showMonth)group.append(element('legend',months[month]));
    const fields=element('div',null,'training-month-fields');
    fields.append(field('Treningstype',type),field('Tema',theme));
    group.append(fields);
    return {group,theme};
  }
  function renderMonthFocuses(hostId,monthThemes,first=0){
    $(hostId).replaceChildren(...monthThemes.slice(first).map((theme,i)=>monthFocus(first+i,theme,true).group));
  }
  function fieldInput(type,value,limits={}){
    const input=document.createElement('input');input.type=type;input.value=value;input.required=true;
    Object.assign(input,limits);return input;
  }
  function setBusy(busy){
    saving=busy;
    for(const id of ['trainingTeam','trainingYear','trainingGenerate','trainingSessionSave','trainingSessionClose','trainingSessionReload','trainingSessionCopy','trainingScheduleClose','trainingScheduleSave','trainingPlanRestClose','trainingPlanRestSave']){
      $(id).disabled=busy;
    }
  }
  function accountChanged(){
    context++;owner=null;teams=[];record=null;staff=null;editing=null;setBusy(false);
    $('trainingRunDialog').close();$('trainingSessionDialog').close();$('trainingScheduleDialog').close();$('trainingPlanRestDialog').close();$('trainingDialog').close();
  }
  function setTeams(available,preferred){
    teams=available;
    const options=teams.map(team=>new Option(team.name+(team.archived_at?' (arkivert)':''),team.id));
    $('trainingTeam').replaceChildren(...options);
    $('trainingTeam').value=teams.some(team=>team.id===preferred)?preferred:teams[0]?.id||'';
  }
  function renderSlots(hostId='trainingSlots',countId='trainingFrequency',existing=readSlots(hostId)){
    const host=$(hostId);
    const next=[];
    for(let i=0;i<Number($(countId).value);i++){
      const saved=existing[i];
      const choice=element('select');choice.className='training-slot-day';
      const day=saved?.day??defaultDays.find(d=>!existing.some(slot=>slot.day===d)&&!next.some(slot=>slot.day===d));

      days.forEach((name,index)=>choice.add(new Option(name,String(index),false,index===day)));
      choice.value=String(day);
      const start=fieldInput('time',saved?.time||'18:00');start.className='training-slot-time';
      const duration=fieldInput('number',saved?.minutes??60,{min:'30',max:'180',step:'1'});duration.className='training-slot-min';
      const row=element('div',null,'training-slot');
      const type=element('select',null,'training-slot-type');
      type.append(...Object.entries(slotTypes).map(([key,label])=>new Option(label,key,false,key===(saved?.type||''))));
      row.append(field('Ukedag',choice),field('Start',start),field('Minutter',duration),field('Treningstype',type));
      next.push({day,row});
    }
    host.replaceChildren(...next.map(slot=>slot.row));
  }
  function readSlots(hostId='trainingSlots'){
    return [...$(hostId).children].map(row=>{
      const type=row.querySelector('.training-slot-type').value;
      return {
        day:Number(row.querySelector('.training-slot-day').value),
        time:row.querySelector('.training-slot-time').value,
        minutes:Number(row.querySelector('.training-slot-min').value),
        ...(type&&{type})
      };
    });
  }
  async function open(){
    const token=++context;
    owner=app.getOwner();teams=[];record=null;staff=null;planning=false;setBusy(false);
    $('trainingTeam').replaceChildren();
    $('trainingYear').value=String(yearOfToday());selectedMonth=asYearMonth(dateISO.format(new Date()));
    $('trainingViews').hidden=$('trainingExecution').hidden=$('trainingSetup').hidden=$('trainingPlan').hidden=true;
    $('trainingDialog').showModal();$('trainingTitle').focus({preventScroll:true});
    if(!owner){status('Logg inn for å planlegge trening med trenerteamet.');return;}
    status('Henter lag …');
    try{
      const client=await app.cloudReady();
      const available=await app.fetchMembership(client);
      if(token!==context)return;
      setTeams(available,app.getActiveTeam());
      if(!teams.length){status('Du må være medlem av et lag for å bruke treningsplanen.');return;}
      await load();
    }catch(error){if(token===context)status(messageFor(error));}
  }
  async function fetchRow(client,team,year){
    const {data,error}=await client.from(table).select(columns).eq('team_id',team).eq('season',year).maybeSingle();
    if(error)throw error;
    return data;
  }
  async function load(background=false){
    const team=$('trainingTeam').value,year=Number($('trainingYear').value);
    if(!owner||!team||saving)return;
    const token=++context;
    if(!background){
      record=null;staff=null;
      $('trainingViews').hidden=$('trainingExecution').hidden=$('trainingSetup').hidden=$('trainingPlan').hidden=true;
      if(!validYear(year)){status('Velg et gyldig planår.');return;}
      status('Henter årsplan …');
      renderMonthFocuses('trainingSetupMonths',planner.defaultMonths);
      $('trainingSetupFocus').open=false;
    }
    try{
      const client=await app.cloudReady();
      if(background){
        const memberships=await app.fetchMembership(client);
        if(token!==context)return;
        if(!memberships.some(item=>item.id===team)){
          setTeams(memberships,'');record=null;render();return;
        }
        if(JSON.stringify(teams)!==JSON.stringify(memberships))setTeams(memberships,team);
      }
      const [latest,access]=await Promise.all([fetchRow(client,team,year),client.rpc('tb_team_access',{p_team_id:team})]);
      if(token!==context||(background&&($('trainingSessionDialog').open||$('trainingScheduleDialog').open||$('trainingPlanRestDialog').open)))return;
      if(access.error)throw access.error;
      const staffChanged=JSON.stringify(staff)!==JSON.stringify(access.data);
      staff=access.data;
      if(!background||staffChanged||latest?.revision!==record?.revision||
        canEdit()!==!$('trainingGenerate').disabled) {
        record=latest;render();
      }
    }catch(error){if(token===context)status(messageFor(error));}
  }
  function coachLabel(session){
    const members=planner.trainingStaff(staff);
    if(session.coachId)return members.find(member=>member.user_id===session.coachId)?.label||session.coach||'';
    if(session.coach)return session.coach;
    if(session.coachId===null)return '';
    return planner.defaultCoach(staff)?.label||'';
  }
  function coachChoices(session,isNew){
    const select=$('trainingSessionCoach'),members=planner.trainingStaff(staff);
    select.replaceChildren(new Option('Ingen valgt',''),...members.map(member=>new Option(
      member.label+' · '+(member.role==='admin'?'Administrator':'Trener'),member.user_id)));
    const selected=isNew?planner.defaultCoach(staff)?.user_id:session.coachId===null?'':session.coachId||
      (session.coach?members.find(member=>member.label===session.coach)?.user_id:planner.defaultCoach(staff)?.user_id);
    if(!isNew&&session.coach&&!members.some(member=>member.user_id===selected)){
      select.add(new Option(session.coach+' · Tidligere valgt','legacy'));
      select.value='legacy';
    }else select.value=selected||'';
  }
  function describeSession(session){
    const date=dateFormat.format(new Date(session.date+'T12:00:00Z'));
    return [date,session.time,session.minutes+' min',session.extra?'Ekstra økt':null,coachLabel(session),states[session.status]].filter(Boolean).join(' · ');
  }
  function sessionButton(session){
    const node=button(planner.themes[session.theme].label,()=>editSession(session),'btn training-session-item');
    node.append(element('small',describeSession(session)));return node;
  }
  function render(){
    const team=teams.find(item=>item.id===$('trainingTeam').value);
    const showPlan=planning||(!record&&canEdit());
    $('trainingViews').hidden=!record;
    $('trainingViewPlan').setAttribute('aria-pressed',String(showPlan));
    $('trainingViewRun').setAttribute('aria-pressed',String(!showPlan));
    $('trainingExecution').hidden=!record||showPlan;
    $('trainingSetup').hidden=Boolean(record)||!canEdit();
    $('trainingPlan').hidden=!record||!showPlan;
    $('trainingAddSession').hidden=!record||!canEdit();
    $('trainingGenerate').disabled=!canEdit();
    $('trainingScheduleOpen').hidden=!record||!canEdit()||Number($('trainingYear').value)<yearOfToday();
    $('trainingPlanRestOpen').hidden=$('trainingScheduleOpen').hidden;
    if(!record){
      status(team?(canEdit()?'':'Det er ingen årsplan for dette året.'):'Velg et lag for å se årsplanen.');
      return;
    }
    status(record.plan.age+' år · '+record.plan.sessions.length+' økter · '+(canEdit()?'Felles plan':'Lesetilgang'));
    const next=$('trainingNext'), now=new Date();
    const nextSession=planner.nextSession(record.plan.sessions,dateISO.format(now),localTime.format(now));
    if(nextSession){
      const open=button('Vis økta',()=>openRunSession(nextSession),'btn primary');
      next.replaceChildren(element('strong',planner.themes[nextSession.theme].label),
        element('p',describeSession(nextSession),'training-status'),open);
    }else next.replaceChildren(element('p','Ingen kommende økter i dette planåret.'));
    const wheel=$('trainingMonths');wheel.replaceChildren();
    const monthlyCategories=months.map(()=>new Set());
    for(const session of record.plan.sessions){
      monthlyCategories[asYearMonth(session.date)].add(planner.categoryFor(session.theme));
    }
    for(const [index,theme] of record.plan.months.entries()){
      const tile=button(months[index],()=>{selectedMonth=index;render();},'btn training-month');
      const categories=[...monthlyCategories[index]];
      if(!categories.length)categories.push(planner.categoryFor(theme));
      const labels=categories.map(key=>planner.categoryLabels[key]).join(' · ');
      tile.append(element('small',labels));
      if(planner.typeFor(theme)==='football'&&categories.includes('football'))tile.append(element('small',planner.themes[theme].label));
      tile.setAttribute('aria-pressed',String(index===selectedMonth));wheel.append(tile);
    }
    renderMonth();
  }
  function renderMonth(){
    const plan=record.plan,host=$('trainingMonthDetails');host.replaceChildren();
    host.append(element('h4',months[selectedMonth]));
    const year=Number($('trainingYear').value);
    const today=dateISO.format(new Date());
    const currentMonth=asYearMonth(today);
    if(canEdit()&&(year>yearOfToday()||(year===yearOfToday()&&selectedMonth>=currentMonth))){
      const {group,theme}=monthFocus(selectedMonth,plan.months[selectedMonth]);
      const apply=button('Lagre månedsfokus',async()=>{
        const month=selectedMonth,expected=record.plan.months[month],chosen=theme.value;
        if(chosen===expected)return;
        const now=new Date(),today=dateISO.format(now);
        await save(current=>current.months[month]===expected?planner.changeThemes(current,{[month]:chosen},today,localTime.format(now)):null);
      });
      host.append(group,apply);
    }
    const list=element('div',null,'training-session-list');
    const sessions=plan.sessions.filter(item=>asYearMonth(item.date)===selectedMonth)
      .sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));
    for(const session of sessions)list.append(sessionButton(session));
    if(!sessions.length)list.append(element('p','Ingen økter planlagt denne måneden.'));
    host.append(list);
  }
  async function save(change,{creating=false,editor=false,schedule=false,planning=false}={}){
    if(saving||!canEdit())return false;
    const team=$('trainingTeam').value,year=Number($('trainingYear').value),token=++context;
    const setMessage=message=>{
      if(editor)$('trainingSessionStatus').textContent=message;
      else if(schedule)$('trainingScheduleStatus').textContent=message;
      else if(planning)$('trainingPlanRestStatus').textContent=message;
      else status(message);
    };
    setBusy(true);
    setMessage('Lagrer …');
    try{
      const client=await app.cloudReady();
      let current=record;
      const write=async plan=>{
        if(creating){
          const {data,error}=await client.from(table).insert({team_id:team,season:year,plan}).select(columns).single();
          if(error?.code==='23505')throw Error('En annen trener har opprettet planen. Lukk og åpne Treningsdelen for å hente den.');
          if(error)throw error;
          return data;
        }
        const {data,error}=await client.from(table).update({plan}).eq('team_id',team).eq('season',year)
          .eq('revision',current.revision).select(columns).maybeSingle();
        if(error)throw error;
        return data;
      };
      let proposed=change(current?.plan);
      if(!proposed){
        if(editor)$('trainingSessionReload').hidden=false;
        throw Error('Denne delen av planen er allerede endret av en annen trener.');
      }
      let saved=await write(proposed);
      if(!saved&&!creating){
        // Rebase once if the other coach changed a different session or month.
        current=await fetchRow(client,team,year);
        proposed=current&&change(current.plan);
        if(proposed)saved=await write(proposed);
      }
      if(token!==context)return false;
      if(!saved){
        if(editor)$('trainingSessionReload').hidden=false;
        else if(current){record=current;render();}
        throw Error('Planen er endret av en annen trener. Se over oppdatert plan før du lagrer.');
      }
      record=saved;setBusy(false);render();
      return true;
    }catch(error){
      if(token===context)setMessage(messageFor(error));
      return false;
    }finally{if(token===context)setBusy(false);}
  }
  function scheduleProposal(){
    const year=Number($('trainingYear').value), from=$('trainingScheduleFrom').value;
    const now=new Date(), today=dateISO.format(now), time=localTime.format(now);
    if(!record||from<today||from.slice(0,4)!==String(year))return {error:'Velg en dato fra i dag og innenfor planåret.'};
    const slots=readSlots('trainingScheduleSlots');
    if(new Set(slots.map(slot=>slot.day)).size!==slots.length)return {error:'Velg ulike ukedager.'};
    if(slots.some(slot=>!slot.time||!Number.isInteger(slot.minutes)||slot.minutes<30||slot.minutes>180)){
      return {error:'Oppgi start og 30–180 minutter for hver treningsdag.'};
    }
    return planner.changeSchedule(record.plan,year,from,slots,today,time);
  }
  function previewSchedule(){
    const preview=scheduleProposal(), field=$('trainingSchedulePreview');
    const result=preview.result;
    field.textContent=result
      ?`${result.added} nye · ${result.changed} justeres · ${result.removed} planlagte forslag utgår · ${result.protected} beholdes som de er`
      :preview.error;
    return preview;
  }
  function renderScheduleSlots(){
    const from=$('trainingScheduleFrom').value;
    const slots=planner.slotsAt(record.plan,from);
    $('trainingScheduleFrequency').value=String(slots.length);
    renderSlots('trainingScheduleSlots','trainingScheduleFrequency',slots);
    previewSchedule();
  }
  function openSchedule(){
    if(!record||!canEdit()||saving)return;
    const year=Number($('trainingYear').value), today=dateISO.format(new Date());
    const from=$('trainingScheduleFrom');
    from.min=year===yearOfToday()?today:year+'-01-01';
    from.max=year+'-12-31';
    from.value=from.min;
    $('trainingScheduleStatus').textContent='';
    renderScheduleSlots();
    $('trainingScheduleDialog').showModal();$('trainingScheduleTitle').focus({preventScroll:true});
  }
  function openRunSession(session){
    const content=$('trainingRunContent');
    content.replaceChildren(element('p',describeSession(session),'training-status'),
      element('h4','Læringsmål'),element('p',session.goal));
    const names=planner.phaseNamesFor(session.theme);
    for(const [index,phase] of session.phases.entries()){
      const block=element('section',null,'training-phase');
      const visual=element('details',null,'training-phase-visual');
      visual.append(element('summary','Vis baneskisse'),
        pitch.render(pitch.has(phase.diagram)?phase.diagram:planner.diagramFor(session.theme,session.variant,index)));
      block.append(element('strong',names[index]+' · '+phase.minutes+' min'),element('p',phase.activity),visual);
      content.append(block);
    }
    if(session.notes)content.append(element('h4','Utstyr og merknader'),element('p',session.notes,'training-run-notes'));
    $('trainingRunTitle').textContent=planner.themes[session.theme].label;
    $('trainingRunDialog').showModal();
    $('trainingRunTitle').focus({preventScroll:true});
  }
  function editSession(session,isNew=false){
    editing=session;adding=isNew;
    $('trainingSessionTitle').textContent=isNew||session.extra?'Ekstra treningsøkt':'Treningsøkt';
    $('trainingSessionDate').value=session.date;
    const year=$('trainingYear').value;
    $('trainingSessionDate').min=year+'-01-01';$('trainingSessionDate').max=year+'-12-31';
    $('trainingSessionTime').value=session.time;
    $('trainingSessionTheme').replaceChildren(...themeOptions(session.theme));
    $('trainingSessionState').value=session.status;
    coachChoices(session,isNew);
    $('trainingSessionGoal').value=session.goal;
    $('trainingSessionNotes').value=session.notes||'';
    $('trainingCopySourceField').hidden=!isNew||!record?.plan.sessions.length;
    const copySource=$('trainingCopySource');
    copySource.replaceChildren(new Option('Velg en økt',''),...[...(record?.plan.sessions||[])].reverse().map(item=>
      new Option(describeSession(item)+' · '+planner.themes[item.theme].label,item.id)));
    renderPhases(session);
    $('trainingSessionFields').disabled=!canEdit();
    $('trainingSessionSave').hidden=!canEdit();
    $('trainingSessionCopy').hidden=!canEdit()||isNew;
    $('trainingSessionReload').hidden=true;
    $('trainingSessionStatus').textContent='';
    if(!$('trainingSessionDialog').open)$('trainingSessionDialog').showModal();
    $('trainingSessionTitle').focus({preventScroll:true});
  }
  function renderPhases(session){
    const blocks=$('trainingPhases');blocks.replaceChildren();
    const phaseNames=planner.phaseNamesFor(session.theme);
    session.phases.forEach((phase,index)=>{
      const row=element('div',null,'training-phase');
      const head=element('div',null,'training-phase-header');
      const minutes=fieldInput('number',phase.minutes,{min:'1',max:'180',step:'1'});minutes.className='training-phase-min';
      minutes.oninput=updateDuration;
      const info=element('textarea');info.value=phase.activity;info.required=true;info.rows=2;info.maxLength=400;
      info.setAttribute('aria-label',phaseNames[index]);
      head.append(element('strong',phaseNames[index]),field('Minutter',minutes));
      const diagram=element('select');diagram.className='training-phase-diagram';
      const fallback=planner.diagramFor(session.theme,session.variant,index);
      const selected=pitch.has(phase.diagram)?phase.diagram:fallback;
      for(const [key,label] of pitch.options())diagram.add(new Option(label,key,false,key===selected));
      const visual=element('details',null,'training-phase-visual');
      visual.open=index===1;
      const caption=element('summary','Vis baneskisse');
      const preview=element('div');
      const refresh=()=>preview.replaceChildren(pitch.render(diagram.value));
      diagram.onchange=refresh;refresh();
      visual.append(caption,preview);
      if(canEdit())visual.append(field('Oppsett på banen',diagram));
      else diagram.hidden=true;
      // Keep the selected arrangement with this exercise when an editor saves the session.
      row.append(head,info,visual);blocks.append(row);
    });
    updateDuration();
  }
  function readPhases(){
    return [...$('trainingPhases').children].map((row,index)=>({
      minutes:Number(row.querySelector('input').value),activity:row.querySelector('textarea').value.trim(),
      diagram:row.querySelector('.training-phase-diagram')?.value||editing?.phases[index]?.diagram
        ||planner.diagramFor(editing?.theme,editing?.variant,index)
    }));
  }
  function updateDuration(){
    $('trainingSessionDuration').textContent='Totalt '+readPhases().reduce((sum,phase)=>sum+phase.minutes,0)+' min';
  }
  function openExtraSession(source){
    if(!record||!canEdit()||saving)return;
    const plan=record.plan,theme=plan.months[selectedMonth];
    const start=$('trainingYear').value+'-'+String(selectedMonth+1).padStart(2,'0')+'-01';
    const date=dateISO.format(new Date());
    const minutes=planner.slotsAt(plan,date>start?date:start)[0]?.minutes||60;
    const session=planner.extraSession('extra-'+crypto.randomUUID(),theme,minutes,source);
    editSession(session,true);
  }
  function renderRemainingYear(){
    const today=dateISO.format(new Date());
    const first=Number($('trainingYear').value)===yearOfToday()?asYearMonth(today):0;
    renderMonthFocuses('trainingPlanRestMonths',record.plan.months,first);
  }
  function openRemainingYear(){
    if(!record||!canEdit()||saving||Number($('trainingYear').value)<yearOfToday())return;
    $('trainingPlanRestStatus').textContent='';
    renderRemainingYear();
    $('trainingPlanRestDialog').showModal();$('trainingPlanRestTitle').focus({preventScroll:true});
  }
  function start(hooks){
    app=hooks;
    $('trainingSource').href=planner.source;
    for(const id of ['trainingFrequency','trainingScheduleFrequency']){
      for(let n=1;n<=7;n++)$(id).add(new Option(String(n),String(n),n===2,n===2));
    }
    renderSlots();
    $('homeTraining').onclick=open;
    $('trainingViewRun').onclick=()=>{planning=false;render();};
    $('trainingViewPlan').onclick=()=>{planning=true;render();};
    $('trainingRunClose').onclick=()=>$('trainingRunDialog').close();
    $('trainingClose').onclick=()=>$('trainingDialog').close();
    $('trainingDialog').addEventListener('close',()=>{context++;setBusy(false);});
    $('trainingTeam').onchange=()=>load();
    $('trainingYear').onchange=()=>{
      const today=dateISO.format(new Date());
      selectedMonth=Number($('trainingYear').value)===yearOfToday()?asYearMonth(today):0;
      load();
    };
    $('trainingFrequency').onchange=()=>renderSlots();
    $('trainingSetup').onsubmit=async event=>{
      event.preventDefault();
      const slots=readSlots(),year=Number($('trainingYear').value),age=Number($('trainingAge').value);
      if(!validYear(year)||![10,11,12].includes(age))return;
      if(new Set(slots.map(slot=>slot.day)).size!==slots.length){status('Velg ulike ukedager for treningene.');return;}
      const from=$('trainingPauseFrom').value,to=$('trainingPauseTo').value;
      if((from||to)&&(!from||!to||from>to||from.slice(0,4)!==String(year)||to.slice(0,4)!==String(year))){
        status('Angi begge datoene for treningspausen innenfor planåret.');return;
      }
      const monthThemes=[...$('trainingSetupMonths').querySelectorAll('select[data-month]')].map(item=>item.value);
      const plan=planner.generatePlan(year,age,slots,from?{from,to}:null,monthThemes);
      if(!plan.sessions.length){status('Planen må ha minst én treningsøkt.');return;}
      planning=true;
      await save(()=>plan,{creating:true});
    };
    $('trainingScheduleOpen').onclick=openSchedule;
    $('trainingScheduleClose').onclick=()=>$('trainingScheduleDialog').close();
    $('trainingScheduleDialog').addEventListener('cancel',event=>{if(saving)event.preventDefault();});
    $('trainingScheduleFrequency').onchange=()=>{
      renderSlots('trainingScheduleSlots','trainingScheduleFrequency');
      previewSchedule();
    };
    $('trainingScheduleFrom').onchange=()=>{if(!saving&&record)previewSchedule();};
    $('trainingScheduleSlots').addEventListener('input',previewSchedule);
    $('trainingScheduleForm').onsubmit=async event=>{
      event.preventDefault();
      const preview=previewSchedule(),base=record?.plan;
      if(!base||!preview.plan)return;
      const ok=await save(current=>current===base?preview.plan:null,{schedule:true});
      if(ok)$('trainingScheduleDialog').close();
      else if($('trainingScheduleDialog').open&&record)previewSchedule();
    };
    $('trainingPlanRestOpen').onclick=openRemainingYear;
    $('trainingPlanRestClose').onclick=()=>$('trainingPlanRestDialog').close();
    $('trainingPlanRestDialog').addEventListener('cancel',event=>{if(saving)event.preventDefault();});
    $('trainingPlanRestForm').onsubmit=async event=>{
      event.preventDefault();
      const selects=[...$('trainingPlanRestMonths').querySelectorAll('select[data-month]')].filter(item=>item.value!==item.dataset.theme);
      if(!selects.length){$('trainingPlanRestDialog').close();return;}
      const changes=Object.fromEntries(selects.map(item=>[item.dataset.month,item.value]));
      const now=new Date(),today=dateISO.format(now),time=localTime.format(now);
      const ok=await save(current=>selects.every(item=>current.months[item.dataset.month]===item.dataset.theme)
        ?planner.changeThemes(current,changes,today,time):null,{planning:true});
      if(ok)$('trainingPlanRestDialog').close();
      else if(record&&$('trainingPlanRestDialog').open)renderRemainingYear();
    };
    $('trainingCopySource').onchange=()=>{
      const picked=record?.plan.sessions.find(session=>session.id===$('trainingCopySource').value);
      if(!editing||!adding||!picked)return;
      editing={...editing,variant:picked.variant||0};
      $('trainingSessionTheme').value=picked.theme;
      $('trainingSessionGoal').value=picked.goal;
      $('trainingSessionNotes').value=picked.notes||'';
      renderPhases(picked);
    };
    $('trainingSessionTheme').onchange=()=>{
      if(!editing)return;
      const theme=$('trainingSessionTheme').value;
      const minutes=readPhases().reduce((total,phase)=>total+phase.minutes,0)||editing.minutes;
      const suggestion=planner.phasesFor(theme,editing.variant,Math.max(30,Math.min(180,minutes)));
      $('trainingSessionGoal').value=suggestion.goal;
      renderPhases({...suggestion,theme,variant:editing.variant});
      $('trainingSessionStatus').textContent='Nye øvelsesforslag er lagt inn. Lagre for å ta dem i bruk.';
    };
    $('trainingAddSession').onclick=()=>openExtraSession();
    $('trainingSessionCopy').onclick=()=>{
      if(!editing||adding)return;
      const phases=readPhases();
      openExtraSession({...editing,phases,minutes:phases.reduce((sum,phase)=>sum+phase.minutes,0),
        time:$('trainingSessionTime').value,theme:$('trainingSessionTheme').value,
        goal:$('trainingSessionGoal').value,notes:$('trainingSessionNotes').value});
    };
    $('trainingSessionClose').onclick=()=>$('trainingSessionDialog').close();
    $('trainingSessionDialog').addEventListener('cancel',event=>{if(saving)event.preventDefault();});
    $('trainingSessionReload').onclick=()=>{
      if(confirm('Hente den oppdaterte planen? Endringer som ikke er lagret, blir forkastet.')){
        $('trainingSessionDialog').close();load();
      }
    };
    $('trainingSessionForm').onsubmit=async event=>{
      event.preventDefault();
      if(!editing)return;
      const phases=readPhases(),minutes=phases.reduce((sum,phase)=>sum+phase.minutes,0);
      const goal=$('trainingSessionGoal').value.trim();
      if(minutes<30||minutes>180||phases.some(phase=>!phase.activity)||!goal){
        $('trainingSessionStatus').textContent='Angi læringsmål og innhold for alle delene. Totaltiden må være 30–180 minutter.';return;
      }
      const date=$('trainingSessionDate').value,expected=editing,isNew=adding;
      if(date.slice(0,4)!==$('trainingYear').value){
        $('trainingSessionStatus').textContent='Velg en dato innenfor planåret.';return;
      }
      const coachValue=$('trainingSessionCoach').value;
      const person=planner.trainingStaff(staff).find(member=>member.user_id===coachValue);
      const assignment=coachValue==='legacy'
        ?{coachId:expected.coachId||null,coach:expected.coach||''}:{coachId:person?.user_id||null,coach:person?.label||''};
      const updated={...expected,...assignment,date,month:asYearMonth(date),time:$('trainingSessionTime').value,minutes,goal,phases,
        theme:$('trainingSessionTheme').value,status:$('trainingSessionState').value,
        notes:$('trainingSessionNotes').value.trim(),custom:true};
      const ok=await save(plan=>{
        if(isNew)return planner.addExtraSession(plan,updated);
        const current=plan.sessions.find(item=>item.id===expected.id);
        if(JSON.stringify(current)!==JSON.stringify(expected))return null;
        return {...plan,sessions:plan.sessions.map(item=>item.id===expected.id?updated:item)};
      },{editor:true});
      if(ok){
        if(isNew){selectedMonth=updated.month;render();}
        $('trainingSessionDialog').close();
      }
    };
    setInterval(()=>{
      if($('trainingDialog').open&&!$('trainingSessionDialog').open&&!$('trainingScheduleDialog').open&&!$('trainingPlanRestDialog').open&&document.visibilityState==='visible'&&navigator.onLine)load(true);
    },15000);
  }

  window.TrainingUI={start,accountChanged};
})();
