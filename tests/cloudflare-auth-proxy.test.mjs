import test from 'node:test';
import assert from 'node:assert/strict';
import {onRequest} from '../functions/__/auth/[[path]].js';

test('Firebase auth proxy forwards handler path and query to the fixed project domain',async t=>{
  let forwarded;
  t.mock.method(globalThis,'fetch',async request=>{
    forwarded=request;
    return new Response('proxied',{status:200});
  });
  const response=await onRequest({request:new Request('https://unigpa.pages.dev/__/auth/handler?apiKey=test&eventId=123')});
  assert.equal(forwarded.url,'https://ude-63c04.firebaseapp.com/__/auth/handler?apiKey=test&eventId=123');
  assert.equal(response.status,200);
  assert.equal(await response.text(),'proxied');
});

test('Firebase auth proxy preserves method, query, and request body',async t=>{
  let forwarded;
  t.mock.method(globalThis,'fetch',async request=>{
    forwarded=request;
    return new Response(null,{status:204});
  });
  await onRequest({request:new Request('https://unigpa.pages.dev/__/auth/handler?mode=popup',{
    method:'POST',
    headers:{'content-type':'application/x-www-form-urlencoded'},
    body:'credential=example'
  })});
  assert.equal(forwarded.url,'https://ude-63c04.firebaseapp.com/__/auth/handler?mode=popup');
  assert.equal(forwarded.method,'POST');
  assert.equal(forwarded.headers.get('content-type'),'application/x-www-form-urlencoded');
  assert.equal(await forwarded.text(),'credential=example');
});
