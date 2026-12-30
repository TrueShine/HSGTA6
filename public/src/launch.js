// A failed static import stops the whole graph before main.js can report it.
// Keep this listener independent of that graph. A reload clears the failed
// module map and preserves the full car, view and location query string.
document.getElementById('gameClient').addEventListener('error',()=>{
  const message=document.getElementById('message')
  const navigation=/** @type {PerformanceNavigationTiming} */(performance.getEntriesByType('navigation')[0])
  if(navigation?.type==='navigate'&&navigator.onLine){
    message.textContent='게임 파일을 다시 불러오는 중입니다'
    setTimeout(()=>location.reload(),1600)
    return
  }
  document.getElementById('loading').classList.add('failed')
  message.textContent='게임 파일을 불러오지 못했습니다. 연결을 확인하고 다시 열어 주세요.'
},{once:true})
