// TROYATRUNE Organizer Dashboard. Uses the existing browser-safe Supabase publishable key.
const OD_SUPABASE_URL = "https://cedjtawsmihozjkllurj.supabase.co";
const OD_SUPABASE_KEY = "sb_publishable_Z_pfAXiKEsiysMcSFrWLSA_7P9oT-Xj";
const odSupabase = window.tripNestSupabase;
const $ = id => document.getElementById(id);
let odUser = null, odOrganizer = null, odMap = null, odMarker = null, odLat = null, odLng = null;
let odEvents = [], odCurrentMedia = [];
let odKnownLocations = [];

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
async function odLoadKnownLocations(){
  const {data,error}=await odSupabase.from("events").select("location").not("location","is",null);
  if(error){console.warn("Could not load saved TROYATRUNE locations:",error.message);return;}
  odKnownLocations=[...new Set((data||[]).map(row=>String(row.location||"").trim()).filter(Boolean))];
}
function odInitLocationAutocomplete(){
  const input=$("odLocation"),list=$("odLocationSuggestions");
  if(!input||input.dataset.autocompleteReady)return;
  input.dataset.autocompleteReady="true";
  input.addEventListener("input",()=>{
    const query=input.value.trim().toLocaleLowerCase();
    const matches=odKnownLocations.filter(value=>{
      if(!query)return true;
      const normalized=value.toLocaleLowerCase();
      const words=normalized.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
      return normalized.includes(query)||words.some(word=>word.startsWith(query));
    }).slice(0,12);
    list.innerHTML=matches.map(value=>'<option value="'+odEscape(value)+'"></option>').join("");
  });
}
async function odGeocodePlace(query){
  const url="https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q="+encodeURIComponent(query);
  const response=await fetch(url,{headers:{"Accept-Language":"en"}});
  if(!response.ok)throw new Error("Place search is temporarily unavailable.");
  const results=await response.json();
  if(!results.length)throw new Error("No matching place found. Try a nearby town, landmark or full address.");
  odSetPin(results[0].lat,results[0].lon);
  $("odLocation").value=results[0].display_name||results[0].name||query;
  return results[0];
}
async function odSearchPlace(){
  const q=$("odPlaceSearch").value.trim();if(!q){odMessage("Enter a place name or paste a Google Maps link.",true);return;}
  $("odPlaceSearchButton").disabled=true;$("odPlaceSearchButton").textContent="Searching…";
  try{await odGeocodePlace(q);odMessage("Place found. You can click the map to fine-tune the pin.");}
  catch(e){odMessage(e.message||"Could not search this place.",true);}
  finally{$("odPlaceSearchButton").disabled=false;$("odPlaceSearchButton").textContent="Search place";}
}
function odCoordinatesFromMapUrl(raw){
  try{
    const url=new URL(raw);
    const patterns=[
      /@(-?\d{1,2}\.\d+),\s*(-?\d{1,3}\.\d+)/,
      /!3d(-?\d{1,2}\.\d+)!4d(-?\d{1,3}\.\d+)/,
      /[?&](?:q|query|destination|ll)=(-?\d{1,2}\.\d+),\s*(-?\d{1,3}\.\d+)/
    ];
    for(const pattern of patterns){
      const match=raw.match(pattern);
      if(match){const lat=Number(match[1]),lng=Number(match[2]);if(Math.abs(lat)<=90&&Math.abs(lng)<=180)return {lat,lng};}
    }
    const q=url.searchParams.get("q")||url.searchParams.get("query")||url.searchParams.get("destination");
    if(q){const pair=q.match(/^\s*(-?\d{1,2}\.\d+)\s*,\s*(-?\d{1,3}\.\d+)\s*$/);if(pair)return {lat:Number(pair[1]),lng:Number(pair[2])};return {query:q.replace(/\+/g," ")};}
    const place=raw.match(/\/place\/([^/?]+)/);
    if(place)return {query:decodeURIComponent(place[1].replace(/\+/g," "))};
  }catch(e){}
  return null;
}
async function odUseMapUrl(){
  const raw=$("odMapUrl").value.trim();if(!raw){odMessage("Paste a Google Maps link first.",true);return;}
  $("odMapUrlButton").disabled=true;$("odMapUrlButton").textContent="Using link…";
  try{
    const found=odCoordinatesFromMapUrl(raw);
    if(found&&found.lat!=null){
      odSetPin(found.lat,found.lng);
      $("odPlaceSearch").value=found.lat+","+found.lng;
      odMessage("Map link location selected. Add or confirm the location name above.");
    }else if(found&&found.query){
      $("odPlaceSearch").value=found.query;
      await odGeocodePlace(found.query);
      odMessage("Map link place found. You can click the map to fine-tune the pin.");
    }else throw new Error("This link does not contain readable location details. Open Google Maps and copy the full place link, or use Search place.");
  }catch(e){odMessage(e.message||"Could not read this map link.",true);}
  finally{$("odMapUrlButton").disabled=false;$("odMapUrlButton").textContent="Use map link";}
}
function odResetForm(){
  $("odEventForm").reset();$("odEventId").value="";$("odPrice").value="0";odCurrentMedia=[];if($("odMediaPreview"))odRenderMediaPreview();odUpdateSelectedMediaInfo();
  odLat=null;odLng=null;$("odCollectAge").checked=true;$("odLatText").textContent="Not selected";$("odLngText").textContent="Not selected";
  if(odMarker&&odMap){odMap.removeLayer(odMarker);odMarker=null;}
  $("odFormTitle").textContent="Create a new trip or event";
}
function odLines(value){return [...new Set(value.split("\n").map(x=>x.trim()).filter(Boolean))];}
function odDateOnly(value){if(value==null||String(value).trim()==="")return "";const raw=String(value).trim();const m=raw.match(/^(\d{4})-(\d{2})-(\d{2})(?:$|T)/);if(m){const y=Number(m[1]),mo=Number(m[2]),day=Number(m[3]);const check=new Date(Date.UTC(y,mo-1,day));if(check.getUTCFullYear()!==y||check.getUTCMonth()!==mo-1||check.getUTCDate()!==day)return "";return m[1]+"-"+m[2]+"-"+m[3];}const d=new Date(raw);if(Number.isNaN(d.getTime()))return "";return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");}
function odValidateEventDates(startValue,endValue){const start=odDateOnly(startValue),end=odDateOnly(endValue);if(!start)throw new Error("Please choose a valid start date.");if(endValue&&!end)throw new Error("The end date is invalid. Please select it again.");if(end&&end<start)throw new Error("End date cannot be earlier than start date.");return {start,end};}
function odReadForm(){
  const title=$("odTitle").value.trim(),location=$("odLocation").value.trim();
  const rawStart=$("odStart").value,rawEnd=$("odEnd").value;
  const {start:startDate,end:endDate}=odValidateEventDates(rawStart,rawEnd);
  if(!title||!location)throw new Error("Please enter the title and location.");
  if(!Number.isFinite(Number($("odPrice").value))||Number($("odPrice").value)<0)throw new Error("Please enter a valid ticket price (zero or more).");
  if($("odCapacity").value&&(!Number.isInteger(Number($("odCapacity").value))||Number($("odCapacity").value)<1))throw new Error("Available seats must be a whole number greater than zero.");
  const data={kind:$("odKind").value,title,description:$("odDescription").value.trim(),category:$("odCategory").value.trim()||null,location,start_date:startDate,end_date:endDate||null,ticket_price:Number($("odPrice").value),capacity:$("odCapacity").value?Number($("odCapacity").value):null,booking_closed:$("odBookingClosed").checked,poster_url:$("odPoster").value.trim()||null,pickup_points:odLines($("odPickupPoints").value),transport_options:odLines($("odTransportOptions").value),collect_attendee_age:$("odCollectAge").checked,latitude:odLat,longitude:odLng};
  return data;
}
async function odSave(status){
  const draftButton=$("odSaveDraft"),publishButton=$("odPublish");
  const activeButton=status==="draft"?draftButton:publishButton,originalLabel=activeButton.textContent;
  activeButton.disabled=true;activeButton.textContent="Saving…";odMessage("Saving your event. Please wait…");
  try{
    const payload=odReadForm();payload.status=status;
    const id=$("odEventId").value;let eventId=id;
    if(id){
      const result=await odSupabase.from("events").update(payload).eq("id",id).eq("organizer_id",odOrganizer.id).select("id");
      if(result.error)throw result.error;
      if(!result.data||result.data.length===0)throw new Error("This event could not be updated. Please check that you are signed in with the Organizer account that created it, then try again.");
      if(result.data.length>1)throw new Error("More than one event matched this edit. Please contact support before publishing.");
      eventId=result.data[0].id;
    }else{
      const result=await odSupabase.from("events").insert({...payload,organizer_id:odOrganizer.id}).select("id").single();
      if(result.error)throw result.error;eventId=result.data.id;
    }
    const media=[...odCurrentMedia];
    const imageUrls=odLines($("odImageUrls").value).map(url=>({type:"image",url}));
    const videoUrls=odLines($("odVideoUrls").value).map(url=>({type:"video",url}));
    for(const item of [...imageUrls,...videoUrls]){
      if(!/^https?:\/\//i.test(item.url))throw new Error("Gallery media URLs must start with http:// or https://");
      if(!media.some(x=>x.url===item.url))media.push(item);
    }
    const selected=[...$("odImageFiles").files].map(file=>({file,type:"image"})).concat([...$("odVideoFiles").files].map(file=>({file,type:"video"})));
    for(let uploadIndex=0;uploadIndex<selected.length;uploadIndex++){
      const item=selected[uploadIndex];
      const file=item.file;
      odMessage("Uploading media "+(uploadIndex+1)+" of "+selected.length+": "+file.name+"…");
      if(file.size>50*1024*1024)throw new Error(file.name+" is larger than 50 MB. Please choose a smaller file.");
      const ext=(file.name.split(".").pop()|| (item.type==="image"?"jpg":"mp4")).toLowerCase().replace(/[^a-z0-9]/g,"")|| (item.type==="image"?"jpg":"mp4");
      const path=odOrganizer.id+"/"+eventId+"/"+Date.now()+"-"+crypto.randomUUID()+"."+ext;
      const {error:uploadError}=await odSupabase.storage.from("tripnest-media").upload(path,file,{contentType:file.type||undefined,upsert:false});
      if(uploadError)throw new Error("Media upload failed: "+uploadError.message+". Please check the TROYATRUNE media storage setup.");
      const {data:publicData}=odSupabase.storage.from("tripnest-media").getPublicUrl(path);
      media.push({type:item.type,url:publicData.publicUrl,name:file.name});
    }
    const {error:mediaError}=await odSupabase.from("events").update({media_urls:media}).eq("id",eventId).eq("organizer_id",odOrganizer.id);
    if(mediaError)throw new Error("Event saved, but gallery could not be saved: "+mediaError.message);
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
  await Promise.all(odEvents.map(async ev=>{const result=await odSupabase.rpc("get_event_availability",{p_event_id:ev.id});const a=Array.isArray(result.data)?result.data[0]:result.data;ev.availability=a||null;}));
  const today=new Date();today.setHours(0,0,0,0);
  const isPast=ev=>{const lastDay=odDateOnly(ev.end_date)||odDateOnly(ev.start_date);if(!lastDay)return false;const p=lastDay.split("-").map(Number);const end=new Date(p[0],p[1]-1,p[2]);return end<today;};
  const currentEvents=odEvents.filter(ev=>!isPast(ev));
  const pastEvents=odEvents.filter(isPast);
  if(!currentEvents.length){$("odEvents").innerHTML='<div class="od-empty">No upcoming or ongoing trips/events. Past events are available in Past Events below.</div>';}
  else $("odEvents").innerHTML=currentEvents.map(ev=>{
    const safeTitle=odEscape(ev.title||"Untitled event"),safeLocation=odEscape(ev.location||"Location not set");
    const date=odFormatDate(ev.start_date);
    return '<article class="od-event"><div><h3>'+safeTitle+'</h3><p>'+safeLocation+' · '+date+'</p><span class="od-status">'+odEscape(ev.status||"draft")+(ev.booking_closed?" · Bookings closed":(ev.availability?.is_full?" · Fully Booked":""))+(ev.capacity!=null?" · Capacity: "+odEscape(ev.capacity):"")+'</span></div><div class="od-event-actions"><button class="button secondary" data-edit="'+ev.id+'">Edit</button><button class="button secondary" data-toggle-booking="'+ev.id+'">'+(ev.booking_closed?"Reopen bookings":"Mark Fully Booked") +'</button>'+(ev.status==="published" ? '<button class="button secondary" data-toggle-visibility="'+ev.id+'">Hide</button>' : ev.status==="hidden" ? '<button class="button primary" data-toggle-visibility="'+ev.id+'">Show</button>' : '<button class="button primary" data-publish="'+ev.id+'">Publish</button>')+'<button class="button secondary" data-delete="'+ev.id+'">Delete</button></div></article>';
  }).join("");
  const pastRoot=$("odPastEvents");
  if(pastRoot)pastRoot.innerHTML=pastEvents.length?pastEvents.map(ev=>'<article class="od-past-card" data-past-event="'+ev.id+'"><div class="od-past-card-head"><div><span class="od-past-kicker">'+(ev.kind==="trip"?"COMPLETED TRIP":"COMPLETED EVENT")+'</span><h3>'+odEscape(ev.title||"Untitled event")+'</h3><p class="od-past-location">⌖ '+odEscape(ev.location||"Location not set")+'</p></div><span class="od-past-badge">Completed</span></div><div class="od-past-dates"><span>Event date</span><strong>'+odFormatDate(ev.start_date)+' – '+odFormatDate(ev.end_date||ev.start_date)+'</strong></div><div class="od-past-history" data-past-history="'+ev.id+'"><p class="od-empty">Loading booking history…</p></div></article>').join(""):'<div class="od-empty">No past trips or events yet.</div>';
  await odLoadBookings();
}
function odFormatDate(value){
  const day=odDateOnly(value);if(!day)return "Date not set";const parts=day.split("-").map(Number);const d=new Date(parts[0],parts[1]-1,parts[2]);return Number.isNaN(d.getTime())?"Date not set":d.toLocaleDateString("en-IN",{day:"numeric",month:"long",year:"numeric"});
}
function odFormatDateTime(value){
  if(!value)return "Not available";
  const d=new Date(value);
  return Number.isNaN(d.getTime())?"Not available":d.toLocaleString("en-IN",{day:"numeric",month:"short",year:"numeric",hour:"numeric",minute:"2-digit"});
}
async function odLoadBookings(){
  const root=$("odBookings");if(!root)return;
  root.innerHTML='<div class="od-empty">Loading bookings…</div>';
  const {data,error}=await odSupabase.from("bookings").select("id,event_id,booking_reference,attendee_count,booking_status,created_at,event:events!inner(id,title,location,start_date,end_date,organizer_id),tickets(id,attendee_name,attendee_age,attendee_mobile,attendee_alt_mobile,pickup_point,transport_mode,checked_in_at)").eq("event.organizer_id",odOrganizer.id).order("created_at",{ascending:false});
  if(error){root.innerHTML='<div class="od-empty">Could not load bookings: '+odEscape(error.message)+'</div>';return;}
  const bookingRows=data||[],selectedDate=$("odBookingDate")?.value||"",selectedName=($("odBookingName")?.value||"").trim().toLocaleLowerCase(),eventSelect=$("odBookingEvent");
  const today=new Date();today.setHours(0,0,0,0);
  const isPastEvent=ev=>{const lastDay=odDateOnly(ev.end_date)||odDateOnly(ev.start_date);if(!lastDay)return false;const p=lastDay.split("-").map(Number);return new Date(p[0],p[1]-1,p[2])<today;};
  const currentEvents=odEvents.filter(ev=>!isPastEvent(ev));
  const pastEvents=odEvents.filter(isPastEvent);
  const ownEventIds=new Set(currentEvents.map(ev=>ev.id));
  const ownBookings=bookingRows.filter(b=>ownEventIds.has(b.event_id));
  for(const ev of pastEvents){
    const historyRoot=document.querySelector('[data-past-history="'+ev.id+'"]');
    if(!historyRoot)continue;
    const rows=bookingRows.filter(b=>b.event_id===ev.id);
    const guestTotal=rows.reduce((sum,b)=>sum+(b.tickets?.length||Number(b.attendee_count)||0),0);
    const checkedTotal=rows.reduce((sum,b)=>sum+(b.tickets||[]).filter(t=>!!t.checked_in_at).length,0);
    const pendingTotal=Math.max(0,guestTotal-checkedTotal);
    if(!rows.length){historyRoot.innerHTML='<div class="od-past-stats"><div><strong>0</strong><span>Bookings</span></div><div><strong>0</strong><span>Attendees</span></div><div><strong>0</strong><span>Checked in</span></div></div><details class="od-past-booking-history"><summary>View booking history</summary><p class="od-empty">No bookings were made for this event.</p></details>';continue;}
    historyRoot.innerHTML='<div class="od-past-stats"><div><strong>'+rows.length+'</strong><span>Bookings</span></div><div><strong>'+guestTotal+'</strong><span>Attendees</span></div><div><strong>'+checkedTotal+'</strong><span>Checked in</span></div><div><strong>'+pendingTotal+'</strong><span>Not checked in</span></div></div><details class="od-past-booking-history"><summary>View booking &amp; check-in history</summary>'+rows.map(b=>{
      const ticketRows=(b.tickets||[]).map(t=>'<div class="od-booking-attendee '+(t.checked_in_at?'is-checked-in':'is-pending')+'"><strong>'+odEscape(t.attendee_name||"Attendee")+'</strong><span class="od-attendee-status '+(t.checked_in_at?'status-checked-in':'status-pending')+'">'+(t.checked_in_at?'✓ Checked In':'● Not checked in')+'</span>'+(t.attendee_age!=null?'<span>Age: '+odEscape(t.attendee_age)+'</span>':'')+(t.attendee_mobile?'<span>Mobile: <a href="tel:'+odEscape(t.attendee_mobile)+'">'+odEscape(t.attendee_mobile)+'</a></span>':'')+(t.attendee_alt_mobile?'<span>Alternative mobile: <a href="tel:'+odEscape(t.attendee_alt_mobile)+'">'+odEscape(t.attendee_alt_mobile)+'</a></span>':'')+(t.pickup_point?'<span>Pickup point: '+odEscape(t.pickup_point)+'</span>':'')+(t.transport_mode?'<span>Travel: '+odEscape(t.transport_mode)+'</span>':'')+'<span>'+(t.checked_in_at?'Checked in on: '+odEscape(odFormatDateTime(t.checked_in_at)):'Check-in time: Not checked in')+'</span></div>').join("");
      return '<section class="od-past-booking"><strong>Booking reference: '+odEscape(b.booking_reference||"—")+'</strong><span>Booked on: '+odEscape(odFormatDateTime(b.created_at))+'</span><span>Booking status: '+odEscape(b.booking_status||"—")+'</span><span>Attendees: '+odEscape(b.attendee_count||0)+'</span>'+(ticketRows||'<p class="od-empty">Attendee details unavailable.</p>')+'</section>';
    }).join("")+'</details>';
  }
  const previousEvent=eventSelect?.value||"";
  if(eventSelect){
    const options=['<option value="">All my trips &amp; events</option>'].concat(currentEvents.slice().sort((a,b)=>(a.title||"").localeCompare(b.title||"")).map(ev=>'<option value="'+odEscape(ev.id)+'">'+odEscape(ev.title||"Untitled event")+' — '+odEscape(ev.location||"")+'</option>'));
    eventSelect.innerHTML=options.join("");
    if(odEvents.some(ev=>ev.id===previousEvent))eventSelect.value=previousEvent;
  }
  const selectedEvent=eventSelect?.value||"";
  const summaryBase=ownBookings.filter(b=>{
    if(selectedEvent&&b.event_id!==selectedEvent)return false;
    if(selectedDate){
      const start=odDateOnly(b.event?.start_date),end=odDateOnly(b.event?.end_date)||start;
      if(!start||selectedDate<start||selectedDate>end)return false;
    }
    return true;
  });
  const summaryBookings=selectedName?summaryBase.map(b=>({...b,tickets:(b.tickets||[]).filter(t=>String(t.attendee_name||"").toLocaleLowerCase().includes(selectedName))})).filter(b=>b.tickets.length>0):summaryBase;
  const totalGuests=summaryBookings.reduce((sum,b)=>sum+(selectedName?(b.tickets?.length||0):(b.tickets?.length||Number(b.attendee_count)||0)),0);
  const checkedInGuests=summaryBookings.reduce((sum,b)=>sum+(b.tickets||[]).filter(t=>!!t.checked_in_at).length,0);
  const pendingGuests=Math.max(0,totalGuests-checkedInGuests);
  if($("odTotalBookings"))$("odTotalBookings").textContent=summaryBookings.length;
  if($("odTotalGuests"))$("odTotalGuests").textContent=totalGuests;
  if($("odTotalCheckedIn"))$("odTotalCheckedIn").textContent=checkedInGuests;
  if($("odTotalPending"))$("odTotalPending").textContent=pendingGuests;
  const visibleEvents=selectedEvent?currentEvents.filter(ev=>ev.id===selectedEvent):currentEvents;
  const grouped=new Map();
  for(const ev of visibleEvents){
    const start=odDateOnly(ev.start_date),end=odDateOnly(ev.end_date)||start;
    if(selectedDate&&(selectedDate<start||selectedDate>end))continue;
    const allRows=bookingRows.filter(b=>b.event_id===ev.id);
    const rows=selectedName?allRows.map(b=>({...b,tickets:(b.tickets||[]).filter(t=>String(t.attendee_name||"").toLocaleLowerCase().includes(selectedName))})).filter(b=>b.tickets.length>0):allRows;
    if(selectedName&&!rows.length)continue;
    grouped.set(ev.id,{event:ev,bookings:rows});
  }
  if(!grouped.size){
    root.innerHTML='<div class="od-empty">'+(selectedName?"No attendees found matching “"+odEscape($("odBookingName")?.value.trim()||"")+"”"+(selectedDate?" on "+odEscape(odFormatDate(selectedDate)):"")+".":selectedEvent?"No bookings or events found for this selection.":selectedDate?"No trips or events found for "+odEscape(odFormatDate(selectedDate))+".":"No trips or events found.")+'</div>';return;
  }
  const dateGroups=new Map();
  for(const item of grouped.values()){
    const date=selectedDate||odDateOnly(item.event.start_date)||"No date";
    if(!dateGroups.has(date))dateGroups.set(date,[]);
    dateGroups.get(date).push(item);
  }
  const dates=[...dateGroups.keys()].sort((a,b)=>a.localeCompare(b));
  root.innerHTML=dates.map(date=>{
    const items=dateGroups.get(date).sort((a,b)=>(a.event.title||"").localeCompare(b.event.title||""));
    return '<section class="od-booking-date-group"><h3 class="od-booking-date-heading">'+odEscape(date==="No date"?"Date not set":odFormatDate(date))+'</h3>'+
      items.map(({event,bookings})=>{
        const count=bookings.reduce((sum,b)=>sum+(b.tickets?.length||Number(b.attendee_count)||0),0);
        const checkedCount=bookings.reduce((sum,b)=>sum+(b.tickets||[]).filter(t=>!!t.checked_in_at).length,0);
        const pendingCount=Math.max(0,count-checkedCount);
        const guests=bookings.map(b=>{
          const tickets=(b.tickets||[]).map(t=>'<div class="od-booking-attendee '+(t.checked_in_at?'is-checked-in':'is-pending')+'"><strong>'+odEscape(t.attendee_name||"Attendee")+'</strong><span class="od-attendee-status '+(t.checked_in_at?'status-checked-in':'status-pending')+'">'+(t.checked_in_at?'✓ Checked In':'● Pending Check-in')+'</span>'+(t.attendee_age!=null?'<span>Age: '+odEscape(t.attendee_age)+'</span>':'')+(t.attendee_mobile?'<span>Mobile: <a href="tel:'+odEscape(t.attendee_mobile)+'">'+odEscape(t.attendee_mobile)+'</a></span>':'')+(t.attendee_alt_mobile?'<span>Alternative mobile: <a href="tel:'+odEscape(t.attendee_alt_mobile)+'">'+odEscape(t.attendee_alt_mobile)+'</a></span>':'')+(t.pickup_point?'<span>Pickup point: '+odEscape(t.pickup_point)+'</span>':'')+(t.transport_mode?'<span>Travel: '+odEscape(t.transport_mode)+'</span>':'')+'<span>Booking reference: '+odEscape(b.booking_reference||"")+'</span></div>').join("");
          return tickets||'<div class="od-booking-attendee">Booking '+odEscape(b.booking_reference||"")+' · '+odEscape(b.attendee_count||0)+' attendee(s)</div>';
        }).join("");
        return '<details class="od-booking-event"><summary><span><strong>'+odEscape(event.title||"Trip / Event")+'</strong><small>'+odEscape(event.location||"")+' · '+odEscape(odFormatDate(event.start_date))+'</small></span><span class="od-booking-count">'+count+' guests · '+checkedCount+' checked in · '+pendingCount+' pending <span aria-hidden="true">＋</span></span></summary><div class="od-booking-event-body">'+(bookings.length?guests:'<p class="od-empty">No bookings for this trip yet.</p>')+'</div></details>';
      }).join("")+'</section>';
  }).join("");
}
function odUpdateSelectedMediaInfo(){
  const info=$("odSelectedMediaInfo");if(!info)return;
  const photos=[...($("odImageFiles")?.files||[])],videos=[...($("odVideoFiles")?.files||[])];
  const parts=[];if(photos.length)parts.push(photos.length+" photo"+(photos.length===1?"":"s"));if(videos.length)parts.push(videos.length+" video"+(videos.length===1?"":"s"));
  info.textContent=parts.length?parts.join(" and ")+" selected. They will upload together when you save this trip / event.":"No new photos or videos selected yet.";
}
function odRenderMediaPreview(){
  const root=$("odMediaPreview");if(!root)return;
  if(!odCurrentMedia.length){root.innerHTML='<span class="od-help">No gallery media added yet.</span>';return;}
  root.innerHTML=odCurrentMedia.map((m,i)=>'<div class="od-media-chip"><span>'+odEscape(m.type||"media")+'</span><a href="'+odEscape(m.url)+'" target="_blank" rel="noopener">Open '+(i+1)+'</a><button type="button" data-remove-media="'+i+'" aria-label="Remove media">×</button></div>').join("");
}
function odEscape(value){return String(value).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function odEdit(id){
  const ev=odEvents.find(x=>x.id===id);if(!ev)return;
  $("odEventId").value=ev.id;$("odTitle").value=ev.title||"";
  $("odDescription").value=ev.description||"";$("odCategory").value=ev.category||"";$("odLocation").value=ev.location||"";
  $("odStart").value=odDateOnly(ev.start_date);$("odEnd").value=odDateOnly(ev.end_date);$("odPrice").value=ev.ticket_price??0;
  $("odCapacity").value=ev.capacity??"";$("odBookingClosed").checked=ev.booking_closed===true;$("odPoster").value=ev.poster_url||"";$("odKind").value=ev.kind||"event";$("odImageUrls").value="";$("odVideoUrls").value="";odCurrentMedia=Array.isArray(ev.media_urls)?ev.media_urls:[];odRenderMediaPreview();$("odPickupPoints").value=Array.isArray(ev.pickup_points)?ev.pickup_points.join("\n"):"";$("odTransportOptions").value=Array.isArray(ev.transport_options)?ev.transport_options.join("\n"):"";$("odCollectAge").checked=ev.collect_attendee_age!==false;
  $("odFormTitle").textContent="Edit trip / event";
  odShowPanel("form");odInitMap();
  if(ev.latitude!=null&&ev.longitude!=null)odSetPin(ev.latitude,ev.longitude);
}
async function odToggleBooking(id){
  const ev=odEvents.find(x=>x.id===id);if(!ev)return;
  const next=!ev.booking_closed;
  const question=next?"Close bookings for this trip / event? Visitors will see Fully Booked.":"Reopen bookings for this trip / event?";
  if(!confirm(question))return;
  const {error}=await odSupabase.from("events").update({booking_closed:next}).eq("id",id).eq("organizer_id",odOrganizer.id);
  if(error)odMessage(error.message,true);
  else{odMessage(next?"Bookings closed.":"Bookings reopened.");await odLoadEvents();}
}
async function odPublishExisting(id){
  const ev=odEvents.find(item=>item.id===id);if(!ev)return;
  try{odValidateEventDates(ev.start_date,ev.end_date);if(!String(ev.title||"").trim()||!String(ev.location||"").trim())throw new Error("This event needs a title and location before it can be published.");}
  catch(error){odMessage((error.message||"Please edit this event and correct its dates before publishing.")+" Open Edit, correct the date fields, save, then publish.",true);odEdit(id);return;}
  if(!confirm("Publish this event so visitors can see it?"))return;
  const {data,error}=await odSupabase.from("events").update({status:"published"}).eq("id",id).eq("organizer_id",odOrganizer.id).select("id");
  if(error)odMessage(error.message,true);else if(!data||data.length!==1)odMessage("The event was not published. Check that you are signed in with the Organizer account that created it.",true);else{odMessage("Event published.");await odLoadEvents();}
}
async function odToggleVisibility(id){
  const ev=odEvents.find(item=>item.id===id);if(!ev)return;
  const hiding=ev.status==="published";
  const nextStatus=hiding?"hidden":"published";
  const question=hiding
    ?"Hide this event from the public? Existing bookings and tickets will be kept."
    :"Show this event to the public again?";
  if(!confirm(question))return;
  const {data,error}=await odSupabase.from("events").update({status:nextStatus}).eq("id",id).eq("organizer_id",odOrganizer.id).select("id");
  if(error)odMessage(error.message,true);
  else if(!data||data.length!==1)odMessage("The event visibility could not be changed. Please try again.",true);
  else{odMessage(hiding?"Event hidden from the public. Existing bookings are preserved.":"Event is visible to the public again.");await odLoadEvents();}
}
async function odDelete(id){
  const ev=odEvents.find(item=>item.id===id);
  if(!ev)return;
  const {count,error:bookingCheckError}=await odSupabase.from("bookings").select("id",{count:"exact",head:true}).eq("event_id",id);
  if(bookingCheckError){
    odMessage("We could not check this event's bookings, so it was not deleted. Please try again.",true);
    return;
  }
  if((count||0)>0){
    odMessage("This event has "+count+" booking(s), so it cannot be deleted. Use Hide to remove it from public view while keeping all bookings and tickets safe.",true);
    return;
  }
  if(!confirm("This event has no bookings. Delete it permanently? This cannot be undone."))return;
  const {data,error}=await odSupabase.from("events").delete().eq("id",id).eq("organizer_id",odOrganizer.id).select("id");
  if(error){
    if(error.code==="23503"||String(error.message||"").includes("bookings_event_id_fkey")){
      odMessage("This event has booking records and cannot be deleted. Use Hide to remove it from public view while keeping booking history safe.",true);
    }else{
      odMessage(error.message||"This event could not be deleted. Please try again.",true);
    }
  }else if(!data||data.length===0){
    odMessage("This event was not deleted. Please check that you are signed in with the Organizer account that created it and that DELETE permission is enabled.",true);
  }else{
    odMessage("Event deleted.");
    await odLoadEvents();
  }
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
    $("odScanResult").textContent="Invalid TROYATRUNE ticket QR code.";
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
  if(!session){odMessage("Please sign in with your Organizer account on the TROYATRUNE website, then open this dashboard again.",true);return;}
  odUser=session.user;
  const {data:organizer,error:orgError}=await odSupabase.from("organizers").select("*").eq("user_id",odUser.id).maybeSingle();
  if(orgError)throw orgError;
  if(!organizer){odMessage("This login does not have an Organizer profile. Please sign out and use your separate Organizer account.",true);return;}
  odOrganizer=organizer;$("odWelcome").textContent="Welcome, "+(organizer.organization_name||"Organizer")+". Manage your trips and events here.";
  $("odNotice").hidden=true;$("odApp").hidden=false;await odLoadKnownLocations();await odLoadEvents();
}
odInitLocationAutocomplete();
$("odNewButton").addEventListener("click",()=>{odResetForm();odShowPanel("form");odInitMap();setTimeout(()=>odMap&&odMap.invalidateSize(),100);});
$("odListTab").addEventListener("click",()=>odShowPanel("list"));
$("odFormTab").addEventListener("click",()=>{odShowPanel("form");odInitMap();odInitLocationAutocomplete();setTimeout(()=>odMap&&odMap.invalidateSize(),100);});
$("odRefresh").addEventListener("click",odLoadEvents);
if($("odBookingsRefresh"))$("odBookingsRefresh").addEventListener("click",odLoadBookings);
if($("odBookingEvent"))$("odBookingEvent").addEventListener("change",odLoadBookings);
if($("odBookingDate"))$("odBookingDate").addEventListener("change",odLoadBookings);
if($("odBookingSearch"))$("odBookingSearch").addEventListener("click",odLoadBookings);
if($("odBookingName"))$("odBookingName").addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();odLoadBookings();}});
if($("odBookingDateClear"))$("odBookingDateClear").addEventListener("click",()=>{$("odBookingDate").value="";$("odBookingName").value="";odLoadBookings();});
if($("odMediaPreview"))$("odMediaPreview").addEventListener("click",e=>{const btn=e.target.closest("[data-remove-media]");if(btn){odCurrentMedia.splice(Number(btn.dataset.removeMedia),1);odRenderMediaPreview();}});
$("odImageFiles").addEventListener("change",odUpdateSelectedMediaInfo);$("odVideoFiles").addEventListener("change",odUpdateSelectedMediaInfo);
$("odScannerStart").addEventListener("click",odStartScanner);
$("odScannerStop").addEventListener("click",odStopScanner);
$("odPlaceSearchButton").addEventListener("click",odSearchPlace);
$("odPlaceSearch").addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();odSearchPlace();}});
$("odMapUrlButton").addEventListener("click",odUseMapUrl);
$("odMapUrl").addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();odUseMapUrl();}});
$("odSaveDraft").addEventListener("click",()=>odSave("draft"));
$("odEventForm").addEventListener("submit",e=>{e.preventDefault();odSave("published");});
$("odCancelEdit").addEventListener("click",()=>{odResetForm();odShowPanel("list");});
$("odEvents").addEventListener("click",e=>{
  const edit=e.target.closest("[data-edit]"),pub=e.target.closest("[data-publish]"),vis=e.target.closest("[data-toggle-visibility]"),del=e.target.closest("[data-delete]"),toggle=e.target.closest("[data-toggle-booking]");
  if(edit)odEdit(edit.dataset.edit);if(pub)odPublishExisting(pub.dataset.publish);if(vis)odToggleVisibility(vis.dataset.toggleVisibility);if(del)odDelete(del.dataset.delete);if(toggle)odToggleBooking(toggle.dataset.toggleBooking);
});
if($("odPastEvents"))$("odPastEvents").addEventListener("click",e=>{
  const edit=e.target.closest("[data-edit]");
  if(edit)odEdit(edit.dataset.edit);
});
odStart().catch(e=>odMessage(e.message||"Could not load Organizer Dashboard.",true));
