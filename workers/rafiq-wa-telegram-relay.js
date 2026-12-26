const PID="1324609540731383",MANAGER="96170600157",TTL=2592000,SEEN=86400;
const FAQ="4c97dfc0-6981-4505-804e-49d5bfd6e6a0",REVIEW="fa6e677b-d0b4-469a-8203-7488b30bd0a9";
export default {async fetch(req,env,ctx){
 const u=new URL(req.url);
 if(req.method==="GET"&&u.pathname==="/health")return Response.json({service:"rafiq-wa-telegram-relay",status:"ok"},{headers:{"cache-control":"no-store"}});
 if(u.pathname==="/telegram-report")return Response.json({ok:false,error:"telegram_reporting_disabled"},{status:410});
 if(req.method!=="POST")return new Response("method_not_allowed",{status:405});
 if(u.pathname!=="/")return new Response("not_found",{status:404});
 if(!env.KAPSO_API_KEY||!env.KAPSO_WEBHOOK_SECRET||!env.REPLY_MAP)return Response.json({error:"configuration_incomplete"},{status:503});
 const raw=await req.arrayBuffer();if(raw.byteLength>65536)return new Response("payload_too_large",{status:413});
 if(!await verify(raw,req.headers.get("x-webhook-signature")||"",env.KAPSO_WEBHOOK_SECRET))return new Response("invalid_signature",{status:401});
 let b;try{b=JSON.parse(new TextDecoder().decode(raw));}catch{return new Response("invalid_json",{status:400});}
 if(req.headers.get("x-webhook-event")!=="whatsapp.message.received")return Response.json({ok:true,ignored:"event_type"});
 const ps=(req.headers.get("x-webhook-batch")==="true"||b.batch===true)&&Array.isArray(b.data)?b.data:[b];
 const accepted=ps.filter(p=>(p.phone_number_id||p.conversation?.phone_number_id)===PID&&p.message?.kapso?.direction==="inbound").length;
 ctx.waitUntil(Promise.all(ps.slice(0,50).map(p=>process(p,env).catch(()=>null))));
 return Response.json({ok:true,accepted,processing:"background"});
 },
 async scheduled(controller,env,ctx){ctx.waitUntil(sendDueFollowups(env));}
};
async function process(p,e){
 if((p.phone_number_id||p.conversation?.phone_number_id)!==PID)return;
 const m=p.message||{};if(m.kapso?.direction!=="inbound")return;
 const c=p.conversation||{},phone=digits(c.phone_number||m.from||"");if(!/^\d{8,15}$/.test(phone))return;
 const seen="seen:"+String(m.id||phone+":"+m.timestamp);if(await e.REPLY_MAP.get(seen))return;
 await e.REPLY_MAP.put(seen,"processing",{expirationTtl:300});
 try{
  const txt=typeof m.text?.body==="string"?m.text.body.trim():String(m.kapso?.content||"").trim();
  const type=String(m.type||"text").toLowerCase(),media=m.kapso?.has_media===true||["image","document","video","audio"].includes(type);
  const lang=language(txt),name=String(c.contact_name||c.username||"").slice(0,100);
  if(phone===MANAGER){await manager(txt,e);await e.REPLY_MAP.put(seen,"done",{expirationTtl:SEEN});return;}
  if(await captureFeedback(phone,txt,e)){await e.REPLY_MAP.put(seen,"done",{expirationTtl:SEEN});return;}
  const rawState=await e.REPLY_MAP.get("active:"+phone);
  if(rawState){const s=parse(rawState);if(s){s.last_customer_message_at=new Date().toISOString();await advance(s,txt,type,media,e);}await e.REPLY_MAP.put(seen,"done",{expirationTtl:SEEN});return;}
  const rev=await call(e,REVIEW,{direction:"inbound",message:txt,phone_number:"+"+phone,contact_name:name,message_type:type,conversation_id:String(c.id||""),source:"kapso_whatsapp_webhook"});
  if(rev?.record?.route_to_admin===true){await e.REPLY_MAP.put(seen,"done",{expirationTtl:SEEN});return;}
  const cat=category(txt);
  if(cat&&explicit(txt)){
   const s={request_id:rid(),customer_phone:phone,language:lang,category:cat,step:"consent",consent:false,full_name:"",age:"",area:"",service_details:"",prescription:"",prescription_type:"",prescription_image_received:false,status:"collecting",created_at:new Date().toISOString(),last_customer_message_at:new Date().toISOString()};
   await e.REPLY_MAP.put("active:"+phone,JSON.stringify(s),{expirationTtl:TTL});await send(e,phone,prompt(s));await e.REPLY_MAP.put(seen,"done",{expirationTtl:SEEN});return;
  }
  const f=await call(e,FAQ,{message:txt||(media?"وصلني مرفق.":"")});
  let reply=String(f?.reply||"").trim().replace(/https:\/\/t\.me\/RAFIQ_Care_Bot/gi,"https://wa.me/96181506299");
  await send(e,phone,(reply||fallback(lang)).slice(0,3900));await e.REPLY_MAP.put(seen,"done",{expirationTtl:SEEN});
 }catch(err){await e.REPLY_MAP.delete(seen);console.error(JSON.stringify({event:"rafiq_processing_failed",type:err?.name||"Error"}));}
}
async function advance(s,x,type,media,e){
 if(s.status==="awaiting_customer_choice"){await chooseCenter(s,x,e);return;}
 if(s.status==="pending_manager_retry"){await report(s,e);return;}
 if(/^(إلغاء|الغاء|cancel|stop)$/i.test(x)){await e.REPLY_MAP.delete("active:"+s.customer_phone);await e.REPLY_MAP.delete("request:"+s.request_id);await send(e,s.customer_phone,"تم إلغاء الطلب. يمكنك بدء طلب جديد في أي وقت.");return;}
 if(s.step==="consent"){if(/^(نعم|موافق|موافقة|yes|oui|agree)$/i.test(x)){s.consent=true;s.step="name";}else if(/^(لا|كلا|no|non|رفض)$/i.test(x)){await e.REPLY_MAP.delete("active:"+s.customer_phone);await send(e,s.customer_phone,"لن نجمع بيانات الطلب دون موافقتك. يمكنك التواصل مع RAFIQ عند الحاجة: https://wa.me/96181506299");return;}else{await send(e,s.customer_phone,prompt(s));return;}}
 if(/(كم السعر|السعر|price|how much|prix|tarif)/i.test(x)){await send(e,s.customer_phone,"لا نعلن أي سعر قبل موافقة المدير. أكمل البيانات المطلوبة أولاً.");await send(e,s.customer_phone,prompt(s));return;}
 if(media&&type==="image")s.prescription_image_received=true;
 if(!x&&media){await send(e,s.customer_phone,"وصلت الصورة. اكتب الإجابة المطلوبة أيضاً. لا نفسر الوصفات أو النتائج الطبية.");return;}
 if(s.step==="name"){if(x.length<2||x.length>100||/\d{5,}/.test(x)){await send(e,s.customer_phone,"يرجى كتابة الاسم الكامل.");return;}s.full_name=x;s.step="age";}
 else if(s.step==="age"){const n=parseAge(x);if(n===null){await send(e,s.customer_phone,"أدخل العمر بالأرقام فقط، من 0 إلى 120.");return;}s.age=String(n);s.step="area";}
 else if(s.step==="area"){if(x.length<2||x.length>100){await send(e,s.customer_phone,"اكتب منطقة السكن أو البلدة.");return;}s.area=x;s.step="details";}
 else if(s.step==="details"){if(x.length<2||x.length>1000){await send(e,s.customer_phone,"اكتب تفاصيل الخدمة المطلوبة بوضوح.");return;}s.service_details=x;s.step="prescription";}
 else if(s.step==="prescription"){if(/^(نعم|اي|إي|موجود|yes|y|oui)$/i.test(x)){s.prescription="yes";s.step="prescription_type";}else if(/^(لا|كلا|مش موجود|no|n|non)$/i.test(x)){s.prescription="no";s.step="complete";}else{await send(e,s.customer_phone,"هل توجد روشتة أو وصفة طبية؟ أجب بنعم أو لا.");return;}}
 else if(s.step==="prescription_type"){s.prescription_type=x.slice(0,500);if(media)s.prescription_image_received=true;s.step="complete";}
 if(s.step==="complete"){s.status="pending_manager_retry";s.submitted_at=new Date().toISOString();await e.REPLY_MAP.put("request:"+s.request_id,JSON.stringify(s),{expirationTtl:TTL});await e.REPLY_MAP.put("active:"+s.customer_phone,JSON.stringify(s),{expirationTtl:TTL});await report(s,e);return;}
 await e.REPLY_MAP.put("active:"+s.customer_phone,JSON.stringify(s),{expirationTtl:TTL});await send(e,s.customer_phone,prompt(s));
}
async function report(s,e){
 const cat={laboratory:"مختبرات / Laboratory",radiology:"أشعة وتصوير / Radiology",physiotherapy:"علاج فيزيائي / Physiotherapy",equipment:"معدات طبية / Medical equipment"};
 const msg=["RAFIQ | طلب جديد للمراجعة الإدارية","رقم الطلب: "+s.request_id,"الاسم الكامل: "+s.full_name,"العمر: "+s.age,"منطقة السكن: "+s.area,"الاختصاص: "+cat[s.category],"تفاصيل الخدمة: "+s.service_details,"توجد روشتة: "+(s.prescription==="yes"?"نعم":"لا"),"تفاصيل الروشتة: "+(s.prescription_type||"غير متوفر"),"صورة مرفقة: "+(s.prescription_image_received?"نعم (لم يتم تخزين الصورة)":"لا"),"رقم العميل: +"+s.customer_phone,"\nلمراجعة السعر أرسل رسالة واحدة:","REVIEW "+s.request_id,"OPTIONS:","1|اسم المركز|السعر الأساسي|نسبة الخصم|العملة USD أو LBP|العنوان الكامل|رابط صورة QR HTTPS","2|اسم مركز آخر|السعر الأساسي|نسبة الخصم|العملة USD أو LBP|العنوان الكامل|رابط صورة QR HTTPS","بعد مراجعة الحساب أرسل APPROVE "+s.request_id+" أو REJECT "+s.request_id].join("\n").slice(0,3900);
 try{await send(e,MANAGER,msg);}catch{s.status="pending_manager_retry";await e.REPLY_MAP.put("active:"+s.customer_phone,JSON.stringify(s),{expirationTtl:TTL});await send(e,s.customer_phone,"طلبك محفوظ مؤقتاً لكن تعذر إيصال التقرير للمدير. أرسل رسالة قصيرة لإعادة المحاولة. رقم الطلب: "+s.request_id);return;}
 s.status="pending_manager";await e.REPLY_MAP.put("request:"+s.request_id,JSON.stringify(s),{expirationTtl:TTL});await e.REPLY_MAP.delete("active:"+s.customer_phone);
 try{await send(e,s.customer_phone,"اكتملت بيانات طلبك وأُرسل إلى المدير. لن يصلك سعر أو مركز قبل موافقته. رقم الطلب: "+s.request_id);}catch{console.error(JSON.stringify({event:"customer_ack_failed",request_id:s.request_id}));}
}
async function manager(x,e){
 const done=x.match(/^COMPLETE\s+(RFQ-[A-Z0-9]{6})\b/i),a=x.match(/^APPROVE\s+(RFQ-[A-Z0-9]{6})\b/i),v=x.match(/^REVIEW\s+(RFQ-[A-Z0-9]{6})\b/i),r=x.match(/^(?:REJECT|رفض)\s+(RFQ-[A-Z0-9]{6})\b/i),rs=x.match(/^RESEND\s+(RFQ-[A-Z0-9]{6})\b/i);
 if(!done&&!a&&!v&&!r&&!rs)return;
 const id=(done||a||v||r||rs)[1].toUpperCase(),s=parse(await e.REPLY_MAP.get("request:"+id));
 if(!s){await send(e,MANAGER,"الطلب "+id+" غير موجود أو انتهت صلاحيته.");return;}
 if(done){
  if(s.status!=="approved"){await send(e,MANAGER,"لا يمكن تسجيل اكتمال الخدمة قبل اعتماد المركز للطلب "+id+".");return;}
  s.status="service_completed";s.service_completed_at=new Date().toISOString();s.followup_due_at=new Date(Date.now()+72*60*60*1000).toISOString();
  await savePatientService(s,e);await e.REPLY_MAP.put("request:"+id,JSON.stringify(s),{expirationTtl:TTL});
  await send(e,s.customer_phone,"سجّلنا اكتمال الخدمة عبر RAFIQ. بعد 72 ساعة سنرسل إليك رسالة قصيرة لمعرفة مدى رضاك عن الخدمة والمركز، وأي اقتراحات أو ملاحظات. يمكنك إيقاف المتابعة بكتابة STOP.");
  await send(e,MANAGER,"تم تسجيل اكتمال الخدمة للطلب "+id+". ستُرسل متابعة الرضا بعد 72 ساعة.");return;
 }
 if(r){
  if(!["pending_manager","awaiting_manager_confirmation","awaiting_customer_choice"].includes(s.status)){await send(e,MANAGER,"لا يمكن رفض الطلب "+id+" في حالته الحالية.");return;}
  s.status="rejected";await e.REPLY_MAP.put("request:"+id,JSON.stringify(s),{expirationTtl:TTL});await e.REPLY_MAP.delete("active:"+s.customer_phone);
  await send(e,s.customer_phone,"بعد مراجعة الإدارة، لم تتم الموافقة على الطلب حالياً. تواصل مع RAFIQ: https://wa.me/96181506299");await send(e,MANAGER,"تم تسجيل رفض الطلب "+id+".");return;
 }
 if(v){
  if(s.status!=="pending_manager"){await send(e,MANAGER,"الطلب "+id+" ليس بانتظار مراجعة الأسعار.");return;}
  const section=x.split(/(?:^|\n)\s*OPTIONS\s*:\s*/i)[1]||"",rows=section.split(/\r?\n/).map(z=>z.trim()).filter(Boolean),options=[];
  for(const row of rows){
   const p=row.split("|").map(z=>z.trim());if(p.length!==7)continue;
   const n=Number(p[0]),center=p[1],base=Number(p[2]),discount=Number(p[3]),currency=p[4].toUpperCase(),address=p[5],qr=p[6];let u;try{u=new URL(qr);}catch{}
   if(!Number.isInteger(n)||n<1||!center||!Number.isFinite(base)||base<=0||!Number.isFinite(discount)||discount<0||discount>100||!/^[A-Z]{3}$/.test(currency)||!address||!u||u.protocol!=="https:")continue;
   options.push({number:n,center:center.slice(0,150),base_price:base,discount_percent:discount,currency,final_price:calculateFinalPrice(base,discount,currency),address:address.slice(0,300),qr_url:u.toString()});
  }
  if(options.length<1||options.length>5||new Set(options.map(o=>o.number)).size!==options.length||options.some((o,i)=>o.number!==i+1)){
   await send(e,MANAGER,"بيانات الخيارات غير مكتملة. أرسل REVIEW "+id+" ثم OPTIONS: وبعدها سطر لكل مركز: الرقم|اسم المركز|السعر الأساسي رقم فقط|نسبة الخصم رقم من 0 إلى 100|العملة (USD أو LBP أو EUR)|العنوان الكامل|رابط صورة QR HTTPS. من 1 إلى 5 مراكز بأرقام متسلسلة.");return;
  }
  for(const o of options){let h;try{h=await fetch(o.qr_url,{method:"HEAD",redirect:"follow"});}catch{}
   if(!h?.ok||!/^image\/(png|jpeg|webp|gif)/i.test(h.headers.get("content-type")||"")){await send(e,MANAGER,"تعذر التحقق من صورة QR للمركز "+o.center+" في الطلب "+id+". لم يتم اعتماد الحساب.");return;}
  }
  s.status="pending_manager";s.options=options;s.calculated_at=new Date().toISOString();
  await e.REPLY_MAP.put("request:"+id,JSON.stringify(s),{expirationTtl:TTL});
  const summary=options.map(o=>o.number+". "+o.center+" | الأساسي: "+o.base_price+" "+o.currency+" | الخصم: "+o.discount_percent+"% | النهائي المحسوب: "+o.final_price+" | "+o.address);
  try{await send(e,MANAGER,"RAFIQ | مراجعة الحساب قبل إظهاره للعميل\nالطلب: "+id+"\n\n"+summary.join("\n\n")+"\n\nلم يُرسل أي سعر للعميل بعد. راجع الحساب ثم أرسل APPROVE "+id+" للموافقة النهائية أو REJECT "+id+" للرفض.");}catch{return;}
  s.status="awaiting_manager_confirmation";await e.REPLY_MAP.put("request:"+id,JSON.stringify(s),{expirationTtl:TTL});
  return;
 }
 if(rs&&s.status==="awaiting_customer_choice"){await deliverChoices(s,e);await send(e,MANAGER,"أُعيد إرسال خيارات المركز للعميل: "+id);return;}
 if(a){
  if(s.status!=="awaiting_manager_confirmation"){await send(e,MANAGER,"الطلب "+id+" لا يملك خيارات محسوبة بانتظار موافقتك النهائية. أرسل REVIEW أولاً.");return;}
  s.status="awaiting_customer_choice";s.options_approved_at=new Date().toISOString();
  await e.REPLY_MAP.put("request:"+id,JSON.stringify(s),{expirationTtl:TTL});
  await e.REPLY_MAP.put("active:"+s.customer_phone,JSON.stringify(s),{expirationTtl:TTL});
  try{await deliverChoices(s,e);await send(e,MANAGER,"تم اعتماد الحساب وإرسال المراكز والخصومات والأسعار المعتمدة للعميل ليختار مركزاً واحداً. الطلب: "+id);}
  catch{await send(e,MANAGER,"تم حفظ الموافقة للطلب "+id+" لكن تعذر إرسال قائمة المراكز للعميل. أعد المحاولة بعد مراجعة المحادثة.");}
 }
}
export function calculateFinalPrice(base,discount,currency){
 const digits=currency==="LBP"?0:2,scale=10**digits;
 const amount=Math.round((base*(1-discount/100)+Number.EPSILON)*scale)/scale;
 return amount.toFixed(digits)+" "+currency;
}
async function patientKey(phone){const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(String(phone)));return "patient:"+Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,"0")).join("");}
async function savePatientService(s,e){
 const key=await patientKey(s.customer_phone),p=parse(await e.REPLY_MAP.get(key))||{phone:s.customer_phone,full_name:s.full_name,area:s.area,services:[],created_at:new Date().toISOString()};
 p.full_name=s.full_name||p.full_name;p.area=s.area||p.area;p.updated_at=new Date().toISOString();
 const record={request_id:s.request_id,category:s.category,center:s.selected_center||"",completed_at:s.service_completed_at,followup_due_at:s.followup_due_at,followup_sent_at:null,feedback_text:null,feedback_received_at:null,status:"followup_scheduled"};
 const prior=p.services.find(x=>x.request_id===s.request_id);if(prior)Object.assign(prior,record);else p.services.push(record);
 p.services=p.services.slice(-30);await e.REPLY_MAP.put(key,JSON.stringify(p),{expirationTtl:TTL});
}
async function captureFeedback(phone,text,e){
 const key=await patientKey(phone),p=parse(await e.REPLY_MAP.get(key));if(!p?.services?.length)return false;
 const item=p.services.filter(x=>x.status==="awaiting_feedback").sort((a,b)=>String(a.followup_sent_at).localeCompare(String(b.followup_sent_at)))[0];if(!item)return false;
 item.feedback_text=String(text||"").slice(0,1000);item.feedback_received_at=new Date().toISOString();item.status="feedback_received";p.updated_at=new Date().toISOString();
 await e.REPLY_MAP.put(key,JSON.stringify(p),{expirationTtl:TTL});
 await send(e,phone,"شكراً لمشاركتك رأيك مع RAFIQ. تم تسجيل ملاحظتك لمراجعة جودة الخدمة والمركز. لن نطلب منك أي تفاصيل طبية.");
 await send(e,MANAGER,["RAFIQ | متابعة رضا مريض","رقم الطلب: "+item.request_id,"الاختصاص: "+item.category,"المركز: "+(item.center||"غير محدد"),"رقم العميل: +"+phone,"ملاحظة/تقييم العميل: "+item.feedback_text].join("\n").slice(0,3500));return true;
}
async function sendDueFollowups(e){
 let cursor,scanned=0;
 do{
  const page=await e.REPLY_MAP.list({prefix:"patient:",cursor,limit:100});cursor=page.cursor;
  for(const entry of page.keys||[]){
   const p=parse(await e.REPLY_MAP.get(entry.name));if(!p?.services)continue;let changed=false;
   for(const item of p.services){
    if(item.status!=="followup_scheduled"||!item.followup_due_at||Date.parse(item.followup_due_at)>Date.now())continue;
    await send(e,p.phone,"مرحباً "+(p.full_name||"بك")+"، نتابع معك بعد الخدمة التي حصلت عليها عبر RAFIQ لدى "+(item.center||"المركز المتعاون")+". ما مدى رضاك عن الخدمة؟ هل واجهت أي مشكلة مع المركز، أو لديك اقتراح لتحسين الخدمة أو إضافة اختصاص جديد؟ اكتب تقييمك وملاحظتك باختصار. لا ترسل نتائج أو معلومات طبية.");
    item.followup_sent_at=new Date().toISOString();item.status="awaiting_feedback";changed=true;
   }
   if(changed){p.updated_at=new Date().toISOString();await e.REPLY_MAP.put(entry.name,JSON.stringify(p),{expirationTtl:TTL});}
   scanned++;
  }
 }while(cursor&&scanned<1000);
}
async function deliverChoices(s,e){
 const rows=s.options.map(o=>o.number+". "+o.center+" | الخصم المعتمد: "+o.discount_percent+"% | السعر النهائي المعتمد: "+o.final_price+" | العنوان: "+o.address);
 await send(e,s.customer_phone,"اعتمدت إدارة RAFIQ الخيارات التالية لطلبك "+s.request_id+":\n\n"+rows.join("\n\n")+"\n\nاختر المركز بإرسال رقمه فقط (1 إلى "+s.options.length+"). الأسعار والخصومات أعلاه معتمدة من الإدارة.");
}
async function chooseCenter(s,x,e){
 const t=String(x||"").trim();
 if(/^(إلغاء|الغاء|cancel|stop)$/i.test(t)){await e.REPLY_MAP.delete("active:"+s.customer_phone);s.status="cancelled";await e.REPLY_MAP.put("request:"+s.request_id,JSON.stringify(s),{expirationTtl:TTL});await send(e,s.customer_phone,"تم إلغاء الطلب.");return;}
 let chosen=null;if(/^\d{1,2}$/.test(t))chosen=s.options.find(o=>o.number===Number(t));
 if(!chosen)chosen=s.options.find(o=>o.center.toLowerCase()===t.toLowerCase());
 if(!chosen){await deliverChoices(s,e);return;}
 const msg="تم اختيار المركز المعتمد لطلبك "+s.request_id+":\n"+chosen.center+"\nالسعر النهائي المعتمد: "+chosen.final_price+"\nالخصم المعتمد: "+chosen.discount_percent+"%"+"\nالعنوان الكامل: "+chosen.address+"\nأرفقنا رمز QR المعتمد من المركز. تحقق من اسم المركز والعنوان قبل الدفع.";
 await send(e,s.customer_phone,msg);
 try{await image(e,s.customer_phone,chosen.qr_url,"RAFIQ | "+chosen.center+" | "+s.request_id);}catch{await send(e,s.customer_phone,"تعذر عرض صورة QR كمرفق. رابط QR المعتمد: "+chosen.qr_url);}
 s.status="approved";s.selected_option=chosen.number;s.selected_center=chosen.center;s.selected_at=new Date().toISOString();
 await e.REPLY_MAP.put("request:"+s.request_id,JSON.stringify(s),{expirationTtl:TTL});await e.REPLY_MAP.delete("active:"+s.customer_phone);
 await send(e,MANAGER,"اختار العميل المركز رقم "+chosen.number+" ("+chosen.center+") للطلب "+s.request_id+". تم إرسال السعر المعتمد والعنوان ورمز QR أو رابطه.");
}
function prompt(s){
 const d={consent:"قبل المتابعة، هل توافق على استخدام بيانات التواصل والطلب الأساسية لمتابعة الخدمة والرضا لمدة 30 يوماً، مع حذفها تلقائياً؟ أجب نعم أو لا.",name:"اكتب الاسم الكامل كما تود تسجيله:",age:"ما عمرك؟ اكتب العمر بالأرقام فقط:",area:"ما منطقة السكن أو البلدة:",details:s.category==="laboratory"?"اذكر أسماء الفحوصات المخبرية المطلوبة (CBC أو TSH مثلاً):":s.category==="radiology"?"ما نوع التصوير المطلوب (MRI أو CT أو X-ray أو Ultrasound)؟":s.category==="physiotherapy"?"ما نوع العلاج الفيزيائي أو التأهيل المطلوب؟":"ما المعدة الطبية المطلوبة؟ شراء أم استئجار؟",prescription:"هل توجد روشتة أو وصفة طبية؟ أجب بنعم أو لا.",prescription_type:"اكتب نوع الروشتة أو الفحص المذكور فيها. يمكنك إرفاق صورة؛ لن نخزنها أو نفسرها."};
 const en={consent:"Before we continue, do you agree to use your basic contact and service-request details for service and satisfaction follow-up for 30 days, with automatic deletion? Reply yes or no.",name:"Please enter your full name:",age:"What is your age?",area:"What is your residence area or town?",details:"Describe the exact service or test required:",prescription:"Do you have a prescription? Reply yes or no.",prescription_type:"Describe the prescription or requested exam. You may attach an image; it will not be stored or interpreted."};
 const fr={consent:"Avant de continuer, acceptez-vous l’utilisation de vos coordonnées et des informations essentielles de votre demande pour le suivi du service et de votre satisfaction pendant 30 jours, avec suppression automatique ? Répondez oui ou non.",name:"Veuillez indiquer votre nom complet :",age:"Quel âge avez-vous ?",area:"Quelle est votre région ou ville de résidence ?",details:"Décrivez le service ou l'examen demandé :",prescription:"Avez-vous une ordonnance ? Répondez oui ou non.",prescription_type:"Décrivez l'ordonnance ou l'examen demandé. Vous pouvez joindre une image ; elle ne sera ni stockée ni interprétée."};
 return (s.language==="fr"?fr:s.language==="en"?en:d)[s.step]||d.name;
}
export function parseAge(value){const normalized=String(value||"").trim().replace(/[٠-٩]/g,d=>String("٠١٢٣٤٥٦٧٨٩".indexOf(d))).replace(/[۰-۹]/g,d=>String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)));if(!/^\d{1,3}$/.test(normalized))return null;const age=Number(normalized);return Number.isInteger(age)&&age>=0&&age<=120?age:null;}
export function category(x){const t=norm(x);if(/مختبر|تحاليل|تحليل|فحص دم|\bcbc\b|\btsh\b|laborator|blood test|lab test|analyse/.test(t))return"laboratory";if(/اشعه|تصوير|رنين|طبقي|\bmri\b|\birm\b|\bct\b|x[- ]?ray|radiolog|imagerie|scanner|radiographie|ultrasound/.test(t))return"radiology";if(/علاج فيزيائي|علاج طبيعي|فيزيو|physio|physical therapy|kinesitherapie|reeducation/.test(t))return"physiotherapy";if(/معدات طبيه|معدات طبية|كرسي متحرك|سرير طبي|جهاز طبي|medical equipment|wheelchair|hospital bed|matériel médical/.test(t))return"equipment";return null;}
export function explicit(x){return /(اريد|بدي|احتاج|عايز|ارغب|طلب|احجز|حجز|need|want|looking for|book|appointment|i'd like|je veux|je cherche|j'ai besoin)/i.test(norm(x));}
function norm(x){return String(x||"").normalize("NFKC").toLowerCase().replace(/[\u064B-\u065F\u0670\u0640]/g,"").replace(/[أإآٱ]/g,"ا").replace(/ى/g,"ي").replace(/\s+/g," ").trim();}
function language(x){if(/[\u0600-\u06FF]/.test(x||""))return"ar";if(/[àâçéèêëîïôûùüÿœæ]/i.test(x||"")||/\b(je|j'ai|nous|vous|bonjour|merci|laboratoire|ordonnance|prix|tarif)\b/i.test(x||""))return"fr";return"en";}
function field(x,k){for(const key of k.split("|")){const m=x.match(new RegExp("(?:^|\\n)\\s*"+key+"\\s*[:：=]\\s*(.+)","i"));if(m)return m[1].trim().split(/\n/)[0].slice(0,500);}return"";}
function fallback(l){return l==="fr"?"Votre message a été reçu. Contactez RAFIQ : https://wa.me/96181506299":l==="en"?"Your message was received. Contact RAFIQ: https://wa.me/96181506299":"وصل استفسارك. تواصل مع RAFIQ: https://wa.me/96181506299";}
function digits(x){return String(x||"").replace(/\D/g,"");}
function parse(x){try{return x?JSON.parse(x):null;}catch{return null;}}
function rid(){const a="ABCDEFGHJKLMNPQRSTUVWXYZ23456789",b=crypto.getRandomValues(new Uint8Array(6));return"RFQ-"+Array.from(b,x=>a[x%a.length]).join("");}
async function call(e,id,b){const r=await fetch("https://api.kapso.ai/platform/v1/functions/"+id+"/invoke",{method:"POST",headers:{"content-type":"application/json","X-API-Key":e.KAPSO_API_KEY},body:JSON.stringify(b)}),j=await r.json().catch(()=>({}));if(!r.ok)throw Error("kapso_function_"+r.status);return j?.data?.response||j?.response||j?.data||j;}
async function send(e,to,text){const r=await fetch("https://api.kapso.ai/meta/whatsapp/"+PID+"/messages",{method:"POST",headers:{"content-type":"application/json","X-API-Key":e.KAPSO_API_KEY},body:JSON.stringify({messaging_product:"whatsapp",recipient_type:"individual",to:digits(to),type:"text",text:{preview_url:false,body:text}})}),j=await r.json().catch(()=>({}));if(!r.ok||j.error||j.success===false)throw Error("whatsapp_send_"+r.status);return j;}
async function image(e,to,link,caption){const r=await fetch("https://api.kapso.ai/meta/whatsapp/"+PID+"/messages",{method:"POST",headers:{"content-type":"application/json","X-API-Key":e.KAPSO_API_KEY},body:JSON.stringify({messaging_product:"whatsapp",recipient_type:"individual",to:digits(to),type:"image",image:{link,caption}})}),j=await r.json().catch(()=>({}));if(!r.ok||j.error||j.success===false)throw Error("whatsapp_image_"+r.status);return j;}
async function verify(raw,sig,secret){if(!/^[a-f0-9]{64}$/i.test(sig))return false;const k=await crypto.subtle.importKey("raw",new TextEncoder().encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]),d=new Uint8Array(await crypto.subtle.sign("HMAC",k,raw));let diff=0;for(let i=0;i<d.length;i++){const h=d[i].toString(16).padStart(2,"0");diff|=h.charCodeAt(0)^sig.toLowerCase().charCodeAt(i*2);diff|=h.charCodeAt(1)^sig.toLowerCase().charCodeAt(i*2+1);}return diff===0;}
