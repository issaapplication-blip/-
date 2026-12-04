(function(){
const URL='https://qmuxaehrahfsnabyjens.supabase.co';
const KEY='sb_publishable_AYoQSOTwTF1w3RT6CglKmA_WVcYUVlD';
const db=window.supabase.createClient(URL,KEY);
const $=id=>document.getElementById(id);
const form=$('partnerJoinForm');
if(!form)return;
const status=$('status'),button=$('submitPartner');
const val=id=>$(id).value.trim();
function say(text,cls){status.textContent=text;status.className=cls||'';}
function validUrl(v){if(!v)return true;try{const u=new URL(v);return u.protocol==='https:'||u.protocol==='http:';}catch{return false;}}
form.addEventListener('submit',async e=>{
 e.preventDefault();
 if(val('companySite'))return;
 const email=val('contactEmail'),staff=val('staffEmail'),billing=val('billingEmail');
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(staff)||(billing&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(billing))){say('تحقق من عناوين البريد الإلكتروني.','error');return;}
 if(!validUrl(val('website'))||!validUrl(val('logoUrl'))){say('روابط الموقع والشعار يجب أن تبدأ بـ http:// أو https://','error');return;}
 const row={
  category:val('category'),name:val('name'),region:val('region'),address:val('address'),
  public_phone:val('publicPhone'),public_whatsapp:val('publicWhatsapp')||null,
  website:val('website')||null,logo_url:val('logoUrl')||null,description:val('description')||null,
  services:val('services').split(/[،,]/).map(x=>x.trim()).filter(Boolean),
  contact_name:val('contactName'),contact_email:email,contact_phone:val('contactPhone'),
  staff_email:staff,billing_contact_name:val('billingName')||null,
  billing_email:billing||null,billing_whatsapp:val('billingWhatsapp')||null,
  notes:val('notes')||null
 };
 button.disabled=true;button.textContent='جارٍ إرسال الطلب...';
 const {error}=await db.from('rafiq_partner_applications').insert(row);
 button.disabled=false;button.textContent='إرسال طلب الانضمام';
 if(error){say('لم يتم إرسال الطلب. راجع الحقول وحاول مجدداً أو تواصل مع الإدارة.','error');return;}
 form.reset();say('تم استلام طلبكم بنجاح. سيقوم فريق RAFIQ بمراجعته والتواصل مع المسؤول. لم يتم إنشاء حساب دخول بعد.','success');
});
})();