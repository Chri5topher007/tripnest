(function(){
  const db=window.tripNestSupabase;
  const root=document.getElementById("tripnestNotifications");
  if(!root)return;
  const isOrganizerDashboard=location.pathname.endsWith("/organizer.html")||location.pathname==="/organizer.html";
  const ORGANIZER_NOTIFICATION_TTL_MS=5*60*1000;
  let expiryTimer=null;
  const isMalayalam=()=>document.documentElement.lang==="ml";
  const words=()=>isMalayalam()?{title:"അറിയിപ്പുകൾ",refresh:"പുതുക്കുക",loading:"അറിയിപ്പുകൾ ലോഡ് ചെയ്യുന്നു…",empty:"പുതിയ അറിയിപ്പുകളൊന്നുമില്ല.",read:"വായിക്കുക",unread:"പുതിയത്",open:"വായിക്കുക",error:"അറിയിപ്പുകൾ ലോഡ് ചെയ്യാനായില്ല: ",signIn:"അറിയിപ്പുകൾ കാണാൻ സൈൻ ഇൻ ചെയ്യുക."}:{title:"Notifications",refresh:"Refresh",loading:"Loading notifications…",empty:"No notifications yet.",read:"Read",unread:"New",open:"Read",error:"Could not load notifications: ",signIn:"Sign in to view your notifications."};
  root.innerHTML='<div class="tn-notification-heading"><div><h2 id="tnNotificationTitle">Notifications</h2><span id="tnNotificationCount" class="tn-notification-count"></span></div><button id="tnNotificationRefresh" class="button secondary" type="button">Refresh</button></div><p id="tnNotificationStatus" class="tn-notification-status" role="status" aria-live="polite">Loading notifications…</p><div id="tnNotificationList" class="tn-notification-list"></div>';
  const status=root.querySelector("#tnNotificationStatus"),list=root.querySelector("#tnNotificationList"),count=root.querySelector("#tnNotificationCount");
  function renderLabels(){const w=words();root.querySelector("#tnNotificationTitle").textContent=w.title;root.querySelector("#tnNotificationRefresh").textContent=w.refresh;}
  function safe(value){return String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
  function date(value){if(!value)return "";const d=new Date(value);return Number.isNaN(d.getTime())?"":d.toLocaleString(isMalayalam()?"ml-IN":"en-IN",{dateStyle:"medium",timeStyle:"short"});}
  function updateCount(value){count.textContent=value?(isMalayalam()?value+" പുതിയവ":" "+value+" unread"):"";}
  function showEmpty(){if(!list.children.length){status.hidden=false;status.textContent=words().empty;}}
  async function markOrganizerNotificationRead(notification,item){
    if(item.dataset.marking==="true")return;
    item.dataset.marking="true";
    const {error}=await db.from("notifications").update({read_at:new Date().toISOString()}).eq("id",notification.id).eq("recipient_user_id",notification.recipient_user_id);
    if(error){item.dataset.marking="false";status.hidden=false;status.textContent=words().error+error.message;return;}
    item.remove();
    const remaining=list.querySelectorAll(".tn-notification-item").length;
    updateCount(remaining);
    showEmpty();
  }
  async function load(){
    const w=words();renderLabels();status.hidden=false;status.textContent=w.loading;list.replaceChildren();count.textContent="";
    if(expiryTimer){clearTimeout(expiryTimer);expiryTimer=null;}
    try{
      const {data:{user},error:authError}=await db.auth.getUser();if(authError)throw authError;
      if(!user){status.textContent=w.signIn;return;}
      const {data,error}=await db.from("notifications").select("id,recipient_user_id,title,message,notification_type,read_at,created_at").eq("recipient_user_id",user.id).order("created_at",{ascending:false}).limit(30);
      if(error)throw error;
      let rows=data||[];
      if(isOrganizerDashboard){
        const now=Date.now();
        rows=rows.filter(n=>!n.read_at&&n.created_at&&now-new Date(n.created_at).getTime()<ORGANIZER_NOTIFICATION_TTL_MS&&now>=new Date(n.created_at).getTime());
      }
      updateCount(isOrganizerDashboard?rows.length:rows.filter(n=>!n.read_at).length);
      if(!rows.length){status.textContent=w.empty;return;}
      status.hidden=true;
      let nextExpiry=Infinity;
      rows.forEach(n=>{
        const item=document.createElement("article");item.className="tn-notification-item"+(n.read_at?" is-read":" is-unread");
        const body=document.createElement("div");body.className="tn-notification-copy";
        const title=document.createElement("strong");title.textContent=n.title||"TripNest update";
        const message=document.createElement("p");message.textContent=n.message||"";
        const time=document.createElement("small");time.textContent=date(n.created_at);
        body.append(title,message,time);item.appendChild(body);
        if(isOrganizerDashboard){
          item.tabIndex=0;item.setAttribute("role","button");item.setAttribute("aria-label",(n.title||"Notification")+". "+(n.message||"")+" — "+(isMalayalam()?"കണ്ടതായി അടയാളപ്പെടുത്തുക":"Mark as viewed"));
          const activate=()=>markOrganizerNotificationRead(n,item);
          item.addEventListener("click",activate);
          item.addEventListener("keydown",event=>{if(event.key==="Enter"||event.key===" "){event.preventDefault();activate();}});
          const readAction=document.createElement("button");readAction.type="button";readAction.className="tn-notification-read";readAction.textContent=w.open;readAction.setAttribute("aria-label",w.open);
          readAction.addEventListener("click",event=>{event.stopPropagation();activate();});
          item.appendChild(readAction);
          const expiry=new Date(n.created_at).getTime()+ORGANIZER_NOTIFICATION_TTL_MS;
          if(expiry<nextExpiry)nextExpiry=expiry;
        }else if(!n.read_at){
          const button=document.createElement("button");button.type="button";button.className="tn-notification-read";button.textContent=w.read;button.addEventListener("click",async()=>{
            button.disabled=true;
            const {error:updateError}=await db.from("notifications").update({read_at:new Date().toISOString()}).eq("id",n.id).eq("recipient_user_id",user.id);
            if(updateError){button.disabled=false;status.hidden=false;status.textContent=words().error+updateError.message;return;}
            await load();
          });item.appendChild(button);
        }
        list.appendChild(item);
      });
      if(isOrganizerDashboard&&Number.isFinite(nextExpiry)){
        expiryTimer=setTimeout(load,Math.max(50,nextExpiry-Date.now()+100));
      }
    }catch(error){status.hidden=false;status.textContent=words().error+(error.message||"Unknown error");}
  }
  root.querySelector("#tnNotificationRefresh").addEventListener("click",load);
  document.getElementById("bookingsLangToggle")?.addEventListener("click",()=>setTimeout(load,0));
  if(isOrganizerDashboard)document.addEventListener("visibilitychange",()=>{if(!document.hidden)load();});
  load();
})();