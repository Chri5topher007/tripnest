const DETAIL_SUPABASE_URL="https://cedjtawsmihozjkllurj.supabase.co";
const DETAIL_SUPABASE_KEY="sb_publishable_Z_pfAXiKEsiysMcSFrWLSA_7P9oT-Xj";
const detailDb=window.tripNestSupabase;
let detailLang="en";
const detailText={en:{missing:"This experience could not be found or is no longer published.",error:"Could not load details: ",free:"Free",seats:"Not specified",organizer:"Organizer details are not available."},ml:{missing:"ഈ യാത്ര / പരിപാടി കണ്ടെത്താനായില്ല അല്ലെങ്കിൽ പ്രസിദ്ധീകരണം പിൻവലിച്ചു.",error:"വിവരങ്ങൾ ലോഡ് ചെയ്യാനായില്ല: ",free:"സൗജന്യം",seats:"വിവരം നൽകിയിട്ടില്ല",organizer:"ഓർഗനൈസറുടെ വിവരങ്ങൾ ലഭ്യമല്ല."}};
const detailEl=id=>document.getElementById(id);
function detailDate(v){if(!v)return detailLang==="ml"?"നൽകിയിട്ടില്ല":"Not specified";const raw=String(v).trim(),m=raw.match(/^(\d{4})-(\d{2})-(\d{2})/);let d;if(m){const y=Number(m[1]),mo=Number(m[2]),day=Number(m[3]),check=new Date(Date.UTC(y,mo-1,day));if(check.getUTCFullYear()!==y||check.getUTCMonth()!==mo-1||check.getUTCDate()!==day)return detailLang==="ml"?"തീയതി ശരിയല്ല":"Invalid date";d=new Date(y,mo-1,day);}else{d=new Date(raw);if(Number.isNaN(d.getTime()))return detailLang==="ml"?"തീയതി ശരിയല്ല":"Invalid date";}return d.toLocaleDateString(detailLang==="ml"?"ml-IN":"en-IN",{day:"numeric",month:"long",year:"numeric"});}
function setDetailLanguage(lang){detailLang=lang;document.documentElement.lang=lang;document.querySelectorAll("[data-en][data-ml]").forEach(el=>el.textContent=lang==="ml"?el.dataset.ml:el.dataset.en);detailEl("detailLangToggle").textContent=lang==="ml"?"English":"മലയാളം";if(window.currentDetailEvent)renderDetail(window.currentDetailEvent,window.currentDetailOrganizer);if(window.currentDetailEvent)renderAttendeeForm();if(window.currentDetailEvent)detailRefreshAvailability();}
function renderTripOptions(ev){
 const copy=document.querySelector(".detail-copy");
 const anchor=detailEl("detailDescription");
 if(!copy||!anchor)return;
 let section=detailEl("detailTripOptions");
 if(!section){section=document.createElement("section");section.id="detailTripOptions";section.className="detail-trip-options";anchor.insertAdjacentElement("afterend",section);}
 section.replaceChildren();
 const points=Array.isArray(ev.pickup_points)?ev.pickup_points.filter(v=>typeof v==="string"&&v.trim()):[];
 const modes=Array.isArray(ev.transport_options)?ev.transport_options.filter(v=>typeof v==="string"&&v.trim()):[];
 if(!points.length&&!modes.length){section.hidden=true;return;}
 section.hidden=false;
 const heading=document.createElement("h2");
 heading.textContent=detailLang==="ml"?"യാത്രാ സൗകര്യങ്ങൾ":"Travel arrangements";
 section.append(heading);
 const addGroup=(title,items,icon)=>{
  if(!items.length)return;
  const group=document.createElement("div");group.className="detail-option-group";
  const label=document.createElement("strong");label.textContent=icon+" "+title;group.append(label);
  const list=document.createElement("ul");list.className="detail-option-list";
  items.forEach(value=>{const li=document.createElement("li");li.textContent=value;list.append(li);});
  group.append(list);section.append(group);
 };
 addGroup(detailLang==="ml"?"പിക്കപ്പ് പോയിന്റുകൾ":"Pickup points",points,"📍");
 addGroup(detailLang==="ml"?"യാത്രാ മാർഗങ്ങൾ":"Transport options",modes,"🚌");
}
function renderDetail(ev,org){window.currentDetailEvent=ev;window.currentDetailOrganizer=org;detailEl("detailCategory").textContent=ev.category||(detailLang==="ml"?"അനുഭവം":"Experience");detailEl("detailTitle").textContent=ev.title||"TROYATRUNE Experience";detailEl("detailLocation").textContent="📍 "+(ev.location||"");renderTripOptions(ev);detailEl("detailDescription").textContent=ev.description||(detailLang==="ml"?"കൂടുതൽ വിവരങ്ങൾ ലഭ്യമല്ല.":"No description provided.");detailEl("detailPrice").textContent=Number(ev.ticket_price||0)>0?"₹"+Number(ev.ticket_price).toLocaleString("en-IN"):detailText[detailLang].free;detailEl("detailStart").textContent=detailDate(ev.start_date);detailEl("detailEnd").textContent=detailDate(ev.end_date);detailEl("detailCapacity").textContent=ev.capacity==null?detailText[detailLang].seats:String(ev.capacity);detailEl("detailOrganizerName").textContent=org?.organization_name||"TROYATRUNE Organizer";detailEl("detailOrganizerDescription").textContent=org?.description||detailText[detailLang].organizer;const hero=document.querySelector(".detail-hero"),p=detailEl("detailPoster"),f=detailEl("detailPosterFallback");if(ev.poster_url&&/^https?:\/\//i.test(ev.poster_url)){if(hero)hero.hidden=false;p.src=ev.poster_url;p.style.display="block";f.style.display="none";}else{p.removeAttribute("src");p.style.display="none";f.style.display="none";if(hero)hero.hidden=true;}if(ev.latitude!=null&&ev.longitude!=null){detailEl("detailDirections").href="https://www.google.com/maps/dir/?api=1&destination="+encodeURIComponent(ev.latitude+","+ev.longitude);detailEl("detailDirections").hidden=false;}else detailEl("detailDirections").hidden=true;}

async function detailRefreshAvailability(){
 const id=new URLSearchParams(location.search).get("id");
 const {data,error}=await detailDb.rpc("get_event_availability",{p_event_id:id});
 if(error){console.warn("TROYATRUNE availability:",error.message);return;}
 const a=Array.isArray(data)?data[0]:data;if(!a)return;
 const full=!!a.is_full;
 const btn=detailEl("detailBookButton");
 if(a.capacity!=null){const remaining=Math.max(0,Number(a.capacity)-Number(a.booked_count||0));detailEl("detailCapacity").textContent=String(remaining);}else{detailEl("detailCapacity").textContent=detailText[detailLang].seats;}
 btn.disabled=full;
 btn.textContent=full?(detailLang==="ml"?"ബുക്കിംഗ് പൂർണ്ണമായി":"Fully Booked"):(detailLang==="ml"?"ബുക്ക് ചെയ്യുക":"Book Now");
 let status=detailEl("detailAvailability");
 if(!status){
  status=document.createElement("p");status.id="detailAvailability";status.setAttribute("role","status");
  btn.insertAdjacentElement("beforebegin",status);
 }
 if(full){
  status.textContent=detailLang==="ml"?"ഈ പരിപാടിയിലെ സീറ്റുകൾ മുഴുവൻ നിറഞ്ഞു. ഇപ്പോൾ ബുക്കിംഗ് ലഭ്യമല്ല.":"All seats are filled or the organizer has closed bookings. Booking is unavailable.";
 }else if(a.capacity!=null){
  const remaining=Math.max(0,Number(a.capacity)-Number(a.booked_count||0));
  status.textContent=detailLang==="ml"?"ശേഷിക്കുന്ന സീറ്റുകൾ: "+remaining:"Seats remaining: "+remaining;
 }else{
  status.textContent=detailLang==="ml"?"ബുക്കിംഗ് ലഭ്യമാണ്":"Bookings are open";
 }
}
function renderDetailGallery(items){
 const root=detailEl("detailGallery");if(!root)return;
 const media=Array.isArray(items)?items:[];
 if(!media.length){root.hidden=true;root.replaceChildren();return;}
 root.hidden=false;root.replaceChildren();
 media.forEach(item=>{
  if(!item?.url||!/^https?:\/\//i.test(item.url))return;
  const wrap=document.createElement("div");wrap.className="detail-gallery-item";
  if(item.type==="video"){
   const video=document.createElement("video");video.controls=true;video.preload="metadata";video.src=item.url;video.setAttribute("aria-label","Trip video");wrap.append(video);
   const link=document.createElement("a");link.href=item.url;link.target="_blank";link.rel="noopener";link.textContent="Open video";wrap.append(link);
  }else{
   const img=document.createElement("img");img.src=item.url;img.alt="Trip gallery photo";img.loading="lazy";wrap.append(img);
  }
  root.append(wrap);
 });
}
function makeField(parent,label,type,required=true,options=[],fieldName=""){const wrap=document.createElement("label");wrap.className="attendee-field";const caption=document.createElement("span");caption.textContent=label;wrap.append(caption);const input=document.createElement(type==="select"?"select":"input");if(type!=="select")input.type=type;if(fieldName)input.dataset.field=fieldName;input.required=required;if(type==="text")input.placeholder=detailLang==="ml"?"പേര് നൽകുക":"Enter name";if(type==="tel"){input.inputMode="tel";input.autocomplete="tel";input.placeholder=detailLang==="ml"?"മൊബൈൽ നമ്പർ നൽകുക":"Enter mobile number";input.pattern="[0-9+()\\s-]{7,20}";}if(type==="number"){input.min="0";input.max="120";input.step="1";input.placeholder=detailLang==="ml"?"പ്രായം":"Age";}if(type==="select"){const blank=document.createElement("option");blank.value="";blank.textContent=detailLang==="ml"?"തിരഞ്ഞെടുക്കുക":"Please select";input.append(blank);options.forEach(v=>{const o=document.createElement("option");o.value=v;o.textContent=v;input.append(o);});}wrap.append(input);parent.append(wrap);return input;}
function renderAttendeeForm(){const ev=window.currentDetailEvent;if(!ev)return;const root=detailEl("attendeeFields");root.replaceChildren();const points=Array.isArray(ev.pickup_points)?ev.pickup_points:[];const modes=Array.isArray(ev.transport_options)?ev.transport_options:[];const rows=window.bookingAttendeeRows||1;for(let i=0;i<rows;i++){const card=document.createElement("section");card.className="attendee-card";const head=document.createElement("div");head.className="attendee-heading";head.textContent=(detailLang==="ml"?"യാത്രക്കാരൻ ":"Attendee ")+(i+1);if(i>0){const rm=document.createElement("button");rm.type="button";rm.className="remove-attendee-button";rm.textContent=detailLang==="ml"?"നീക്കം ചെയ്യുക":"Remove";rm.onclick=()=>{window.bookingAttendeeRows--;renderAttendeeForm();};head.append(rm);}card.append(head);makeField(card,detailLang==="ml"?"പേര്":"Full name","text",true,[],"attendee_name");if(ev.collect_attendee_age===true)makeField(card,detailLang==="ml"?"പ്രായം":"Age","number",true,[],"attendee_age");makeField(card,detailLang==="ml"?"മൊബൈൽ നമ്പർ":"Mobile number","tel",true,[],"attendee_mobile");makeField(card,detailLang==="ml"?"മറ്റൊരു മൊബൈൽ നമ്പർ (നിർബന്ധമില്ല)":"Alternative mobile number (optional)","tel",false,[],"attendee_alt_mobile");if(points.length)makeField(card,detailLang==="ml"?"പിക്കപ്പ് പോയിന്റ്":"Pickup point","select",true,points,"pickup_point");if(modes.length)makeField(card,detailLang==="ml"?"യാത്രാമാർഗം":"Transport option","select",true,modes,"transport_mode");root.append(card);}detailEl("addAttendeeButton").hidden=rows>=20;detailEl("addAttendeeButton").textContent=detailLang==="ml"?"+ മറ്റൊരു യാത്രക്കാരനെ ചേർക്കുക":"+ Add another attendee";}
async function loadEventDetail(){const id=new URLSearchParams(location.search).get("id");if(!id){detailEl("detailStatus").textContent=detailText.en.missing;return;}try{const {data:ev,error}=await detailDb.from("events").select("id,organizer_id,title,description,category,location,start_date,end_date,ticket_price,capacity,booking_closed,poster_url,status,latitude,longitude,kind,pickup_points,transport_options,collect_attendee_age,media_urls").eq("id",id).eq("status","published").maybeSingle();if(error)throw error;if(!ev){detailEl("detailStatus").textContent=detailText.en.missing;return;}let org=null;if(ev.organizer_id){const r=await detailDb.from("organizers").select("organization_name,description").eq("id",ev.organizer_id).maybeSingle();if(!r.error)org=r.data;}detailEl("detailStatus").hidden=true;detailEl("eventDetail").hidden=false;renderDetail(ev,org);renderDetailGallery(ev.media_urls);await detailRefreshAvailability();}catch(e){detailEl("detailStatus").textContent=detailText.en.error+e.message;detailEl("detailStatus").classList.add("error");}}
detailEl("detailLangToggle").addEventListener("click",()=>setDetailLanguage(detailLang==="en"?"ml":"en"));
detailEl("addAttendeeButton").addEventListener("click",()=>{window.bookingAttendeeRows=Math.min(20,(window.bookingAttendeeRows||1)+1);renderAttendeeForm();});
detailEl("detailBookButton").addEventListener("click",async()=>{const msg=detailEl("bookingMessage");msg.textContent="";detailEl("bookingLoginLink").hidden=true;let {data:{session},error}=await detailDb.auth.getSession();if(error){msg.textContent=error.message;return;}if(!session){const refreshed=await detailDb.auth.refreshSession();if(refreshed.error){msg.textContent=refreshed.error.message;return;}session=refreshed.data.session;}if(!session?.user){msg.textContent=detailLang==="ml"?"നിങ്ങളുടെ Login Session ലഭ്യമല്ല. ദയവായി ആദ്യം Sign In ചെയ്യുക.":"Your login session is missing. Please sign in before booking.";detailEl("bookingLoginLink").hidden=false;return;}if(Number(window.currentDetailEvent?.ticket_price||0)>0){msg.textContent=detailLang==="ml"?"പണമടച്ചുള്ള ബുക്കിംഗ് ഉടൻ ലഭ്യമാകും.":"Paid booking will be available after payment setup.";return;}window.bookingAttendeeRows=1;renderAttendeeForm();detailEl("freeBookingForm").hidden=false;detailEl("attendeeFields").querySelector("input")?.focus();});
detailEl("freeBookingForm").addEventListener("submit",async e=>{e.preventDefault();const btn=detailEl("confirmFreeBooking"),msg=detailEl("bookingMessage");const attendees=[...detailEl("attendeeFields").querySelectorAll(".attendee-card")].map(card=>{const val=name=>card.querySelector('[data-field="'+name+'"]')?.value.trim()||"";return{attendee_name:val("attendee_name"),attendee_age:val("attendee_age")||null,attendee_mobile:val("attendee_mobile"),attendee_alt_mobile:val("attendee_alt_mobile")||null,pickup_point:val("pickup_point")||null,transport_mode:val("transport_mode")||null};});if(!attendees.length||attendees.some(a=>!a.attendee_name||!a.attendee_mobile)){msg.textContent=detailLang==="ml"?"എല്ലാ യാത്രക്കാരുടെയും പേരും മൊബൈൽ നമ്പറും നൽകുക.":"Please enter every attendee's name and mobile number.";return;}btn.disabled=true;btn.textContent=detailLang==="ml"?"ബുക്കിംഗ് ചെയ്യുന്നു...":"Booking...";msg.textContent="";msg.classList.remove("error");try{let {data:{session},error:sessionError}=await detailDb.auth.getSession();if(sessionError)throw sessionError;if(!session?.access_token)throw new Error(detailLang==="ml"?"നിങ്ങളുടെ Login Session നഷ്ടപ്പെട്ടു. ദയവായി വീണ്ടും സൈൻ ഇൻ ചെയ്ത് ബുക്ക് ചെയ്യുക.":"Your login session is no longer available. Please sign in again before confirming the booking.");const {data,error}=await detailDb.rpc("create_free_booking",{p_event_id:new URLSearchParams(location.search).get("id"),p_attendees:attendees});if(error)throw error;detailEl("freeBookingForm").hidden=true;detailEl("detailBookButton").disabled=true;msg.textContent=(detailLang==="ml"?"ബുക്കിംഗ് വിജയിച്ചു! റഫറൻസ്: ":"Booking successful! Reference: ")+data.booking_reference;const list=document.createElement("ul");list.className="booking-ticket-list";(data.tickets||[]).forEach(t=>{const li=document.createElement("li"),name=document.createElement("strong"),code=document.createElement("code");name.textContent=t.attendee_name;code.textContent=t.qr_token;li.append(name,code);list.append(li);});msg.append(list);const emailStatus=document.createElement("p");emailStatus.textContent=detailLang==="ml"?"ബുക്കിംഗ് സ്ഥിരീകരിച്ചു. സ്ഥിരീകരണ ഇമെയിൽ അയയ്ക്കുന്നു...":"Booking confirmed. Sending your confirmation email...";msg.append(emailStatus);await detailRefreshAvailability();const {data:emailResult,error:emailError}=await detailDb.functions.invoke("send-booking-email",{body:{booking_reference:data.booking_reference}});if(emailError||emailResult?.error){emailStatus.textContent=detailLang==="ml"?"ബുക്കിംഗ് വിജയിച്ചു; പക്ഷേ ഇമെയിൽ അയയ്ക്കാനായില്ല. My Bookings-ൽ ടിക്കറ്റ് ലഭ്യമാണ്.":"Booking succeeded, but the email could not be sent. Your ticket is available in My Bookings.";emailStatus.classList.add("error");console.error("TROYATRUNE booking email:",emailError||emailResult?.error);}else emailStatus.textContent=(detailLang==="ml"?"സ്ഥിരീകരണ ഇമെയിൽ അയച്ചു: ":"Confirmation email sent to: ")+(emailResult.email||"");try{const {data:organizerEmailResult,error:organizerEmailError}=await detailDb.functions.invoke("send-organizer-booking-email",{body:{booking_reference:data.booking_reference}});if(organizerEmailError||organizerEmailResult?.error)console.error("TROYATRUNE organizer booking email:",organizerEmailError||organizerEmailResult?.error);else console.info("TROYATRUNE organizer booking email sent:",organizerEmailResult.email||"");}catch(organizerMailError){console.error("TROYATRUNE organizer booking email:",organizerMailError);}}catch(err){msg.textContent=err.message||(detailLang==="ml"?"ബുക്കിംഗ് പരാജയപ്പെട്ടു.":"Booking failed.");msg.classList.add("error");}finally{btn.disabled=false;btn.textContent=detailLang==="ml"?"സൗജന്യ ബുക്കിംഗ് ഉറപ്പാക്കുക":"Confirm free booking";}});
loadEventDetail();
