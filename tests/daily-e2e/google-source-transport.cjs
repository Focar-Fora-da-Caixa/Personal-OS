// Loaded only by the local Playwright server, never by npm start in production.
const database=new URL(process.env.DATABASE_URL||'http://invalid');
if(process.env.BETTER_AUTH_URL!=='http://127.0.0.1:3100'||!['localhost','127.0.0.1'].includes(database.hostname)||!database.pathname.endsWith('_test'))throw new Error('Google fixture requires isolated local E2E environment');
const originalFetch=globalThis.fetch;let reads=0;
const properties={sheetId:7,title:'Principal de teste',gridProperties:{rowCount:1000,columnCount:26}};
const serial=date=>new Date(date+'T00:00:00Z').getTime()/86400000-Date.UTC(1899,11,30)/86400000;
const text=value=>({formattedValue:value,effectiveValue:{stringValue:value}});
const money=(n,paid=false)=>({formattedValue:'R$ '+n.toFixed(2).replace('.',','),effectiveValue:{numberValue:n},effectiveFormat:paid?{backgroundColor:{red:.7,green:.85,blue:.65}}:{}});
const date=value=>({formattedValue:value,effectiveValue:{numberValue:serial(value)},effectiveFormat:{numberFormat:{type:'DATE'}}});
const writeEvents=new Map();
const seedWriteEvent=(id,extra={})=>({id,etag:'"fixture-1"',summary:'Evento original de teste',organizer:{self:true},start:{dateTime:'2026-12-07T09:00:00-03:00'},end:{dateTime:'2026-12-07T10:00:00-03:00'},...extra});
writeEvents.set('existing_write_event',seedWriteEvent('existing_write_event'));
writeEvents.set('series_write_event',seedWriteEvent('series_write_event',{summary:'Série protegida',recurrence:['RRULE:FREQ=DAILY']}));
writeEvents.set('guest_write_event',seedWriteEvent('guest_write_event',{summary:'Convite protegido',attendees:[{email:'guest@example.com'}]}));
const mergeCalendarPoint=(old,patch)=>{const value={...old};for(const [key,item]of Object.entries(patch)){if(item===null)delete value[key];else value[key]=item;}if(Boolean(value.date)===Boolean(value.dateTime))throw new Error('Calendar point must use exactly one timing representation');return value;};
let writeRevision=1;

globalThis.fetch=async(input,options)=>{
 const url=new URL(typeof input==='string'?input:input instanceof URL?input.href:input.url);
 if(url.hostname==='www.googleapis.com'&&new Headers(options?.headers).get('Authorization')==='Bearer calendar-write-test-token'){
  const method=options?.method||'GET';
  if(url.pathname==='/calendar/v3/users/me/calendarList'&&method==='GET')return Response.json({items:[{id:'write_calendar_test',summary:'Calendário editável',accessRole:'owner'},{id:'reader_calendar_test',summary:'Calendário de leitura',accessRole:'reader'},{id:'unselected_calendar_test',summary:'Calendário não selecionado',accessRole:'owner'}]});
  const parts=url.pathname.split('/');
  if(parts[4]!=='write_calendar_test'||parts[5]!=='events')return new Response(null,{status:403});
  const id=parts[6],current=id?writeEvents.get(id):null;
  if(method==='GET'){
   if(id)return current?Response.json(current):new Response(null,{status:404});
   const min=Date.parse(url.searchParams.get('timeMin')),max=Date.parse(url.searchParams.get('timeMax'));
   return Response.json({items:[...writeEvents.values()].filter(e=>Date.parse(e.start.dateTime||e.start.date+'T00:00:00-03:00')<max&&Date.parse(e.end.dateTime||e.end.date+'T00:00:00-03:00')>min)});
  }
  if(url.searchParams.get('sendUpdates')!=='none')throw new Error('Fixture refuses guest notifications');
  if(method==='POST'){
   const body=JSON.parse(String(options.body));if(!/^[0-9a-f]{32}$/.test(body.id)||body.attendees||body.recurrence)throw new Error('Invalid fixture event creation');
   if(writeEvents.has(body.id))return new Response(null,{status:409});
   const value={...body,organizer:{self:true},etag:'"fixture-'+(++writeRevision)+'"'};writeEvents.set(body.id,value);return Response.json(value);
  }
  if(!current)return new Response(null,{status:404});
  if(new Headers(options.headers).get('If-Match')!==current.etag)return new Response(null,{status:412});
  if(method==='DELETE'){writeEvents.delete(id);return new Response(null,{status:204});}
  if(method==='PATCH'){
   const body=JSON.parse(String(options.body));if(body.attendees||body.recurrence||body.reminders)throw new Error('Fixture refuses unrelated field mutation');
   const value={...current,...body,start:mergeCalendarPoint(current.start,body.start),end:mergeCalendarPoint(current.end,body.end),etag:'"fixture-'+(++writeRevision)+'"'};writeEvents.set(id,value);return Response.json(value);
  }
  throw new Error('Unexpected calendar fixture method');
 }
 if(url.hostname==='www.googleapis.com'&&url.pathname.startsWith('/drive/v3/files/')){
  const id=url.pathname.split('/').at(-1);
  if(new Headers(options?.headers).get('Authorization')!=='Bearer drive-e2e-short-lived'||!['drive_e2e_file','drive_e2e_folder'].includes(id)||options?.method!=='GET')throw new Error('Unexpected Drive fixture request');
  if(url.searchParams.get('fields')!=='id,name,mimeType,trashed,resourceKey,modifiedTime'||url.searchParams.has('alt'))throw new Error('Only bounded Drive metadata is permitted');
  return Response.json({id,name:id==='drive_e2e_folder'?'Pasta de teste':'Arquivo real de teste',mimeType:id==='drive_e2e_folder'?'application/vnd.google-apps.folder':'application/pdf',modifiedTime:'2026-12-06T10:00:00Z'});
 }
 if(url.hostname==='www.googleapis.com'&&url.pathname.startsWith('/calendar/v3/calendars/')){
  const combined=new Headers(options?.headers).get('Authorization')==='Bearer calendar-combined-test-token';
  if((!combined&&new Headers(options?.headers).get('Authorization')!=='Bearer calendar-month-test-token')||!url.pathname.endsWith('/monthly_calendar_test/events'))throw new Error('Unexpected calendar fixture request');
  if(options?.method&&options.method!=='GET')throw new Error('Calendar view must never write');
  const start=url.searchParams.get('timeMin'),end=url.searchParams.get('timeMax');
  if(!start||!end||Date.parse(end)-Date.parse(start)>42*86400000+3600000)throw new Error('Invalid calendar fixture interval');
  const today=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
  const items=(combined ? [{id:'google-combined',summary:'Compromisso Google integrado',start:{dateTime:today+'T10:00:00-03:00'},end:{dateTime:today+'T11:00:00-03:00'}}] : [
   {id:'all-day',summary:'Viagem de teste',start:{date:'2026-12-05'},end:{date:'2026-12-07'}},
   {id:'meeting',summary:'Reunião de teste',location:'Sala de teste',start:{dateTime:'2026-12-05T10:00:00-03:00'},end:{dateTime:'2026-12-05T11:00:00-03:00'}},
   {id:'night',summary:'Virada de teste',start:{dateTime:'2026-12-05T23:30:00-03:00'},end:{dateTime:'2026-12-06T01:00:00-03:00'}},
   ...[1,2,3].map(i=>({id:'extra-'+i,summary:'Compromisso '+i,start:{dateTime:'2026-12-05T14:00:00-03:00'},end:{dateTime:'2026-12-05T15:00:00-03:00'}})),
   {id:'late',summary:'Revisão do mês de teste',start:{date:'2026-12-30'},end:{date:'2026-12-31'}}
  ]).filter(e=>Date.parse(e.start.dateTime||e.start.date+'T00:00:00-03:00')<Date.parse(end)&&Date.parse(e.end.dateTime||e.end.date+'T00:00:00-03:00')>Date.parse(start));
  return Response.json({items});
 }
 if(/^(?:p\d+-)?caldav\.icloud\.com$/.test(url.hostname)){
  if(url.pathname!=='/combined/calendars/personal/'||options?.method!=='REPORT')throw new Error('Unexpected Apple fixture request');
  const day=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date()).replaceAll('-','');
  const body=`BEGIN:VCALENDAR\r\nVERSION:2.0\r\nBEGIN:VEVENT\r\nUID:apple-combined\r\nDTSTART:${day}T150000Z\r\nDTEND:${day}T160000Z\r\nSUMMARY:Compromisso Apple integrado\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n`;
  return new Response(`<?xml version="1.0"?><d:multistatus xmlns:d="DAV:" xmlns:c="urn:ietf:params:xml:ns:caldav"><d:response><d:href>/combined/calendars/personal/a.ics</d:href><d:propstat><d:prop><c:calendar-data><![CDATA[${body}]]></c:calendar-data></d:prop><d:status>HTTP/1.1 200 OK</d:status></d:propstat></d:response></d:multistatus>`,{status:207,headers:{'Content-Type':'application/xml'}});
 }
 if(url.hostname==='sheets.googleapis.com'){
  if(new Headers(options?.headers).get('Authorization')!=='Bearer original-source-test-token'||!url.pathname.endsWith('/original_source_test_file'))throw new Error('Unexpected Google fixture request');
  if(options?.method!=='GET')throw new Error('Source view must never write');
  if(!url.searchParams.has('ranges'))return Response.json({spreadsheetId:'original_source_test_file',properties:{title:'Finanças de teste'},sheets:[{properties}]});
  reads++;const rent=reads===1?600:650;
  return Response.json({sheets:[{properties,rowGroups:[{range:{startIndex:4,endIndex:5},collapsed:true,depth:1}],data:[{rowMetadata:[{},{},{},{},{hiddenByUser:true}],rowData:[
   {values:[{},date('2026-12-05'),date('2027-01-05')]},
   {values:[text('Cartão de teste'),money(100,true),money(50)]},
   {},
   {values:[text('Moradia'),money(rent),money(600)]},
   {values:[text('Aluguel de teste'),money(rent),money(600)]},
   {values:[text('SAÍDAS'),money(rent+100),money(650)]},
   {values:[text('ENTRADAS'),money(1000),money(1000)]},
   {values:[text('RESTANTE'),money(1000-rent-100),money(350)]},
  ]}]}]});
 }
 if(url.hostname.endsWith('googleapis.com')||url.hostname==='accounts.google.com')throw new Error('Live Google calls are disabled in local E2E tests');
 return originalFetch(input,options);
};
