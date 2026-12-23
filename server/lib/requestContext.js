// The request being handled, readable from anywhere it leads (async work included), so
// utils/posthog.js can see the visitor's cookie choice without every caller passing req.
const { AsyncLocalStorage } = require('async_hooks');

const store = new AsyncLocalStorage();

module.exports = {
  middleware: (req, _res, next) => store.run(req, next),
  currentRequest: () => store.getStore(),
};
