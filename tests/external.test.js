const {test}=require('node:test')
const assert=require('node:assert/strict')
const createClient=require('../services/external.client')
test('external invalid input does not call upstream',async()=>{
 let calls=0;const c=createClient({fetcher:async()=>{calls++;throw new Error('unreachable')}})
 assert.throws(()=>c.country('ZZ'),{status:400})
 assert.throws(()=>c.weather('91','0'),{status:400})
 assert.throws(()=>c.exchange('US','x'),{status:400})
 assert.equal(calls,0)
})

test('unconfigured country v5 fails safely without calling upstream',()=>{
 let calls=0
 const c=createClient({env:{},fetcher:async()=>{calls++;throw new Error('unreachable')}})
 assert.equal(c.countryConfigured(),false)
 assert.throws(()=>c.country('KZ'),{status:502})
 assert.equal(calls,0)
})
