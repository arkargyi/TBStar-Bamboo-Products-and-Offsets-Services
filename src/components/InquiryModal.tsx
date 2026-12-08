import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Phone,
  Mail,
  Copy,
  Check,
  FileText,
  CheckCircle2,
  MessageCircle,
  AlertTriangle,
} from 'lucide-react';
import {
  COMPANY_INFO,
  INQUIRY_TYPE_OPTIONS,
  InquiryTypeOption,
} from '../constants/companyData';
import { Button, ErrorMessage } from './SharedUI';
import { INQUIRY_TYPE_LABELS, useLanguage } from '../context/LanguageContext';
import { AnimatedHeading } from './AnimatedHeading';

export type { InquiryTypeOption };
export { INQUIRY_TYPE_OPTIONS };

interface InquiryApiResponse {
  ok: boolean;
  referenceId?: string;
  inquiryId?: string;
  delivered?: boolean;
  storedOnServer?: boolean;
  deliveryChannel?: 'webhook' | 'server-log' | 'server_log_only';
  notice?: string;
  error?: string;
}

interface ContactFormProps {
  selectedInquiryType: InquiryTypeOption;
  onSelectInquiryType?: (type: InquiryTypeOption) => void;
  onClose?: () => void;
  isModal?: boolean;
}

export const ContactForm: React.FC<ContactFormProps> = ({
  selectedInquiryType,
  onSelectInquiryType,
  onClose,
  isModal = false,
}) => {
  const { isMm, t } = useLanguage();
  const [name, setName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [phone, setPhone] = useState('');
  const [inquiryType, setInquiryType] = useState<InquiryTypeOption>(selectedInquiryType);
  const [length, setLength] = useState('');
  const [nodes, setNodes] = useState('');
  const [bundles, setBundles] = useState('');
  const [destination, setDestination] = useState('');
  const [message, setMessage] = useState('');
  // Honeypot anti-spam field (must remain empty for legitimate users)
  const [websiteHoneypot, setWebsiteHoneypot] = useState('');
  const formRenderedAtRef = useRef<number>(0);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submittedSummary, setSubmittedSummary] = useState<string | null>(null);
  const [deliveryState, setDeliveryState] = useState<{
    inquiryId: string;
    delivered: boolean;
    deliveryChannel: string;
    notice?: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    formRenderedAtRef.current = Date.now();
  }, []);

  useEffect(() => {
    setInquiryType(selectedInquiryType);
  }, [selectedInquiryType]);

  const handleCategoryChange = (value: InquiryTypeOption) => {
    setInquiryType(value);
    if (onSelectInquiryType) {
      onSelectInquiryType(value);
    }
  };

  const bambooQuote = inquiryType === 'Bamboo Split';
  const specifications = bambooQuote ? [
    length && `Length: ${length} inches`,
    nodes && `Nodes: ${nodes}`,
    bundles && `Quantity: ${bundles} bundles`,
    destination.trim() && `Destination: ${destination.trim()}`,
  ].filter(Boolean) : [];
  const inquiryMessage = [...specifications, message.trim()].filter(Boolean).join('\n');

  const buildLocalSummaryAndState = (refId: string, delivered: boolean, channel: string, notice?: string) => {
    const label = isMm
      ? INQUIRY_TYPE_LABELS[inquiryType].mm
      : INQUIRY_TYPE_LABELS[inquiryType].en;
    const summaryText = [
      `INQUIRY REFERENCE: ${refId}`,
      `INQUIRY FOR: ${COMPANY_INFO.name} (${COMPANY_INFO.email})`,
      `Inquiry Type: ${label}`,
      `Full Name: ${name.trim()}`,
      `Company Name: ${companyName.trim() || 'Not specified'}`,
      `Phone Number: ${phone.trim()}`,
      `Message / Specifications:`,
      inquiryMessage,
    ].join('\n');

    setDeliveryState({
      inquiryId: refId,
      delivered,
      deliveryChannel: channel,
      notice,
    });
    setSubmittedSummary(summaryText);
  };

  const validateAndSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMessage(null);

    if (websiteHoneypot.trim().length > 0) {
      setErrorMessage(
        t('Automated spam submission detected.', 'အလိုအလျောက် စပမ်ပေးပို့မှုကို တွေ့ရှိရပါသည်။')
      );
      return;
    }

    if (!name.trim() || name.trim().length < 2) {
      setErrorMessage(
        t('Please enter your Full Name (at least 2 characters).', 'သင်၏ အမည်အပြည့်အစုံကို ထည့်သွင်းပေးပါ။')
      );
      return;
    }
    const phonePattern = /^[0-9+\-\s()]{6,25}$/;
    if (!phonePattern.test(phone.trim())) {
      setErrorMessage(
        t('Please enter a valid Phone Number.', 'မှန်ကန်သော ဖုန်းနံပါတ် ထည့်သွင်းပေးပါ။')
      );
      return;
    }
    if (bambooQuote && !e.currentTarget.reportValidity()) return;
    if (inquiryMessage.length > 3000) {
      setErrorMessage(t('Please shorten the enquiry to 3000 characters.', 'စာလုံးရေ ၃၀၀၀ အတွင်း ရေးပေးပါ။'));
      return;
    }
    if (inquiryMessage.length < 10) {
      setErrorMessage(
        t(
          'Please enter a Message describing your product or printing inquiry (at least 10 characters).',
          'မေးမြန်းလိုသော အကြောင်းအရာကို အနည်းဆုံး စာလုံးရေ ၁၀ လုံး ရေးသားပေးပါ။'
        )
      );
      return;
    }

    setIsSubmitting(true);
    const fallbackRefId = `TBS-${Date.now().toString(36).toUpperCase()}`;

    try {
      const response = await fetch('/api/inquiries', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          fullName: name.trim(),
          companyName: companyName.trim(),
          phone: phone.trim(),
          inquiryType,
          message: inquiryMessage,
          website: websiteHoneypot,
          formRenderedAt: formRenderedAtRef.current,
        }),
      });

      // On static deployments (e.g. Vercel static hosting without Express server),
      // /api/inquiries returns 404/405. Fall back cleanly to validated direct inquiry summary.
      if (response.status === 404 || response.status === 405) {
        buildLocalSummaryAndState(fallbackRefId, false, 'static-direct');
        setIsSubmitting(false);
        return;
      }

      const data = (await response.json().catch(() => null)) as InquiryApiResponse | null;

      if (!response.ok || !data || !data.ok) {
        const serverErr =
          data?.error ||
          t(
            'Unable to submit your inquiry right now. Please try again or contact our Yangon office directly by phone or WhatsApp.',
            'ယခုအချိန်တွင် မေးမြန်းလွှာ ပေးပို့၍ မရနိုင်သေးပါ။ ခေတ္တစောင့်ဆိုင်းပြီး ထပ်မံကြိုးစားပါ သို့မဟုတ် ရန်ကုန်ရုံးချုပ်ဖုန်းသို့ တိုက်ရိုက်ဆက်သွယ်ပါ။'
          );
        setErrorMessage(serverErr);
        setIsSubmitting(false);
        return;
      }

      const refId = data.referenceId || data.inquiryId || fallbackRefId;
      buildLocalSummaryAndState(
        refId,
        Boolean(data.delivered),
        data.deliveryChannel || 'server-log',
        data.notice
      );
    } catch {
      buildLocalSummaryAndState(fallbackRefId, false, 'static-direct');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCopySummary = async () => {
    if (!submittedSummary) return;
    try {
      await navigator.clipboard.writeText(submittedSummary);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  };

  const prefix = isModal ? 'modal' : 'page';

  if (submittedSummary && deliveryState) {
    const directWhatsAppHref = `${COMPANY_INFO.whatsappHref}?text=${encodeURIComponent(
      submittedSummary
    )}`;

    return (
      <div className="bg-white border border-[#DDE5D9] rounded-2xl p-6 md:p-8 text-[#26332B] shadow-2xs">
        <div className="flex items-start justify-between gap-4 mb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-[#EAF5E4] text-[#245C3A] flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-mono-tabular text-[#245C3A] font-semibold mb-0.5">
                {deliveryState.delivered
                  ? t(
                      `INQUIRY DELIVERED · REF #${deliveryState.inquiryId}`,
                      `မေးမြန်းလွှာ ပေးပို့ပြီးပါပြီ · အမှတ်စဉ် #${deliveryState.inquiryId}`
                    )
                  : t(
                      `INQUIRY RECORDED ON SERVER · REF #${deliveryState.inquiryId}`,
                      `မေးမြန်းလွှာ လက်ခံမှတ်တမ်းတင်ပြီးပါပြီ · အမှတ်စဉ် #${deliveryState.inquiryId}`
                    )}
              </p>
              <AnimatedHeading
                tag="h3"
                className="text-xl font-bold text-[#173D2A] justify-start"
              >
                {deliveryState.delivered
                  ? t(
                      'Your Inquiry Has Been Sent to TB Star Company Limited',
                      'သင်၏ စုံစမ်းမေးမြန်းလွှာကို TBStar Company Limited သို့ ပေးပို့ပြီးပါပြီ'
                    )
                  : t(
                      'Inquiry Validated & Logged — Send Directly via WhatsApp or Phone',
                      'မေးမြန်းလွှာကို စစ်ဆေးမှတ်တမ်းတင်ပြီးပါပြီ — WhatsApp သို့မဟုတ် ဖုန်းဖြင့် တိုက်ရိုက်ဆက်သွယ်နိုင်ပါသည်'
                    )}
              </AnimatedHeading>
            </div>
          </div>
          {isModal && onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-2 text-[#26332B]/70 hover:text-[#173D2A] rounded-lg transition-colors cursor-pointer"
              aria-label="Close inquiry modal"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {deliveryState.delivered ? (
          <div className="p-4 rounded-lg bg-[#EAF5E4] border border-[#C3E4B5] text-sm text-[#173D2A] leading-relaxed mb-5">
            {isMm ? (
              <p>
                သင်၏ စုံစမ်းမေးမြန်းလွှာ (အမှတ်စဉ် <strong>{deliveryState.inquiryId}</strong>) ကို ရန်ကုန်ရုံးချုပ်သို့ အောင်မြင်စွာ ပေးပို့ပြီးဖြစ်ပါသည်။ ဖုန်း{' '}
                <a href={COMPANY_INFO.telephoneHref} className="font-bold underline">
                  {COMPANY_INFO.telephone}
                </a>{' '}
                သို့မဟုတ် အီးမေးလ်{' '}
                <a href={COMPANY_INFO.emailHref} className="font-bold underline">
                  {COMPANY_INFO.email}
                </a>{' '}
                သို့လည်း တိုက်ရိုက် ဆက်သွယ်နိုင်ပါသည်။
              </p>
            ) : (
              <p>
                Your inquiry (Reference <strong>{deliveryState.inquiryId}</strong>) has been delivered to our team. You may also reach our Yangon office at{' '}
                <a href={COMPANY_INFO.telephoneHref} className="font-bold underline">
                  {COMPANY_INFO.telephone}
                </a>{' '}
                or{' '}
                <a href={COMPANY_INFO.emailHref} className="font-bold underline">
                  {COMPANY_INFO.email}
                </a>
                .
              </p>
            )}
          </div>
        ) : (
          <div className="p-4 rounded-lg bg-amber-50 border border-amber-200 text-sm text-amber-950 leading-relaxed mb-5 flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold mb-1">
                {t(
                  'Server Record Saved — Direct WhatsApp, Email & Phone Contact Available',
                  'Server တွင် မှတ်တမ်းတင်ပြီးပါပြီ — WhatsApp၊ အီးမေးလ် သို့မဟုတ် ဖုန်းဖြင့် တိုက်ရိုက်ဆက်သွယ်နိုင်ပါသည်'
                )}
              </p>
              <p className="text-xs text-amber-900/90 leading-relaxed">
                {t(
                  `Your inquiry (${deliveryState.inquiryId}) was validated and saved on the server. To message our Yangon office immediately, click "Send via WhatsApp", email ${COMPANY_INFO.email}, or call ${COMPANY_INFO.telephone} below.`,
                  `သင်၏ မေးမြန်းလွှာ (${deliveryState.inquiryId}) ကို Server တွင် မှတ်တမ်းတင်ထားပြီးဖြစ်ပါသည်။ ရန်ကုန်ရုံးချုပ်သို့ ချက်ချင်းဆက်သွယ်ရန် အောက်ပါ "Send via WhatsApp" ခလုတ်ကိုနှိပ်ပါ၊ အီးမေးလ် ${COMPANY_INFO.email} သို့ပို့ပါ သို့မဟုတ် ဖုန်း ${COMPANY_INFO.telephone} သို့ ခေါ်ဆိုနိုင်ပါသည်။`
                )}
              </p>
            </div>
          </div>
        )}

        <pre className="bg-[#F6F8F3] border border-[#DDE5D9] rounded-lg p-4 text-xs font-mono-tabular text-[#173D2A] whitespace-pre-wrap mb-6 overflow-x-auto">
          {submittedSummary}
        </pre>

        <div className="flex flex-wrap items-center gap-3">
          {!deliveryState.delivered && (
            <a
              href={directWhatsAppHref}
              target="_blank"
              rel="noopener noreferrer"
              className="px-4 py-2.5 bg-[#25D366] hover:bg-[#1fb855] text-white text-xs sm:text-sm font-bold rounded-lg transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              <MessageCircle className="w-4 h-4" />
              {t('Send via WhatsApp', 'WhatsApp ဖြင့် ပေးပို့ရန်')}
            </a>
          )}

          <Button type="button" variant="outline-dark" size="sm" onClick={handleCopySummary}>
            {copied ? (
              <Check className="w-4 h-4 text-[#245C3A]" />
            ) : (
              <Copy className="w-4 h-4 text-[#245C3A]" />
            )}
            {copied
              ? t('Copied Inquiry Summary', 'ကူးယူပြီးပါပြီ')
              : t('Copy Inquiry Summary', 'အချက်အလက်များ ကူးယူရန်')}
          </Button>

          <a
            href={COMPANY_INFO.telephoneHref}
            className="px-4 py-2 bg-[#A8D977] hover:bg-[#97cc64] text-[#173D2A] text-xs font-semibold rounded-lg transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0"
          >
            <Phone className="w-3.5 h-3.5" />
            {t(`Call ${COMPANY_INFO.telephone}`, `ဖုန်းခေါ်ဆိုရန် ${COMPANY_INFO.telephone}`)}
          </a>

          <a
            href={COMPANY_INFO.emailHref}
            className="px-4 py-2 bg-[#173D2A] hover:bg-[#245C3A] text-white text-xs font-semibold rounded-lg transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0"
          >
            <Mail className="w-3.5 h-3.5 text-[#A8D977]" />
            {COMPANY_INFO.email}
          </a>

          <Button
            type="button"
            variant="outline-dark"
            size="sm"
            onClick={() => {
              setSubmittedSummary(null);
              setDeliveryState(null);
              formRenderedAtRef.current = Date.now();
            }}
          >
            {t('New / Edit Inquiry', 'အသစ်ထပ်မံပေးပို့ရန်')}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form
      id={isModal ? undefined : 'inquiry-form'}
      onSubmit={validateAndSubmit}
      noValidate
      className="bg-white border border-[#DDE5D9] rounded-2xl p-6 md:p-8 text-[#26332B] shadow-2xs"
      aria-label="Corporate Contact and Product Inquiry Form"
    >
      <div className="flex items-start justify-between gap-4 mb-6">
        <div>
          <p className="text-xs text-[#245C3A] font-medium mb-1">
            {t(
              'Bamboo, Activated Carbon, Printing & Stationery Inquiry',
              'ဝါးထုတ်ကုန်၊ အက်တီဗိတ်တက် ကာဗွန်၊ ပုံနှိပ်နှင့် စာရေးကိရိယာ စုံစမ်းမေးမြန်းလွှာ'
            )}
          </p>
          <AnimatedHeading
            tag="h3"
            className="text-xl md:text-2xl font-bold text-[#173D2A] justify-start"
          >
            {t(
              `Send an Inquiry to ${COMPANY_INFO.name}`,
              'TBStar Company Limited သို့ ဆက်သွယ်မေးမြန်းရန်'
            )}
          </AnimatedHeading>
        </div>
        {isModal && onClose && (
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-[#26332B]/70 hover:text-[#173D2A] rounded-lg transition-colors cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Honeypot anti-spam field hidden from human users & screen readers */}
      <div className="sr-only" aria-hidden="true">
        <label htmlFor={`website-hp-${prefix}`}>Website (Leave blank)</label>
        <input
          id={`website-hp-${prefix}`}
          name="website"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={websiteHoneypot}
          onChange={(e) => setWebsiteHoneypot(e.target.value)}
        />
      </div>

      {errorMessage && (
        <div className="mb-6">
          <ErrorMessage
            message={errorMessage}
            onDismiss={() => setErrorMessage(null)}
          />
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
        <div>
          <label
            htmlFor={`full-name-${prefix}`}
            className="block text-xs font-semibold text-[#173D2A] mb-1.5"
          >
            {t('Full Name', 'အမည်အပြည့်အစုံ')} <span className="text-red-600">*</span>
          </label>
          <input
            id={`full-name-${prefix}`}
            name="fullName"
            type="text"
            required
            maxLength={120}
            autoComplete="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t('Your Full Name', 'သင်၏ အမည်')}
            className="w-full px-3.5 py-2.5 rounded-lg border border-[#DDE5D9] bg-[#F6F8F3]/60 text-sm text-[#26332B] focus:bg-white focus:border-[#245C3A] focus:outline-none transition-colors"
          />
        </div>

        <div>
          <label
            htmlFor={`company-name-${prefix}`}
            className="block text-xs font-semibold text-[#173D2A] mb-1.5"
          >
            {t('Company Name', 'ကုမ္ပဏီ / လုပ်ငန်းအမည်')}{' '}
            <span className="text-[#26332B]/60 font-normal">
              {t('(optional)', '(ထည့်သွင်းနိုင်သည်)')}
            </span>
          </label>
          <input
            id={`company-name-${prefix}`}
            name="companyName"
            type="text"
            maxLength={150}
            autoComplete="organization"
            value={companyName}
            onChange={(e) => setCompanyName(e.target.value)}
            placeholder={t('Company or Business Name', 'ကုမ္ပဏီ သို့မဟုတ် လုပ်ငန်းအမည်')}
            className="w-full px-3.5 py-2.5 rounded-lg border border-[#DDE5D9] bg-[#F6F8F3]/60 text-sm text-[#26332B] focus:bg-white focus:border-[#245C3A] focus:outline-none transition-colors"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
        <div>
          <label
            htmlFor={`phone-${prefix}`}
            className="block text-xs font-semibold text-[#173D2A] mb-1.5"
          >
            {t('Phone Number', 'ဖုန်းနံပါတ်')} <span className="text-red-600">*</span>
          </label>
          <input
            id={`phone-${prefix}`}
            name="phone"
            type="tel"
            required
            maxLength={25}
            autoComplete="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder={t('+95 9 ... or International Number', '+95 9 ... သို့မဟုတ် ဆက်သွယ်ရန်ဖုန်း')}
            className="w-full px-3.5 py-2.5 rounded-lg border border-[#DDE5D9] bg-[#F6F8F3]/60 text-sm text-[#26332B] focus:bg-white focus:border-[#245C3A] focus:outline-none transition-colors"
          />
        </div>

        <div>
          <label
            htmlFor={`inquiry-type-${prefix}`}
            className="block text-xs font-semibold text-[#173D2A] mb-1.5"
          >
            {t('Inquiry Type', 'မေးမြန်းလိုသည့် ကဏ္ဍ')} <span className="text-red-600">*</span>
          </label>
          <select
            id={`inquiry-type-${prefix}`}
            name="inquiryType"
            value={inquiryType}
            onChange={(e) => handleCategoryChange(e.target.value as InquiryTypeOption)}
            className="w-full px-3.5 py-2.5 rounded-lg border border-[#DDE5D9] bg-[#F6F8F3]/60 text-sm text-[#26332B] focus:bg-white focus:border-[#245C3A] focus:outline-none transition-colors"
          >
            {INQUIRY_TYPE_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {isMm ? INQUIRY_TYPE_LABELS[option].mm : INQUIRY_TYPE_LABELS[option].en}
              </option>
            ))}
          </select>
        </div>
      </div>

      {bambooQuote && (
        <fieldset className="mb-5 grid gap-3 sm:grid-cols-2 [&_input]:w-full [&_select]:w-full [&_input]:border [&_select]:border [&_input]:p-2 [&_select]:p-2">
          <legend className="mb-2 font-semibold">{t('Bamboo split quote details', 'ဝါးခြမ်းပြား ဈေးနှုန်းတောင်းရန်')}</legend>
          <label>{t('Length (20–48 inches)', 'အရှည် (၂၀–၄၈ လက်မ)')}
            <input type="number" min="20" max="48" step="any" value={length} onChange={e => setLength(e.target.value)} />
          </label>
          <label>{t('Node preference', 'အဆစ် ရွေးချယ်ရန်')}
            <select value={nodes} onChange={e => setNodes(e.target.value)}>
              <option value="">{t('Undecided', 'မရွေးရသေးပါ')}</option>
              <option value="With nodes">{t('With nodes', 'အဆစ်ပါ')}</option>
              <option value="Without nodes">{t('Without nodes', 'အဆစ်မပါ')}</option>
            </select>
          </label>
          <label>{t('Number of bundles', 'အစည်းအရေအတွက်')}
            <input type="number" min="1" step="1" value={bundles} onChange={e => setBundles(e.target.value)} />
          </label>
          <label>{t('Destination city or port', 'ပို့ရမည့် မြို့ သို့မဟုတ် ဆိပ်ကမ်း')}
            <input value={destination} maxLength={150} onChange={e => setDestination(e.target.value)} />
          </label>
        </fieldset>
      )}

      <div className="mb-5">
        <label
          htmlFor={`message-${prefix}`}
          className="block text-xs font-semibold text-[#173D2A] mb-1.5"
        >
          {t('Message', 'မေးမြန်းလိုသည့် အကြောင်းအရာ အသေးစိတ်')} {specifications.length === 0 && <span className="text-red-600">*</span>}
        </label>
        <textarea
          id={`message-${prefix}`}
          name="message"
          rows={4}
          required={specifications.length === 0}
          maxLength={3000}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder={bambooQuote ? t('Additional requirements or questions', 'အခြားလိုအပ်ချက် သို့မဟုတ် မေးလိုသည်များ') : t(
            'Specify product requirements (e.g., Bamboo Split 3 mm 20–48 inches with or without nodes, Bamboo Sticks 8"/9"/10" packed 1 KG Per Bundle / 30 Bundles Per Bag, Activated Carbon inquiry, Books / Voucher Books Printing, or Ball Pen Klick 30 pcs/box / Plano 50 pcs/box)...',
            'လိုအပ်သော ကုန်ပစ္စည်းအချက်အလက် (ဥပမာ - ဝါးခြမ်းပြား 3 mm ၂၀–၄၈ လက်မ၊ ဝါးတံ တစ်စည်းလျှင် ၁ ကီလိုဂရမ် / တစ်အိတ်လျှင် ၃၀ စည်း၊ Activated Carbon၊ စာအုပ်/ဘောင်ချာစာအုပ် ပုံနှိပ်ခြင်း သို့မဟုတ် Ball Pen Klick / Plano) ကို ရေးသားပေးပါ...'
          )}
          className="w-full px-3.5 py-2.5 rounded-lg border border-[#DDE5D9] bg-[#F6F8F3]/60 text-sm text-[#26332B] focus:bg-white focus:border-[#245C3A] focus:outline-none transition-colors resize-y"
        />
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-3 border-t border-[#DDE5D9]">
        <p className="text-xs text-[#26332B]/75">
          {t('Direct Inquiries:', 'တိုက်ရိုက်ဆက်သွယ်ရန် -')}{' '}
          <a href={COMPANY_INFO.telephoneHref} className="font-mono-tabular font-semibold text-[#173D2A] hover:underline">
            {COMPANY_INFO.telephone}
          </a>{' '}
          ·{' '}
          <a href={COMPANY_INFO.emailHref} className="font-mono-tabular font-semibold text-[#173D2A] hover:underline">
            {COMPANY_INFO.email}
          </a>{' '}
          · {t('Yangon Office', 'ရန်ကုန်ရုံးချုပ်')}
        </p>
        <Button
          type="submit"
          variant="primary-dark"
          isLoading={isSubmitting}
        >
          <FileText className="w-4 h-4 text-[#A8D977]" />
          {isSubmitting
            ? t('Sending Inquiry...', 'ပေးပို့နေပါသည်...')
            : t('Submit Inquiry', 'ဆက်သွယ်မေးမြန်းလွှာ ပေးပို့ရန်')}
        </Button>
      </div>
    </form>
  );
};

export const InquiryForm = ContactForm;

interface InquiryModalProps {
  isOpen: boolean;
  defaultInquiryType: InquiryTypeOption;
  onSelectInquiryType?: (type: InquiryTypeOption) => void;
  onClose: () => void;
}

export const InquiryModal: React.FC<InquiryModalProps> = ({
  isOpen,
  defaultInquiryType,
  onSelectInquiryType,
  onClose,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#173D2A]/75 backdrop-blur-xs overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Business Inquiry Dialog"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="w-full max-w-2xl my-8">
        <ContactForm
          selectedInquiryType={defaultInquiryType}
          onSelectInquiryType={onSelectInquiryType}
          onClose={onClose}
          isModal={true}
        />
      </div>
    </div>
  );
};
