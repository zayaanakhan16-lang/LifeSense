import type { Capability } from '../types';
import type { Lang } from '../i18n';

type Labels = Record<Capability, Record<Lang, string>>;

export const CAPABILITY_LABELS: Labels = {
  emergency: {
    en: 'Emergency dept', es: 'Urgencias', ur: 'ہنگامی شعبہ', hi: 'आपातकाल विभाग',
    ar: 'قسم الطوارئ', fr: 'Urgences', pt: 'Pronto-socorro', id: 'IGD',
  },
  cardiology: {
    en: 'Cardiology', es: 'Cardiología', ur: 'امراض قلب', hi: 'हृदय रोग',
    ar: 'أمراض القلب', fr: 'Cardiologie', pt: 'Cardiologia', id: 'Kardiologi',
  },
  cath_lab: {
    en: 'Cath lab', es: 'Hemodinámica', ur: 'کیتھ لیب', hi: 'कैथ लैब',
    ar: 'مختبر القسطرة', fr: 'Salle de cathétérisme', pt: 'Hemodinâmica', id: 'Lab kateterisasi',
  },
  icu: {
    en: 'ICU', es: 'UCI', ur: 'آئی سی یو', hi: 'आईसीयू',
    ar: 'عناية مركزة', fr: 'Réanimation', pt: 'UTI', id: 'ICU',
  },
  stroke_unit: {
    en: 'Stroke unit', es: 'Unidad de ictus', ur: 'اسٹروک یونٹ', hi: 'स्ट्रोक यूनिट',
    ar: 'وحدة السكتة', fr: 'Unité AVC', pt: 'Unidade de AVC', id: 'Unit stroke',
  },
  neurology: {
    en: 'Neurology', es: 'Neurología', ur: 'نیورولوجی', hi: 'तंत्रिका विज्ञान',
    ar: 'طب الأعصاب', fr: 'Neurologie', pt: 'Neurologia', id: 'Neurologi',
  },
  trauma: {
    en: 'Trauma', es: 'Traumatología', ur: 'ٹراما', hi: 'आघात',
    ar: 'إصابات', fr: 'Traumatologie', pt: 'Trauma', id: 'Trauma',
  },
  surgery: {
    en: 'Surgery', es: 'Cirugía', ur: 'سرجری', hi: 'शल्य चिकित्सा',
    ar: 'جراحة', fr: 'Chirurgie', pt: 'Cirurgia', id: 'Bedah',
  },
  orthopaedics: {
    en: 'Orthopaedics', es: 'Ortopedia', ur: 'آرتھوپیڈکس', hi: 'अस्थि रोग',
    ar: 'جراحة العظام', fr: 'Orthopédie', pt: 'Ortopedia', id: 'Ortopedi',
  },
  blood_bank: {
    en: 'Blood bank', es: 'Banco de sangre', ur: 'بلڈ بینک', hi: 'रक्त बैंक',
    ar: 'بنك الدم', fr: 'Banque du sang', pt: 'Banco de sangue', id: 'Bank darah',
  },
  burns: {
    en: 'Burns', es: 'Quemados', ur: 'جلنا', hi: 'जलन',
    ar: 'حروق', fr: 'Brûlés', pt: 'Queimados', id: 'Luka bakar',
  },
  obstetrics: {
    en: 'Obstetrics', es: 'Obstetricia', ur: 'زچگی', hi: 'प्रसूति',
    ar: 'التوليد', fr: 'Obstétrique', pt: 'Obstetrícia', id: 'Obstetri',
  },
  gynaecology: {
    en: 'Gynaecology', es: 'Ginecología', ur: 'امراض نسواں', hi: 'स्त्री रोग',
    ar: 'أمراض النساء', fr: 'Gynécologie', pt: 'Ginecologia', id: 'Ginekologi',
  },
  maternity: {
    en: 'Maternity', es: 'Maternidad', ur: 'زچگی', hi: 'मातृत्व',
    ar: 'ولادة', fr: 'Maternité', pt: 'Maternidade', id: 'Bersalin',
  },
  paediatrics: {
    en: 'Paediatrics', es: 'Pediatría', ur: 'اطفال', hi: 'बाल रोग',
    ar: 'طب الأطفال', fr: 'Pédiatrie', pt: 'Pediatria', id: 'Pediatri',
  },
  pulmonology: {
    en: 'Pulmonology', es: 'Neumología', ur: 'پھیپھڑوں', hi: 'फेफड़ा रोग',
    ar: 'أمراض الصدر', fr: 'Pneumologie', pt: 'Pneumologia', id: 'Paru',
  },
  dialysis: {
    en: 'Dialysis', es: 'Diálisis', ur: 'ڈائیلاسز', hi: 'डायलिसिस',
    ar: 'غسيل الكلى', fr: 'Dialyse', pt: 'Diálise', id: 'Dialisis',
  },
  nephrology: {
    en: 'Nephrology', es: 'Nefrología', ur: 'نیفرولوجی', hi: 'वृक्क रोग',
    ar: 'طب الكلى', fr: 'Néphrologie', pt: 'Nefrologia', id: 'Nefrologi',
  },
};

export function capabilityLabel(capability: Capability, lang: Lang): string {
  return CAPABILITY_LABELS[capability][lang] ?? CAPABILITY_LABELS[capability].en;
}
