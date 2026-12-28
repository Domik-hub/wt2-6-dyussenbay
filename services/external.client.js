const countries = require('../lib/countries.json')
const fail = (status,message) => Object.assign(new Error(message),{status})
function createClient({fetcher=global.fetch, env=process.env}={}) {
  const cache=new Map()
  async function cached(key,url,clean,headers={}) {
    const hit=cache.get(key)
    if(hit && Date.now()-hit.time < 600000) return hit.data
    try {
      const response=await fetcher(url,{signal:AbortSignal.timeout(5000),headers})
      if(response.status===404) throw fail(404,'External data not found.')
      if(!response.ok) throw fail(502,'External API failed.')
      let json
      try { json=await response.json() } catch { throw fail(502,'External API returned invalid JSON.') }
      if(json?.success===false) throw fail(502,'External API returned an error.')
      const data=clean(json)
      cache.set(key,{time:Date.now(),data})
      return data
    } catch(error) {
      if(error.status) throw error
      if(['TimeoutError','AbortError'].includes(error.name)) throw fail(504,'External API timed out.')
      throw fail(502,'External API unavailable.')
    }
  }
  function code(value) {
    if(typeof value!=='string'||!countries.includes(value.toUpperCase())) throw fail(400,'Enter a valid country ISO code.')
    return value.toUpperCase()
  }
  const countryConfigured=()=>Boolean(env.COUNTRIES_API_KEY)
  const country = input => {
    const iso=code(input)
    const base=env.COUNTRIES_API_URL||'https://api.restcountries.com/countries/v5'
    if(!countryConfigured())throw fail(502,'REST Countries v5 requires a configured API key.')
    return cached('country:'+iso,base+'/codes.alpha_2/'+iso+'?response_fields=names.common,codes.alpha_2,capitals,currencies,languages,population,area.kilometers',json=>{
      const objects=json?.data?.objects
      if(!Array.isArray(objects))throw fail(502,'External API returned invalid country data.')
      if(objects.length===0)throw fail(404,'Country not found.')
      const c=objects.find(x=>x?.codes?.alpha_2===iso)
      if(!c?.names?.common)throw fail(502,'External API returned mismatched country data.')
      const labels=(values)=>Array.isArray(values)?values.map(x=>typeof x==='string'?x:x?.name?.english||x?.name||x?.english_name||x?.name_en||x?.english).filter(x=>typeof x==='string'):Object.values(values||{}).filter(x=>typeof x==='string')
      const area=c.area?.kilometers
      return {code:iso,name:c.names.common,capital:labels(c.capitals),currencies:Object.keys(c.currencies||{}),languages:labels(c.languages),population:c.population,populationDensity:area>0&&Number.isFinite(c.population)?Math.round(c.population/area*10)/10:null}
    },{Authorization:'Bearer '+env.COUNTRIES_API_KEY})
  }
  function coord(v,min,max) {
    if(typeof v!=='string'||v.trim()===''||!Number.isFinite(Number(v))||Number(v)<min||Number(v)>max) throw fail(400,'Invalid coordinates.')
    return Number(v)
  }
  const weather=(latitude,longitude)=>{
    const lat=coord(latitude,-90,90),lon=coord(longitude,-180,180)
    const base=env.WEATHER_API_URL||'https://api.open-meteo.com/v1/forecast'
    const params=new URLSearchParams({latitude:lat,longitude:lon,current:'temperature_2m,wind_speed_10m,weather_code'})
    return cached('weather:'+lat+':'+lon,base+'?'+params,json=>{
      if(!json?.current||!['temperature_2m','wind_speed_10m','weather_code'].every(k=>Number.isFinite(json.current[k]))) throw fail(502,'External API returned incomplete weather data.')
      return {latitude:lat,longitude:lon,temperatureC:Math.round(json.current.temperature_2m),windKmh:Math.round(json.current.wind_speed_10m),weatherCode:json.current.weather_code}
    })
  }
  const exchange=(input,amount='1')=>{
    if(typeof input!=='string'||!/^[A-Za-z]{3}$/.test(input)||typeof amount!=='string'||!/^\d+(\.\d+)?$/.test(amount)||Number(amount)>1000000000) throw fail(400,'Invalid currency or amount.')
    const currency=input.toUpperCase(),value=Number(amount)
    const base=env.EXCHANGE_API_URL||'https://open.er-api.com/v6/latest'
    return cached('exchange:'+currency,base+'/'+currency,json=>{
      if(json?.result==='error'&&json['error-type']==='unsupported-code') throw fail(404,'Currency not found.')
      if(!Number.isFinite(json?.rates?.KZT)) throw fail(502,'Exchange API returned incomplete data.')
      return {currency,rateKZT:json.rates.KZT}
    }).then(data=>({...data,amount:value,convertedKZT:Math.round(value*data.rateKZT*100)/100}))
  }
  return {country,countryConfigured,weather,exchange}
}
module.exports=createClient
