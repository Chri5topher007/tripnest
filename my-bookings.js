const MY_BOOKINGS_SUPABASE_URL="https://cedjtawsmihozjkllurj.supabase.co";
const MY_BOOKINGS_SUPABASE_KEY="sb_publishable_Z_pfAXiKEsiysMcSFrWLSA_7P9oT-Xj";
const myBookingsDb=window.tripNestSupabase;
let bookingsLang="en";
const bookingText={
 en:{loading:"Loading your bookings…",signedOut:"You are not signed in.",empty:"You have no bookings yet. Explore trips and events to make your first booking.",error:"Could not load bookings: ",reference:"Booking reference",status:"Status",attendees:"Attendees",total:"Total paid",tickets:"Tickets & attendee details",token:"Ticket code",checked:"✓ Checked in",notChecked:"● Pending check-in",free:"Free",qr:"Show this QR code at the entry",date:"Date",location:"Location",pickup:"Pickup point",transport:"Transport option",age:"Age",noTickets:"Ticket details are not available for this booking.",qrError:"QR could not be generated. Please use the ticket code below."},
 ml:{loading:"നിങ്ങളുടെ ബുക്കിംഗുകൾ ലോഡ് ചെയ്യുന്നു…",signedOut:"നിങ്ങൾ സൈൻ ഇൻ ചെയ്തിട്ടില്ല.",empty:"ഇതുവരെ ബുക്കിംഗുകളില്ല. യാത്രകളും പരിപാടികളും കണ്ടുപിടിച്ച് ആദ്യ ബുക്കിംഗ് നടത്തൂ.",error:"ബുക്കിംഗുകൾ ലോഡ് ചെയ്യാനായില്ല: ",reference:"ബുക്കിംഗ് റഫറൻസ്",status:"നില",attendees:"യാത്രക്കാർ",total:"ആകെ തുക",tickets:"ടിക്കറ്റുകളും യാത്രക്കാരുടെ വിവരങ്ങളും",token:"ടിക്കറ്റ് കോഡ്",checked:"✓ ചെക്ക്-ഇൻ ചെയ്തു",notChecked:"● ചെക്ക്-ഇൻ ബാക്കിയുണ്ട്",free:"സൗജന്യം",qr:"പ്രവേശന സമയത്ത് ഈ QR Code കാണിക്കുക",date:"തീയതി",location:"സ്ഥലം",pickup:"പിക്കപ്പ് പോയിന്റ്",transport:"യാത്രാമാർഗം",age:"പ്രായം",noTickets:"ഈ ബുക്കിംഗിന്റെ ടിക്കറ്റ് വിവരങ്ങൾ ലഭ്യമല്ല.",qrError:"QR Code ഉണ്ടാക്കാനായില്ല. താഴെയുള്ള ടിക്കറ്റ് കോഡ് ഉപയോഗിക്കുക."}
};
const byId=id=>document.getElementById(id);
function addText(parent,tag,className,value){const el=document.createElement(tag);if(className)el.className=className;el.textContent=value??"";parent.appendChild(el);return el;}
function formatBookingDate(value){if(!value)return "—";const raw=String(value).trim();const match=raw.match(/^(\d{4})-(\d{2})-(\d{2})/);if(match){const y=+match[1],m=+match[2],d=+match[3],check=new Date(Date.UTC(y,m-1,d));if(check.getUTCFullYear()!==y||check.getUTCMonth()!==m-1||check.getUTCDate()!==d)return "—";return new Date(y,m-1,d).toLocaleDateString(bookingsLang==="ml"?"ml-IN":"en-IN",{day:"numeric",month:"long",year:"numeric"});}const parsed=new Date(raw);return Number.isNaN(parsed.getTime())?"—":parsed.toLocaleDateString(bookingsLang==="ml"?"ml-IN":"en-IN",{day:"numeric",month:"long",year:"numeric"});}
async function ensureQrLibrary(){if(window.QRious)return true;for(const src of ["https://cdn.jsdelivr.net/npm/qrious@4.0.2/dist/qrious.min.js","https://unpkg.com/qrious@4.0.2/dist/qrious.min.js"]){const ok=await new Promise(resolve=>{const script=document.createElement("script");script.src=src;script.onload=()=>resolve(!!window.QRious);script.onerror=()=>resolve(false);document.head.appendChild(script);});if(ok)return true;}return false;}
function setBookingsLanguage(lang){bookingsLang=lang;document.documentElement.lang=lang;document.querySelectorAll("[data-en][data-ml]").forEach(el=>el.textContent=lang==="ml"?el.dataset.ml:el.dataset.en);byId("bookingsLangToggle").textContent=lang==="ml"?"English":"മലയാളം";loadMyBookings();}
byId("bookingsLangToggle").addEventListener("click",()=>setBookingsLanguage(bookingsLang==="en"?"ml":"en"));
byId("refreshBookings").addEventListener("click",loadMyBookings);
function addMeta(meta,label,value){const item=document.createElement("div");addText(item,"small","",label);addText(item,"strong","",value||"—");meta.appendChild(item);}
function renderTicket(ticket,qrReady){
 const row=document.createElement("article");row.className="my-ticket";
 const info=document.createElement("div");info.className="my-ticket-info";
 addText(info,"strong","ticket-attendee-name",ticket.attendee_name||"Attendee");
 const t=bookingText[bookingsLang];
 if(ticket.attendee_age!==null&&ticket.attendee_age!==undefined&&ticket.attendee_age!=="")addText(info,"small","ticket-age",t.age+": "+ticket.attendee_age);
 const travel=[];
 if(ticket.pickup_point)travel.push([t.pickup,ticket.pickup_point]);
 if(ticket.transport_mode)travel.push([t.transport,ticket.transport_mode]);
 if(travel.length){const panel=document.createElement("div");panel.className="ticket-travel-details";travel.forEach(([label,value])=>{const line=document.createElement("div");addText(line,"small","",label);addText(line,"strong","",value);panel.appendChild(line);});info.appendChild(panel);}
 addText(info,"small","ticket-code-label",t.token);
 const code=addText(info,"code","ticket-token",ticket.qr_token||"—");
 const copy=document.createElement("button");copy.type="button";copy.className="copy-ticket-token";copy.textContent=bookingsLang==="ml"?"കോപ്പി ചെയ്യുക":"Copy code";
 copy.addEventListener("click",async()=>{if(!ticket.qr_token)return;try{await navigator.clipboard.writeText(ticket.qr_token);copy.textContent=bookingsLang==="ml"?"കോപ്പി ചെയ്തു":"Copied";}catch{copy.textContent=ticket.qr_token;}});
 info.appendChild(copy);row.appendChild(info);
 const qrArea=document.createElement("div");qrArea.className="ticket-qr-area";
 const qrBox=document.createElement("div");qrBox.className="ticket-qr";qrBox.setAttribute("aria-label","Ticket QR code");
 if(ticket.qr_token&&qrReady){const canvas=document.createElement("canvas");qrBox.appendChild(canvas);try{new QRious({element:canvas,value:ticket.qr_token,size:180,level:"H",background:"#ffffff",foreground:"#123b35"});}catch{addText(qrBox,"span","qr-unavailable",t.qrError);}}
 else addText(qrBox,"span","qr-unavailable",t.qrError);
 qrArea.appendChild(qrBox);addText(qrArea,"small","qr-caption",t.qr);row.appendChild(qrArea);
 addText(row,"span","ticket-checkin "+(ticket.checked_in_at?"is-checked":"is-pending"),ticket.checked_in_at?t.checked:t.notChecked);
 return row;
}
function isPastBookingEvent(event){const value=event?.end_date||event?.start_date;if(!value)return false;const raw=String(value).trim(),m=raw.match(/^(\d{4})-(\d{2})-(\d{2})/);let day;if(m)day=new Date(Number(m[1]),Number(m[2])-1,Number(m[3]));else{day=new Date(raw);if(Number.isNaN(day.getTime()))return false;}day.setHours(0,0,0,0);const today=new Date();today.setHours(0,0,0,0);return day<today;}
async function loadMyBookings(){
 const status=byId("bookingsStatus"),list=byId("bookingsList"),hint=byId("signInHint"),button=byId("refreshBookings");
 status.hidden=false;status.textContent=bookingText[bookingsLang].loading;list.replaceChildren();hint.hidden=true;button.disabled=true;
 try{
  const {data:{user},error:authError}=await myBookingsDb.auth.getUser();if(authError)throw authError;
  if(!user){status.textContent=bookingText[bookingsLang].signedOut;hint.hidden=false;return;}
  const {data,error}=await myBookingsDb.from("bookings").select("id,booking_reference,attendee_count,total_amount,booking_status,created_at,event:events(title,start_date,end_date,location),tickets(id,attendee_name,attendee_age,pickup_point,transport_mode,qr_token,checked_in_at)").eq("user_id",user.id).order("created_at",{ascending:false});
  if(error)throw error;if(!data||!data.length){status.textContent=bookingText[bookingsLang].empty;return;}
  status.hidden=true;const qrReady=await ensureQrLibrary();const t=bookingText[bookingsLang];
  const groups=[
   {items:data.filter(b=>!isPastBookingEvent(b.event)),title:bookingsLang==="ml"?"വരാനിരിക്കുന്നത്":"Upcoming",className:"active"},
   {items:data.filter(b=>isPastBookingEvent(b.event)),title:bookingsLang==="ml"?"കഴിഞ്ഞത്":"Past",className:"past"}
  ];
  const available=groups.filter(group=>group.items.length);
  const tabs=document.createElement("div");tabs.className="my-booking-tabs";tabs.setAttribute("role","tablist");tabs.setAttribute("aria-label",bookingsLang==="ml"?"ബുക്കിംഗ് വിഭാഗങ്ങൾ":"Booking categories");
  const panels=[];
  available.forEach((group,index)=>{
   const panel=document.createElement("section");panel.className="my-booking-group my-booking-group-"+group.className;panel.id="my-booking-panel-"+group.className;panel.setAttribute("role","tabpanel");
   const groupTitle=group.className==="active"?(bookingsLang==="ml"?"വരാനിരിക്കുന്ന ബുക്കിംഗുകൾ":"Upcoming Bookings"):(bookingsLang==="ml"?"കഴിഞ്ഞ ബുക്കിംഗുകൾ":"Past Bookings");
   addText(panel,"h2","my-booking-group-title",groupTitle);
   const groupList=document.createElement("div");groupList.className="my-bookings-list";
   group.items.forEach(booking=>{
    const card=document.createElement("article");card.className="my-booking-card";
    const heading=document.createElement("div");heading.className="my-booking-card-heading";
    const event=booking.event||{};addText(heading,"h2","",event.title||"TROYATRUNE experience");
    const state=addText(heading,"span","booking-status",String(booking.booking_status||"pending").replace(/_/g," "));if(booking.booking_status==="confirmed")state.classList.add("confirmed");card.appendChild(heading);
    if(group.className==="past")addText(card,"span","past-booking-label",bookingsLang==="ml"?"പൂർത്തിയായ പരിപാടി":"Completed experience");
    const meta=document.createElement("div");meta.className="booking-meta";
    addMeta(meta,t.reference,booking.booking_reference);addMeta(meta,t.status,booking.booking_status);addMeta(meta,t.attendees,String(booking.attendee_count??0));
    addMeta(meta,t.total,Number(booking.total_amount||0)===0?t.free:"₹"+Number(booking.total_amount).toLocaleString("en-IN"));
    addMeta(meta,t.date,formatBookingDate(event.start_date));addMeta(meta,t.location,event.location||"—");card.appendChild(meta);
    addText(card,"h3","tickets-heading",t.tickets);
    const tickets=document.createElement("div");tickets.className="my-ticket-list";
    if(Array.isArray(booking.tickets)&&booking.tickets.length)booking.tickets.forEach(ticket=>tickets.appendChild(renderTicket(ticket,qrReady)));
    else addText(tickets,"p","no-ticket-details",t.noTickets);
    card.appendChild(tickets);groupList.appendChild(card);
   });
   panel.appendChild(groupList);panels.push({group,panel});
   const tab=document.createElement("button");tab.type="button";tab.className="my-booking-tab";tab.textContent=group.className==="active"?(bookingsLang==="ml"?"Upcoming":"Upcoming"):(bookingsLang==="ml"?"Past":"Past");
   tab.setAttribute("role","tab");tab.setAttribute("aria-controls",panel.id);
   tab.addEventListener("click",()=>activateBookingTab(group.className));
   tabs.appendChild(tab);group.tab=tab;
  });
  function activateBookingTab(which){
   panels.forEach(({group,panel})=>{const selected=group.className===which;panel.hidden=!selected;group.tab.classList.toggle("is-active",selected);group.tab.setAttribute("aria-selected",selected?"true":"false");group.tab.tabIndex=selected?0:-1;});
  }
  list.appendChild(tabs);panels.forEach(({panel})=>list.appendChild(panel));
  activateBookingTab(panels.some(item=>item.group.className==="active")?"active":"past");
 }catch(error){status.hidden=false;status.textContent=bookingText[bookingsLang].error+(error.message||"Unknown error");}
 finally{button.disabled=false;}
}loadMyBookings();