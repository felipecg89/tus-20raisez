import { useState } from "react";
import { Link } from "react-router-dom";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { useLanguage } from "@/contexts/LanguageContext";
import { translations } from "@/translations";
import {
  getWhatsAppUrl,
  getCallUrl,
  CALL_US_DISPLAY,
  buildWhatsAppContextMessage,
} from "@/config/contact";
import {
  CheckCircle,
  FileText,
  Home,
  TrendingUp,
  Clock,
  Users,
  Shield,
  ChevronDown,
} from "lucide-react";

export default function Imss() {
  const { language } = useLanguage();
  const t = translations[language];
  const [expandedFaq, setExpandedFaq] = useState<string | null>(null);

  const content = {
    es: {
      title: "IMSS e Infonavit Sin Fronteras",
      subtitle:
        "Orientación privada en seguridad social y crédito hipotecario para paisanos desde Estados Unidos",
      section1: {
        title: "¿Qué opciones existen para paisanos en el extranjero?",
        description:
          "Existen esquemas oficiales ante el IMSS para mexicanos que viven en Estados Unidos y desean reactivar semanas cotizadas, mejorar su futura pensión o asegurar cobertura médica para su familia en México.",
      },
      modalidad40: {
        title: "Modalidad 40 - Continuación Voluntaria (Art. 218 LSS)",
        description:
          "Dirigida a personas que cotizaron previamente con un patrón en México (Ley 73 o Ley 97) y desean seguir sumando semanas e incrementar su promedio salarial pensionario hasta un tope de 25 UMAs.",
        benefits: [
          "Incrementa semanas cotizadas y salario base promedio (hasta 25 UMAs)",
          "Mejora sustancial de pensión por cesantía en edad avanzada y vejez",
          "Protección en los ramos de invalidez y vida",
          "Derecho a servicios médicos clínicos del IMSS al obtener tu resolución de pensión (durante la cotización activa en Mod. 40 no incluye atención médica; si se requiere antes, puede contratarse aparte la Modalidad 33)",
          "Planeación y reactivación de derechos pensionarios desde EE. UU.",
        ],
        requirements: [
          "Haber causado baja del régimen obligatorio con al menos 52 semanas cotizadas en los últimos 5 años",
          "No haber excedido 5 años desde la última baja (o reactivar derechos previamente)",
          "CURP, Número de Seguridad Social (NSS) e identificación oficial vigente",
          "Cubrir las cuotas mensuales conforme al salario base elegido",
        ],
        cost: "Variable según el salario registrado (de 1 a 25 UMAs conforme a la tasa progresiva vigente LSS)",
      },
      modalidad44: {
        title: "Esquema Trabajadores Independientes (IMSS desde el Extranjero)",
        description:
          "Diseñado para trabajadores por cuenta propia y mexicanos en el exterior que buscan cobertura médica activa para ellos y sus beneficiarios directos en México además de cotizar para el retiro.",
        benefits: [
          "Servicios médicos, hospitalarios y farmacéuticos activos en clínicas IMSS en México",
          "Registro de beneficiarios legales (cónyuge, hijos y padres conforme a la LSS)",
          "Cotización simultánea para retiro, cesantía en edad avanzada y vejez",
          "Seguro de invalidez y vida",
          "Acceso a prestaciones sociales y ahorro en subcuenta de vivienda opcional",
        ],
        requirements: [
          "CURP y Número de Seguridad Social (NSS)",
          "Identificación oficial mexicana vigente",
          "Correo electrónico y domicilio de referencia en México",
          "Declaración de ocupación e ingreso mensual estimado",
        ],
        cost: "Calculado mensualmente sobre el ingreso declarado conforme al tabulador oficial vigente",
      },
      infonavit: {
        title: "Crédito y Pago Infonavit desde EE. UU.",
        description:
          "Asesoría para aprovechar tu saldo de Subcuenta de Vivienda, liquidar créditos vigentes mediante Infonavit Sin Fronteras o estructurar financiamiento hipotecario para comprar casa en México.",
        keyPoints: [
          "Revisión de puntos, saldo de Subcuenta de Vivienda y precalificación",
          "Plazos flexibles y tasas fijas en pesos mexicanos",
          "Adquisición de vivienda nueva o existente con escritura pública",
          "Formalización mediante poder notarial consular sin necesidad de viajar",
          "Posibilidad de unir créditos familiares (Unamos Créditos) cuando aplique",
        ],
        requirements: [
          "Nacionalidad mexicana e identificación vigente",
          "Contar con relación laboral elegible o saldo aplicable según esquema hipotecario",
          "Comprobación de ingresos estables en EE. UU. (para créditos transfronterizos bancarios/cofinanciados)",
          "Evaluación documental del inmueble en México",
        ],
        process: [
          "1. Diagnóstico de NSS, semanas y Subcuenta de Vivienda",
          "2. Definición de ruta (Modalidad 40, Independientes o Crédito Hipotecario)",
          "3. Integración documental remota desde EE. UU.",
          "4. Gestión y presentación por conducto legal autorizado",
          "5. Búsqueda de propiedad o seguimiento de resolución",
          "6. Escrituración notarial o alta formal",
        ],
      },
    },
    en: {
      title: "IMSS & Infonavit Cross-Border Advisory",
      subtitle:
        "Independent private guidance on Mexican social security pensions and housing credit from the United States",
      section1: {
        title: "What options exist for Mexicans living abroad?",
        description:
          "Official IMSS programs allow Mexican citizens living in the US to recover contributed weeks, maximize their retirement pension, or secure active healthcare coverage for family members in Mexico.",
      },
      modalidad40: {
        title: "Modalidad 40 - Voluntary Pension Continuation (Art. 218 LSS)",
        description:
          "Designed for workers previously registered with an employer in Mexico (1973 or 1997 Law) who want to keep adding weeks and boost their pension wage average up to the 25-UMA cap.",
        benefits: [
          "Increases contributed weeks and average base salary (up to 25 UMAs)",
          "Substantially boosts old-age and retirement pension payouts",
          "Includes disability and life insurance protection",
          "Unlocks full IMSS clinical medical services once your pension is granted (active Mod. 40 contributions do not include clinical healthcare; separate Modalidad 33 health coverage can be added if needed beforehand)",
          "Remote pension planning and rights reactivation from the US",
        ],
        requirements: [
          "Prior employer deregistration with at least 52 contributed weeks in the last 5 years",
          "Within 5 years of last deregistration (or prior rights reactivation)",
          "Valid CURP, Social Security Number (NSS), and official Mexican ID",
          "Monthly contribution payments based on your chosen salary tier",
        ],
        cost: "Varies according to registered salary tier (from 1 to 25 UMAs under current LSS progressive rates)",
      },
      modalidad44: {
        title: "Independent Workers Scheme (Active IMSS Coverage)",
        description:
          "Tailored for self-employed workers and Mexicans living abroad who want active IMSS clinic healthcare in Mexico for themselves and eligible family members while contributing toward retirement.",
        benefits: [
          "Active medical, hospital, and pharmacy care at IMSS clinics in Mexico",
          "Coverage for legal beneficiaries (spouse, children, and parents per LSS)",
          "Simultaneous retirement and old-age pension contributions",
          "Disability and life insurance",
          "Optional housing subaccount contributions",
        ],
        requirements: [
          "CURP and Social Security Number (NSS)",
          "Valid Mexican official ID",
          "Email and reference address in Mexico",
          "Declared occupation and estimated monthly income",
        ],
        cost: "Calculated monthly based on declared income under official IMSS schedules",
      },
      infonavit: {
        title: "Infonavit & Cross-Border Housing Credit",
        description:
          "Guidance on checking your Housing Subaccount balance, paying existing loans via Infonavit Sin Fronteras, or structuring cross-border mortgage financing to purchase a home in Mexico.",
        keyPoints: [
          "Verification of points, Housing Subaccount balance, and pre-qualification",
          "Fixed-rate financing in Mexican Pesos",
          "Purchase new or existing titled homes in Mexico",
          "Close remotely via Consular Power of Attorney without traveling",
          "Option to combine family credits when eligible",
        ],
        requirements: [
          "Mexican citizenship and valid official ID",
          "Active eligibility or verifiable US income for cross-border mortgage programs",
          "Title and appraisal verification of the property in Mexico",
        ],
        process: [
          "1. Audit of NSS, contributed weeks, and Housing Subaccount",
          "2. Personalized strategy (Modalidad 40, Independent IMSS, or Mortgage)",
          "3. Remote document preparation from the US",
          "4. Authorized legal filing and follow-up",
          "5. Property selection or pension resolution tracking",
          "6. Notarial closing or formal enrollment",
        ],
      },
    },
  };

  const lang = language === "es" ? content.es : content.en;

  const faqItems = [
    {
      id: "1",
      question:
        language === "es"
          ? "¿Cuánto tiempo tarda el trámite?"
          : "How long does the process take?",
      answer:
        language === "es"
          ? "El diagnóstico y alta ante IMSS suele tomar entre 10 y 15 días hábiles con expediente completo. Un proceso hipotecario o de escrituración toma de 30 a 60 días."
          : "IMSS enrollment typically takes 10–15 business days once documents are complete. Mortgage and deed closings take 30–60 days.",
    },
    {
      id: "2",
      question:
        language === "es"
          ? "¿Puedo iniciar el proceso desde Estados Unidos?"
          : "Can I start the process from the United States?",
      answer:
        language === "es"
          ? "Sí. Revisamos tus semanas cotizadas de forma digital y coordinamos cualquier gestión presencial en México mediante representación legal autorizada."
          : "Yes. We audit your contributed weeks digitally and coordinate any in-person filings in Mexico through authorized legal representation.",
    },
    {
      id: "3",
      question:
        language === "es"
          ? "¿Qué documentos necesito para revisar mi caso?"
          : "What documents do I need to review my case?",
      answer:
        language === "es"
          ? "CURP, Número de Seguridad Social (NSS), identificación oficial vigente (INE, pasaporte o matrícula consular) y correo electrónico."
          : "CURP, Social Security Number (NSS), valid official ID (INE, Mexican passport, or consular ID), and email address.",
    },
    {
      id: "4",
      question:
        language === "es"
          ? "¿Modalidad 40 incluye atención médica mientras estoy cotizando?"
          : "Does Modalidad 40 include medical care while contributing?",
      answer:
        language === "es"
          ? "No durante la etapa activa de pago: conforme al artículo 218 de la Ley del Seguro Social, Modalidad 40 incrementa semanas y salario para tu pensión, y el servicio médico del IMSS se activa al pensionarte. Si necesitas atención médica inmediata para tu familia en México, te orientamos sobre el esquema de Trabajadores Independientes o Modalidad 33."
          : "Not during active contributions: under Article 218 of the Social Security Law, Modalidad 40 builds weeks and salary average for retirement, and full IMSS clinical care activates upon pension award. For immediate family clinic access, we guide you through the Independent Workers scheme or Modalidad 33.",
    },
    {
      id: "5",
      question:
        language === "es"
          ? "¿Tus Raíces MX cobra por trámites gratuitos del gobierno?"
          : "Is Tus Raíces MX a government agency?",
      answer:
        language === "es"
          ? "Tus Raíces MX es una consultoría privada independiente sin afiliación gubernamental. Los trámites directos ante IMSS e Infonavit son gratuitos en sus portales oficiales; nuestros honorarios corresponden exclusivamente a planeación actuarial, auditoría legal y gestoría personalizada cuando decidas contratarla."
          : "Tus Raíces MX is an independent private advisory firm, not a government agency. Direct filings on official IMSS/Infonavit portals are free; our fees apply only if you hire us for personalized pension calculations, legal audit, or representation.",
    },
  ];

  const timeline = [
    {
      step: language === "es" ? "Consulta Inicial" : "Initial Consultation",
      description:
        language === "es"
          ? "Evaluamos tu caso y definimos la mejor modalidad para ti"
          : "We evaluate your case and define the best option for you",
      icon: Users,
    },
    {
      step: language === "es" ? "Documentación" : "Documentation",
      description:
        language === "es"
          ? "Recopilamos todos los documentos necesarios"
          : "We gather all necessary documents",
      icon: FileText,
    },
    {
      step: language === "es" ? "Solicitud Oficial" : "Official Application",
      description:
        language === "es"
          ? "Presentamos la solicitud ante IMSS o Infonavit"
          : "We submit the application to IMSS or Infonavit",
      icon: CheckCircle,
    },
    {
      step:
        language === "es" ? "Seguimiento y Aprobación" : "Follow-up & Approval",
      description:
        language === "es"
          ? "Monitoreamos el trámite hasta obtener la aprobación final"
          : "We monitor the process until final approval",
      icon: TrendingUp,
    },
  ];

  const whyChooseUs = [
    {
      title: language === "es" ? "Expertos Certificados" : "Certified Experts",
      description:
        language === "es"
          ? "Nuestro equipo tiene años de experiencia en IMSS e Infonavit"
          : "Our team has years of experience with IMSS and Infonavit",
      icon: Shield,
    },
    {
      title: language === "es" ? "Proceso 100% Remoto" : "100% Remote Process",
      description:
        language === "es"
          ? "Gestión completa desde Estados Unidos, sin necesidad de viajar"
          : "Complete management from the USA, no need to travel",
      icon: Clock,
    },
    {
      title:
        language === "es" ? "Transparencia en Costos" : "Transparent Costs",
      description:
        language === "es"
          ? "Sin sorpresas. Sabes exactamente qué pagas y cuándo"
          : "No surprises. Know exactly what you pay and when",
      icon: TrendingUp,
    },
    {
      title: language === "es" ? "Soporte en Español" : "Spanish Support",
      description:
        language === "es"
          ? "Atención personalizada en tu idioma durante todo el proceso"
          : "Personalized support in your language throughout",
      icon: Users,
    },
  ];

  return (
    <div className="flex flex-col min-h-screen bg-white">
      <Header />

      {/* Hero Section */}
      <section className="bg-gradient-to-br from-primary/10 to-secondary/10 py-12 md:py-20 border-b border-[#DFE5EA]">
        <div className="container mx-auto px-4">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7">
              <h1 className="text-2xl sm:text-3xl md:text-5xl font-bold text-foreground mb-3 sm:mb-4">
                {lang.title}
              </h1>
              <p className="text-sm sm:text-base md:text-lg text-foreground/70">{lang.subtitle}</p>
            </div>
            <div className="lg:col-span-5">
              <div className="relative rounded-2xl overflow-hidden shadow-lg border-2 border-white max-h-72">
                <img
                  src="/images/vida-mexico-patio.jpg"
                  alt="Tranquilidad y Retiro Seguro en México"
                  className="w-full h-full object-cover object-center"
                />
                <div className="absolute bottom-3 left-3 bg-white/95 backdrop-blur-md px-3 py-1.5 rounded-xl shadow-sm text-xs font-bold text-[#1B4965]">
                  {language === "es" ? "☕ Retiro y Pensión Digna en México" : "☕ Secure Retirement in Mexico"}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Main Content */}
      <main className="flex-1 py-10 md:py-20">
        <div className="container mx-auto px-4 space-y-16 md:space-y-20">
          {/* Deslinde de Asesoría Privada */}
          <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 sm:p-5 text-xs sm:text-sm text-amber-950 leading-relaxed max-w-4xl mx-auto">
            <strong>
              {language === "es"
                ? "Aviso de Consultoría Privada Independiente:"
                : "Independent Private Advisory Notice:"}
            </strong>{" "}
            {language === "es"
              ? "Tus Raíces MX es una firma privada de orientación previsional, jurídica e inmobiliaria sin afiliación gubernamental con el IMSS o el Infonavit. Las inscripciones directas en portales oficiales son gratuitas."
              : "Tus Raíces MX is a private cross-border advisory firm not affiliated with IMSS or Infonavit. Direct registrations on official government portals are free."}
          </div>

          {/* IMSS Introduction */}
          <section>
            <div className="max-w-3xl mx-auto">
              <h2 className="text-2xl sm:text-3xl font-bold text-foreground mb-4 sm:mb-6">
                {lang.section1.title}
              </h2>
              <p className="text-base sm:text-lg text-foreground/70">
                {lang.section1.description}
              </p>
            </div>
          </section>

          {/* Modalidad 40 & 44 Cards */}
          <section>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              {/* Modalidad 40 */}
              <div className="bg-gradient-to-br from-primary/5 to-secondary/5 rounded-2xl border border-border p-5 sm:p-8">
                <div className="inline-block bg-primary/20 p-3 rounded-lg mb-4">
                  <FileText className="w-6 h-6 text-primary" />
                </div>
                <h3 className="text-xl sm:text-2xl font-bold text-foreground mb-3">
                  {lang.modalidad40.title}
                </h3>
                <p className="text-foreground/70 mb-6">
                  {lang.modalidad40.description}
                </p>

                <div className="mb-6">
                  <h4 className="font-semibold text-foreground mb-3">
                    {language === "es" ? "Beneficios:" : "Benefits:"}
                  </h4>
                  <ul className="space-y-2">
                    {lang.modalidad40.benefits.map((benefit, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <CheckCircle className="w-5 h-5 text-primary flex-shrink-0 mt-0.5" />
                        <span className="text-foreground/70">{benefit}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mb-6">
                  <h4 className="font-semibold text-foreground mb-3">
                    {language === "es" ? "Requisitos:" : "Requirements:"}
                  </h4>
                  <ul className="space-y-2">
                    {lang.modalidad40.requirements.map((req, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <div className="w-5 h-5 rounded-full bg-primary/20 flex items-center justify-center flex-shrink-0 mt-0.5">
                          <div className="w-2 h-2 rounded-full bg-primary"></div>
                        </div>
                        <span className="text-foreground/70">{req}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="p-4 bg-white rounded-lg border border-border">
                  <p className="text-sm text-foreground/60 mb-1">
                    {language === "es" ? "Costo Aproximado:" : "Approx. Cost:"}
                  </p>
                  <p className="text-xl font-bold text-primary">
                    {lang.modalidad40.cost}
                  </p>
                </div>
              </div>

              {/* Modalidad 44 */}
              <div className="bg-gradient-to-br from-primary/5 to-secondary/5 rounded-2xl border border-border p-5 sm:p-8">
                <div className="inline-block bg-primary/20 p-3 rounded-lg mb-4">
                  <Home className="w-6 h-6 text-primary" />
                </div>
                <h3 className="text-xl sm:text-2xl font-bold text-foreground mb-3">
                  {lang.modalidad44.title}
                </h3>
                <p className="text-foreground/70 mb-6">
                  {lang.modalidad44.description}
                </p>

                <div className="mb-6">
                  <h4 className="font-semibold text-foreground mb-3">
                    {language === "es" ? "Beneficios:" : "Benefits:"}
                  </h4>
                  <ul className="space-y-2">
                    {lang.modalidad44.benefits.map((benefit, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <CheckCircle className="w-5 h-5 text-secondary flex-shrink-0 mt-0.5" />
                        <span className="text-foreground/70">{benefit}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mb-6">
                  <h4 className="font-semibold text-foreground mb-3">
                    {language === "es" ? "Requisitos:" : "Requirements:"}
                  </h4>
                  <ul className="space-y-2">
                    {lang.modalidad44.requirements.map((req, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <div className="w-5 h-5 rounded-full bg-secondary/20 flex items-center justify-center flex-shrink-0 mt-0.5">
                          <div className="w-2 h-2 rounded-full bg-secondary"></div>
                        </div>
                        <span className="text-foreground/70">{req}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="p-4 bg-white rounded-lg border border-border">
                  <p className="text-sm text-foreground/60 mb-1">
                    {language === "es" ? "Costo Aproximado:" : "Approx. Cost:"}
                  </p>
                  <p className="text-xl font-bold text-secondary">
                    {lang.modalidad44.cost}
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* Infonavit Sin Fronteras */}
          <section className="max-w-4xl mx-auto">
            <h2 className="text-3xl font-bold text-foreground mb-6">
              {lang.infonavit.title}
            </h2>
            <p className="text-lg text-foreground/70 mb-8">
              {lang.infonavit.description}
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div>
                <h4 className="font-semibold text-foreground mb-4">
                  {language === "es" ? "Puntos Clave:" : "Key Points:"}
                </h4>
                <ul className="space-y-3">
                  {lang.infonavit.keyPoints.map((point, idx) => (
                    <li key={idx} className="flex items-start gap-3">
                      <CheckCircle className="w-5 h-5 text-primary flex-shrink-0 mt-0.5" />
                      <span className="text-foreground/70">{point}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <h4 className="font-semibold text-foreground mb-4">
                  {language === "es" ? "Proceso:" : "Process:"}
                </h4>
                <ul className="space-y-2">
                  {lang.infonavit.process.map((step, idx) => (
                    <li
                      key={idx}
                      className="p-3 bg-primary/10 rounded-lg text-foreground/80"
                    >
                      {step}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </section>

          {/* Timeline */}
          <section>
            <h2 className="text-3xl font-bold text-foreground text-center mb-12">
              {language === "es" ? "Nuestro Proceso" : "Our Process"}
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
              {timeline.map((item, idx) => {
                const Icon = item.icon;
                const isLast = idx === timeline.length - 1;
                return (
                  <div key={idx} className="relative">
                    {!isLast && (
                      <div className="hidden md:block absolute top-12 -right-4 w-8 h-1 bg-gradient-to-r from-primary to-secondary"></div>
                    )}
                    <div className="bg-white rounded-2xl border border-border p-6 h-full hover:shadow-lg transition-shadow">
                      <div className="flex items-center justify-between mb-4">
                        <div className="flex items-center justify-center h-12 w-12 rounded-full bg-primary/20">
                          <Icon className="w-6 h-6 text-primary" />
                        </div>
                        <div className="text-3xl font-bold text-primary/20">
                          {idx + 1}
                        </div>
                      </div>
                      <h4 className="font-bold text-foreground mb-2">
                        {item.step}
                      </h4>
                      <p className="text-sm text-foreground/70">
                        {item.description}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Why Choose Us */}
          <section className="bg-gradient-to-br from-primary/5 to-secondary/5 rounded-3xl p-5 sm:p-8 md:p-12">
            <h2 className="text-2xl sm:text-3xl font-bold text-foreground text-center mb-8 sm:mb-12">
              {language === "es"
                ? "¿Por qué elegir Tus Raíces MX?"
                : "Why Choose Tus Raíces MX?"}
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8">
              {whyChooseUs.map((item, idx) => {
                const Icon = item.icon;
                return (
                  <div key={idx} className="flex gap-4">
                    <div className="flex-shrink-0">
                      <div className="flex items-center justify-center h-12 w-12 rounded-lg bg-primary/20">
                        <Icon className="w-6 h-6 text-primary" />
                      </div>
                    </div>
                    <div>
                      <h4 className="font-bold text-foreground mb-2">
                        {item.title}
                      </h4>
                      <p className="text-foreground/70 text-sm sm:text-base">{item.description}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* FAQ */}
          <section className="max-w-3xl mx-auto">
            <h2 className="text-2xl sm:text-3xl font-bold text-foreground text-center mb-8 sm:mb-12">
              {language === "es"
                ? "Preguntas Frecuentes"
                : "Frequently Asked Questions"}
            </h2>
            <div className="space-y-4">
              {faqItems.map((item) => (
                <div
                  key={item.id}
                  className="border border-border rounded-xl overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedFaq(expandedFaq === item.id ? null : item.id)
                    }
                    className="w-full px-4 sm:px-6 py-4 min-h-[48px] flex items-center justify-between gap-3 hover:bg-muted transition-colors"
                  >
                    <span className="font-semibold text-foreground text-left text-sm sm:text-base">
                      {item.question}
                    </span>
                    <ChevronDown
                      className={`w-5 h-5 text-primary shrink-0 transition-transform ${
                        expandedFaq === item.id ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                  {expandedFaq === item.id && (
                    <div className="px-4 sm:px-6 py-4 bg-muted border-t border-border">
                      <p className="text-foreground/70 text-sm sm:text-base leading-relaxed">{item.answer}</p>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>

          {/* CTA Section */}
          <section className="bg-gradient-turquoise-sky rounded-3xl p-5 sm:p-8 md:p-12 text-white text-center">
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold mb-4">
              {language === "es"
                ? "¿Listo para proteger tu futuro en México?"
                : "Ready to Protect Your Future in Mexico?"}
            </h2>
            <p className="text-white/90 text-base sm:text-lg mb-8 max-w-2xl mx-auto">
              {language === "es"
                ? "Nuestros especialistas están listos para guiarte en cada paso. Agendar una consulta inicial es completamente gratis."
                : "Our specialists are ready to guide you at every step. Schedule an initial consultation completely free."}
            </p>
            <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 justify-center">
              <a
                href={getWhatsAppUrl(
                  buildWhatsAppContextMessage({
                    service: language === "es" ? "Pensión IMSS Modalidad 40 y Crédito Infonavit" : "IMSS Pension & Infonavit Credit",
                  })
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="bg-[#25D366] hover:bg-[#20ba59] text-white px-6 sm:px-8 py-3.5 min-h-[48px] rounded-xl font-bold shadow-md transition-colors flex items-center justify-center gap-2"
              >
                <span>WhatsApp Business</span>
              </a>
              <a
                href={getCallUrl("us")}
                className="bg-white text-[#1B4965] hover:bg-white/90 px-6 sm:px-8 py-3.5 min-h-[48px] rounded-xl font-bold transition-colors flex items-center justify-center gap-2 shadow-md"
              >
                <span>
                  {language === "es"
                    ? `Llamar Gratis ${CALL_US_DISPLAY}`
                    : `Call Toll-Free ${CALL_US_DISPLAY}`}
                </span>
              </a>
              <Link
                to="/#contacto"
                className="bg-white/20 text-white border-2 border-white px-6 sm:px-8 py-3.5 min-h-[48px] rounded-xl font-bold hover:bg-white/30 transition-colors flex items-center justify-center gap-2"
              >
                {language === "es" ? "Agendar Cita" : "Schedule Call"}
              </Link>
            </div>
          </section>
        </div>
      </main>

      <Footer />
    </div>
  );
}
