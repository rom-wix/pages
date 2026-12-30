importScripts('engine.js');
onmessage = e => {
  const { id, fn, q } = e.data;
  try { postMessage({ id, out: Engine[fn](q) }); } catch (err) { postMessage({ id, err: String(err) }); }
};
