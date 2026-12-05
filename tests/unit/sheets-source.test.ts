import assert from "node:assert/strict";
import {test} from "node:test";
import {readOriginalSheet} from "../../src/features/sheets/source";
import {initiallyVisibleColumn,rowIsHidden,sourceSummary} from "../../src/features/sheets/source-domain";
const file="original_source_file",tab={sheetId:9,title:"Principal's",gridProperties:{rowCount:1000,columnCount:50}};
test("original source: computed values, colors, groups and exact source summaries without summing detail",async()=>{
  const plain=(text:string)=>({formattedValue:text,effectiveValue:{stringValue:text}});
  const serial=(date:string)=>new Date(`${date}T00:00:00Z`).getTime()/86400000-Date.UTC(1899,11,30)/86400000;
  const content=[{values:[{}, {formattedValue:"05/dezembro",effectiveValue:{numberValue:serial("2026-12-05")},effectiveFormat:{numberFormat:{type:"DATE"}}}]},{values:[plain("Grupo"),{formattedValue:"R$ 600,00",effectiveValue:{numberValue:600},effectiveFormat:{backgroundColor:{green:0.8,red:0.7,blue:0.6}}}]},{values:[plain("Detalhe"),plain("R$ 600,00")]},{values:[plain("SAÍDAS"),plain("R$ 600,00")]},{values:[plain("ENTRADAS"),plain("R$ 1.000,00")]},{values:[plain("RESTANTE"),{formattedValue:"R$ 400,00",effectiveValue:{numberValue:400},effectiveFormat:{backgroundColor:{},textFormat:{foregroundColor:{red:1,green:1,blue:1},bold:true}}}]}];
  let calls=0;
  const transport:typeof fetch=async(input,options)=>{calls++;const url=new URL(String(input));assert.equal(options?.method,"GET");assert.equal(options?.redirect,"error");assert.equal(url.hostname,"sheets.googleapis.com");
    if(!url.searchParams.has("ranges"))return Response.json({spreadsheetId:file,properties:{title:"Teste"},sheets:[{properties:tab}]});
    assert.equal(url.searchParams.get("ranges"),"'Principal''s'!A1:AL102");assert.ok(!url.searchParams.get("fields")!.includes("userEnteredValue"));
    return Response.json({sheets:[{properties:tab,rowGroups:[{range:{startIndex:2,endIndex:3},collapsed:true,depth:1}],data:[{rowMetadata:[{},{},{hiddenByUser:true}],rowData:content}]}]});};
  const view=await readOriginalSheet("token",file,9,transport);assert.equal(calls,2);assert.equal(view.columnCount,2);assert.equal(view.rows[0].cells[1].date,"2026-12-05");assert.equal(initiallyVisibleColumn(view,"2026-12"),1);
  assert.equal(view.rows[1].cells[1].background,"#b3cc99");assert.equal(view.rows[5].cells[1].background,"#000000");assert.equal(view.rows[5].cells[1].foreground,"#ffffff");
  assert.equal(sourceSummary(view,1)?.[1].cell.text,"R$ 600,00");assert.equal(sourceSummary(view,1)?.[2].cell.text,"R$ 400,00");
  const detail=view.rows[2],fold=view.groups.map(g=>g.id);assert.equal(rowIsHidden(detail,view.groups,fold,false),true);assert.equal(rowIsHidden(detail,view.groups,[],false),false);assert.equal(rowIsHidden(detail,view.groups,fold,true),false);
  view.rows.push({...view.rows[4],index:7});assert.equal(sourceSummary(view,1),null,"ambiguous summaries are never guessed");
});
test("original source: formula errors stay visible and absent cells stay blank",async()=>{
  const transport:typeof fetch=async input=>new URL(String(input)).searchParams.has("ranges")?Response.json({sheets:[{properties:tab,data:[{rowData:[{values:[{formattedValue:"Item"},{formattedValue:"Mês"}]},{values:[{formattedValue:"Erro"},{formattedValue:"#REF!",effectiveValue:{errorValue:{type:"REF"}}}]},{values:[{formattedValue:"Vazio"}]}]}]}]}):Response.json({spreadsheetId:file,properties:{title:"Teste"},sheets:[{properties:tab}]});
  const view=await readOriginalSheet("token",file,9,transport);assert.equal(view.hasErrors,true);assert.equal(view.rows[1].cells[1].text,"#REF!");assert.equal(view.rows[2].cells[1].text,"");assert.equal(sourceSummary(view,1),null);
});
