(function(){
  'use strict';
  const URL='https://qmuxaehrahfsnabyjens.supabase.co';
  const KEY='sb_publishable_AYoQSOTwTF1w3RT6CglKmA_WVcYUVlD';
  const pagePath=location.pathname.replace(/\/+$/,'').replace(/\.html$/,'');
  const categories={
    '/laboratories':'laboratory',
    '/radiology':'radiology_center',
    '/medical-equipment':'medical_equipment_center',
    '/physiotherapy':'physiotherapy'
  };
  const category=categories[pagePath]||'';
  const isLab=category==='laboratory';
  const ADMIN_WA='https://wa.me/96181506299';
  function node(tag,cls,txt){
    const n=document.createElement(tag);
    if(cls)n.className=cls;
    if(txt!==undefined)n.textContent=txt;
    return n;
  }
  function waLink(message,label){
    const a=node('a','btn',label||'التواصل مع إدارة RAFIQ');
    a.href=ADMIN_WA+'?text='+encodeURIComponent(message);
    a.target='_blank';a.rel='noopener';
    return a;
  }
  function buildLabServicePicker(partner){
    const services=Array.isArray(partner.services)?partner.services:[];
    const picker=node('div','lab-test-picker');
    picker.append(node('strong','','اختر الفحوصات المطلوبة'));
    const selected=[];
    services.forEach(item=>{
      const label=node('label','lab-test-choice');
      const input=node('input');
      input.type='checkbox';input.value=item;
      input.addEventListener('change',()=>{
        if(input.checked){if(!selected.includes(item))selected.push(item);}
        else{const i=selected.indexOf(item);if(i>=0)selected.splice(i,1);}
      });
      label.append(input,document.createTextNode(' '+item));
      picker.append(label);
    });
    const other=node('input','lab-other-test');
    other.type='text';other.maxLength=180;other.placeholder='فحص آخر (اختياري)';
    picker.append(other);
    const request=waLink('أرغب بالاستفسار عن فحوصات من '+partner.name+'، المنطقة: '+(partner.region||'غير محددة')+'، الفحوصات: '+(selected.join('، ')||'لم أحدد بعد')+'، يرجى تأكيد السعر والخصم من إدارة RAFIQ.','إرسال اختيار الفحوصات إلى الإدارة');
    request.addEventListener('click',()=>{
      const extra=other.value.trim();
      request.href=ADMIN_WA+'?text='+encodeURIComponent('أرغب بالاستفسار عن فحوصات من '+partner.name+'، المنطقة: '+(partner.region||'غير محددة')+'، الفحوصات: '+(selected.join('، ')||'لم أحدد بعد')+(extra?'، فحص إضافي: '+extra:'')+'، يرجى تأكيد السعر والخصم من إدارة RAFIQ.');
    });
    picker.append(request);
    return picker;
  }
  async function run(){
    const heading=[...document.querySelectorAll('h2')].find(x=>x.textContent.includes('الإعلانات المعتمدة'));
    if(!heading||!window.supabase||!category)return;
    const db=window.supabase.createClient(URL,KEY);
    const section=heading.parentElement;
    heading.textContent='دليل الجهات والخدمات';
    const adsHeading=node('h3','directory-ads-title','الإعلانات المعتمدة لهذا الاختصاص');
    const adsBox=node('div','grid directory-ad-cards');
    heading.insertAdjacentElement('afterend',adsHeading);
    adsHeading.insertAdjacentElement('afterend',adsBox);
    const {data:ads,error:adsError}=await db.from('rafiq_partner_ads')
      .select('id,category,advertiser_name,title,description,image_url,contact_phone,contact_whatsapp,website_url,starts_at,ends_at')
      .eq('category',category).eq('status','approved')
      .order('created_at',{ascending:false}).limit(60);
    if(adsError)console.warn('RAFIQ specialty ads could not be loaded',adsError);
    (ads||[]).forEach(ad=>{
      const card=node('article','item directory-ad-card');
      if(ad.image_url){const img=node('img','directory-ad-image');img.src=ad.image_url;img.alt=ad.title;img.loading='lazy';img.referrerPolicy='no-referrer';img.onerror=()=>img.remove();card.append(img);}
      card.append(node('h3','directory-ad-title',ad.title));
      card.append(node('p','directory-ad-advertiser',ad.advertiser_name));
      if(ad.description)card.append(node('p','',ad.description));
      const actions=node('div','actions directory-actions');
      if(ad.contact_phone){const a=node('a','btn alt','اتصال');a.href='tel:'+ad.contact_phone;actions.append(a);}
      if(ad.contact_whatsapp){const a=node('a','btn alt','واتساب');a.href='https://wa.me/'+ad.contact_whatsapp.replace(/[^0-9]/g,'');a.target='_blank';a.rel='noopener';actions.append(a);}
      if(ad.website_url){const a=node('a','btn alt','الموقع الإلكتروني');a.href=ad.website_url;a.target='_blank';a.rel='noopener';actions.append(a);}
      if(actions.childNodes.length)card.append(actions);
      adsBox.append(card);
    });
    if(!(ads||[]).length)adsBox.append(node('p','muted','لا توجد إعلانات متاحة حالياً.'));
    const controls=node('div','directory-filters');
    const region=node('select','directory-region');
    region.append(new Option('كل المناطق',''));
    const search=node('input','directory-search');
    search.type='search';search.placeholder=isLab?'ابحث عن مختبر أو خدمة مخبرية':'ابحث عن مركز أو خدمة';
    controls.append(region,search);
    adsBox.insertAdjacentElement('afterend',controls);
    const box=node('div','grid directory-cards');box.id='rafiqLivePartnerDirectory';
    controls.insertAdjacentElement('afterend',box);
    const {data:partners,error}=await db.from('rafiq_partners')
      .select('id,name,description,region,address,public_phone,public_whatsapp,website,services,logo_url')
      .eq('category',category).eq('contract_status','active').eq('publication_status','published')
      .order('name',{ascending:true});
    if(error){box.append(node('p','muted','تعذر تحميل قائمة المراكز حالياً. يرجى المحاولة لاحقاً أو التواصل مع الإدارة.'));return;}
    if(!partners||!partners.length){
      controls.remove();
      box.append(node('p','muted','لا توجد جهات معتمدة منشورة حالياً ضمن هذه الفئة.'));
      return;
    }
    const regions=[...new Set(partners.map(p=>p.region).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ar'));
    regions.forEach(r=>region.append(new Option(r,r)));
    const cards=[];
    for(const p of partners){
      const card=node('article','item directory-partner-card');
      card.dataset.region=p.region||'';
      const searchText=[p.name,p.description,p.region,p.address,...(Array.isArray(p.services)?p.services:[])].filter(Boolean).join(' ').toLocaleLowerCase();
      card.dataset.search=searchText;
      if(p.logo_url){const img=node('img','directory-logo');img.src=p.logo_url;img.alt='شعار '+p.name;img.loading='lazy';card.append(img);}
      card.append(node('h3','directory-partner-name',p.name));
      if(p.description)card.append(node('p','',p.description));
      if(p.region||p.address)card.append(node('p','muted',[p.region,p.address].filter(Boolean).join(' — ')));
      if(Array.isArray(p.services)&&p.services.length)card.append(node('p','directory-services','الخدمات: '+p.services.join(' · ')));
      card.append(node('p','muted','تفاصيل الأسعار والخصومات والعقود والعمولات خاصة بالمؤسسة وإدارة RAFIQ، ولا تُعرض في الدليل العام.'));
      if(isLab)card.append(buildLabServicePicker(p));
      const actions=node('div','actions directory-actions');
      if(isLab){
        actions.append(waLink('أرغب بالاستفسار عن الفحوصات والخدمات لدى '+p.name+' في منطقة '+(p.region||'غير محددة')+'. يرجى تأكيد الأسعار والخصم من إدارة RAFIQ.','الاستفسار عن الفحوصات'));
      }else{
        actions.append(waLink('أرغب بالاستفادة من خدمة '+(category==='radiology_center'?'التصوير الطبي':category==='physiotherapy'?'العلاج الفيزيائي':'المعدات الطبية')+' لدى '+p.name+' في منطقة '+(p.region||'غير محددة')+'. يرجى التواصل مع إدارة RAFIQ لتأكيد التفاصيل.','التواصل مع إدارة RAFIQ'));
      }
      if(p.public_phone){const a=node('a','btn alt','اتصال بالمركز');a.href='tel:'+p.public_phone;actions.append(a);}
      if(p.public_whatsapp){const a=node('a','btn alt','واتساب المركز');a.href='https://wa.me/'+p.public_whatsapp.replace(/[^0-9]/g,'');a.target='_blank';a.rel='noopener';actions.append(a);}
      if(p.website){const a=node('a','btn alt','موقع المركز');a.href=p.website;a.target='_blank';a.rel='noopener';actions.append(a);}
      card.append(actions);
      box.append(card);cards.push(card);
    }
    function filter(){
      const selectedRegion=region.value;
      const q=search.value.trim().toLocaleLowerCase();
      cards.forEach(card=>{
        const regionMatch=!selectedRegion||card.dataset.region===selectedRegion;
        const searchMatch=!q||card.dataset.search.includes(q);
        card.hidden=!(regionMatch&&searchMatch);
      });
      empty.hidden=cards.some(card=>!card.hidden);
    }
    const empty=node('p','muted','لا توجد مراكز مطابقة للمنطقة أو الخدمة المحددة.');
    empty.hidden=true;box.append(empty);
    region.addEventListener('change',filter);search.addEventListener('input',filter);
    section.querySelectorAll(':scope > p, :scope > .note').forEach(el=>el.hidden=true);
    const style=node('style');
    style.textContent='.directory-ads-title{margin:16px 0 8px;color:#087f58}.directory-ad-cards{margin:8px 0 18px}.directory-ad-card{min-width:0;overflow:hidden}.directory-ad-title{margin:4px 0;color:#087f58}.directory-ad-advertiser{font-weight:800;color:#52665d}.directory-ad-image{display:block;width:100%;max-height:220px;object-fit:cover;border-radius:12px;margin-bottom:10px}.directory-filters{display:flex;gap:8px;flex-wrap:wrap;margin:12px 0}.directory-filters select,.directory-filters input{min-width:0;flex:1 1 190px;padding:11px;border:1px solid #cbdad3;border-radius:10px;background:#fff;color:#17372d;font:inherit}.directory-partner-card{min-width:0}img.directory-logo{display:block;width:min(100%,180px);height:112px;max-width:100%;max-height:none;object-fit:contain;object-position:center;margin:0 auto 12px;float:none}.directory-partner-card{min-width:0;max-width:100%;overflow:hidden}#directory{min-width:0;max-width:100%}.directory-partner-name{margin:4px 0;color:#087f58}.directory-actions{margin-top:12px}.directory-actions .btn{font-size:13px}.lab-test-picker{display:grid;gap:7px;margin-top:10px}.lab-test-choice{display:flex;gap:7px;align-items:flex-start}.lab-test-choice input{margin-top:6px}.lab-other-test{width:100%;padding:9px;border:1px solid #cbdad3;border-radius:8px;font:inherit}';
    document.head.append(style);
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',run);else run();
})();
