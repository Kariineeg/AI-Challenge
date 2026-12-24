// Подготовка фото, применение маски U²-Net и PNG с прозрачным фоном.
// Код и модель загружаются с самого миниаппа; фото не отправляется на сервер.
(()=>{
  let worker=null,requestId=0,pending=null;
  function stop() {
    worker?.terminate();worker=null;
    if(pending){pending.cleanup();pending.reject(new DOMException('Отменено','AbortError'));pending=null;}
  }
  function infer(input,onProgress,signal) {
    if(pending)stop();
    return new Promise((resolve,reject)=>{
      if(signal?.aborted){reject(new DOMException('Отменено','AbortError'));return;}
      if(!worker){
        worker=new Worker(new URL('background-worker.js',new URL('assets/',document.baseURI)));
        worker.onmessage=({data})=>{
          if(!pending||data.id!==pending.id)return;
          if(data.stage){pending.progress(data.stage);return;}
          const task=pending;pending=null;task.cleanup();
          if(data.error)task.reject(new Error(data.error));else task.resolve(data.mask);
        };
        worker.onerror=()=>{const task=pending;pending=null;worker?.terminate();worker=null;if(task){task.cleanup();task.reject(new Error('Обработка недоступна в этом браузере.'));}};
      }
      const id=++requestId,timer=setTimeout(()=>stop(),90000),abort=()=>stop();
      pending={id,resolve,reject,progress:onProgress,cleanup:()=>{clearTimeout(timer);signal?.removeEventListener('abort',abort);}};
      signal?.addEventListener('abort',abort,{once:true});
      worker.postMessage({id,input},[input.buffer]);
    });
  }
  function canvas(width,height){const node=document.createElement('canvas');node.width=width;node.height=height;return node;}
  function readImage(blob){return new Promise((resolve,reject)=>{
    const url=URL.createObjectURL(blob),image=new Image();
    image.onload=()=>{URL.revokeObjectURL(url);resolve(image);};
    image.onerror=()=>{URL.revokeObjectURL(url);reject(new Error('Не удалось прочитать фото. Попробуй JPEG, PNG или WebP.'));};image.src=url;
  });}
  function crop(source,pixels){
    const {width,height}=source;let left=width,top=height,right=-1,bottom=-1;
    for(let y=0;y<height;y++)for(let x=0;x<width;x++)if(pixels[(y*width+x)*4+3]>12){left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);}
    if(right<left)throw new Error('Не получилось выделить вещь. Попробуй другое фото.');
    const padding=Math.max(4,Math.round(Math.max(right-left,bottom-top)*0.025));
    left=Math.max(0,left-padding);top=Math.max(0,top-padding);right=Math.min(width-1,right+padding);bottom=Math.min(height-1,bottom+padding);
    const result=canvas(right-left+1,bottom-top+1);result.getContext('2d').drawImage(source,left,top,result.width,result.height,0,0,result.width,result.height);
    return result.toDataURL('image/png');
  }
  async function remove(blob,{onProgress=()=>{},signal}={}) {
    const image=await readImage(blob);if(signal?.aborted)throw new DOMException('Отменено','AbortError');
    const scale=Math.min(1,1200/Math.max(image.naturalWidth,image.naturalHeight));
    const source=canvas(Math.max(1,Math.round(image.naturalWidth*scale)),Math.max(1,Math.round(image.naturalHeight*scale))),context=source.getContext('2d',{willReadFrequently:true});
    context.drawImage(image,0,0,source.width,source.height);
    const original=context.getImageData(0,0,source.width,source.height);let transparent=0;
    for(let i=3;i<original.data.length;i+=4)if(original.data[i]<16)transparent++;
    if(transparent>source.width*source.height*0.01)return crop(source,original.data);
    const sample=canvas(320,320),sampleContext=sample.getContext('2d',{willReadFrequently:true});sampleContext.drawImage(source,0,0,320,320);
    const rgba=sampleContext.getImageData(0,0,320,320).data,input=new Float32Array(3*320*320);let maximum=1;
    for(let i=0;i<rgba.length;i+=4)maximum=Math.max(maximum,rgba[i],rgba[i+1],rgba[i+2]);
    const mean=[0.485,0.456,0.406],std=[0.229,0.224,0.225];
    for(let c=0;c<3;c++)for(let i=0;i<320*320;i++)input[c*320*320+i]=(rgba[i*4+c]/maximum-mean[c])/std[c];
    const mask=await infer(input,onProgress,signal);if(signal?.aborted)throw new DOMException('Отменено','AbortError');
    let min=Infinity,max=-Infinity;for(const value of mask){min=Math.min(min,value);max=Math.max(max,value);}
    if(!Number.isFinite(min)||max-min<0.00001)throw new Error('Не получилось выделить вещь. Попробуй другое фото.');
    const maskCanvas=canvas(320,320),maskContext=maskCanvas.getContext('2d'),maskPixels=maskContext.createImageData(320,320);
    for(let i=0;i<mask.length;i++){const value=Math.round(Math.max(0,Math.min(1,((mask[i]-min)/(max-min)-0.06)/0.88))*255);maskPixels.data[i*4]=maskPixels.data[i*4+1]=maskPixels.data[i*4+2]=value;maskPixels.data[i*4+3]=255;}
    maskContext.putImageData(maskPixels,0,0);
    const scaled=canvas(source.width,source.height),scaledContext=scaled.getContext('2d',{willReadFrequently:true});scaledContext.imageSmoothingEnabled=true;scaledContext.drawImage(maskCanvas,0,0,source.width,source.height);
    const alpha=scaledContext.getImageData(0,0,source.width,source.height).data;
    for(let i=0;i<original.data.length;i+=4)original.data[i+3]=Math.round(original.data[i+3]*alpha[i]/255);
    context.putImageData(original,0,0);return crop(source,original.data);
  }
  window.NosiBackgroundRemoval={remove,cancel:stop};
})();
