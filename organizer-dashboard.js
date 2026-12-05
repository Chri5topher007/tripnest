// TripNest Organizer Dashboard. Uses the existing browser-safe Supabase publishable key.
const OD_SUPABASE_URL = "https://cedjtawsmihozjkllurj.supabase.co";
const OD_SUPABASE_KEY = "sb_publishable_Z_pfAXiKEsiysMcSFrWLSA_7P9oT-Xj";
const odSupabase = window.supabase.createClient(OD_SUPABASE_URL, OD_SUPABASE_KEY);
const $ = id => document.getElementById(id);
let odUser = null, odOrganizer = null, odMap = null, odMarker = null, odLat = null, odLng = null;
let odEvents = [];

function odMessage(message, error=false){const notice=$("odNotice");notice.hidden=false;notice.textContent=message;notice.classList.toggle("error",error);const feedback=$("odFormFeedback");if(feedback){feedback.textContent=message;feedback.classList.toggle("error",error);}}
function odShowPanel(which){
  $("odListPanel").hidden=which!=="list";$("odFormPanel").hidden=which!=="form";
  $("odListTab").classList.toggle("active",which==="list");$("odFormTab").classList.toggle("active",which==="form");
}
function odSetPin(lat,lng){
  odLat=Number(lat);odLng=Number(lng);
  $("odLatText").textContent=odLat.toFixed(6);$("odLngText").textContent=odLng.toFixed(6);
  if(odMap){if(odMarker)odMarker.setLatLng([odLat,odLng]);else odMarker=L.marker([odLat,odLng]).addTo(odMap);odMap.setView([odLat,odLng],14);}
}
function odInitMap(){
  if(odMap||!window.L)return;
  odMap=L.map("odMap").setView([10.5276,76.2144],8);
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:19,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'}).addTo(odMap);
  odMap.on("click",e=>odSetPin(e.latlng.lat,e.latlng.lng));
  setTimeout(()=>odMap.invalidateSize(),150);
}
async function odSearchPlace(){
  const q=$("odPlaceSearch").value.trim();if(!q){odMessage("Enter a place name to search.",true);return;}
  $("odPlaceSearchButton").disabled=true;$("odPlaceSearchButton").textContent="Searching…";
  try{
    const url="https://nominatim.openstreetmap.org/search?format=json&limit=1&q="+encodeURIComponent(q);
    const response=await fetch(url,{headers:{"Accept-Language":"en"}});
    if(!response.ok)throw new Error("Place search is temporarily unavailable.");
    const results=await response.json();if(!results.length)throw new Error("No matching place found. Try a nearby town or landmark.");
    odSetPin(results[0].lat,results[0].lon);
    if(!$("odLocation").value.trim())$("odLocation").value=results[0].name||q;
    odMessage("Place found. You can click the map to fine-tune the pin.");
  }catch(e){odMessage(e.message||"Could not search this place.",true);}
  finally{$("odPlaceSearchButton").disabled=false;$("odPlaceSearchButton").textContent="Search place";}
}
function odResetForm(){
  $("odEventForm").reset();$("odEventId").value="";$("odPrice").value="0";
  odLat=null;odLng=null;$("odCollectAge").checked=true;$("odLatText").textContent="Not selected";$("odLngText").textContent="Not selected";
  if(odMarker&&odMap){odMap.removeLayer(odMarker);odMarker=null;}
  $("odFormTitle").textContent="Create a new trip or event";
}
function odLines(value){return [...new Set(value.split("\n").map(x=>x.trim()).filter(Boolean))];}
function odReadForm(){
  const title=$("odTitle").value.trim(),location=$("odLocation").value.trim();
  if(!title||!location||!$("odStart").value)throw new Error("Please enter the title, location and start date.");
  if(Number($("odPrice").value)<0)throw new Error("Ticket price cannot be negative.");
  if($("odEnd").value&&$("odEnd").value<$("odStart").value)throw new Error("End date cannot be earlier than start date.");
  const data={kind:$("odKind").value,title,description:$("odDescription").value.trim(),category:$("odCategory").value.trim()||null,location,start_date:$("odStart").value,end_date:$("odEnd").value||null,ticket_price:Number($("odPrice").value),capacity:$("odCapacity").value?Number($("odCapacity").value):null,poster_url:$("odPoster").value.trim()||null,pickup_points:odLines($("odPickupPoints").value),transport_options:odLines($("odTransportOptions").value),collect_attendee_age:$("odCollectAge").checked,latitude:odLat,longitude:odLng};
  return data;
}
async function odSave(status){
  const draftButton=$("odSaveDraft"),publishButton=$("odPublish");
  const activeButton=status==="draft"?draftButton:publishButton;
  const originalLabel=activeButton.textContent;
  activeButton.disabled=true;activeButton.textContent="Saving…";
  odMessage("Saving your event. Please wait…");
  try{
    const payload=odReadForm();payload.status=status;
    const id=$("odEventId").value;
    let result;
    if(id)result=await odSupabase.from("events").update(payload).eq("id",id).eq("organizer_id",odOrganizer.id);
    else result=await odSupabase.from("events").insert({...payload,organizer_id:odOrganizer.id});
    if(result.error)throw result.error;
    odMessage(status==="published"?"Your event has been published.":"Your event has been saved as a draft.");
    odResetForm();await odLoadEvents();odShowPanel("list");
  }catch(e){odMessage(e.message||"Could not save this event. Please try again.",true);}
  finally{activeButton.disabled=false;activeButton.textContent=originalLabel;}
}
async function odLoadEvents(){
  $("odEvents").innerHTML='<div class="od-empty">Loading your events…</div>';
  const {data,error}=await odSupabase.from("events").select("*").eq("organizer_id",odOrganizer.id).order("created_at",{ascending:false});
  if(error){$("odEvents").innerHTML="";odMessage(error.message,true);return;}
  odEvents=data||[];
  if(!odEvents.length){$("odEvents").innerHTML='<div class="od-empty">You have not created any trips or events yet. Select “Create trip / event” to begin.</div>';}
  else $("odEvents").innerHTML=odEvents.map(ev=>{
    const safeTitle=odEscape(ev.title||"Untitled event"),safeLocation=odEscape(ev.location||"Location not set");
    const date=ev.start_date?new Date(ev.start_date+"T00:00:00").toLocaleDateString():"Date not set";
    return '<article class="od-event"><div><h3>'+safeTitle+'</h3><p>'+safeLocation+' · '+date+'</p><span class="od-status">'+odEscape(ev.status||"draft")+'</span></div><div class="od-event-actions"><button class="button secondary" data-edit="'+ev.id+'">Edit</button>'+(ev.status==="published"?'':'<button class="button primary" data-publish="'+ev.id+'">Publish</button>')+'<button class="button secondary" data-delete="'+ev.id+'">Delete</button></div></article>';
  }).join("");
  await odLoadBookings();
}
async function odLoadBookings(){
  const root=$("odBookings");if(!root)return;
  root.innerHTML='<div class="od-empty">Loading bookings…</div>';
  const {data,error}=await odSupabase.from("bookings").select("id,event_id,user_id,booking_reference,attendee_count,total_amount,booking_status,created_at,event:events!inner(id,title,organizer_id),tickets(id,attendee_name,attendee_age,pickup_point,transport_mode,qr_token,checked_in_at)").eq("event.organizer_id",odOrganizer.id).order("created_at",{ascending:false});
  if(error){root.innerHTML='<div class="od-empty">Could not load bookings: '+odEscape(error.message)+'</div>';return;}
  if(!data||!data.length){root.innerHTML='<div class="od-empty">No bookings received yet.</div>';return;}
  root.innerHTML=data.map(b=>{
    const tickets=(b.tickets||[]).map(t=>'<div class="od-booking-attendee"><strong>'+odEscape(t.attendee_name||"Attendee")+'</strong>'+(t.attendee_age!=null?'<span>Age: '+odEscape(t.attendee_age)+'</span>':'')+(t.pickup_point?'<span>Pickup: '+odEscape(t.pickup_point)+'</span>':'')+(t.transport_mode?'<span>Travel: '+odEscape(t.transport_mode)+'</span>':'')+'<span>Ticket: '+odEscape(t.qr_token||"")+'</span><span>'+(t.checked_in_at?'Checked in':'Not checked in')+'</span></div>').join("");
    return '<article class="od-booking-card"><div class="od-booking-title"><h3>'+odEscape(b.event?.title||"Trip / Event")+'</h3><span class="od-status">'+odEscape(b.booking_status||"")+'</span></div><p>Booking reference: <strong>'+odEscape(b.booking_reference||"")+'</strong> · Attendees: '+odEscape(b.attendee_count??0)+'</p><p>Booking account ID: '+odEscape(b.user_id||"")+'</p><div class="od-booking-attendees">'+(tickets||'<p>No ticket details available.</p>')+'</div></article>';
  }).join("");
}
function odEscape(value){return String(value).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function odEdit(id){
  const ev=odEvents.find(x=>x.id===id);if(!ev)return;
  $("odEventId").value=ev.id;$("odTitle").value=ev.title||"";
  $("odDescription").value=ev.description||"";$("odCategory").value=ev.category||"";$("odLocation").value=ev.location||"";
  $("odStart").value=ev.start_date||"";$("odEnd").value=ev.end_date||"";$("odPrice").value=ev.ticket_price??0;
  $("odCapacity").value=ev.capacity??"";$("odPoster").value=ev.poster_url||"";$("odKind").value=ev.kind||"event";$("odPickupPoints").value=Array.isArray(ev.pickup_points)?ev.pickup_points.join("\n"):"";$("odTransportOptions").value=Array.isArray(ev.transport_options)?ev.transport_options.join("\n"):"";$("odCollectAge").checked=ev.collect_attendee_age!==false;
  $("odFormTitle").textContent="Edit trip / event";
  odShowPanel("form");odInitMap();
  if(ev.latitude!=null&&ev.longitude!=null)odSetPin(ev.latitude,ev.longitude);
}
async function odPublishExisting(id){
  if(!confirm("Publish this event so visitors can see it?"))return;
  const {error}=await odSupabase.from("events").update({status:"published"}).eq("id",id).eq("organizer_id",odOrganizer.id);
  if(error)odMessage(error.message,true);else{odMessage("Event published.");await odLoadEvents();}
}
async function odDelete(id){
  if(!confirm("Delete this event? This cannot be undone."))return;
  const {error}=await odSupabase.from("events").delete().eq("id",id).eq("organizer_id",odOrganizer.id);
  if(error)odMessage(error.message,true);else{odMessage("Event deleted.");await odLoadEvents();}
}

let odQrScanner = null, odScannerRunning = false, odLastScanned = "";
async function odStopScanner(){
  if(odQrScanner && odScannerRunning){
    try{await odQrScanner.stop();}catch(e){console.warn("QR scanner stop:",e);}
    odScannerRunning=false;
  }
  $("odQrReader").hidden=true;
  $("odScannerStop").hidden=true;
  $("odScannerStart").disabled=false;
  $("odScannerStart").textContent="Start camera";
}
async function odHandleQrScan(decodedText){
  if(!decodedText || decodedText===odLastScanned)return;
  odLastScanned=decodedText;
  await odStopScanner();
  $("odScannerStatus").textContent="QR detected. Checking ticket…";
  $("odScanResult").hidden=false;
  $("odScanResult").textContent="Verifying ticket securely…";
  const token=String(decodedText).trim();
  if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(token)){
    $("odScanResult").textContent="Invalid TripNest ticket QR code.";
    $("odScannerStatus").textContent="Ticket not accepted.";
    odLastScanned="";
    return;
  }
  const {data,error}=await odSupabase.rpc("check_in_ticket",{p_qr_token:token});
  if(error){
    $("odScanResult").textContent=error.message||"Could not verify this ticket.";
    $("odScannerStatus").textContent="Ticket not accepted.";
    odLastScanned="";
    return;
  }
  if(data.status==="checked_in"){
    $("odScanResult").innerHTML='<strong class="od-scan-success">Check-in successful</strong><p>Attendee: '+odEscape(data.attendee_name)+'</p><p>Event: '+odEscape(data.event_title)+'</p>';
    $("odScannerStatus").textContent="Ticket accepted. This ticket is now checked in.";
  }else if(data.status==="already_checked_in"){
    $("odScanResult").innerHTML='<strong class="od-scan-warning">Already checked in</strong><p>Attendee: '+odEscape(data.attendee_name)+'</p><p>Event: '+odEscape(data.event_title)+'</p>';
    $("odScannerStatus").textContent="This ticket was used earlier.";
  }else{
    $("odScanResult").textContent="Ticket could not be accepted.";
    $("odScannerStatus").textContent="Ticket not accepted.";
  }
  odLastScanned="";
}
async function odStartScanner(){
  if(!window.Html5Qrcode){$("odScannerStatus").textContent="Scanner library did not load. Refresh the page and try again.";return;}
  $("odScannerStart").disabled=true;
  $("odScannerStatus").textContent="Requesting camera permission…";
  $("odScanResult").hidden=true;
  $("odQrReader").hidden=false;
  try{
    if(!odQrScanner)odQrScanner=new Html5Qrcode("odQrReader");
    await odQrScanner.start(
      {facingMode:"environment"},
      {fps:10,qrbox:{width:230,height:230},aspectRatio:1.0},
      odHandleQrScan,
      ()=>{}
    );
    odScannerRunning=true;
    $("odScannerStop").hidden=false;
    $("odScannerStatus").textContent="Camera is active. Point it at a guest's ticket QR code.";
  }catch(e){
    $("odQrReader").hidden=true;
    $("odScannerStart").disabled=false;
    $("odScannerStatus").textContent="Could not start camera. Allow camera access in your browser and try again. "+(e.message||"");
  }
}

async function odStart(){
  const {data:{session},error}=await odSupabase.auth.getSession();
  if(error)throw error;
  if(!session){odMessage("Please sign in with your Organizer account on the TripNest website, then open this dashboard again.",true);return;}
  odUser=session.user;
  const {data:organizer,error:orgError}=await odSupabase.from("organizers").select("*").eq("user_id",odUser.id).maybeSingle();
  if(orgError)throw orgError;
  if(!organizer){odMessage("This login does not have an Organizer profile. Please sign out and use your separate Organizer account.",true);return;}
  odOrganizer=organizer;$("odWelcome").textContent="Welcome, "+(organizer.organization_name||"Organizer")+". Manage your trips and events here.";
  $("odNotice").hidden=true;$("odApp").hidden=false;await odLoadEvents();
}
$("odNewButton").addEventListener("click",()=>{odResetForm();odShowPanel("form");odInitMap();setTimeout(()=>odMap&&odMap.invalidateSize(),100);});
$("odListTab").addEventListener("click",()=>odShowPanel("list"));
$("odFormTab").addEventListener("click",()=>{odShowPanel("form");odInitMap();setTimeout(()=>odMap&&odMap.invalidateSize(),100);});
$("odRefresh").addEventListener("click",odLoadEvents);
if($("odBookingsRefresh"))$("odBookingsRefresh").addEventListener("click",odLoadBookings);
$("odScannerStart").addEventListener("click",odStartScanner);
$("odScannerStop").addEventListener("click",odStopScanner);
$("odPlaceSearchButton").addEventListener("click",odSearchPlace);
$("odPlaceSearch").addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();odSearchPlace();}});
$("odSaveDraft").addEventListener("click",()=>odSave("draft"));
$("odEventForm").addEventListener("submit",e=>{e.preventDefault();odSave("published");});
$("odCancelEdit").addEventListener("click",()=>{odResetForm();odShowPanel("list");});
$("odEvents").addEventListener("click",e=>{
  const edit=e.target.closest("[data-edit]"),pub=e.target.closest("[data-publish]"),del=e.target.closest("[data-delete]");
  if(edit)odEdit(edit.dataset.edit);if(pub)odPublishExisting(pub.dataset.publish);if(del)odDelete(del.dataset.delete);
});
odStart().catch(e=>odMessage(e.message||"Could not load Organizer Dashboard.",true));
