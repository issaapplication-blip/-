(function(){
  const URL='https://qmuxaehrahfsnabyjens.supabase.co';
  const KEY='sb_publishable_AYoQSOTwTF1w3RT6CglKmA_WVcYUVlD';
  const categories={
    '/laboratories.html':'laboratory',
    '/radiology.html':'radiology_center',
    '/medical-equipment.html':'medical_equipment_center',
    '/physiotherapy.html':'physiotherapy'
  };
  const category=categories[location.pathname]||'';
  const labels={laboratory:'المختبرات الطبية',radiology_center:'مراكز التصوير الطبي',medical_equipment_center:'بيع وتأجير المعدات الطبية',physiotherapy:'مراكز العلاج الفيزيائي'};
  function node(tag,cls,txt){const n=document.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=txt;return n;}
  async function run(){
    const heading=[...document.querySelectorAll('h2')].find(x=>x.textContent.includes('المراكز والإعلانات المعتمدة'));
    if(!heading||!window.supabase||!category)return;
    const section=heading.parentElement;
    const box=node('div','grid');box.id='rafiqLivePartnerDirectory';
    heading.insertAdjacentElement('afterend',box);
    const db=window.supabase.createClient(URL,KEY);
    const {data:partners,error}=await db.from('rafiq_partners')
      .select('id,name,description,region,address,public_phone,public_whatsapp,website,services,logo_url')
      .eq('category',category).eq('contract_status','active').eq('publication_status','published')
      .order('name',{ascending:true});
    if(error){box.append(node('p','muted','قائمة المؤسسات المعتمدة ستظهر بعد تفعيل ربط قاعدة البيانات.'));return;}
    if(!partners||!partners.length){box.append(node('p','muted','لا توجد جهات معتمدة منشورة حالياً ضمن هذه الفئة.'));return;}
    const ids=partners.map(p=>p.id);
    const {data:offers}=await db.from('rafiq_partner_offers')
      .select('partner_id,title,service_label,customer_discount_percent,currency,terms,price_details,starts_at,ends_at')
      .in('partner_id',ids).eq('is_active',true);
    for(const p of partners){
      const card=node('article','item');
      if(p.logo_url){const img=node('img');img.src=p.logo_url;img.alt='شعار '+p.name;img.loading='lazy';img.style='max-width:88px;max-height:70px;object-fit:contain';card.append(img);}
      card.append(node('h3','',p.name));
      if(p.description)card.append(node('p','',p.description));
      if(p.region||p.address)card.append(node('p','muted',[p.region,p.address].filter(Boolean).join(' — ')));
      if(Array.isArray(p.services)&&p.services.length)card.append(node('p','',p.services.join(' · ')));
      const active=(offers||[]).filter(o=>o.partner_id===p.id);
      for(const o of active){
        const offer=node('div','note');
        offer.append(node('strong','',o.title+' — خصم '+Number(o.customer_discount_percent)+'%'));
        offer.append(node('p','muted',o.service_label+(o.terms?' · '+o.terms:'')));\n        if(o.price_details)offer.append(node('p','',o.price_details));
        card.append(offer);
      }
      const actions=node('div','actions');
      if(p.public_phone){const a=node('a','btn alt','اتصال');a.href='tel:'+p.public_phone;actions.append(a);}
      if(p.public_whatsapp){const a=node('a','btn','واتساب');a.href='https://wa.me/'+p.public_whatsapp.replace(/[^0-9]/g,'');a.target='_blank';a.rel='noopener';actions.append(a);}
      if(p.website){const a=node('a','btn alt','الموقع');a.href=p.website;a.target='_blank';a.rel='noopener';actions.append(a);}
      if(actions.childElementCount)card.append(actions);
      box.append(card);
    }
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',run);else run();
})();