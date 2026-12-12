(function(){'use strict';
const labels={laboratory:'المختبرات الطبية',radiology_center:'التصوير الطبي',physiotherapy:'العلاج الفيزيائي',medical_equipment_center:'المعدات الطبية'};
let activeCategory=null,panel=null,editingId=null,rows=[];
const el=id=>document.getElementById(id);
const escA=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const dateInput=v=>{if(!v)return '';const d=new Date(v);return Number.isFinite(d.getTime())?new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16):'';};
const statusNames={draft:'مسودة',pending:'بانتظار الموافقة',approved:'معتمد',paused:'متوقف',rejected:'مرفوض',archived:'مؤرشف'};
function reset(){editingId=null;el('rafiqAdsForm').reset();el('rafiqAdsId').value='';el('rafiqAdsSave').textContent='حفظ كإعلان بانتظار الموافقة';el('rafiqAdsMessage').textContent='';}
function setup(page){
 if(panel&&panel.parentElement!==page)panel.remove();
 if(panel)return;
 panel=document.createElement('section');panel.className='service-subpanel rafiq-ads-admin';
 panel.innerHTML='<div class="actions" style="justify-content:space-between"><div><h3 id="rafiqAdsHeading">إدارة إعلانات الاختصاص</h3><p class="small">الحفظ يضع الإعلان قيد المراجعة؛ النشر يحتاج موافقة صريحة. الأرشفة تحفظ السجل ولا تحذف البيانات.</p></div><button class="btn alt" id="rafiqAdsRefresh" type="button">تحديث الإعلانات</button></div>'+
 '<form id="rafiqAdsForm"><input type="hidden" id="rafiqAdsId"><div class="qr-grid">'+
 '<label class="qr-field">ربط بسجل مركز (اختياري)<select id="rafiqAdsPartner"></select></label>'+
 '<label class="qr-field">اسم الجهة المعلنة<input id="rafiqAdsAdvertiser" maxlength="160" required></label>'+
 '<label class="qr-field">عنوان الإعلان<input id="rafiqAdsTitle" maxlength="160" required></label>'+
 '<label class="qr-field">رابط صورة الإعلان<input id="rafiqAdsImage" type="url" maxlength="2048" placeholder="https://..."></label>'+
 '<label class="qr-field">رقم التواصل<input id="rafiqAdsPhone" maxlength="60" type="tel"></label>'+
 '<label class="qr-field">رقم WhatsApp<input id="rafiqAdsWhatsApp" maxlength="60" type="tel"></label>'+
 '<label class="qr-field">الموقع الإلكتروني<input id="rafiqAdsWebsite" maxlength="2048" type="url" placeholder="https://..."></label>'+
 '<label class="qr-field">بداية النشر<input id="rafiqAdsStarts" type="datetime-local"></label><label class="qr-field">نهاية النشر<input id="rafiqAdsEnds" type="datetime-local"></label>'+
 '<label class="qr-field" style="grid-column:1/-1">وصف الإعلان<textarea id="rafiqAdsDescription" rows="3" maxlength="3000"></textarea></label></div>'+
 '<div class="actions"><button class="btn" id="rafiqAdsSave" type="submit">حفظ كإعلان بانتظار الموافقة</button><button class="btn alt" id="rafiqAdsCancel" type="button">إلغاء التعديل</button></div><p id="rafiqAdsMessage" class="small" role="status"></p></form><h3>سجل إعلانات هذا الاختصاص</h3><div id="rafiqAdsRows" class="table-wrap"></div>';
 page.append(panel);
 el('rafiqAdsRefresh').onclick=load;el('rafiqAdsCancel').onclick=reset;
 el('rafiqAdsPartner').onchange=()=>{const p=(directoryPartners||[]).find(x=>x.id===el('rafiqAdsPartner').value);if(p&&!el('rafiqAdsAdvertiser').value.trim())el('rafiqAdsAdvertiser').value=p.name;};
 el('rafiqAdsForm').onsubmit=save;el('rafiqAdsRows').onclick=actions;
}
function populate(){const ps=(directoryPartners||[]).filter(p=>p.category===activeCategory);el('rafiqAdsPartner').innerHTML='<option value="">إعلان مستقل ضمن هذا الاختصاص</option>'+ps.map(p=>'<option value="'+escA(p.id)+'">'+escA(p.name)+'</option>').join('');}
function render(){
 el('rafiqAdsRows').innerHTML=rows.length?'<table><thead><tr><th>الإعلان</th><th>الجهة</th><th>الحالة</th><th>فترة النشر</th><th>الإجراءات</th></tr></thead><tbody>'+rows.map(a=>'<tr><td><b>'+escA(a.title)+'</b><br><span class="small">'+escA(a.description||'')+'</span></td><td>'+escA(a.advertiser_name)+'</td><td>'+escA(statusNames[a.status]||a.status)+'</td><td>'+escA(a.starts_at?formatDate(a.starts_at):'فوري')+'<br>'+escA(a.ends_at?formatDate(a.ends_at):'دون نهاية محددة')+'</td><td><div class="actions"><button class="btn alt" data-ad-edit="'+a.id+'">تعديل</button>'+(a.status==='approved'?'<button class="btn gold" data-ad-pause="'+a.id+'">إيقاف</button>':'<button class="btn" data-ad-approve="'+a.id+'">اعتماد ونشر</button>')+(a.status!=='archived'?'<button class="btn danger" data-ad-archive="'+a.id+'">أرشفة / حذف</button>':'')+'</div></td></tr>').join('')+'</tbody></table>':'<p class="small">لا توجد إعلانات مسجلة لهذا الاختصاص.</p>';
}
async function load(){
 const {data,error}=await db.from('rafiq_partner_ads').select('id,partner_id,category,advertiser_name,title,description,image_url,contact_phone,contact_whatsapp,website_url,starts_at,ends_at,status,created_at').eq('category',activeCategory).order('created_at',{ascending:false}).limit(300);
 if(error){el('rafiqAdsRows').textContent='تعذر تحميل الإعلانات: '+error.message;return;}rows=data||[];render();
}
function edit(id){const a=rows.find(x=>x.id===id);if(!a)return;editingId=id;el('rafiqAdsId').value=id;el('rafiqAdsPartner').value=a.partner_id||'';el('rafiqAdsAdvertiser').value=a.advertiser_name||'';el('rafiqAdsTitle').value=a.title||'';el('rafiqAdsDescription').value=a.description||'';el('rafiqAdsImage').value=a.image_url||'';el('rafiqAdsPhone').value=a.contact_phone||'';el('rafiqAdsWhatsApp').value=a.contact_whatsapp||'';el('rafiqAdsWebsite').value=a.website_url||'';el('rafiqAdsStarts').value=dateInput(a.starts_at);el('rafiqAdsEnds').value=dateInput(a.ends_at);el('rafiqAdsSave').textContent='حفظ التعديل وإعادة الإعلان للمراجعة';el('rafiqAdsMessage').textContent='سيعود الإعلان إلى انتظار الموافقة بعد التعديل.';panel.scrollIntoView({behavior:'smooth',block:'start'});}
async function save(e){e.preventDefault();const starts=el('rafiqAdsStarts').value?new Date(el('rafiqAdsStarts').value).toISOString():null,ends=el('rafiqAdsEnds').value?new Date(el('rafiqAdsEnds').value).toISOString():null;if(starts&&ends&&new Date(ends)<=new Date(starts)){el('rafiqAdsMessage').textContent='تاريخ النهاية يجب أن يأتي بعد تاريخ البداية.';return;}
const payload={partner_id:el('rafiqAdsPartner').value||null,category:activeCategory,advertiser_name:el('rafiqAdsAdvertiser').value.trim(),title:el('rafiqAdsTitle').value.trim(),description:el('rafiqAdsDescription').value.trim()||null,image_url:el('rafiqAdsImage').value.trim()||null,contact_phone:el('rafiqAdsPhone').value.trim()||null,contact_whatsapp:el('rafiqAdsWhatsApp').value.trim()||null,website_url:el('rafiqAdsWebsite').value.trim()||null,starts_at:starts,ends_at:ends,status:'pending',approved_by:null,approved_at:null};
if(payload.image_url&&!/^https?:\/\//i.test(payload.image_url)){el('rafiqAdsMessage').textContent='رابط الصورة يجب أن يبدأ بـ http:// أو https://.';return;}const b=el('rafiqAdsSave');b.disabled=true;const result=editingId?await db.from('rafiq_partner_ads').update(payload).eq('id',editingId):await db.from('rafiq_partner_ads').insert({...payload,created_by:managerUserId});b.disabled=false;if(result.error){el('rafiqAdsMessage').textContent='تعذر حفظ الإعلان: '+result.error.message;return;}reset();el('rafiqAdsMessage').textContent='حُفظ الإعلان بانتظار موافقة الإدارة.';await load();}
async function actions(e){const b=e.target.closest('[data-ad-edit],[data-ad-approve],[data-ad-pause],[data-ad-archive]');if(!b)return;const id=b.dataset.adEdit||b.dataset.adApprove||b.dataset.adPause||b.dataset.adArchive;if(b.dataset.adEdit){edit(id);return;}let patch;if(b.dataset.adApprove){if(!confirm('اعتماد الإعلان ونشره في اختصاصه فقط؟'))return;patch={status:'approved',approved_by:managerUserId,approved_at:new Date().toISOString()};}else if(b.dataset.adPause){if(!confirm('إيقاف الإعلان؟ سيبقى محفوظاً في السجل.'))return;patch={status:'paused',approved_by:null,approved_at:null};}else{if(!confirm('أرشفة الإعلان؟ سيبقى محفوظاً ولن يظهر للجمهور.'))return;patch={status:'archived',approved_by:null,approved_at:null};}b.disabled=true;const {error}=await db.from('rafiq_partner_ads').update(patch).eq('id',id);if(error){b.disabled=false;showMsg('تعذر تحديث الإعلان: '+error.message);return;}showMsg('تم تحديث حالة الإعلان وحفظ سجل التغيير.',true);await load();}
window.RAFIQAdsAdmin={open(category,page){activeCategory=category;setup(page);el('rafiqAdsHeading').textContent='إدارة إعلانات '+(labels[category]||'الاختصاص');populate();reset();load();}};
})();