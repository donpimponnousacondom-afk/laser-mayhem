// Treat lock as a browser-owned state. A rejected or silent request only
// affects that attempt. Any new canvas press can obtain another user gesture.
export function pointerLock(canvas,{touch,pause,hint,acquired}){
  let active=false,held=false,releasing=false,pending=null
  const locked=()=>document.pointerLockElement===canvas
  function clear(){
    clearTimeout(pending?.timer)
    pending=null
  }
  function ready(){
    if(active&&!touch&&!locked()&&!pending)hint()
  }
  function failed(attempt){
    if(pending!==attempt)return
    clear()
    ready()
  }
  function request(){
    if(!active||locked()||pending||document.hidden)return
    releasing=false
    if(!canvas.requestPointerLock)return ready()
    const attempt=pending={}
    // Old implementations return void. Some embedded browsers send
    // neither pointerlockchange nor pointerlockerror if access is blocked.
    attempt.timer=setTimeout(()=>failed(attempt),1100)
    try{
      const result=canvas.requestPointerLock()
      attempt.promise=!!result?.catch
      result?.catch(()=>failed(attempt))
    }catch{failed(attempt)}
  }
  function leave(){
    active=held=false
    clear()
    if(locked()&&!releasing){
      releasing=true
      document.exitPointerLock()
    }
  }
  document.addEventListener('pointerlockerror',()=>{
    // Promise errors carry the correct attempt even after pause / resume.
    if(pending&&!pending.promise)failed(pending)
  })
  document.addEventListener('pointerlockchange',()=>{
    if(locked()){
      if(!active)return leave() // Late grant behind a dialog.
      if(releasing)return
      clear()
      held=true
      acquired()
    }else{
      const lost=held,exiting=releasing
      held=releasing=false
      if(lost&&active)pause()
      else if(exiting&&active&&!touch)request() // Resume raced exitPointerLock.
    }
  })
  return {
    enter(){active=true;if(!touch)request()},
    get active(){return active},
    leave,request,locked,ready
  }
}
