const DETAIL_SUPABASE_URL="https://cedjtawsmihozjkllurj.supabase.co";
const DETAIL_SUPABASE_KEY="sb_publishable_Z_pfAXiKEsiysMcSFrWLSA_7P9oT-Xj";
const detailDb=window.supabase.createClient(DETAIL_SUPABASE_URL,DETAIL_SUPABASE_KEY);
let detailLang="en";
const detailText={en:{loading:"Loading experience details…",missing:"This experience could not be found or is no longer published.",error:"Could not load details: ",free:"Free",seats:"Not specified",organizer:"Organizer details are not available.",booking:"Online booking is coming soon. Please check back later."},ml:{loading:"യാത്ര / പരിപാടിയുടെ വിവരങ്ങൾ ലോഡ് ചെയ്യുന്നു…",missing:"ഈ യാത്ര / പരിപാടി കണ്ടെത്താനായില്ല അല്ലെങ്കിൽ പ്രസിദ്ധീകരണം പിൻവലിച്ചു.",error:"വിവരങ്ങൾ ലോഡ് ചെയ്യാനായില്ല: ",free:"സൗജന്യം",seats:"വിവരം നൽകിയിട്ടില്ല",organizer:"ഓർഗനൈസറുടെ വിവരങ്ങൾ ലഭ്യമല്ല.",booking:"ഓൺലൈൻ ബുക്കിംഗ് ഉടൻ ലഭ്യമാകും. പിന്നീട് വീണ്ടും പരിശോധിക്കുക."}};
const detailEl=id=>document.getElementById(id);
function detailDate(value){return value?new Date(value+"T00:00:00").toLocaleDateString(detailLang==="ml"?"ml-IN":"en-IN",{day:"numeric",month:"long",year:"numeric"}):(detailLang==="ml"?"നൽകിയിട്ടില്ല":"Not specified");}
function setDetailLanguage(lang){detailLang=lang;document.documentElement.lang=lang;document.querySelectorAll("[data-en][data-ml]").forEach(el=>el.textContent=lang==="ml"?el.dataset.ml:el.dataset.en);detailEl("detailLangToggle").textContent=lang==="ml"?"English":"മലയാളം";if(window.currentDetailEvent)renderDetail(window.currentDetailEvent,window.currentDetailOrganizer);}
function renderDetail(ev,org){
  window.currentDetailEvent=ev;window.currentDetailOrganizer=org;
  detailEl("detailCategory").textContent=ev.category|| (detailLang==="ml"?"അനുഭവം":"Experience");
  detailEl("detailTitle").textContent=ev.title||"TripNest Experience";
  detailEl("detailLocation").textContent="📍 "+(ev.location||"");
  detailEl("detailDescription").textContent=ev.description||(detailLang==="ml"?"കൂടുതൽ വിവരങ്ങൾ ലഭ്യമല്ല.":"No description provided.");
  detailEl("detailPrice").textContent=Number(ev.ticket_price||0)>0?"₹"+Number(ev.ticket_price).toLocaleString("en-IN"):detailText[detailLang].free;
  detailEl("detailStart").textContent=detailDate(ev.start_date);
  detailEl("detailEnd").textContent=detailDate(ev.end_date);
  detailEl("detailCapacity").textContent=ev.capacity==null?detailText[detailLang].seats:String(ev.capacity);
  detailEl("detailOrganizerName").textContent=org?.organization_name||"TripNest Organizer";
  detailEl("detailOrganizerDescription").textContent=org?.description||detailText[detailLang].organizer;
  const poster=detailEl("detailPoster"),fallback=detailEl("detailPosterFallback");
  if(ev.poster_url&&/^https?:\/\//i.test(ev.poster_url)){poster.src=ev.poster_url;poster.style.display="block";fallback.style.display="none";}else{poster.removeAttribute("src");poster.style.display="none";fallback.style.display="grid";}
  if(ev.latitude!=null&&ev.longitude!=null){detailEl("detailDirections").href="https://www.google.com/maps/dir/?api=1&destination="+encodeURIComponent(ev.latitude+","+ev.longitude);detailEl("detailDirections").hidden=false;}else{detailEl("detailDirections").hidden=true;}
}
async function loadEventDetail(){
  const id=new URLSearchParams(location.search).get("id");
  if(!id){detailEl("detailStatus").textContent=detailText.en.missing;return;}
  try{
    const {data:ev,error}=await detailDb.from("events").select("id,organizer_id,title,description,category,location,start_date,end_date,ticket_price,capacity,poster_url,status,latitude,longitude").eq("id",id).eq("status","published").maybeSingle();
    if(error)throw error;if(!ev){detailEl("detailStatus").textContent=detailText.en.missing;return;}
    let org=null;
    if(ev.organizer_id){const result=await detailDb.from("organizers").select("organization_name,description").eq("id",ev.organizer_id).maybeSingle();if(!result.error)org=result.data;}
    detailEl("detailStatus").hidden=true;detailEl("eventDetail").hidden=false;renderDetail(ev,org);
  }catch(error){detailEl("detailStatus").textContent=detailText.en.error+error.message;detailEl("detailStatus").classList.add("error");}
}
detailEl("detailLangToggle").addEventListener("click",()=>setDetailLanguage(detailLang==="en"?"ml":"en"));
detailEl("detailBookButton").addEventListener("click",()=>alert(detailText[detailLang].booking));
loadEventDetail();