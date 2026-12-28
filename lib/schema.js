const trips = {
  title: { label: 'Trip title', type: 'string', required: true, min: 1, max: 200 },
  country: { label: 'Country (ISO code)', type: 'enum', required: true, options: require('./countries.json') },
  startDate: { label: 'Departure', type: 'date', required: true },
  endDate: { label: 'Return', type: 'date', required: true },
  budget: { label: 'Budget (KZT)', type: 'number', required: true, min: 0, max: 999999999999.99 },
  status: { label: 'Status', type: 'enum', required: true, options: ['planned', 'ongoing', 'done'] }
}

const costs = {
  distance: { label: 'Distance (km)', type: 'number', required: true, min: 0.01, max: 100000 },
  consumption: { label: 'Fuel consumption (L/100 km)', type: 'number', required: true, min: 0.01, max: 200 },
  fuelPrice: { label: 'Fuel price (KZT/L)', type: 'number', required: true, min: 0.01, max: 100000 },
  passengers: { label: 'Passengers', type: 'integer', required: true, min: 1, max: 100 },
  tolls: { label: 'Tolls (KZT)', type: 'number', required: true, min: 0, max: 10000000 }
}

const destinations = {
  destinationId: { type:'string', required:false, max:36 },
  name: { type:'string', required:false, max:120 },
  country: { type:'enum', required:false, options: require('./countries.json') },
  latitude: { type:'number', required:false, min:-90, max:90 },
  longitude: { type:'number', required:false, min:-180, max:180 },
  visitOrder: { type:'integer', required:true, min:1, max:10000 },
  nights: { type:'integer', required:true, min:0, max:365 }
}
module.exports = { trips, costs, destinations }

