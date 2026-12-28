(function(){
  'use strict';
  const SUPABASE_URL='https://qmuxaehrahfsnabyjens.supabase.co';
  const SUPABASE_KEY='sb_publishable_AYoQSOTwTF1w3RT6CglKmA_WVcYUVlD';
  const categories={
    '/join-laboratory.html':{key:'laboratory',title:'تسجيل مختبر طبي',serviceLabel:'الفحوصات والتحاليل المخبرية',servicesHint:'اكتب أنواع التحاليل المتاحة، مثل الدم والكيمياء والهرمونات والفيتامينات والفحوصات المتخصصة، واذكر خدمات سحب العينات إن كانت متوفرة.',hint:'اذكر أجهزة وتقنيات التحليل، الفحوصات المتخصصة، آلية استلام النتائج، وخدمات سحب العينات أو الفروع إن وجدت. لا تذكر أي بيانات مرضى.'},
    '/join-radiology.html':{key:'radiology_center',title:'تسجيل مركز أشعة وتصوير طبي',serviceLabel:'خدمات التصوير الطبي',servicesHint:'اكتب أنواع التصوير المتوفرة مثل الأشعة السينية والسونار والطبقي المحوري والرنين المغناطيسي وتصوير الثدي، بحسب تجهيزات المركز.',hint:'اذكر أنواع أجهزة التصوير المتوفرة، التقارير الطبية، التصوير الرقمي، خدمات التصوير المتنقل إن وجدت، ومناطق التغطية. لا تذكر بيانات مرضى أو مواعيد مؤكدة.'},
    '/join-physiotherapy.html':{key:'physiotherapy',title:'تسجيل مركز علاج فيزيائي',serviceLabel:'خدمات العلاج الفيزيائي والتأهيل',servicesHint:'اكتب مجالات العلاج والتأهيل المتوفرة مثل العظام والأعصاب وإصابات الرياضة وتأهيل ما بعد العمليات وعلاج الأطفال، بحسب اختصاص المركز.',hint:'اذكر الاختصاصات المهنية، أنواع جلسات التأهيل، التجهيزات العلاجية، خدمات العلاج المنزلي إن وجدت، والفئات العمرية التي يخدمها المركز. لا تذكر بيانات مرضى.'},
    '/join-medical-equipment.html':{key:'medical_equipment_center',title:'تسجيل جهة بيع وتأجير المعدات الطبية',serviceLabel:'فئات المعدات الطبية',servicesHint:'اكتب فئات المنتجات مع توضيح ما إذا كانت للبيع أو التأجير، مثل الكراسي المتحركة والأسرة الطبية وأجهزة الأكسجين وأجهزة المراقبة ومستلزمات الرعاية.',hint:'اذكر العلامات التجارية والموديلات والفئات المتاحة للبيع أو التأجير، وخدمات التوصيل والتركيب والصيانة والضمان ومناطق التغطية. لا تضع أسعاراً نهائية أو عروضاً منشورة هنا.'}
  };
  // Cloudflare Pages serves both /laboratories and /laboratories.html. Normalize clean URLs and trailing slashes before selecting the specialty form.
  const pagePath=location.pathname.replace(/\/+$/,'').replace(/\.html$/,'');
  const script=document.currentScript;
  const categoryKey=script&&script.dataset?script.dataset.category:'';
  const config=(categoryKey&&Object.values(categories).find(item=>item.key===categoryKey))||categories[pagePath+'.html'];
  const mount=document.getElementById('rafigPartnerApplication');
  if(!config||!mount)return;
  const regions=['عكار','طرابلس','المنية','الضنية','زغرتا','إهدن','الكورة','بشري','مجدليا','أبي سمراء','بيروت','جبل لبنان','كسروان','جبيل','البقاع','بعلبك الهرمل','الجنوب','النبطية','منطقة أخرى'];
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const submitApplication=async payload=>{
    const response=await fetch(SUPABASE_URL+'/functions/v1/partner-application-intake',{
      method:'POST',headers:{'Content-Type':'application/json','apikey':SUPABASE_KEY,'Authorization':'Bearer '+SUPABASE_KEY,'Accept':'application/json'},body:JSON.stringify({p_data:payload})
    });
    const data=await response.json().catch(()=>null);
    if(!response.ok){const error=new Error(data&& (data.message||data.error_description||data.error) || 'submission_failed');error.code=data&&data.code;throw error;}
    return data;
  };
  const regionOptions=regions.map(x=>'<option>'+esc(x)+'</option>').join('');
  mount.innerHTML=
    '<h2>'+config.title+'</h2>'+
    '<p class="muted">هذا نموذج طلب إدراج وتعاقد للمؤسسات والجهات الصحية فقط. إرسال الطلب لا يعني قبول المركز أو نشره؛ تراجع إدارة RAFIQ المعلومات وتتواصل مع الجهة لاستكمال التحقق والعقد.</p>'+
    '<form id="rafigPartnerApplicationForm" novalidate>'+
      '<h3 class="partner-section-title">بيانات المركز</h3>'+
      '<div class="partner-form-grid">'+
        '<label>الاسم الرسمي للمختبر / المركز / المؤسسة *<input name="name" required maxlength="160" autocomplete="organization" placeholder="الاسم كما يظهر في السجل أو الترخيص"></label>'+
        '<label>رقم الترخيص أو السجل التجاري<input name="registration_number" maxlength="120" placeholder="رقم الترخيص أو السجل إن وجد"></label>'+
        '<label>المحافظة / المنطقة *<select name="region" required><option value="">اختر المنطقة</option>'+regionOptions+'</select></label>'+
        '<label>العنوان التفصيلي *<input name="address" required maxlength="300" autocomplete="street-address" placeholder="البلدة، الشارع، المبنى، الطابق"></label>'+
        '<label>رقم هاتف المؤسسة المنشور *<input name="public_phone" required maxlength="40" type="tel" autocomplete="tel" placeholder="+961 ..."></label>'+
        '<label>واتساب المؤسسة (اختياري)<input name="public_whatsapp" maxlength="40" type="tel" dir="ltr" inputmode="tel" placeholder="+961 ..."></label>'+
      '</div>'+
      '<h3 class="partner-section-title">بيانات إضافية ومسؤول التواصل</h3>'+
      '<div class="partner-form-grid">'+
        '<label>الموقع الإلكتروني (اختياري)<input name="website" maxlength="300" type="url" placeholder="https://"></label>'+
        '<label>اسم الشخص المخوّل بالتواصل *<input name="contact_name" required maxlength="120" autocomplete="name"></label>'+
        '<label>البريد الإلكتروني للشخص المسؤول *<input name="contact_email" required maxlength="254" type="email" autocomplete="email"></label>'+
        '<label>رقم هاتف الشخص المسؤول *<input name="contact_phone" required maxlength="40" type="tel" autocomplete="tel"></label>'+
        '<label>البريد الذي سيُستخدم لحساب موظف المؤسسة لاحقاً *<input name="staff_email" required maxlength="254" type="email" autocomplete="email"></label>'+
        '<label>اسم مسؤول الفواتير (اختياري)<input name="billing_contact_name" maxlength="120"></label>'+
        '<label>بريد الفواتير (اختياري)<input name="billing_email" maxlength="254" type="email"></label>'+
        '<label>واتساب الفواتير (اختياري)<input name="billing_whatsapp" maxlength="40" type="tel"></label>'+
      '</div>'+
      '<label>'+config.serviceLabel+' التي تقدمها المؤسسة *<textarea name="services" required rows="3" maxlength="3000" placeholder="'+config.servicesHint+'"></textarea></label>'+
      '<label>فروع المؤسسة (اختياري)<textarea name="branches" rows="2" maxlength="2000" placeholder="اسم المنطقة أو عنوان كل فرع في سطر مستقل"></textarea></label>'+
      '<label>'+config.serviceLabel+' — تفاصيل إضافية<textarea name="service_details" rows="4" maxlength="4000" placeholder="'+config.hint+'"></textarea></label>'+
      '<div class="partner-discount-fields"><h3 class="partner-section-title">مقترح نسب الخصم</h3><p class="small">أدخل النسب المقترحة من المؤسسة. تبقى هذه النسب قيد مراجعة واعتماد إدارة RAFIQ، ولا تصبح عرضاً منشوراً بمجرد إرسال الطلب.</p><div class="partner-form-grid"><label>نسبة الخصم التي يقدمها المركز ضمن اتفاق RAFIQ (%)<input name="center_discount_percent" type="number" min="0" max="100" step="0.01" inputmode="decimal" placeholder="مثال: 15"></label><label>نسبة الخصم المقترحة للمريض من خلال RAFIQ (%)<input name="patient_discount_percent" type="number" min="0" max="100" step="0.01" inputmode="decimal" placeholder="مثال: 10"></label></div></div>'+
      '<label>نبذة عن المؤسسة وملاحظات للإدارة (اختياري)<textarea name="description" rows="3" maxlength="1500" placeholder="نبذة مختصرة عن المؤسسة وخبرتها ونطاق عملها"></textarea></label>'+
      '<label>ملاحظات إضافية (اختياري)<textarea name="notes" rows="2" maxlength="2000" placeholder="أي معلومات تساعد الإدارة على مراجعة الطلب"></textarea></label>'+
      '<label class="partner-honeypot" aria-hidden="true">اترك هذا الحقل فارغاً<input name="fax_number" tabindex="-1" autocomplete="off"></label>'+
      '<label class="partner-consent"><input type="checkbox" name="terms_accepted" required> أقرّ بأن المعلومات المقدمة صحيحة، وأن RAFIQ يحق لها مراجعتها والتواصل معي، وأفهم أن الإدراج والنشر لا يتمان إلا بعد التحقق وموافقة الإدارة وتوقيع الاتفاق المناسب. *</label>'+
      '<button class="btn gold" id="rafigPartnerSubmit" type="submit">إرسال طلب تسجيل المؤسسة إلى RAFIQ</button>'+
      '<p class="partner-form-message" id="rafigPartnerFormMessage" role="status" aria-live="polite"></p>'+
    '</form>'+
    '<p class="small">تنبيه: لا ترفق أو تكتب أي معلومات تخص المرضى أو نتائج الفحوصات. يمكن للإدارة طلب مستندات الترخيص والسجل التجاري والعقود عبر قناة آمنة بعد استلام الطلب.</p>';
  const style=document.createElement('style');
  style.textContent='html{width:100%;max-width:100%;min-width:0;overflow-x:hidden}body{display:block!important;width:100%!important;max-width:100%!important;min-width:0!important;margin:0!important;padding:0!important;overflow-x:hidden!important}body>main{display:block!important;position:static!important;float:none!important;clear:both!important;width:100%!important;max-width:900px!important;min-width:0!important;margin:0 auto!important;padding:14px!important;left:auto!important;right:auto!important;inset:auto!important;transform:none!important}body>main>section.card{display:block!important;position:static!important;float:none!important;width:100%!important;max-width:100%!important;min-width:0!important;margin:14px auto!important;left:auto!important;right:auto!important;inset:auto!important;transform:none!important}.partner-discount-fields{margin:16px 0;padding:14px;border:1px solid #dce8e2;border-radius:14px;background:#f7fbf9}.partner-discount-fields .partner-section-title{margin-top:0}#rafigPartnerApplication .partner-section-title{font-size:17px;color:#087f58;margin:18px 0 9px;padding-bottom:6px;border-bottom:1px solid #dce8e2}#rafigPartnerApplication{display:block!important;position:static!important;float:none!important;clear:both!important;box-sizing:border-box!important;direction:rtl!important;text-align:right!important;width:100%!important;max-width:100%!important;min-width:0!important;margin:0 auto!important;padding:0!important;left:auto!important;right:auto!important;inset:auto!important;transform:none!important}#rafigPartnerApplication form{display:block;width:100%;max-width:100%;min-width:0;margin:0 auto}#rafigPartnerApplication .partner-form-grid{display:grid;width:100%;max-width:100%;min-width:0;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}#rafigPartnerApplication form>label{display:block;margin:12px 0;font-weight:700}#rafigPartnerApplication .partner-form-grid label{display:block;min-width:0;max-width:100%;font-weight:700}#rafigPartnerApplication input:not([type=checkbox]),#rafigPartnerApplication select,#rafigPartnerApplication textarea{display:block;width:100%;max-width:100%;min-width:0;margin-top:5px;padding:11px;border:1px solid #cbdad3;border-radius:10px;background:#fff;color:#17372d;font:inherit;min-width:0}#rafigPartnerApplication input:focus,#rafigPartnerApplication select:focus,#rafigPartnerApplication textarea:focus{outline:3px solid #b9dfcd;outline-offset:1px}#rafigPartnerApplication .partner-consent{display:flex;gap:9px;align-items:flex-start;padding:12px;background:#f7fbf9;border-radius:10px}#rafigPartnerApplication .partner-consent input{margin-top:7px;flex:0 0 auto}#rafigPartnerApplication .partner-honeypot{position:absolute!important;left:-10000px!important;width:1px!important;height:1px!important;overflow:hidden!important}#rafigPartnerApplication .partner-form-message{min-height:24px;font-weight:700}#rafigPartnerApplication .partner-form-message.error{color:#a52b2b}#rafigPartnerApplication .partner-form-message.success{color:#087f58}@media(max-width:620px){body>main{max-width:100%!important;padding:8px!important}body>main>section.card{margin:10px auto!important;padding:16px!important}#rafigPartnerApplication{width:100%!important;max-width:100%!important}#rafigPartnerApplication .partner-form-grid{grid-template-columns:minmax(0,1fr)}#rafigPartnerApplication .partner-form-grid>*{min-width:0;width:100%}}';
  document.head.append(style);
  const form=mount.querySelector('#rafigPartnerApplicationForm');
  const message=mount.querySelector('#rafigPartnerFormMessage');
  const button=mount.querySelector('#rafigPartnerSubmit');
  const lines=value=>String(value||'').split(/\r?\n|[,،;]/).map(x=>x.trim()).filter(Boolean);
  form.addEventListener('submit',async event=>{
    event.preventDefault();
    if(!form.reportValidity())return;
    const f=new FormData(form);
    const payload={
      category:config.key,name:f.get('name'),registration_number:f.get('registration_number'),region:f.get('region'),
      address:f.get('address'),public_phone:f.get('public_phone'),public_whatsapp:f.get('public_whatsapp'),
      website:f.get('website'),contact_name:f.get('contact_name'),contact_email:f.get('contact_email'),
      contact_phone:f.get('contact_phone'),staff_email:f.get('staff_email'),billing_contact_name:f.get('billing_contact_name'),
      billing_email:f.get('billing_email'),billing_whatsapp:f.get('billing_whatsapp'),services:lines(f.get('services')),
      branches:lines(f.get('branches')),service_details:{description:String(f.get('service_details')||'').trim(),center_discount_percent:f.get('center_discount_percent')===''?null:Number(f.get('center_discount_percent')),patient_discount_percent:f.get('patient_discount_percent')===''?null:Number(f.get('patient_discount_percent'))},
      description:f.get('description'),notes:f.get('notes'),terms_accepted:f.get('terms_accepted')==='on',fax_number:f.get('fax_number')
    };
    button.disabled=true;button.textContent='جارٍ إرسال الطلب…';message.className='partner-form-message';message.textContent='';
    try{
      const result=await submitApplication(payload);
      if(!result){message.className='partner-form-message success';message.textContent='تم استلام الطلب.';form.reset();}
      else{message.className='partner-form-message success';message.textContent='';const prefix=document.createElement('span');prefix.textContent='تم إرسال طلبك بنجاح. رقم المتابعة: ';const tracking=document.createElement('strong');tracking.textContent=String(result&&result.application_id||result).slice(0,8).toUpperCase();const suffix=document.createElement('span');suffix.textContent='. ستراجع الإدارة البيانات وتتواصل مع الشخص المسؤول.';message.append(prefix,tracking,suffix);form.reset();}
    }catch(error){
      const code=String(error&&error.message||'');
      message.className='partner-form-message error';
      message.textContent=code.includes('duplicate_submission')?'تم استلام طلب حديث باستخدام بيانات التواصل نفسها. يرجى الانتظار أو التواصل مع الإدارة.':code.includes('invalid_email')?'تحقق من صحة عناوين البريد الإلكتروني.':code.includes('required_fields_missing')?'يرجى تعبئة الحقول الإلزامية والموافقة على الإقرار.':'تعذر إرسال الطلب حالياً. حاول مجدداً لاحقاً أو تواصل مع إدارة RAFIQ.';
    }finally{button.disabled=false;button.textContent='إرسال طلب تسجيل المؤسسة إلى RAFIQ';}
  });
})();