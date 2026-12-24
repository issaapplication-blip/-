(() => {
'use strict';
const contacts = [
  { id: "c0", name: "Middle East Laboratories – Tripoli", phones: ["+961 81 463 485"] },
  { id: "c2", name: "Dagher Medical Laboratories", phones: ["+961 76 744 999"] },
  { id: "c11", name: "Wissam Mansour Laboratory", imaging: true, phones: ["26/690713"] },
  { id: "c13", name: "Midtown Medical Center – Laboratory", imaging: true, phones: ["+961 1 306 678", "+961 3 956 868"] },
  { id: "c14", name: "Midtown", phones: ["+961 81 812 242"] },
  { id: "c15", name: "CEMA – Advanced Medical Exploration Center", imaging: true, phones: ["+961 1 666 801", "+961 1 660 266"] },
  { id: "c16", name: "CEMA", imaging: true, phones: ["+961 78 837 501"] },
  { id: "c20", name: "Al Aman Laboratories", phones: ["+961 7 752 027"] },
  { id: "c22", name: "Fontana Laboratories", phones: ["+961 1 365 901"] },
  { id: "c31", name: "B Positive Medical Services", phones: ["+961 1 345677"] },
];
const STORAGE_KEY = 'rafig-lab-outreach-status-v1';
const statuses = ['لم يبدأ التواصل','تم فتح واتساب','تم إرسال الرسالة','بانتظار الرد','تم الرد','متابعة لاحقة','لا يرغب'];
const $ = id => document.getElementById(id);
const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const phoneDigits = phone => String(phone).replace(/\D/g, '');
const messageFor = name => `الموضوع: دعوة للتعاون مع منصة RAFIQ – إعلان مجاني لمختبركم

حضرة إدارة *${name}* المحترمين،

تحية طيبة من إدارة منصة *RAFIQ | رفيق*.

يسرّنا دعوتكم إلى التعاون مع منصتنا الصحية اللبنانية، التي تهدف إلى تسهيل وصول العائلات إلى المختبرات والمراكز والخدمات الصحية في مختلف المناطق اللبنانية.

نود توضيح آلية التعاون المقترحة مع مختبركم:

1. *إدراج وإعلان مجاني:* نوفّر لمختبركم صفحة تعريفية على منصة RAFIQ تتضمن الاسم والعنوان وأرقام التواصل والخدمات، دون رسوم اشتراك أو مقابل إعلان أساسي.

2. *خصومات للمستفيدين:* نتفق معكم على نسبة خصم مناسبة لمستخدمي منصة RAFIQ، وفق الخدمات التي تختارون تقديم الخصم عليها.

3. *آلية التعامل:* نتفق مسبقاً على طريقة استفادة المراجعين من الخصم، وكيفية التحقق من انتسابهم إلى المنصة، وآلية تسجيل الخدمات المستفيدة ومتابعة التعاون.

4. *الترويج والتعريف:* نعمل على إبراز مختبركم والتعريف بخدماته أمام العائلات، بما يدعم وصولكم إلى شريحة أوسع من المستفيدين.

5. *اتفاق واضح ومسبق:* تُحدّد نسبة الخصم وشروط الاستفادة وآلية التعاون بالتوافق مع إدارتكم، ولا يتم نشر أي خصم أو التزام باسم مختبركم قبل موافقتكم.

نؤكد أن هدفنا هو بناء تعاون مستمر يحقق الفائدة للمختبر وللعائلات المستفيدة، مع إبقاء قرار تحديد الخصومات وشروطها بالتوافق معكم.

*للتعرّف على المنصة:*
https://rafiq-lebanon.pages.dev/

*رابط تسجيل المختبر:*
https://rafiq-lebanon.pages.dev/join-laboratory?utm_source=chatgpt.com

*للتواصل المباشر مع إدارة RAFIQ عبر واتساب:*
+961 81 506 299
https://wa.me/96181506299

إذا وجدتم هذه المبادرة مناسبة، يسعدنا التواصل مع الشخص المسؤول لديكم لمناقشة التفاصيل والاتفاق على آلية التعاون.

مع فائق الاحترام والتقدير،

*إدارة منصة RAFIQ | رفيق*
نصل بالحب والأمان لرعاية العائلة.`;
const legacyStatusKeys = {"0":"c0","2":"c2","11":"c11","13":"c13","14":"c14","15":"c15","16":"c16","20":"c20","22":"c22","31":"c31"};
const imagingMessageFor = name => [
  'الموضوع: دعوة للتعاون مع منصة RAFIQ – خدمات المختبر والتصوير الطبي', '',
  'حضرة إدارة *'+name+'* المحترمين،', '',
  'تحية طيبة من إدارة منصة *RAFIQ | رفيق*،', '',
  'نرغب بدعوتكم إلى التعاون مع منصتنا الصحية اللبنانية للتعريف بخدمات مؤسستكم المخبرية وخدمات التصوير الطبي والأشعة معاً، بما يسهّل على العائلات الوصول إلى معلومات الخدمات المتاحة في مختلف المناطق اللبنانية.', '',
  'نرجو تزويدنا بملف تعريفي يوضح:',
  '1. أنواع الفحوصات المخبرية المتاحة.',
  '2. خدمات التصوير الطبي والأشعة المتوفرة فعلياً.',
  '3. الفروع والعناوين وأرقام التواصل وساعات العمل.',
  '4. قائمة الأسعار الحالية لكل خدمة.',
  '5. أي خصومات أو عروض تقترحونها لمستخدمي RAFIQ، مع الشروط والمدة والفروع المشمولة.', '',
  'يمكننا إعداد صفحة تعريفية تجمع خدمات المختبر والتصوير في مكان واحد، بعد التحقق من المعلومات وموافقتكم على الصيغة النهائية. لا ننشر أي خدمة أو سعر أو خصم باسم مؤسستكم قبل موافقتكم الخطية ومراجعة إدارة RAFIQ.', '',
  'الموقع الرسمي: https://rafiq-lebanon.pages.dev/',
  'صفحة التصوير الطبي: https://rafiq-lebanon.pages.dev/radiology.html',
  'للتواصل مع إدارة RAFIQ: https://wa.me/96181506299', '',
  'إذا كانت المبادرة مناسبة لكم، نرجو توجيهنا إلى المسؤول عن الإدارة أو التسويق لمناقشة التفاصيل.', '',
  'مع فائق الاحترام والتقدير،', '*إدارة منصة RAFIQ | رفيق*', 'نصل بالحب والأمان لرعاية العائلة.'
].join('\n');
function readStatuses(){
  let saved={};try{saved=JSON.parse(localStorage.getItem(STORAGE_KEY)||'{}')||{}}catch(_){}
  if(Object.keys(saved).some(key=>/^\d+$/.test(key))){
    const migrated={...saved};
    Object.entries(saved).forEach(([key,value])=>{if(/^\d+$/.test(key)){if(legacyStatusKeys[key])migrated[legacyStatusKeys[key]]=value;delete migrated[key];}});
    try{localStorage.setItem(STORAGE_KEY,JSON.stringify(migrated))}catch(_){}
    return migrated;
  }
  return saved;
}
function writeStatus(id,value){const all=readStatuses();all[id]=value;try{localStorage.setItem(STORAGE_KEY,JSON.stringify(all))}catch(_){}}
function render(){
  const host=$('labOutreachList');if(!host)return;
  const query=($('labOutreachSearch')?.value||'').trim().toLowerCase();
  const filter=$('labOutreachStatusFilter')?.value||'';
  const saved=readStatuses();
  const visible=contacts.map((contact,index)=>({...contact,index,status:saved[contact.id]||statuses[0]})).filter(c=>(!query||(c.name+' '+c.phones.join(' ')).toLowerCase().includes(query))&&(!filter||c.status===filter));
  $('labOutreachCount').textContent=visible.length+' من '+contacts.length+' جهة';
  host.innerHTML=visible.length?visible.map(c=>{
    const message=messageFor(c.name);
    const imagingMessage=c.imaging?imagingMessageFor(c.name):'';
    const phoneRows=c.phones.map(phone=>{
      const digits=phoneDigits(phone);
      const canCreateWhatsAppLink=digits.startsWith('961')&&digits.length>=10&&digits.length<=12;
      const href=canCreateWhatsAppLink?'https://wa.me/'+digits+'?text='+encodeURIComponent(message):'';
      const imagingHref=canCreateWhatsAppLink&&c.imaging?'https://wa.me/'+digits+'?text='+encodeURIComponent(imagingMessage):'';\n      const imagingHref=canCreateWhatsAppLink&&c.imaging?'https://wa.me/'+digits+'?text='+encodeURIComponent(imagingMessage):'';
      return '<div class="lab-outreach-phone">'+escapeHtml(phone)+'</div><div class="lab-outreach-actions">'+
        (canCreateWhatsAppLink?'<a class="btn" href="'+href+'" target="_blank" rel="noopener noreferrer">فتح واتساب مع رسالة المختبر</a>':'<span class="lab-outreach-muted">الرقم غير صالح حالياً لفتح واتساب؛ يلزم رقم صحيح قبل الإرسال.</span>')+(imagingHref?'<a class="btn" href="'+imagingHref+'" target="_blank" rel="noopener noreferrer">فتح واتساب مع رسالة المختبر والتصوير</a>':'')+
        '<button class="btn alt" type="button" data-copy-phone="'+c.index+'" data-phone="'+escapeHtml(phone)+'">نسخ الرقم</button></div>';
    }).join('');
    return '<article class="lab-outreach-card"><h3>'+escapeHtml(c.name)+'</h3>'+phoneRows+
      '<details><summary>معاينة رسالة التعاون للمختبر</summary><pre class="lab-outreach-message">'+escapeHtml(message)+'</pre><div class="lab-outreach-actions"><button class="btn alt" type="button" data-copy-message="'+c.index+'">نسخ الرسالة</button></div></details>'+(c.imaging?'<details><summary>معاينة رسالة التعاون للمختبر والتصوير الطبي</summary><pre class="lab-outreach-message">'+escapeHtml(imagingMessage)+'</pre><div class="lab-outreach-actions"><button class="btn alt" type="button" data-copy-imaging-message="'+c.index+'">نسخ رسالة المختبر والتصوير</button></div></details>':'')+
      '<label class="lab-outreach-muted">حالة التواصل<select data-outreach-status="'+c.id+'">'+statuses.map(s=>'<option value="'+escapeHtml(s)+'" '+(s===c.status?'selected':'')+'>'+escapeHtml(s)+'</option>').join('')+'</select></label></article>';
  }).join(''):'<p class="small">لا توجد نتائج مطابقة.</p>';
}
function openPanel(){
  if(!$('servicesHubSection')||$('servicesHubSection').classList.contains('hidden'))return;
  ['servicesHubSection','cvServiceFile','partnerInvitesSection','discountOffersSection','qrManagementSection','contractDocsSection','rafiqAdminReports','service-laboratory','service-radiology_center','service-medical_equipment_center','service-physiotherapy'].forEach(id=>$(id)?.classList.add('hidden'));
  $('labOutreachSection').classList.remove('hidden');
  render();
  location.hash='labOutreachSection';
}
function closePanel(){
  $('labOutreachSection')?.classList.add('hidden');
  if(typeof window.restoreAdminOverview==='function')window.restoreAdminOverview();
  else $('servicesHubSection')?.classList.remove('hidden');
  location.hash='servicesHubSection';
}
document.addEventListener('click',async event=>{
  if(event.target.closest('[data-open-lab-outreach]')){openPanel();return;}
  if(event.target.closest('[data-back-lab-outreach]')){closePanel();return;}
  const copyMessage=event.target.closest('[data-copy-message]');
  const copyPhone=event.target.closest('[data-copy-phone]');
  const copyImaging=event.target.closest('[data-copy-imaging-message]');
  if(copyMessage||copyPhone||copyImaging){
    const selected=contacts[Number(copyMessage?.dataset.copyMessage??copyImaging?.dataset.copyImagingMessage)];
    const text=copyImaging?imagingMessageFor(selected?.name||''):copyMessage?messageFor(selected?.name||''):copyPhone.dataset.phone||'';
    try{await navigator.clipboard.writeText(text);(copyMessage||copyPhone||copyImaging).textContent='تم النسخ';}
    catch(_){(copyMessage||copyPhone||copyImaging).textContent='تعذر النسخ؛ انسخ النص يدوياً';}
  }
});
document.addEventListener('change',event=>{
  if(event.target.matches('[data-outreach-status]'))writeStatus(event.target.dataset.outreachStatus,event.target.value);
  if(event.target.id==='labOutreachStatusFilter')render();
});
$('labOutreachSearch')?.addEventListener('input',render);
window.RAFIQLabOutreach = { count: contacts.length, messageFor, imagingMessageFor };
})();