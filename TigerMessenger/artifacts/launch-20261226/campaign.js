await p.waitForFunction(()=>document.querySelector('#intro').classList.contains('hidden'),null,{timeout:8000});
for(let i=0;i<6;i++){
 const result=await p.evaluate(()=>{
 const t=window.__tm,c=t.rescueCampaign, s=c.snapshot(),target=c.getTargetPosition();
 if(!target)return s;
 t.player.position.copy(target);t.player.velocity.set(0,0,0);c.update(.1);
 document.querySelector('.rescue-action').click();
 return [s.target,c.snapshot().chapter,JSON.parse(localStorage.getItem('tm.rescue.campaign.v1'))?.chapter];
 });
 console.log('campaign',JSON.stringify(result));if(result[1]!==i+1)break;
 await p.waitForTimeout(800);await p.screenshot({path:'stage-'+i+'.png'});
}
