(() => {
'use strict';
const contacts = [
  { name: "Middle East Laboratories – Tripoli", phones: ["+961 81 463 485"] },
  { name: "Dagher Medical Laboratories", phones: ["+961 6 744 999"] },
  { name: "Dagher Medical Laboratories", phones: ["+961 76 744 999"] },
  { name: "Dr. Albert Azar Laboratory / Dr. Azar & Dr. Mokaddem", phones: ["+961 6 445 455"] },
  { name: "Dr. Faten Ayoubi Laboratory", phones: ["+961 6 424 202"] },
  { name: "Dr. Toufic Merkbawi Laboratory", phones: ["+961 6 444 442"] },
  { name: "Dr. Ola Krayem Al Ahdab Laboratory", phones: ["+961 6 441 562"] },
  { name: "Dr. Ola Krayem Al Ahdab Laboratory", phones: ["+961 6 441 513"] },
  { name: "Dr. Samir Ghanem Laboratory", phones: ["+961 6 429 242"] },
  { name: "Medical Lab for Analysis – Dr. Achkar", phones: ["+961 6 435 241"] },
  { name: "Al Inaty Medical Laboratories", phones: ["+961 6 510 110"] },
  { name: "Wissam Mansour Laboratory", phones: ["26/690713"] },
  { name: "Health And Beauty Clinics S.A.L.", phones: ["+961 6 206 032"] },
  { name: "Midtown Medical Center – Laboratory", phones: ["+961 1 306 678", "+961 3 956 868"] },
  { name: "Midtown", phones: ["+961 81 812 242"] },
  { name: "CEMA – Advanced Medical Exploration Center", phones: ["+961 1 666 801", "+961 1 660 266"] },
  { name: "CEMA", phones: ["+961 78 837 501"] },
  { name: "Doctors’ Center Laboratory", phones: ["+961 1 344 311"] },
  { name: "ABC Laboratories", phones: ["+961 1 325 327"] },
  { name: "Airport Medical Laboratories AML", phones: ["+961 1 458 090"] },
  { name: "Al Aman Laboratories", phones: ["+961 7 752 027"] },
  { name: "City Medical Laboratories / City Lab", phones: ["+961 1 272 714"] },
  { name: "Fontana Laboratories", phones: ["+961 1 365 901"] },
  { name: "Professional Healthcare Diagnostics – PHD Labs", phones: ["+961 1 300 932"] },
  { name: "Medical Care Center – MCC", phones: ["+961 8 825 000"] },
  { name: "Museum Medical Laboratory", phones: ["+961 1 615871"] },
  { name: "St. Joseph Medical Center", phones: ["+961 1 613616"] },
  { name: "St. Marc Medical & Diagnostic Center", phones: ["+961 1 566222"] },
  { name: "Hajj Medical Laboratories", phones: ["+961 1 347107"] },
  { name: "Sakiet El Janzir Laboratory", phones: ["+961 1 802066"] },
  { name: "Specialized Medical Laboratories (SML)", phones: ["+961 1 825353"] },
  { name: "B Positive Medical Services", phones: ["+961 1 345677"] },
  { name: "Chiah Medical Analysis Laboratories", phones: ["+961 1 545733"] },
  { name: "Medex Medical Center – Laboratory", phones: ["+961 1 275820"] },
  { name: "Mouawad Medical Laboratory", phones: ["+961 1 540744"] },
  { name: "Clinilab", phones: ["+961 5 956011"] },
  { name: "Memerlab", phones: ["+961 9 636236"] },
  { name: "Medlab", phones: ["+961 9 211548"] },
  { name: "Araiby Laboratories", phones: ["+961 8 900811"] },
  { name: "Awkal Medical Laboratory", phones: ["+961 7 725101"] },
  { name: "Babel Medical Laboratories", phones: ["+961 7 765811"] },
  { name: "Delta Medical Laboratories", phones: ["+961 7 741820"] },
  { name: "First Lab Medical Center", phones: ["+961 7 260644"] },
  { name: "Fouani Medical Laboratories", phones: ["+961 7 761752"] }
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
function readStatuses(){try{return JSON.parse(localStorage.getItem(STORAGE_KEY)||'{}')}catch(_){return {}}}
function writeStatus(index,value){const all=readStatuses();all[index]=value;try{localStorage.setItem(STORAGE_KEY,JSON.stringify(all))}catch(_){}}
function render(){
  const host=$('labOutreachList');if(!host)return;
  const query=($('labOutreachSearch')?.value||'').trim().toLowerCase();
  const filter=$('labOutreachStatusFilter')?.value||'';
  const saved=readStatuses();
  const visible=contacts.map((contact,index)=>({...contact,index,status:saved[index]||statuses[0]})).filter(c=>(!query||(c.name+' '+c.phones.join(' ')).toLowerCase().includes(query))&&(!filter||c.status===filter));
  $('labOutreachCount').textContent=visible.length+' من '+contacts.length+' جهة';
  host.innerHTML=visible.length?visible.map(c=>{
    const message=messageFor(c.name);
    const phoneRows=c.phones.map(phone=>{
      const digits=phoneDigits(phone);
      const canCreateWhatsAppLink=digits.startsWith('961')&&digits.length>=10&&digits.length<=12;
      const href=canCreateWhatsAppLink?'https://wa.me/'+digits+'?text='+encodeURIComponent(message):'';
      return '<div class="lab-outreach-phone">'+escapeHtml(phone)+'</div><div class="lab-outreach-actions">'+
        (canCreateWhatsAppLink?'<a class="btn" href="'+href+'" target="_blank" rel="noopener noreferrer">فتح واتساب مع الرسالة</a>':'<span class="lab-outreach-muted">صيغة الرقم لا تسمح بإنشاء رابط دولي مؤكد؛ انسخ الرقم واستخدمه يدوياً.</span>')+
        '<button class="btn alt" type="button" data-copy-phone="'+c.index+'" data-phone="'+escapeHtml(phone)+'">نسخ الرقم</button></div>';
    }).join('');
    return '<article class="lab-outreach-card"><h3>'+escapeHtml(c.name)+'</h3>'+phoneRows+
      '<details><summary>معاينة رسالة التعاون</summary><pre class="lab-outreach-message">'+escapeHtml(message)+'</pre><div class="lab-outreach-actions"><button class="btn alt" type="button" data-copy-message="'+c.index+'">نسخ الرسالة</button></div></details>'+
      '<label class="lab-outreach-muted">حالة التواصل<select data-outreach-status="'+c.index+'">'+statuses.map(s=>'<option value="'+escapeHtml(s)+'" '+(s===c.status?'selected':'')+'>'+escapeHtml(s)+'</option>').join('')+'</select></label></article>';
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
  if(copyMessage||copyPhone){
    const text=copyMessage?messageFor(contacts[Number(copyMessage.dataset.copyMessage)]?.name||''):copyPhone.dataset.phone||'';
    try{await navigator.clipboard.writeText(text);(copyMessage||copyPhone).textContent='تم النسخ';}
    catch(_){(copyMessage||copyPhone).textContent='تعذر النسخ؛ انسخ النص يدوياً';}
  }
});
document.addEventListener('change',event=>{
  if(event.target.matches('[data-outreach-status]'))writeStatus(event.target.dataset.outreachStatus,event.target.value);
  if(event.target.id==='labOutreachStatusFilter')render();
});
$('labOutreachSearch')?.addEventListener('input',render);
window.RAFIQLabOutreach = { count: contacts.length, messageFor };
})();