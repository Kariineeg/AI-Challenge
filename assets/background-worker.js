// ONNX запускается отдельно от интерфейса. Фотографии за пределы устройства не уходят.
let sessionPromise;
async function session() {
  if(!sessionPromise) sessionPromise=(async()=>{
    importScripts('vendor/ort.min.js');
    ort.env.wasm.numThreads=1;
    ort.env.wasm.simd=true;
    ort.env.wasm.wasmPaths=new URL('vendor/',self.location.href).href;
    const response=await fetch(new URL('models/u2netp.onnx',self.location.href));
    if(!response.ok)throw new Error('model');
    return ort.InferenceSession.create(await response.arrayBuffer(),{executionProviders:['wasm'],graphOptimizationLevel:'all'});
  })().catch(error=>{sessionPromise=null;throw error;});
  return sessionPromise;
}
self.onmessage=async({data})=>{
  const {id,input}=data;
  try {
    self.postMessage({id,stage:'loading'});
    const model=await session();
    self.postMessage({id,stage:'processing'});
    const tensor=new ort.Tensor('float32',input,[1,3,320,320]);
    const results=await model.run({[model.inputNames[0]]:tensor});
    const mask=new Float32Array(results[model.outputNames[0]].data);
    self.postMessage({id,mask},[mask.buffer]);
    tensor.dispose?.();
    Object.values(results).forEach(result=>result.dispose?.());
  } catch { self.postMessage({id,error:'Не удалось обработать фото. Попробуй ещё раз или выбери другое.'}); }
};
