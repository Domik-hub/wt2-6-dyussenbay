const express = require('express')
const path = require('node:path')
const pool = require('./db/pool')
const createTripRepository = require('./models/trips.repository')
const createDestinationsRepository = require('./models/destinations.repository')
const createTripService = require('./services/trips.service')
const { createStorage } = require('./models/history.repository')
const createCalculatorService = require('./services/calculator.service')
const createExternalClient = require('./services/external.client')
function createApp(options = {}) {
  const app = express()
  const db = options.pool || pool
  const historyFile = options.historyFile || path.join(__dirname, 'data/history.json')
  app.locals.trips = createTripService(createTripRepository(db))
  app.locals.destinations = createDestinationsRepository(db)
  app.locals.external = options.external || createExternalClient()
  app.locals.calc = createCalculatorService(createStorage(historyFile))
  app.locals.log = options.log || console.log
  app.locals.schema = require('./lib/schema')
  app.locals.student = require('./student.json')
  app.locals.money = amount => amount.toLocaleString('en-US', { maximumFractionDigits: 2 }) + ' KZT'
  app.set('views', path.join(__dirname, 'views'))
  app.set('view engine','ejs')
  app.use(express.urlencoded({extended:false,limit:'10kb'}))
  app.use(express.json({limit:'10kb'}))
  app.use(express.static(path.join(__dirname,'public')))
  app.use(require('./middlewares/logger'))
  app.use('/',require('./routes/pages.routes'))
  app.use('/trips',require('./routes/trips.routes'))
  app.use('/api',require('./routes/api.routes'))
  app.use('/',require('./routes/calculator.routes'))
  app.use(require('./middlewares/not-found'))
  app.use(require('./middlewares/error-handler'))
  return app
}
module.exports = createApp()
module.exports.createApp = createApp
