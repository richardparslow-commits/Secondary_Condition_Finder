import test from 'node:test';
import assert from 'node:assert/strict';
import {normalize,sources} from '../scripts/public-research-extension-dev.mjs';
test('clinical trial projection excludes full payload',()=>{const r=normalize('clinicaltrials',{studies:[{protocolSection:{identificationModule:{nctId:'NCT12345678',briefTitle:'Study',extra:'discard'},statusModule:{overallStatus:'COMPLETED'}}}]});assert.equal(r[0].reviewRequired,true);assert.equal(r[0].extra,undefined);});
test('NIH projection is bounded and rejects wrong fiscal year',()=>{assert.equal(normalize('nih_reporter',{results:[{appl_id:123,fiscal_year:2025,project_title:'Research'}]})[0].key,'123');assert.throws(()=>normalize('nih_reporter',{results:[{appl_id:123,fiscal_year:2024,project_title:'Research'}]}));});
test('invalid or empty responses fail closed',()=>{assert.throws(()=>normalize('unknown',{}));assert.throws(()=>normalize('clinicaltrials',{studies:[]}));assert.throws(()=>normalize('nih_reporter',{results:Array(3).fill({appl_id:123,fiscal_year:2025,project_title:'Research'})}));assert.equal(sources.length,2);});
