'use strict';

const should = require('should');
const { createSecureDOM, blockNetworkRequest } = require('./secure-jsdom');

describe('tests/fixtures/secure-jsdom', function () {

  let env;

  afterEach(function () {
    if (env && env.cleanup) env.cleanup();
    env = null;
  });

  it('boots a usable DOM', function () {
    env = createSecureDOM('<!DOCTYPE html><html><body><div id="x">hi</div></body></html>');
    should.exist(env.window);
    should.exist(env.document);
    env.document.getElementById('x').textContent.should.equal('hi');
  });

  it('blocks window.fetch', function () {
    env = createSecureDOM();
    (function () { env.window.fetch('http://example.com/'); })
      .should.throw(/disabled/);
  });

  it('blocks XMLHttpRequest.send', function () {
    env = createSecureDOM();
    const XHR = env.window.XMLHttpRequest;
    should.exist(XHR);
    const xhr = new XHR();
    xhr.open('GET', 'http://example.com/');
    (function () { xhr.send(); }).should.throw(/disabled/);
  });

  it('the request interceptor rejects network fetches', function () {
    (function () { blockNetworkRequest({ url: 'http://example.com/' }); })
      .should.throw(/network access blocked/);
  });

  it('blocks external resources before a request reaches a local server', async function () {
    const http = require('http');
    const { once } = require('events');
    const { VirtualConsole } = require('jsdom');
    let requests = 0;
    const server = http.createServer((req, res) => { requests++; res.end('body {}'); });
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    try {
      const url = 'http://127.0.0.1:' + server.address().port;
      const virtualConsole = new VirtualConsole();
      const blocked = once(virtualConsole, 'jsdomError');
      env = createSecureDOM('<link rel="stylesheet" href="' + url + '/style.css">', { virtualConsole });
      const [error] = await blocked;
      error.message.should.match(/Could not load/);
      requests.should.equal(0);
    } finally {
      server.closeAllConnections();
      await new Promise(resolve => server.close(resolve));
    }
  });

});
