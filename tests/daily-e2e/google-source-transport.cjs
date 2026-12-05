// Loaded only by the local Playwright server, never by npm start in production.
const database=new URL(process.env.DATABASE_URL||'http://invalid');
if(process.env.BETTER_AUTH_URL!=='http://127.0.0.1:3100'||!['localhost','127.0.0.1'].includes(database.hostname)||!database.pathname.endsWith('_test'))throw new Error('Google fixture requires isolated local E2E environment');
const originalFetch=globalThis.fetch;let reads=0;
const properties={sheetId:7,title:'Principal de teste',gridProperties:{rowCount:1000,columnCount:26}};
const serial=date=>new Date(date+'T00:00:00Z').getTime()/86400000-Date.UTC(1899,11,30)/86400000;
const text=value=>({formattedValue:value,effectiveValue:{stringValue:value}});
const money=(n,paid=false)=>({formattedValue:'R$ '+n.toFixed(2).replace('.',','),effectiveValue:{numberValue:n},effectiveFormat:paid?{backgroundColor:{red:.7,green:.85,blue:.65}}:{}});
const date=value=>({formattedValue:value,effectiveValue:{numberValue:serial(value)},effectiveFormat:{numberFormat:{type:'DATE'}}});
globalThis.fetch=async(input,options)=>{
 const url=new URL(typeof input==='string'?input:input instanceof URL?input.href:input.url);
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
