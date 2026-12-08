(function(){
  'use strict';
  const URL='https://qmuxaehrahfsnabyjens.supabase.co';
  const KEY='sb_publishable_AYoQSOTwTF1w3RT6CglKmA_WVcYUVlD';
  const categories={
    '/laboratories.html':'laboratory',
    '/radiology.html':'radiology_center',
    '/medical-equipment.html':'medical_equipment_center',
    '/physiotherapy.html':'physiotherapy'
  };
  const category=categories[location.pathname]||'';
  const isLab=category==='laboratory';
  const ADMIN_WA='https://wa.me/96181506299';
  function node(tag,cls,txt){
    const n=document.createElement(tag);
    if(cls)n.className=cls;
    if(txt!==undefined)n.textContent=txt;
    return n;
  }
  function cleanLines(value){
    return String(value||'').split(/\r?\n|[•;]/).map(x=>x.trim()).filter(Boolean);
  }
  function parsePricedLine(line,fallbackCurrency){
    const m=line.match(/^(.+?)(?:\s*[:：\-–—]\s*|\s+)(?:(USD|LBP|\$|ل\.ل|دولار|ليرة لبنانية)\s*)?([0-9][0-9,]*(?:\.[0-9]{1,2})?)\s*(USD|LBP|\$|ل\.ل|دولار|ليرة لبنانية)?$/i);
    if(!m)return null;
    const unit=m[2]||m[4]||fallbackCurrency;
    if(!unit)return null;
    return {label:m[1].trim(),amount:Number(m[3].replace(/,/g,'')),currency:unit};
  }
  function currencyLabel(value){
    const v=String(value||'').toUpperCase();
    if(v==='USD'||v==='$'||v==='دولار')return 'USD';
    if(v==='LBP'||v==='ل.ل'||v==='ليرة لبنانية')return 'LBP';
    return v;
  }
  function money(value,currency){
    const n=Number(value);
    if(!Number.isFinite(n))return '';
    return new Intl.NumberFormat('en-US',{maximumFractionDigits:2}).format(n)+' '+currencyLabel(currency);
  }
  function waLink(message,label){
    const a=node('a','btn',label||'التواصل مع إدارة RAFIQ');
    a.href=ADMIN_WA+'?text='+encodeURIComponent(message);
    a.target='_blank';a.rel='noopener';
    return a;
  }
  function buildLabOffer(offer,partner){
    const wrap=node('div','note');
    wrap.append(node('strong','',offer.title||offer.service_label||'خدمة مخبرية'));
    if(offer.service_label)wrap.append(node('p','muted','الخدمة: '+offer.service_label));
    const discount=Number(offer.customer_discount_percent);
    if(Number.isFinite(discount)&&discount>0)wrap.append(node('p','', 'خصم العميل المعتمد: '+discount+'%'));
    const rawLines=cleanLines(offer.price_details);
    const services=Array.isArray(partner.services)?partner.services:[];
    const choices=rawLines.length?rawLines:services;
    if(rawLines.length){
      const list=node('div','lab-price-list');
      list.append(node('strong','','قائمة الأسعار المقدمة من المختبر'));
      rawLines.forEach(line=>{
        const parsed=parsePricedLine(line,offer.currency);
        const row=node('div','lab-price-row');
        if(parsed){
          const rate=Number.isFinite(discount)&&discount>0?parsed.amount*(1-discount/100):parsed.amount;
          row.append(node('span','',parsed.label));
          row.append(node('span','',money(parsed.amount,parsed.currency)+(discount>0?' ← بعد الخصم '+money(rate,parsed.currency):'')));
        }else row.append(node('span','',line));
        list.append(row);
      });
      wrap.append(list);
    }else{
      wrap.append(node('p','muted','لم يقدّم المختبر قائمة أسعار تفصيلية لهذا العرض بعد. يمكن اختيار الفحص وطلب تأكيد السعر من الإدارة.'));
    }
    const picker=node('div','lab-test-picker');
    picker.append(node('strong','','اختر الفحوصات المطلوبة'));
    const selected=[];
    choices.forEach(item=>{
      const label=node('label','lab-test-choice');
      const input=node('input');
      input.type='checkbox';input.value=item;
      input.addEventListener('change',()=>{if(input.checked){if(!selected.includes(item))selected.push(item);}else{const i=selected.indexOf(item);if(i>=0)selected.splice(i,1);}});
      label.append(input,document.createTextNode(' '+item));
      picker.append(label);
    });
    const other=node('input','lab-other-test');
    other.type='text';other.maxLength=180;other.placeholder='فحص آخر (اختياري)';
    picker.append(other);
    const request=waLink('أرغب بالاستفسار عن فحوصات من '+partner.name+'، المنطقة: '+(partner.region||'غير محددة')+'، الفحوصات: '+(selected.join('، ')||'سأحددها مع الإدارة')+'، فحص إضافي: ','إرسال اختيار الفحوصات إلى الإدارة');
    request.addEventListener('click',()=>{
      const extra=other.value.trim();
      request.href=ADMIN_WA+'?text='+encodeURIComponent('أرغب بالاستفسار عن فحوصات من '+partner.name+'، المنطقة: '+(partner.region||'غير محددة')+'، الفحوصات: '+(selected.join('، ')||'لم أحدد بعد')+(extra?'، فحص إضافي: '+extra:'')+'، يرجى تأكيد السعر والخصم حسب قائمة المختبر.');
    });
    picker.append(request);
    wrap.append(picker);
    return wrap;
  }
  function buildOtherOffer(offer){
    const wrap=node('div','note');
    wrap.append(node('strong','',offer.title||offer.service_label||'عرض معتمد'));
    if(offer.service_label)wrap.append(node('p','muted','الخدمة: '+offer.service_label));
    const discount=Number(offer.customer_discount_percent);
    if(Number.isFinite(discount)&&discount>0)wrap.append(node('p','', 'قيمة الخصم المقدم عبر RAFIQ: '+discount+'%'));
    else wrap.append(node('p','muted','لا توجد نسبة خصم منشورة لهذا العرض.'));
    return wrap;
  }
  async function run(){
    const heading=[...document.querySelectorAll('h2')].find(x=>x.textContent.includes('المراكز والإعلانات المعتمدة'));
    if(!heading||!window.supabase||!category)return;
    const section=heading.parentElement;
    const controls=node('div','directory-filters');
    const region=node('select','directory-region');
    region.append(new Option('كل المناطق',''));
    const search=node('input','directory-search');
    search.type='search';search.placeholder=isLab?'ابحث عن فحص أو خدمة مخبرية':'ابحث عن مركز أو خدمة';
    controls.append(region,search);
    heading.insertAdjacentElement('afterend',controls);
    const box=node('div','grid directory-cards');box.id='rafiqLivePartnerDirectory';
    controls.insertAdjacentElement('afterend',box);
    const db=window.supabase.createClient(URL,KEY);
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
    const ids=partners.map(p=>p.id);
    const {data:offers,error:offerError}=await db.from('rafiq_partner_offers')
      .select('partner_id,title,service_label,customer_discount_percent,currency,terms,price_details,starts_at,ends_at')
      .in('partner_id',ids).eq('is_active',true);
    if(offerError)console.warn('RAFIQ public offers could not be loaded',offerError);
    const activeOffers=offers||[];
    const regions=[...new Set(partners.map(p=>p.region).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ar'));
    regions.forEach(r=>region.append(new Option(r,r)));
    const cards=[];
    for(const p of partners){
      const card=node('article','item directory-partner-card');
      card.dataset.region=p.region||'';
      const partnerOffers=activeOffers.filter(o=>o.partner_id===p.id);
      const searchText=[p.name,p.description,p.region,p.address,...(Array.isArray(p.services)?p.services:[]),...partnerOffers.flatMap(o=>[o.title,o.service_label,o.price_details])].filter(Boolean).join(' ').toLocaleLowerCase();
      card.dataset.search=searchText;
      if(p.logo_url){const img=node('img','directory-logo');img.src=p.logo_url;img.alt='شعار '+p.name;img.loading='lazy';card.append(img);}
      card.append(node('h3','directory-partner-name',p.name));
      if(p.description)card.append(node('p','',p.description));
      if(p.region||p.address)card.append(node('p','muted',[p.region,p.address].filter(Boolean).join(' — ')));
      if(Array.isArray(p.services)&&p.services.length)card.append(node('p','directory-services','الخدمات: '+p.services.join(' · ')));
      const offersHeading=node('h4','','العروض والخدمات المقدمة');
      card.append(offersHeading);
      if(partnerOffers.length){
        partnerOffers.forEach(o=>card.append(isLab?buildLabOffer(o,p):buildOtherOffer(o)));
      }else{
        card.append(node('p','muted','لا توجد عروض منشورة حالياً لهذا المركز.'));
      }
      const actions=node('div','actions directory-actions');
      if(isLab){
        actions.append(waLink('أرغب بمعرفة الفحوصات والأسعار والخصم المتاح لدى '+p.name+' في منطقة '+(p.region||'غير محددة')+'. يرجى التواصل معي من إدارة RAFIQ.','الاستفسار عن الفحوصات'));
      }else{
        actions.append(waLink('أرغب بالاستفادة من خدمة '+(category==='radiology_center'?'التصوير الطبي':category==='physiotherapy'?'العلاج الفيزيائي':'المعدات الطبية')+' لدى '+p.name+' في منطقة '+(p.region||'غير محددة')+'. يرجى التواصل معي من إدارة RAFIQ.','للاستفادة من الخدمة، تواصل مع الإدارة'));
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
      const visible=cards.some(card=>!card.hidden);
      empty.hidden=visible;
    }
    const empty=node('p','muted','لا توجد مراكز مطابقة للمنطقة أو الخدمة المحددة.');
    empty.hidden=true;box.append(empty);
    region.addEventListener('change',filter);search.addEventListener('input',filter);
    section.querySelectorAll(':scope > p, :scope > .note').forEach(el=>el.hidden=true);
    const style=node('style');
    style.textContent='.directory-filters{display:flex;gap:8px;flex-wrap:wrap;margin:12px 0}.directory-filters select,.directory-filters input{min-width:0;flex:1 1 190px;padding:11px;border:1px solid #cbdad3;border-radius:10px;background:#fff;color:#17372d;font:inherit}.directory-partner-card{min-width:0}.directory-logo{max-width:88px;max-height:70px;object-fit:contain}.directory-partner-name{margin:4px 0;color:#087f58}.directory-partner-card h4{margin:12px 0 7px;color:#087f58}.directory-partner-card .note{margin:8px 0}.lab-price-list{display:grid;gap:6px;margin-top:8px}.lab-price-row{display:flex;justify-content:space-between;gap:10px;padding:7px 9px;border-radius:8px;background:#fff;border:1px solid #f0e6c9}.lab-test-picker{display:grid;gap:7px;margin-top:10px}.lab-test-choice{display:flex;gap:7px;align-items:flex-start}.lab-test-choice input{margin-top:6px}.lab-other-test{width:100%;padding:9px;border:1px solid #cbdad3;border-radius:8px;font:inherit}.directory-actions{margin-top:12px}.directory-actions .btn{font-size:13px}';
    document.head.append(style);
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',run);else run();
})();,'i'));
    if(!m)return null;
    const unit=m[2]||m[4]||fallbackCurrency;
    if(!unit)return null;
    return {label:m[1].trim(),amount:Number(m[3].replace(/,/g,'')),currency:unit};
  }
  function currencyLabel(value){
    const v=String(value||'').toUpperCase();
    if(v==='USD'||v==='$'||v==='دولار')return 'USD';
    if(v==='LBP'||v==='ل.ل'||v==='ليرة لبنانية')return 'LBP';
    return v;
  }
  function money(value,currency){
    const n=Number(value);
    if(!Number.isFinite(n))return '';
    return new Intl.NumberFormat('en-US',{maximumFractionDigits:2}).format(n)+' '+currencyLabel(currency);
  }
  function waLink(message,label){
    const a=node('a','btn',label||'التواصل مع إدارة RAFIQ');
    a.href=ADMIN_WA+'?text='+encodeURIComponent(message);
    a.target='_blank';a.rel='noopener';
    return a;
  }
  function buildLabOffer(offer,partner){
    const wrap=node('div','note');
    wrap.append(node('strong','',offer.title||offer.service_label||'خدمة مخبرية'));
    if(offer.service_label)wrap.append(node('p','muted','الخدمة: '+offer.service_label));
    const discount=Number(offer.customer_discount_percent);
    if(Number.isFinite(discount)&&discount>0)wrap.append(node('p','', 'خصم العميل المعتمد: '+discount+'%'));
    const rawLines=cleanLines(offer.price_details);
    const services=Array.isArray(partner.services)?partner.services:[];
    const choices=rawLines.length?rawLines:services;
    if(rawLines.length){
      const list=node('div','lab-price-list');
      list.append(node('strong','','قائمة الأسعار المقدمة من المختبر'));
      rawLines.forEach(line=>{
        const parsed=parsePricedLine(line,offer.currency);
        const row=node('div','lab-price-row');
        if(parsed){
          const rate=Number.isFinite(discount)&&discount>0?parsed.amount*(1-discount/100):parsed.amount;
          row.append(node('span','',parsed.label));
          row.append(node('span','',money(parsed.amount,parsed.currency)+(discount>0?' ← بعد الخصم '+money(rate,parsed.currency):'')));
        }else row.append(node('span','',line));
        list.append(row);
      });
      wrap.append(list);
    }else{
      wrap.append(node('p','muted','لم يقدّم المختبر قائمة أسعار تفصيلية لهذا العرض بعد. يمكن اختيار الفحص وطلب تأكيد السعر من الإدارة.'));
    }
    const picker=node('div','lab-test-picker');
    picker.append(node('strong','','اختر الفحوصات المطلوبة'));
    const selected=[];
    choices.forEach(item=>{
      const label=node('label','lab-test-choice');
      const input=node('input');
      input.type='checkbox';input.value=item;
      input.addEventListener('change',()=>{if(input.checked){if(!selected.includes(item))selected.push(item);}else{const i=selected.indexOf(item);if(i>=0)selected.splice(i,1);}});
      label.append(input,document.createTextNode(' '+item));
      picker.append(label);
    });
    const other=node('input','lab-other-test');
    other.type='text';other.maxLength=180;other.placeholder='فحص آخر (اختياري)';
    picker.append(other);
    const request=waLink('أرغب بالاستفسار عن فحوصات من '+partner.name+'، المنطقة: '+(partner.region||'غير محددة')+'، الفحوصات: '+(selected.join('، ')||'سأحددها مع الإدارة')+'، فحص إضافي: ','إرسال اختيار الفحوصات إلى الإدارة');
    request.addEventListener('click',()=>{
      const extra=other.value.trim();
      request.href=ADMIN_WA+'?text='+encodeURIComponent('أرغب بالاستفسار عن فحوصات من '+partner.name+'، المنطقة: '+(partner.region||'غير محددة')+'، الفحوصات: '+(selected.join('، ')||'لم أحدد بعد')+(extra?'، فحص إضافي: '+extra:'')+'، يرجى تأكيد السعر والخصم حسب قائمة المختبر.');
    });
    picker.append(request);
    wrap.append(picker);
    return wrap;
  }
  function buildOtherOffer(offer){
    const wrap=node('div','note');
    wrap.append(node('strong','',offer.title||offer.service_label||'عرض معتمد'));
    if(offer.service_label)wrap.append(node('p','muted','الخدمة: '+offer.service_label));
    const discount=Number(offer.customer_discount_percent);
    if(Number.isFinite(discount)&&discount>0)wrap.append(node('p','', 'قيمة الخصم المقدم عبر RAFIQ: '+discount+'%'));
    else wrap.append(node('p','muted','لا توجد نسبة خصم منشورة لهذا العرض.'));
    return wrap;
  }
  async function run(){
    const heading=[...document.querySelectorAll('h2')].find(x=>x.textContent.includes('المراكز والإعلانات المعتمدة'));
    if(!heading||!window.supabase||!category)return;
    const section=heading.parentElement;
    const controls=node('div','directory-filters');
    const region=node('select','directory-region');
    region.append(new Option('كل المناطق',''));
    const search=node('input','directory-search');
    search.type='search';search.placeholder=isLab?'ابحث عن فحص أو خدمة مخبرية':'ابحث عن مركز أو خدمة';
    controls.append(region,search);
    heading.insertAdjacentElement('afterend',controls);
    const box=node('div','grid directory-cards');box.id='rafiqLivePartnerDirectory';
    controls.insertAdjacentElement('afterend',box);
    const db=window.supabase.createClient(URL,KEY);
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
    const ids=partners.map(p=>p.id);
    const {data:offers,error:offerError}=await db.from('rafiq_partner_offers')
      .select('partner_id,title,service_label,customer_discount_percent,currency,terms,price_details,starts_at,ends_at')
      .in('partner_id',ids).eq('is_active',true);
    if(offerError)console.warn('RAFIQ public offers could not be loaded',offerError);
    const activeOffers=offers||[];
    const regions=[...new Set(partners.map(p=>p.region).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ar'));
    regions.forEach(r=>region.append(new Option(r,r)));
    const cards=[];
    for(const p of partners){
      const card=node('article','item directory-partner-card');
      card.dataset.region=p.region||'';
      const partnerOffers=activeOffers.filter(o=>o.partner_id===p.id);
      const searchText=[p.name,p.description,p.region,p.address,...(Array.isArray(p.services)?p.services:[]),...partnerOffers.flatMap(o=>[o.title,o.service_label,o.price_details])].filter(Boolean).join(' ').toLocaleLowerCase();
      card.dataset.search=searchText;
      if(p.logo_url){const img=node('img','directory-logo');img.src=p.logo_url;img.alt='شعار '+p.name;img.loading='lazy';card.append(img);}
      card.append(node('h3','directory-partner-name',p.name));
      if(p.description)card.append(node('p','',p.description));
      if(p.region||p.address)card.append(node('p','muted',[p.region,p.address].filter(Boolean).join(' — ')));
      if(Array.isArray(p.services)&&p.services.length)card.append(node('p','directory-services','الخدمات: '+p.services.join(' · ')));
      const offersHeading=node('h4','','العروض والخدمات المقدمة');
      card.append(offersHeading);
      if(partnerOffers.length){
        partnerOffers.forEach(o=>card.append(isLab?buildLabOffer(o,p):buildOtherOffer(o)));
      }else{
        card.append(node('p','muted','لا توجد عروض منشورة حالياً لهذا المركز.'));
      }
      const actions=node('div','actions directory-actions');
      if(isLab){
        actions.append(waLink('أرغب بمعرفة الفحوصات والأسعار والخصم المتاح لدى '+p.name+' في منطقة '+(p.region||'غير محددة')+'. يرجى التواصل معي من إدارة RAFIQ.','الاستفسار عن الفحوصات'));
      }else{
        actions.append(waLink('أرغب بالاستفادة من خدمة '+(category==='radiology_center'?'التصوير الطبي':category==='physiotherapy'?'العلاج الفيزيائي':'المعدات الطبية')+' لدى '+p.name+' في منطقة '+(p.region||'غير محددة')+'. يرجى التواصل معي من إدارة RAFIQ.','للاستفادة من الخدمة، تواصل مع الإدارة'));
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
      const visible=cards.some(card=>!card.hidden);
      empty.hidden=visible;
    }
    const empty=node('p','muted','لا توجد مراكز مطابقة للمنطقة أو الخدمة المحددة.');
    empty.hidden=true;box.append(empty);
    region.addEventListener('change',filter);search.addEventListener('input',filter);
    section.querySelectorAll(':scope > p, :scope > .note').forEach(el=>el.hidden=true);
    const style=node('style');
    style.textContent='.directory-filters{display:flex;gap:8px;flex-wrap:wrap;margin:12px 0}.directory-filters select,.directory-filters input{min-width:0;flex:1 1 190px;padding:11px;border:1px solid #cbdad3;border-radius:10px;background:#fff;color:#17372d;font:inherit}.directory-partner-card{min-width:0}.directory-logo{max-width:88px;max-height:70px;object-fit:contain}.directory-partner-name{margin:4px 0;color:#087f58}.directory-partner-card h4{margin:12px 0 7px;color:#087f58}.directory-partner-card .note{margin:8px 0}.lab-price-list{display:grid;gap:6px;margin-top:8px}.lab-price-row{display:flex;justify-content:space-between;gap:10px;padding:7px 9px;border-radius:8px;background:#fff;border:1px solid #f0e6c9}.lab-test-picker{display:grid;gap:7px;margin-top:10px}.lab-test-choice{display:flex;gap:7px;align-items:flex-start}.lab-test-choice input{margin-top:6px}.lab-other-test{width:100%;padding:9px;border:1px solid #cbdad3;border-radius:8px;font:inherit}.directory-actions{margin-top:12px}.directory-actions .btn{font-size:13px}';
    document.head.append(style);
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',run);else run();
})();