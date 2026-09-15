'use strict';

function createStore() {
  return {
    users: new Map(),
    usersByEmail: new Map(),
    challenges: new Map(),
    sessions: new Map(),
    pendingLogins: new Map(),
    debugOtps: new Map(),
  };
}

const g = globalThis;
if (!g.__SECUREID_STORE__) {
  g.__SECUREID_STORE__ = createStore();
}

module.exports = g.__SECUREID_STORE__;
