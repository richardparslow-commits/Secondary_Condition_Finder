import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { Client } from 'pg';
import { getLabConnection } from './lib/tiger-lab-client.mjs';
import { assertDevTarget, DEV_SERVICE } from './lib/medical-reference-tiger-dev.mjs';
import { pathToFileURL } from 'node:url';
export const sources = Object.freeze([
  {provider:'clinicaltrials',url:'https://clinicaltrials.gov/api/v2/studies?query.cond=asthma&pageSize=2&fields=NCTId,BriefTitle,OverallStatus'},
  {provider:'nih_reporter',url:'https://api.reporter.nih.gov/v2/projects/search',body:{criteria:{fiscal_years:[2025]},limit:2,offset:0,include_fields:['ApplId','ProjectTitle','FiscalYear']}}
]);
const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
function title(x){assert.ok(typeof x==='string'&&x.length>0&&x.length<=1000);return x;}
export function normalize(provider,data){
  let rows;
  if(provider==='clinicaltrials') rows=data.studies.map(x=>{
    const i=x.protocolSection.identificationModule,s=x.protocolSection.statusModule;
    assert.match(i.nctId,/^NCT\d{8}$/); assert.match(s.overallStatus,/^[A-Z_]{2,60}$/);
    return {provider,key:i.nctId,title:title(i.briefTitle),status:s.overallStatus,url:'https://clinicaltrials.gov/study/'+i.nctId};
  });
  else if(provider==='nih_reporter') rows=data.results.map(x=>{
    assert.ok(Number.isSafeInteger(x.appl_id)&&x.appl_id>0);assert.equal(x.fiscal_year,2025);
    return {provider,key:String(x.appl_id),title:title(x.project_title),status:'FY2025',url:'https://reporter.nih.gov/project-details/'+x.appl_id};
  });
  else throw Error('Unknown provider');
  assert.ok(rows.length>=1&&rows.length<=2);assert.equal(new Set(rows.map(x=>x.key)).size,rows.length);
  return rows.map(x=>({...x,reviewRequired:true,hash:digest(x)}));
}
export async function collect(fetcher=fetch){
  const records=[];
  for(const s of sources){
    const res=await fetcher(s.url,{method:s.body?'POST':'GET',headers:{Accept:'application/json',...(s.body?{'Content-Type':'application/json'}:{})},body:s.body?JSON.stringify(s.body):undefined,redirect:'error',signal:AbortSignal.timeout(15000)});
    assert.equal(res.status,200);assert.match(res.headers.get('content-type')??'',/application\/json/i);
    const reader=res.body.getReader();let size=0;const chunks=[];
    try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;assert.ok(size<=1048576);chunks.push(Buffer.from(value));}}finally{await reader.cancel().catch(()=>{});}
    records.push(...normalize(s.provider,JSON.parse(Buffer.concat(chunks).toString('utf8'))));
  }
  return records.sort((a,b)=>a.provider.localeCompare(b.provider)||a.key.localeCompare(b.key));
}
async function main(){
  assert.deepEqual(process.argv.slice(2),['--dev-write']);
  const records=await collect();
  const conn=getLabConnection(DEV_SERVICE,'verify');assertDevTarget(DEV_SERVICE,conn);
  const db=new Client({host:conn.PGHOST,port:Number(conn.PGPORT),database:conn.PGDATABASE,user:conn.PGUSER,password:conn.PGPASSWORD,ssl:{rejectUnauthorized:true},connectionTimeoutMillis:8000,statement_timeout:15000});
  await db.connect();
  const run=digest(records);
  try{
    await db.query('BEGIN');
    await db.query("SET LOCAL lock_timeout='3000ms'");
    await db.query('SELECT pg_advisory_xact_lock(202612,407)');
    await db.query("CREATE SCHEMA IF NOT EXISTS scf_public_research_dev");
    await db.query("REVOKE ALL ON SCHEMA scf_public_research_dev FROM PUBLIC");
    await db.query("CREATE TABLE IF NOT EXISTS scf_public_research_dev.records (run_id text NOT NULL, provider text NOT NULL CHECK(provider IN ('clinicaltrials','nih_reporter')), source_key text NOT NULL, payload jsonb NOT NULL CHECK(payload->>'reviewRequired'='true'), observed_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(run_id,provider,source_key))");
    await db.query("REVOKE ALL ON ALL TABLES IN SCHEMA scf_public_research_dev FROM PUBLIC");
    for(const r of records)await db.query('INSERT INTO scf_public_research_dev.records(run_id,provider,source_key,payload) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING',[run,r.provider,r.key,r]);
    const verify=async()=>{const q=await db.query('SELECT payload FROM scf_public_research_dev.records WHERE run_id=$1 ORDER BY provider,source_key',[run]);assert.deepEqual(q.rows.map(x=>x.payload),records);};
    await verify();await db.query('COMMIT');
    await db.query('BEGIN READ ONLY');await verify();await db.query('ROLLBACK');
    console.log(JSON.stringify({result:'exact_metadata_parity',service:DEV_SERVICE,run,counts:Object.fromEntries(sources.map(s=>[s.provider,records.filter(r=>r.provider===s.provider).length])),clinicalApproval:'NOT_GRANTED'}));
  }catch(e){await db.query('ROLLBACK').catch(()=>{});throw e;}finally{await db.end();}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main().catch(()=>{console.error('Public research extension failed; inspect committed state before retry.');process.exitCode=1;});
