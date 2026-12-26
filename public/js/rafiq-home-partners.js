(function(){
  'use strict';
  const ROOT='rafiqHomePartnerDirectory';
  const categories=[
    {key:'laboratory',title:'🧪 المختبرات الطبية',path:'/laboratories'},
    {key:'radiology_center',title:'🩻 مراكز الأشعة والتصوير الطبي',path:'/radiology'},
    {key:'physiotherapy',title:'🦿 مراكز العلاج الفيزيائي',path:'/physiotherapy'},
    {key:'medical_equipment_center',title:'🦽 بيع وتأجير المعدات الطبية',path:'/medical-equipment'}
  ];
  const URL='https://qmuxaehrahfsnabyjens.supabase.co';
  const KEY='sb_publishable_AYoQSOTwTF1w3RT6CglKmA_WVcYUVlD';
  const root=document.getElementById(ROOT);
  if(!root||!window.supabase)return;
  const make=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
  const link=(label,url,cls)=>{const a=make('a',cls,label);a.href=url;a.rel='noopener';if(/^https?:/.test(url))a.target='_blank';return a;};
  const db=window.supabase.createClient(URL,KEY,{
    auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}
  });
  async function loadCategory(category){
    const section=make('section','home-partner-category');
    section.append(make('h3','home-partner-title',category.title));
    const list=make('div','home-partner-grid');
    list.append(make('p','small','جارٍ تحميل الجهات المعتمدة…'));
    section.append(list);root.append(section);
    const {data,error}=await db.from('rafiq_partners')
      .select('id,name,description,region,address,public_phone,public_whatsapp,website,services,logo_url')
      .eq('category',category.key).eq('contract_status','active').eq('publication_status','published')
      .order('name',{ascending:true}).limit(60);
    list.replaceChildren();
    if(error){list.append(make('p','small','تعذر تحميل الجهات المنشورة حالياً.'));return;}
    if(!data||!data.length){list.append(make('p','small','لا توجد جهات منشورة ومعتمدة حالياً ضمن هذا الاختصاص.'));return;}
    data.forEach(p=>{
      const card=make('article','home-partner-card');
      if(p.logo_url){const img=make('img','home-partner-logo');img.src=p.logo_url;img.alt='شعار '+p.name;img.loading='lazy';card.append(img);}
      card.append(make('h4','',p.name));
      if(p.description)card.append(make('p','',p.description));
      if(p.region||p.address)card.append(make('p','small',[p.region,p.address].filter(Boolean).join(' — ')));
      if(Array.isArray(p.services)&&p.services.length)card.append(make('p','small','الخدمات: '+p.services.join(' · ')));
      const actions=make('div','home-partner-actions');
      if(p.public_phone)actions.append(link('اتصال','tel:'+p.public_phone,'home-partner-link'));
      if(p.public_whatsapp)actions.append(link('واتساب','https://wa.me/'+String(p.public_whatsapp).replace(/[^0-9]/g,''),'home-partner-link'));
      if(p.website)actions.append(link('الموقع الإلكتروني',p.website,'home-partner-link'));
      if(actions.childNodes.length)card.append(actions);
      list.append(card);
    });
  }
  const style=make('style');
  style.textContent='#'+ROOT+'{display:grid;gap:18px}.home-partner-category{padding-top:12px;border-top:1px solid #dbe9e2}.home-partner-title{margin:0 0 10px;color:#087f58}.home-partner-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:12px}.home-partner-card{min-width:0;padding:15px;border:1px solid #dbe9e2;border-radius:15px;background:#f8fbf9}.home-partner-card h4{margin:4px 0;color:#087f58;font-size:17px}img.home-partner-logo{display:block;width:min(100%,160px);height:100px;max-width:100%;max-height:none;object-fit:contain;object-position:center;margin:0 auto 12px;float:none}.home-partner-card{min-width:0;max-width:100%;overflow:hidden}.home-partner-actions{display:flex;flex-wrap:wrap;gap:7px;margin-top:10px}.home-partner-link{display:inline-flex;padding:7px 11px;border-radius:9px;background:#eaf4ef;color:#087f58;text-decoration:none;font-weight:800;font-size:13px}';
  document.head.append(style);
  Promise.all(categories.map(loadCategory)).catch(error=>console.warn('RAFIQ homepage partner directory failed',error));
})();