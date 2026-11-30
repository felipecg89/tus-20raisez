import { useState, useRef } from "react";
import { Link } from "react-router-dom";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { useLanguage } from "@/contexts/LanguageContext";
import { getWhatsAppUrl, getCallUrl, CALL_US_DISPLAY } from "@/config/contact";
import {
  CheckCircle,
  ArrowRight,
  Zap,
  AlertCircle,
} from "lucide-react";

const sanitizeEmailInput = (raw: string) =>
  raw.replace(/[\s\u00A0\u200B-\u200D\uFEFF]+/g, "").toLowerCase();

const sanitizePhoneInput = (raw: string) =>
  raw.replace(/[\u00A0\u200B-\u200D\uFEFF]+/g, " ");

export default function Landing() {
  const { language } = useLanguage();
  const formLoadedAt = useRef(Date.now());
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone: "",
    city: "",
    interest: "casas",
    _honeypot: "",
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const content = {
    es: {
      title: "Comienza tu Viaje hacia tu Sueño en México",
      subtitle:
        "Conectamos paisanos con sus metas: casas, seguridad social y asesoría legal",
      cta: "Completa el formulario abajo para comenzar",
      whatYouGet: "¿Qué obtendrás?",
      getItems: [
        "Consulta inicial GRATUITA con nuestro equipo de expertos",
        "Plan personalizado según tus necesidades",
        "Apoyo total en cada paso del proceso",
        "Respuesta garantizada en menos de 1 hora",
      ],
      formTitle: "Cuéntanos sobre ti",
      formSubtitle:
        "Para poder ayudarte mejor, necesitamos entender qué buscas",
      formName: "Nombre Completo",
      formEmail: "Email",
      formPhone: "WhatsApp",
      formInterest: "¿Qué te interesa?",
      interests: {
        casas: "Comprar Casa o Terreno",
        imss: "IMSS e Infonavit",
        legal: "Asesoría Legal",
        multiple: "Todos los servicios",
      },
      formSubmit: "Comenzar Ahora",
      formSubmitting: "Procesando...",
      successTitle: "¡Bienvenido!",
      successMessage:
        "Tu solicitud ha sido recibida. Un asesor se pondrá en contacto contigo en menos de 1 hora.",
      successCTA: "Volver al inicio",
      whyNow: "¿Por qué comenzar ahora?",
      reasons: [
        {
          icon: "⏰",
          title: "Sin Esperas",
          desc: "Proceso ágil y transparente",
        },
        {
          icon: "🔒",
          title: "100% Seguro",
          desc: "Protegemos tu información",
        },
        {
          icon: "👥",
          title: "Equipo Experto",
          desc: "18+ años de experiencia",
        },
        {
          icon: "💡",
          title: "Solución Completa",
          desc: "Todos tus trámites en un lugar",
        },
      ],
    },
    en: {
      title: "Begin Your Journey Towards Your Dream in Mexico",
      subtitle:
        "We connect Mexicans abroad with their goals: homes, social security and legal advice",
      cta: "Fill out the form below to get started",
      whatYouGet: "What You'll Get",
      getItems: [
        "FREE initial consultation with our expert team",
        "Personalized plan based on your needs",
        "Full support at every step of the process",
        "Response guaranteed within 1 hour",
      ],
      formTitle: "Tell us about yourself",
      formSubtitle:
        "To better help you, we need to understand what you're looking for",
      formName: "Full Name",
      formEmail: "Email",
      formPhone: "WhatsApp",
      formInterest: "What interests you?",
      interests: {
        casas: "Buy Home or Land",
        imss: "IMSS and Infonavit",
        legal: "Legal Advice",
        multiple: "All services",
      },
      formSubmit: "Get Started Now",
      formSubmitting: "Processing...",
      successTitle: "Welcome!",
      successMessage:
        "Your request has been received. An advisor will contact you within 1 hour.",
      successCTA: "Back to Home",
      whyNow: "Why start now?",
      reasons: [
        {
          icon: "⏰",
          title: "No Waiting",
          desc: "Quick and transparent process",
        },
        {
          icon: "🔒",
          title: "100% Secure",
          desc: "We protect your information",
        },
        {
          icon: "👥",
          title: "Expert Team",
          desc: "18+ years of experience",
        },
        {
          icon: "💡",
          title: "Complete Solution",
          desc: "All your procedures in one place",
        },
      ],
    },
  };

  const lang = language === "es" ? content.es : content.en;

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>,
  ) => {
    const { name, value } = e.target;
    const nextValue =
      name === "email"
        ? sanitizeEmailInput(value)
        : name === "phone"
          ? sanitizePhoneInput(value)
          : value;
    setFormData((prev) => ({ ...prev, [name]: nextValue }));
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSubmitError("");

    if (formData._honeypot || Date.now() - formLoadedAt.current < 800) {
      setSubmitted(true);
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: formData.name.trim(),
          email: sanitizeEmailInput(formData.email),
          whatsapp: sanitizePhoneInput(formData.phone).trim(),
          city: formData.city.trim() || "Consulta Web / Landing",
          message: `Interés: ${formData.interest}`,
          _honeypot: formData._honeypot,
        }),
      });

      const result = await response.json().catch(() => ({}));
      if (response.ok) {
        setSubmitted(true);
      } else {
        setSubmitError(
          result?.error ||
            (language === "es"
              ? "No pudimos enviar tu solicitud. Intenta de nuevo o escríbenos por WhatsApp."
              : "Could not submit your request. Please try again or reach out via WhatsApp.")
        );
      }
    } catch {
      setSubmitError(
        language === "es"
          ? "Error de conexión al enviar tu solicitud."
          : "Connection error while submitting your request."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col min-h-screen bg-white">
      <Header />

      <main className="flex-1 py-12 md:py-20">
        <div className="container mx-auto px-4">
          {!submitted ? (
            <>
              {/* Hero Section */}
              <section className="max-w-3xl mx-auto mb-10 sm:mb-16 text-center">
                <h1 className="text-2xl sm:text-4xl md:text-5xl lg:text-6xl font-bold text-foreground mb-4 sm:mb-6">
                  {lang.title}
                </h1>
                <p className="text-base sm:text-lg md:text-xl text-foreground/70 mb-6 sm:mb-8">
                  {lang.subtitle}
                </p>
                <p className="text-primary font-semibold text-sm sm:text-base">{lang.cta}</p>
              </section>

              {/* Two Column Layout */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 max-w-5xl mx-auto">
                {/* Left Column - What You Get */}
                <div className="order-2 lg:order-1">
                  <h2 className="text-3xl font-bold text-foreground mb-8">
                    {lang.whatYouGet}
                  </h2>
                  <div className="space-y-4">
                    {lang.getItems.map((item, idx) => (
                      <div key={idx} className="flex gap-4">
                        <div className="flex-shrink-0">
                          <CheckCircle className="w-6 h-6 text-primary" />
                        </div>
                        <p className="text-foreground/80 font-medium">{item}</p>
                      </div>
                    ))}
                  </div>

                  {/* Asesora Inmobiliaria Dedicada */}
                  <div className="mt-8 p-4 rounded-2xl bg-slate-50 border border-slate-200 flex items-center gap-4 shadow-sm">
                    <img
                      src="/images/agente-inmobiliaria.jpg"
                      alt="Asesora Inmobiliaria Tus Raíces"
                      className="w-16 h-16 rounded-xl object-cover border border-slate-200 flex-shrink-0 shadow-xs"
                    />
                    <div>
                      <p className="font-bold text-sm text-[#101B24]">
                        {language === "es" ? "Asesoría Personalizada en México" : "Dedicated Advisor in Mexico"}
                      </p>
                      <p className="text-xs text-[#465664]">
                        {language === "es"
                          ? "Una especialista en territorio mexicano acompaña cada visita, revisión de escrituras y entrega de llaves."
                          : "A specialist on the ground in Mexico coordinates every visit, deed review, and keys handover."}
                      </p>
                    </div>
                  </div>

                  {/* Why Now - Mobile friendly cards */}
                  <div className="mt-12">
                    <h3 className="text-2xl font-bold text-foreground mb-6">
                      {lang.whyNow}
                    </h3>
                    <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-4">
                      {lang.reasons.map((reason, idx) => (
                        <div
                          key={idx}
                          className="p-4 bg-gradient-to-br from-primary/10 to-secondary/10 rounded-xl border border-primary/20"
                        >
                          <div className="text-3xl mb-2">{reason.icon}</div>
                          <h4 className="font-bold text-foreground text-sm mb-1">
                            {reason.title}
                          </h4>
                          <p className="text-xs text-foreground/70">
                            {reason.desc}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Right Column - Form */}
                <div className="order-1 lg:order-2">
                  <div className="bg-gradient-to-br from-primary/5 to-secondary/5 rounded-3xl p-5 sm:p-8 border-2 border-primary/20 sticky top-24">
                    <h3 className="text-2xl font-bold text-foreground mb-2">
                      {lang.formTitle}
                    </h3>
                    <p className="text-foreground/70 mb-6 text-sm sm:text-base">
                      {lang.formSubtitle}
                    </p>

                    {submitError && (
                      <div className="p-3.5 mb-4 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs font-semibold flex items-center gap-2">
                        <AlertCircle className="w-4 h-4 shrink-0" />
                        <span>{submitError}</span>
                      </div>
                    )}

                    <form onSubmit={handleSubmit} className="space-y-4 relative">
                      <input
                        type="text"
                        name="_honeypot"
                        value={formData._honeypot}
                        onChange={handleChange}
                        tabIndex={-1}
                        autoComplete="off"
                        aria-hidden="true"
                        className="absolute -left-[9999px] opacity-0 pointer-events-none h-0 w-0 overflow-hidden"
                      />

                      {/* Name */}
                      <div>
                        <label className="block text-sm font-semibold text-foreground mb-1.5">
                          {lang.formName} *
                        </label>
                        <input
                          type="text"
                          name="name"
                          value={formData.name}
                          onChange={handleChange}
                          required
                          autoComplete="name"
                          className="w-full px-4 py-3 text-base md:text-sm min-h-[44px] rounded-xl border border-border bg-white text-foreground placeholder-foreground/50 focus:outline-none focus:ring-2 focus:ring-primary transition-all"
                          placeholder={lang.formName}
                        />
                      </div>

                      {/* Email */}
                      <div>
                        <label className="block text-sm font-semibold text-foreground mb-1.5">
                          {lang.formEmail} *
                        </label>
                        <input
                          type="email"
                          inputMode="email"
                          autoCapitalize="none"
                          autoCorrect="off"
                          spellCheck={false}
                          name="email"
                          value={formData.email}
                          onChange={handleChange}
                          required
                          autoComplete="email"
                          className="w-full px-4 py-3 text-base md:text-sm min-h-[44px] rounded-xl border border-border bg-white text-foreground placeholder-foreground/50 focus:outline-none focus:ring-2 focus:ring-primary transition-all"
                          placeholder="tu@email.com"
                        />
                      </div>

                      {/* Phone */}
                      <div>
                        <label className="block text-sm font-semibold text-foreground mb-1.5">
                          {lang.formPhone} *
                        </label>
                        <input
                          type="tel"
                          inputMode="tel"
                          name="phone"
                          value={formData.phone}
                          onChange={handleChange}
                          required
                          autoComplete="tel"
                          className="w-full px-4 py-3 text-base md:text-sm min-h-[44px] rounded-xl border border-border bg-white text-foreground placeholder-foreground/50 focus:outline-none focus:ring-2 focus:ring-primary transition-all"
                          placeholder="+1 (555) 000-0000"
                        />
                      </div>

                      {/* City */}
                      <div>
                        <label className="block text-sm font-semibold text-foreground mb-1.5">
                          {language === "es" ? "Ciudad donde vives *" : "City of residence *"}
                        </label>
                        <input
                          type="text"
                          name="city"
                          value={formData.city}
                          onChange={handleChange}
                          required
                          className="w-full px-4 py-3 text-base md:text-sm min-h-[44px] rounded-xl border border-border bg-white text-foreground placeholder-foreground/50 focus:outline-none focus:ring-2 focus:ring-primary transition-all"
                          placeholder={language === "es" ? "Ej. Los Ángeles, CA / Dallas, TX" : "e.g. Los Angeles, CA / Dallas, TX"}
                        />
                      </div>

                      {/* Interest */}
                      <div>
                        <label className="block text-sm font-semibold text-foreground mb-1.5">
                          {lang.formInterest}
                        </label>
                        <select
                          name="interest"
                          value={formData.interest}
                          onChange={handleChange}
                          className="w-full px-4 py-3 text-base md:text-sm min-h-[44px] rounded-xl border border-border bg-white text-foreground focus:outline-none focus:ring-2 focus:ring-primary transition-all"
                        >
                          <option value="casas">{lang.interests.casas}</option>
                          <option value="imss">{lang.interests.imss}</option>
                          <option value="legal">{lang.interests.legal}</option>
                          <option value="multiple">
                            {lang.interests.multiple}
                          </option>
                        </select>
                      </div>

                      {/* Consentimiento LFPDPPP */}
                      <label className="flex items-start gap-2.5 text-xs text-foreground/80 cursor-pointer pt-1">
                        <input
                          type="checkbox"
                          required
                          className="mt-0.5 h-5 w-5 shrink-0 rounded border-border text-primary focus:ring-primary"
                        />
                        <span>
                          {language === "es" ? (
                            <>
                              He leído y acepto el{" "}
                              <Link to="/privacidad" className="font-semibold text-primary underline">
                                Aviso de Privacidad
                              </Link>{" "}
                              y los{" "}
                              <Link to="/terminos" className="font-semibold text-primary underline">
                                Términos y Aviso NOM-247
                              </Link>
                              . *
                            </>
                          ) : (
                            <>
                              I have read and accept the{" "}
                              <Link to="/privacidad" className="font-semibold text-primary underline">
                                Privacy Policy
                              </Link>{" "}
                              and{" "}
                              <Link to="/terminos" className="font-semibold text-primary underline">
                                Terms & NOM-247 Notice
                              </Link>
                              . *
                            </>
                          )}
                        </span>
                      </label>

                      {/* Submit Button */}
                      <button
                        type="submit"
                        disabled={isSubmitting}
                        className="w-full bg-gradient-turquoise-sky text-white py-3.5 px-6 min-h-[48px] rounded-xl font-bold text-base sm:text-lg hover:shadow-lg transition-all flex items-center justify-center gap-2 mt-4 disabled:opacity-70"
                      >
                        <Zap className="w-5 h-5 shrink-0" />
                        <span>{isSubmitting ? lang.formSubmitting : lang.formSubmit}</span>
                        <ArrowRight className="w-5 h-5 shrink-0" />
                      </button>
                    </form>
                  </div>
                </div>
              </div>
            </>
          ) : (
            /* Success State */
            <div className="max-w-2xl mx-auto text-center py-12 sm:py-20">
              <div className="mb-6 sm:mb-8">
                <div className="w-20 h-20 mx-auto bg-primary/20 rounded-full flex items-center justify-center mb-6">
                  <CheckCircle className="w-10 h-10 text-primary" />
                </div>
              </div>

              <h2 className="text-3xl sm:text-4xl font-bold text-foreground mb-4">
                {lang.successTitle}
              </h2>
              <p className="text-base sm:text-lg text-foreground/70 mb-8">
                {lang.successMessage}
              </p>

              <div className="bg-gradient-to-r from-primary/10 to-secondary/10 rounded-2xl p-5 sm:p-8 border border-primary/20 mb-8">
                <p className="text-foreground font-semibold mb-4">
                  {language === "es"
                    ? "Mientras tanto, puedes:"
                    : "In the meantime, you can:"}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <a
                    href={getWhatsAppUrl(
                      language === "es"
                        ? "Hola Tus Raíces MX, acabo de registrar mis datos en su página web y me gustaría chatear con un asesor."
                        : "Hello Tus Raíces MX, I just submitted my information on your website and would like to chat with an advisor."
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 bg-[#25D366] hover:bg-[#20ba59] text-white px-4 py-3 min-h-[46px] rounded-xl font-bold shadow-sm transition-colors text-sm"
                  >
                    <span>Chat WhatsApp</span>
                  </a>
                  <a
                    href={getCallUrl("us")}
                    className="inline-flex items-center justify-center gap-1.5 bg-[#1B4965] hover:bg-[#13374E] text-white px-4 py-3 min-h-[46px] rounded-xl font-bold shadow-sm transition-colors text-sm"
                  >
                    <span>
                      {language === "es"
                        ? `Llamar Gratis ${CALL_US_DISPLAY}`
                        : `Call Toll-Free ${CALL_US_DISPLAY}`}
                    </span>
                  </a>
                  <Link
                    to="/casas"
                    className="inline-flex items-center justify-center border-2 border-primary text-primary px-4 py-3 min-h-[46px] rounded-xl font-semibold hover:bg-primary/5 transition-colors text-sm"
                  >
                    {language === "es" ? "Ver Propiedades" : "View Properties"}
                  </Link>
                </div>
              </div>

              <Link
                to="/"
                className="inline-flex items-center justify-center min-h-[44px] text-primary font-semibold hover:underline"
              >
                ← {lang.successCTA}
              </Link>
            </div>
          )}
        </div>
      </main>

      <Footer />
    </div>
  );
}
