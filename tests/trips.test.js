const test=require('node:test')
const assert=require('node:assert/strict')
const createService=require('../services/trips.service')
test('trip service passes a parsed, safe pagination request to the repository',async()=>{
 let actual
 const service=createService({list:async(filters,paginate)=>{actual={filters,paginate};return {rows:[],total:0}}})
 const result=await service.list({q:'x',status:'planned',sort:'budget',order:'desc',page:'2',limit:'50'})
 assert.deepEqual(actual,{filters:{q:'x',status:'planned',sort:'budget',order:'desc',page:2,limit:50},paginate:true})
 assert.equal(result.total,0)
})
test('invalid dates and sort options are rejected before repository calls',async()=>{
 const service=createService({list:()=>{throw new Error('must not query')},insert:()=>{throw new Error('must not insert')}})
 for(const query of [{sort:'id'},{limit:'51'},{order:'a'},{page:'0'},{status:'x'}])await assert.rejects(service.list(query),{kind:'invalid'})
 assert.throws(()=>service.create({startDate:'2027-05-01',endDate:'2027-04-01'}),{kind:'invalid'})
})
