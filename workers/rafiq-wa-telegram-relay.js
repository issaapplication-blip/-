const PID="1324609540731383",MANAGER="96170600157",TTL=604800,SEEN=86400;
const FAQ="4c97dfc0-6981-4505-804e-49d5bfd6e6a0",REVIEW="fa6e677b-d0b4-469a-8203-7488b30bd0a9";
export default {async fetch(req,env,ctx){
 const u=new URL(req.url);
 if(req.method==="GET"&&u.pathname==="/health")return Response.json({service:"rafiq-wa-telegram-relay",status:env.KAPSO_API_KEY&&env.KAPSO_WEBHOOK_SECRET&&env.REPLY_MAP?"ready":"needs_configuration",workflow:"whatsapp_intake_manager_approval",manager_reports:"whatsapp_only",manager_phone:"+96170600157",telegram_reporting:false,patient_data_storage:"cloudflare_kv_ttl_7_days_no_media"},{headers:{"cache-control":"no-store"}});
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
}};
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
  const rawState=await e.REPLY_MAP.get("active:"+phone);
  if(rawState){const s=parse(rawState);if(s){s.last_customer_message_at=new Date().toISOString();await advance(s,txt,type,media,e);}await e.REPLY_MAP.put(seen,"done",{expirationTtl:SEEN});return;}
  const rev=await call(e,REVIEW,{direction:"inbound",message:txt,phone_number:"+"+phone,contact_name:name,message_type:type,conversation_id:String(c.id||""),source:"kapso_whatsapp_webhook"});
  if(rev?.record?.route_to_admin===true){await e.REPLY_MAP.put(seen,"done",{expirationTtl:SEEN});return;}
  const cat=category(txt);
  if(cat&&explicit(txt)){
   const s={request_id:rid(),customer_phone:phone,language:lang,category:cat,step:"name",full_name:"",age:"",area:"",service_details:"",prescription:"",prescription_type:"",prescription_image_received:false,status:"collecting",created_at:new Date().toISOString(),last_customer_message_at:new Date().toISOString()};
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
 if(/(كم السعر|السعر|price|how much|prix|tarif)/i.test(x)){await send(e,s.customer_phone,"لا نعلن أي سعر قبل موافقة المدير. أكمل البيانات المطلوبة أولاً.");await send(e,s.customer_phone,prompt(s));return;}
 if(media&&type==="image")s.prescription_image_received=true;
 if(!x&&media){await send(e,s.customer_phone,"وصلت الصورة. اكتب الإجابة المطلوبة أيضاً. لا نفسر الوصفات أو النتائج الطبية.");return;}
 if(s.step==="name"){if(x.length<2||x.length>100||/\d{5,}/.test(x)){await send(e,s.customer_phone,"يرجى كتابة الاسم الكامل.");return;}s.full_name=x;s.step="age";}
 else if(s.step==="age"){const n=Number((x.match(/\d{1,3}/)||[])[0]);if(!Number.isInteger(n)||n<0||n>120){await send(e,s.customer_phone,"أدخل العمر بالأرقام فقط.");return;}s.age=String(n);s.step="area";}
 else if(s.step==="area"){if(x.length<2||x.length>100){await send(e,s.customer_phone,"اكتب منطقة السكن أو البلدة.");return;}s.area=x;s.step="details";}
 else if(s.step==="details"){if(x.length<2||x.length>1000){await send(e,s.customer_phone,"اكتب تفاصيل الخدمة المطلوبة بوضوح.");return;}s.service_details=x;s.step="prescription";}
 else if(s.step==="prescription"){if(/^(نعم|اي|إي|موجود|yes|y|oui)$/i.test(x)){s.prescription="yes";s.step="prescription_type";}else if(/^(لا|كلا|مش موجود|no|n|non)$/i.test(x)){s.prescription="no";s.step="complete";}else{await send(e,s.customer_phone,"هل توجد روشتة أو وصفة طبية؟ أجب بنعم أو لا.");return;}}
 else if(s.step==="prescription_type"){s.prescription_type=x.slice(0,500);if(media)s.prescription_image_received=true;s.step="complete";}
 if(s.step==="complete"){s.status="pending_manager_retry";s.submitted_at=new Date().toISOString();await e.REPLY_MAP.put("request:"+s.request_id,JSON.stringify(s),{expirationTtl:TTL});await e.REPLY_MAP.put("active:"+s.customer_phone,JSON.stringify(s),{expirationTtl:TTL});await report(s,e);return;}
 await e.REPLY_MAP.put("active:"+s.customer_phone,JSON.stringify(s),{expirationTtl:TTL});await send(e,s.customer_phone,prompt(s));
}
async function report(s,e){
 const cat={laboratory:"مختبرات / Laboratory",radiology:"أشعة وتصوير / Radiology",physiotherapy:"علاج فيزيائي / Physiotherapy",equipment:"معدات طبية / Medical equipment"};
 const msg=["RAFIQ | طلب جديد للمراجعة الإدارية","رقم الطلب: "+s.request_id,"الاسم الكامل: "+s.full_name,"العمر: "+s.age,"منطقة السكن: "+s.area,"الاختصاص: "+cat[s.category],"تفاصيل الخدمة: "+s.service_details,"توجد روشتة: "+(s.prescription==="yes"?"نعم":"لا"),"تفاصيل الروشتة: "+(s.prescription_type||"غير متوفر"),"صورة مرفقة: "+(s.prescription_image_received?"نعم (لم يتم تخزين الصورة)":"لا"),"رقم العميل: +"+s.customer_phone,"\nللموافقة أرسل رسالة واحدة:","APPROVE "+s.request_id,"OPTIONS:","1|اسم المركز|الخصم المعتمد|السعر النهائي المعتمد|العنوان الكامل|رابط صورة QR HTTPS","2|اسم مركز آخر|الخصم المعتمد|السعر النهائي المعتمد|العنوان الكامل|رابط صورة QR HTTPS","للرفض: REJECT "+s.request_id+" ثم سبب الرفض"
