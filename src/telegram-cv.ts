export const CV_PRICING = {
  bundle: { promo: 35 }, 
  extraFrenchCoverLetter: { promo: 7, regular: 16 }, 
} as const;

export const CV_PAYMENT_WALLET = "70 600 157";
export const CV_PAYMENT_METHOD = "Whish Money 🇱🇧";

export const cvMenuText = () => [
  "🌍 عرض RAFIQ الدولي للباحثين عن عمل",
  "",
  "السعر الخاص لفترة محدودة: $35.",
  "يشمل 3 نسخ CV مستقلة: العربية 🇱🇧 والإنجليزية 🇬🇧 والفرنسية 🇫🇷. قيمة النسخة الفرنسية 20$ وهي مشمولة دون تكلفة إضافية.",
  "Cover Letter باللغة الإنجليزية.",
  "تسليم CV وCover Letter بصيغتي PDF وWord.",
  "تخصيص بنية السيرة الذاتية حسب بلد الوظيفة: لبنان، الخليج، بريطانيا، الولايات المتحدة، كندا، أستراليا، ودول أوروبا.",
  "تنسيق واضح وقابل للقراءة بواسطة ATS، دون ضمان اجتياز أي نظام أو الحصول على وظيفة.",
  "إضافة Cover Letter باللغة الفرنسية اختيارية: +$7 بدلاً من $16 (الإجمالي $42).",
  "",
  "للبدء اكتب: CV أو «ابدأ الطلب»."
].join("\n");

export const cvPaymentText = (amount: number) => [
  "💳 عرض RAFIQ: ثلاث نسخ CV (عربي/إنجليزي/فرنسي) + Cover Letter بالإنجليزية، بصيغتي PDF وWord.",
  "السعر الأساسي: $35، ويتضمن CV الفرنسية بقيمة $20 دون تكلفة إضافية. تُضاف $7 عند طلب Cover Letter بالفرنسية (بدلاً من $16).",
  "الدفع قبل التسليم النهائي",
  "",
  "المبلغ المطلوب: $" + amount,
  "طريقة الدفع: " + CV_PAYMENT_METHOD,
  "رقم المحفظة: " + CV_PAYMENT_WALLET,
  "",
  "بعد التحويل أرسل صورة/ملف إثبات الدفع هنا.",
  "⚠️ لا ترسل كلمة مرور Whish أو رمز OTP.",
  "سيبقى الطلب «بانتظار تأكيد الدفع» إلى أن تراجعه إدارة رفيق. لا يتم تسليم النسخة النهائية قبل التأكيد."
].join("\n");

export function cvChoice(text: string): {service:string; amount:number}|null {
  const t=text.trim().toLowerCase();
  if(t==="1" || t==="2" || t==="3" || /^(?:cv|resume|ابدأ الطلب|ابدأ|باقة|bundle)$/i.test(t) || /cv|سيرة|resume|cover\s*letter|خطاب تقديم|باقة/.test(t)) return {service:"bundle",amount:35};
  return null;
}

export const cvPrompt = (step: string) => {
  const prompts: Record<string,string> = {
    name:"ما اسمك الكامل كما تريد ظهوره في السيرة الذاتية؟",
    target:"ما المسمى الوظيفي أو المجال الذي تريد التقديم عليه؟",
    country:"في أي دولة تريد استخدام السيرة الذاتية؟ (لبنان، دولة خليجية، بريطانيا، الولايات المتحدة، كندا، أستراليا، أو دولة أوروبية).",
    experience:"اذكر خبرتك العملية ومؤهلاتك بإيجاز، أو اكتب «لا توجد خبرة» إذا كنت مبتدئاً.",
    languages:"هل تريد إضافة Cover Letter باللغة الفرنسية مقابل 7$ بدلاً من 16$؟ يصبح الإجمالي 42$. اكتب «نعم» أو «لا».",
    oldcv:"أرسل سيرتك الذاتية الحالية إن وجدت، أو اكتب «لا يوجد». لا ترسل كلمات مرور أو رموز تحقق.",
  };
  return prompts[step] ?? prompts.name;
};
