/** Bounded replay of frozen public-research GitHub artifacts. Never approves claims. */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {execFileSync} from "node:child_process";
import {fileURLToPath} from "node:url";
import {validate,execute} from "./tiger-evidence-dev.mjs";
const manifest=JSON.parse(fs.readFileSync(new URL("./fixtures/tiger-historical-replay-20261204.json",import.meta.url),"utf8"));
export function selectBatch(input){
  assert.equal(manifest.schemaVersion,1);
  assert.equal(manifest.records.length,149);
  assert.equal(new Set(manifest.records.map(x=>x.runId)).size,149);
  assert.equal(new Set(manifest.records.map(x=>x.githubRun)).size,149);
  for(const r of manifest.records){
    assert.match(r.githubRun,/^[0-9]{8,15}$/);
    assert.ok(["tiger-dev-directional-evidence-","tiger-dev-expanded-evidence-"].some(p=>r.artifact===p+r.githubRun));
    assert.match(r.runId,/^[a-f0-9]{64}$/);
    assert.ok(Number.isInteger(r.pathways)&&r.pathways>=1&&r.pathways<=350);
    assert.ok(Number.isInteger(r.articles)&&r.articles>=0&&r.articles<=1000);
  }
  assert.equal(manifest.records.reduce((s,r)=>s+r.pathways+r.articles,0),53016);
  assert.match(input,/^(?:[0-9]|1[0-4])$/,"Batch must be 0 through 14");
  const n=Number(input);
  return manifest.records.slice(n*10,n*10+10);
}
export function checkedDoc(file,record){
  assert.ok(fs.lstatSync(file).isFile(),"Expected regular manifest file");
  assert.ok(fs.statSync(file).size<=8*1024*1024,"Oversized research manifest");
  const doc=validate(JSON.parse(fs.readFileSync(file,"utf8")));
  assert.equal(doc.runId,record.runId,"Archive identity mismatch");
  assert.equal(doc.edges.length,record.pathways);
  assert.equal(doc.articles.length,record.articles);
  return doc;
}
function sourceFile(root,record){
  const dir=path.join(root,record.githubRun);
  assert.ok(fs.lstatSync(dir).isDirectory());
  const matches=fs.readdirSync(dir,{recursive:true}).filter(x=>path.basename(x)==="evidence-run.json");
  assert.equal(matches.length,1,"Expected exactly one research manifest");
  const file=path.join(dir,matches[0]);
  assert.ok(fs.realpathSync(file).startsWith(fs.realpathSync(dir)+path.sep),"Archive path escapes directory");
  return file;
}
async function main(){
  const [mode,batch,root,...rest]=process.argv.slice(2);
  assert.ok(["download","check","replay"].includes(mode)&&root&&!rest.length);
  const chosen=selectBatch(batch);
  if(mode==="download"){
    assert.equal(process.env.GITHUB_REPOSITORY,"richardparslow-commits/Secondary_Condition_Finder");
    assert.equal(process.env.GITHUB_REF,"refs/heads/main");
    assert.ok(!process.env.TIGER_AUTOMATION_DEV_URL,"No database credentials in download step");
    fs.mkdirSync(root,{recursive:true,mode:0o700});
    for(const r of chosen){
      const dest=path.join(root,r.githubRun);
      fs.mkdirSync(dest,{mode:0o700});
      execFileSync("gh",["run","download",r.githubRun,"--repo",process.env.GITHUB_REPOSITORY,"--name",r.artifact,"--dir",dest],{stdio:"inherit",timeout:60000});
    }
  }
  const docs=chosen.map(r=>checkedDoc(sourceFile(root,r),r));
  if(mode==="replay"){
    assert.equal(process.env.GITHUB_REPOSITORY,"richardparslow-commits/Secondary_Condition_Finder");
    assert.equal(process.env.GITHUB_REF,"refs/heads/main");
    assert.ok(!process.env.GH_TOKEN,"No GitHub credential in database step");
    for(const doc of docs){
      await execute("apply",doc);
      const receipt=await execute("verify",doc);
      assert.equal(receipt.status,"EXACT_DEV_EVIDENCE_PARITY");
      console.log(JSON.stringify(receipt));
    }
  }
  console.log(JSON.stringify({mode,batch:Number(batch),validated:docs.length,records:docs.reduce((s,d)=>s+d.edges.length+d.articles.length,0),clinicalApproval:"NOT_GRANTED"}));
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  main().catch(()=>{console.error("Historical replay failed closed; no credentials or source content printed");process.exitCode=1;});
}
