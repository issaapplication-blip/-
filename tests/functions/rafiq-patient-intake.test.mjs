import test from "node:test";
import assert from "node:assert/strict";
import { processPatientIntake } from "../../src/agent/rafiq-patient-intake.js";

const now = "2026-12-25T10:00:00Z";
const centers = [
  {id:"lab-a",name:"مختبر ألف",approved:true,published:true,active:true,specialty:"laboratory",
   services:[{specialty:"laboratory",name:"CBC",approved:true,published:true,base_price:20,currency:"USD",discount_type:"percentage",discount_value:10,public_discount_label:"خصم 10%",valid_from:"2026-01-01T00:00:00Z",valid_until:"2027-01-01T00:00:00Z"}]},
  {id:"lab-b",name:"مختبر باء",approved:true,published:true,active:true,specialty:"laboratory",
   services:[{specialty:"laboratory",name:"CBC",approved:true,published:true,base_price:25,currency:"USD",discount_type:"fixed",discount_value:3,public_discount_label:"حسم 3$"}]},
  {id:"lab-hidden",name:"مختبر غير منشور",approved:true,published:false,active:true,specialty:"laboratory",
   services:[{specialty:"laboratory",name:"CBC",approved:true,published:true,base_price:10,currency:"USD",discount_type:"none"}]}
];
function start() { return processPatientIntake({message:"أريد فحص CBC في مختبر",channel:"whatsapp",now_iso:now,approved_centers:centers}); }
function turn(session,message,extra={}) { return processPatientIntake({session,message,channel:"whatsapp",now_iso:now,approved_centers:centers,...extra}); }

test("recognizes supported service and asks one question at a time",()=>{
 const r=start(); assert.equal(r.session.current_field,"full_name"); assert.match(r.reply,/اسمك الكامل/);
});
test("does not intercept unrelated messages",()=>assert.equal(processPatientIntake({message:"مرحبا"}).handled,false));
test("rejects image or medical file attachments without retaining them",()=>{
 const r=processPatientIntake({message:"Image attached (prescription) [Size: 1MB] URL: https://x.test/a"}); assert.equal(r.action,"text_only_required"); assert.equal(r.session,null);
});
test("emergency overrides intake",()=>assert.equal(processPatientIntake({message:"ضيق تنفس"}).action,"emergency_redirect"));
test("validates age and proceeds through fields",()=>{
 let s=start().session; s=turn(s,"محمد").session; assert.equal(s.current_field,"age");
 const bad=turn(s,"صفر",{}); assert.equal(bad.action,"validation_retry");
 s=turn(s,"35").session; s=turn(s,"طرابلس").session; assert.equal(s.current_field,"service_details");
});
test("shows only approved published matching centers and their public discount labels",()=>{
 let s=start().session; s=turn(s,"محمد").session; s=turn(s,"35").session; s=turn(s,"طرابلس").session;
 const r=turn(s,"CBC"); assert.equal(r.action,"choose_center"); assert.equal(r.center_choices.length,2);
 assert.match(r.reply,/خصم 10%/); assert.doesNotMatch(r.reply,/مختبر غير منشور/);
});
test("center selection creates manager-only proposed quote; does not expose final price",()=>{
 let s=start().session; for (const v of ["محمد","35","طرابلس"]) s=turn(s,v).session;
 let r=turn(s,"CBC"); s=r.session; r=turn(s,"1",{customer_phone:"+96170000000"});
 assert.equal(r.action,"manager_review_required"); assert.equal(r.manager_report.pricing.proposed_final_price,18);
 assert.equal(r.final_price_disclosed,false); assert.equal(r.barcode_issued,false);
 assert.equal(r.manager_report.selected_center.id,"lab-a");
});
test("a different center uses its own price and discount",()=>{
 let s=start().session; for (const v of ["محمد","35","طرابلس"]) s=turn(s,v).session;
 let r=turn(s,"CBC"); r=turn(r.session,"2",{customer_phone:"+96170000000"});
 assert.equal(r.manager_report.pricing.proposed_final_price,22);
 assert.equal(r.manager_report.selected_center.id,"lab-b");
});
test("missing center catalogue blocks rather than inventing a provider",()=>{
 let s=start().session; for (const v of ["محمد","35","طرابلس"]) s=turn(s,v).session;
 const r=processPatientIntake({session:s,message:"CBC",now_iso:now,approved_centers:[]});
 assert.equal(r.needs_center_catalog,true); assert.equal(r.session.status,"collecting");
});
test("telegram produces customer-initiated wa.me link and never auto-forwards",()=>{
 let r=processPatientIntake({message:"أريد فحص CBC في مختبر",channel:"telegram",now_iso:now,approved_centers:centers});
 let s=r.session; for (const v of ["محمد","35","طرابلس","CBC"]) s=processPatientIntake({session:s,message:v,channel:"telegram",now_iso:now,approved_centers:centers}).session;
 const result=processPatientIntake({session:s,message:"1",channel:"telegram",now_iso:now,approved_centers:centers,customer_phone:"+96170000000"});
 assert.equal(result.action,"customer_initiated_whatsapp_link");
 assert.equal(result.automatic_forward,false);
 assert.match(result.reply,/wa.me\/96181506299\?text=/);
});
test("duplicate message IDs are ignored",()=>{
 let s=start().session; let r=processPatientIntake({session:s,message:"محمد",message_id:"m1",now_iso:now,approved_centers:centers});
 r=processPatientIntake({session:r.session,message:"اسم آخر",message_id:"m1",now_iso:now,approved_centers:centers});
 assert.equal(r.action,"duplicate_ignored"); assert.equal(r.session.fields.full_name,"محمد");
});
test("expired offer cannot be used to show discount or calculate quote",()=>{
 const expired=[{...centers[0],services:[{...centers[0].services[0],valid_until:"2026-01-01T00:00:00Z"}]}];
 const r=processPatientIntake({message:"أريد فحص CBC في مختبر",approved_centers:expired,now_iso:now});
 let s=r.session; for(const v of ["محمد","35","طرابلس"]) s=processPatientIntake({session:s,message:v,approved_centers:expired,now_iso:now}).session;
 const next=processPatientIntake({session:s,message:"CBC",approved_centers:expired,now_iso:now});
 assert.deepEqual(next.center_choices,[]); assert.equal(next.needs_center_catalog,true);
});

for (const [message,specialty,expected] of [
 ["أريد أشعة MRI","radiology",/نوع التصوير/],
 ["أريد علاج فيزيائي","physiotherapy",/نوع جلسات/],
 ["أريد معدات طبية","medical_equipment",/اسم الجهاز/],
 ["أريد فحص مخبري","laboratory",/أسماء الفحوصات/]
]) {
 test("collects specialty-specific details for "+specialty,()=>{
  let s=processPatientIntake({message,now_iso:now}).session;
  s=processPatientIntake({session:s,message:"ليلى",now_iso:now}).session;
  s=processPatientIntake({session:s,message:"42",now_iso:now}).session;
  const r=processPatientIntake({session:s,message:"بيروت",now_iso:now});
  assert.equal(r.session.current_field,"service_details");
  assert.match(r.reply,expected);
 });
}

test("releases center choices when the approved catalogue becomes available later",()=>{
 let s=processPatientIntake({message:"أريد فحص CBC في مختبر",channel:"whatsapp",now_iso:now,approved_centers:[]}).session;
 for(const v of ["محمد","35","طرابلس"]) s=processPatientIntake({session:s,message:v,now_iso:now,approved_centers:[]}).session;
 s=processPatientIntake({session:s,message:"CBC",now_iso:now,approved_centers:[]}).session;
 const list=processPatientIntake({session:s,message:"هل ظهرت المراكز؟",now_iso:now,approved_centers:centers});
 assert.equal(list.action,"choose_center");
 assert.equal(list.center_choices.length,2);
 const selected=processPatientIntake({session:list.session,message:"1",now_iso:now,approved_centers:centers,customer_phone:"+96170000000"});
 assert.equal(selected.action,"manager_review_required");
});

test("does not list a center that matches only part of a multi-test laboratory request",()=>{
 let s=processPatientIntake({message:"أريد فحص CBC في مختبر",now_iso:now,approved_centers:centers}).session;
 for(const v of ["محمد","35","طرابلس"]) s=processPatientIntake({session:s,message:v,now_iso:now,approved_centers:centers}).session;
 const r=processPatientIntake({session:s,message:"CBC و Vitamin D",now_iso:now,approved_centers:centers});
 assert.equal(r.needs_center_catalog,true);
 assert.deepEqual(r.center_choices,[]);
});
test("multi-service requests are sent for manager line-item review, never partially auto-priced",()=>{
 const both=[{...centers[0],services:[...centers[0].services,{specialty:"laboratory",name:"Vitamin D",approved:true,published:true,base_price:15,currency:"USD",discount_type:"percentage",discount_value:5,public_discount_label:"خصم 5%"}]}];
 let s=processPatientIntake({message:"أريد فحص CBC في مختبر",now_iso:now,approved_centers:both}).session;
 for(const v of ["محمد","35","طرابلس"]) s=processPatientIntake({session:s,message:v,now_iso:now,approved_centers:both}).session;
 let r=processPatientIntake({session:s,message:"CBC و Vitamin D",now_iso:now,approved_centers:both});
 assert.equal(r.action,"choose_center");
 r=processPatientIntake({session:r.session,message:"1",now_iso:now,approved_centers:both,customer_phone:"+96170000000"});
 assert.equal(r.action,"manager_review_required");
 assert.equal(r.manager_report.pricing.status,"multiple_service_lines_require_manager_review");
 assert.equal(r.manager_report.pricing.proposed_final_price,undefined);
});

test("does not price a near-match service name without an explicit catalogue alias",()=>{
 const near=[{...centers[0],services:[{...centers[0].services[0],name:"CBC + ESR"}]}];
 let s=processPatientIntake({message:"أريد فحص CBC في مختبر",now_iso:now,approved_centers:near}).session;
 for(const v of ["محمد","35","طرابلس"]) s=processPatientIntake({session:s,message:v,now_iso:now,approved_centers:near}).session;
 const r=processPatientIntake({session:s,message:"CBC",now_iso:now,approved_centers:near});
 assert.equal(r.needs_center_catalog,true);
 assert.deepEqual(r.center_choices,[]);
});


test("recognizes English laboratory requests and keeps the conversation in English",()=>{
 const r=processPatientIntake({message:"I need a blood test at a laboratory",language:"en",now_iso:now,approved_centers:centers});
 assert.equal(r.session.specialty,"laboratory");
 assert.equal(r.session.language,"en");
 assert.match(r.reply,/full name/i);
});
test("recognizes French laboratory requests and keeps the conversation in French",()=>{
 const r=processPatientIntake({message:"Je voudrais faire une prise de sang dans un laboratoire",language:"fr",now_iso:now,approved_centers:centers});
 assert.equal(r.session.specialty,"laboratory");
 assert.equal(r.session.language,"fr");
 assert.match(r.reply,/nom complet/i);
});
test("recognizes common English imaging modalities without treating them as diagnoses",()=>{
 for(const message of ["I need an MRI scan","I need a CT scan","I need an ultrasound","I need a mammogram","I need an X-ray"]) {
  const r=processPatientIntake({message,language:"en",now_iso:now});
  assert.equal(r.session.specialty,"radiology",message);
 }
});
test("recognizes common French imaging modalities",()=>{
 for(const message of ["Je dois faire une IRM","Je dois faire un scanner","Je dois faire une échographie","Je dois faire une radiographie","Je dois faire une mammographie"]) {
  const r=processPatientIntake({message,language:"fr",now_iso:now});
  assert.equal(r.session.specialty,"radiology",message);
 }
});
test("recognizes English physiotherapy and medical equipment requests",()=>{
 assert.equal(processPatientIntake({message:"I need physiotherapy sessions",language:"en"}).session.specialty,"physiotherapy");
 assert.equal(processPatientIntake({message:"I need to rent a wheelchair",language:"en"}).session.specialty,"medical_equipment");
});
test("recognizes French physiotherapy and medical equipment requests",()=>{
 assert.equal(processPatientIntake({message:"Je cherche des séances de kinésithérapie",language:"fr"}).session.specialty,"physiotherapy");
 assert.equal(processPatientIntake({message:"Je souhaite louer un fauteuil roulant",language:"fr"}).session.specialty,"medical_equipment");
});
test("uses the session language for subsequent intake questions",()=>{
 let s=processPatientIntake({message:"I need a blood test",language:"en",now_iso:now}).session;
 let r=processPatientIntake({session:s,message:"John Smith",language:"en",now_iso:now});
 assert.match(r.reply,/(age|how old)/i);
 assert.equal(r.session.language,"en");
});
test("does not translate a medical service into an unapproved price catalogue alias",()=>{
 const r=processPatientIntake({message:"I need a complete blood count at a lab",language:"en",now_iso:now,approved_centers:centers});
 let s=r.session;
 for(const v of ["John Smith","35","Beirut"]) s=processPatientIntake({session:s,message:v,language:"en",now_iso:now,approved_centers:centers}).session;
 const next=processPatientIntake({session:s,message:"complete blood count",language:"en",now_iso:now,approved_centers:centers});
 assert.equal(next.needs_center_catalog,true);
 assert.deepEqual(next.center_choices,[]);
});


test("asks English-specific imaging details after collecting identity fields",()=>{
 let s=processPatientIntake({message:"I need an MRI scan",language:"en",now_iso:now}).session;
 s=processPatientIntake({session:s,message:"Jane Smith",now_iso:now}).session;
 s=processPatientIntake({session:s,message:"41",now_iso:now}).session;
 const r=processPatientIntake({session:s,message:"Beirut",now_iso:now});
 assert.equal(r.session.current_field,"service_details");
 assert.match(r.reply,/imaging examination/i);
});
test("asks French-specific laboratory details after collecting identity fields",()=>{
 let s=processPatientIntake({message:"Je voudrais une prise de sang",language:"fr",now_iso:now}).session;
 s=processPatientIntake({session:s,message:"Jean Dupont",now_iso:now}).session;
 s=processPatientIntake({session:s,message:"41",now_iso:now}).session;
 const r=processPatientIntake({session:s,message:"Beyrouth",now_iso:now});
 assert.equal(r.session.current_field,"service_details");
 assert.match(r.reply,/examens de laboratoire/i);
});
test("detects French language when no language hint is supplied",()=>{
 const r=processPatientIntake({message:"Je cherche des séances de kinésithérapie",now_iso:now});
 assert.equal(r.session.language,"fr");
 assert.match(r.reply,/nom complet/i);
});
test("localizes emergency safety response in French",()=>{
 const r=processPatientIntake({message:"J'ai une douleur thoracique et une difficulté à respirer",language:"fr"});
 assert.equal(r.action,"emergency_redirect");
 assert.match(r.reply,/urgence/i);
});
test("localizes emergency safety response in English",()=>{
 const r=processPatientIntake({message:"I have severe chest pain and cannot breathe",language:"en"});
 assert.equal(r.action,"emergency_redirect");
 assert.match(r.reply,/emergency medical services/i);
});


test("recognizes French NFS and common English laboratory acronyms as laboratory requests",()=>{
 assert.equal(processPatientIntake({message:"Je dois faire une NFS",language:"fr"}).session.specialty,"laboratory");
 assert.equal(processPatientIntake({message:"I need a PSA blood test",language:"en"}).session.specialty,"laboratory");
});
