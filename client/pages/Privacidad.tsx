import { useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { useLanguage } from "@/contexts/LanguageContext";
import { CONTACT_EMAIL, CALL_US_DISPLAY, CALL_MX_DISPLAY } from "@/config/contact";
import { ShieldCheck, Scale, FileText } from "lucide-react";

export default function Privacidad() {
  const { language } = useLanguage();
  const location = useLocation();
  const isTermsTab = location.pathname === "/terminos";

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);

  const privacySection = (
    <section className="bg-white rounded-3xl border border-[#DFE5EA] p-4 sm:p-6 md:p-10 shadow-sm space-y-5 text-sm leading-relaxed text-[#334155]">
      <div className="flex items-center gap-2.5 text-[#1B4965]">
        <FileText className="w-5 h-5 shrink-0" />
        <h2 className="font-heading font-bold text-lg sm:text-xl text-[#101B24]">
          {language === "es"
            ? "Aviso de Privacidad Integral y Protección de Datos Personales (LFPDPPP)"
            : "Comprehensive Privacy Notice & Personal Data Protection (LFPDPPP)"}
        </h2>
      </div>

      <p>
        {language === "es"
          ? "En cumplimiento con los artículos 15, 16, 28 y 29 de la Ley Federal de Protección de Datos Personales en Posesión de los Particulares (LFPDPPP) y su Reglamento vigente en los Estados Unidos Mexicanos, Tus Raíces MX (con centro de coordinación jurídica y patrimonial en Zacatecas, Zacatecas, Estados Unidos Mexicanos, y domicilio convencional electrónico para notificaciones de privacidad en el correo oficial indicado en este aviso) informa que es responsable del uso, resguardo y protección de los datos personales recabados a través de tusraices.click y sus canales oficiales de atención."
          : "In accordance with Articles 15, 16, 28, and 29 of Mexico's Federal Law on Protection of Personal Data Held by Private Parties (LFPDPPP), Tus Raíces MX (operating out of Zacatecas, Mexico, with official privacy contact via the email listed below) is responsible for collecting, safeguarding, and processing personal data submitted through tusraices.click and its official channels."}
      </p>

      <div className="space-y-2">
        <h3 className="font-bold text-[#101B24]">
          {language === "es" ? "Datos personales recabados:" : "Personal data collected:"}
        </h3>
        <ul className="list-disc pl-5 space-y-1">
          <li>
            {language === "es"
              ? "Datos de identificación y contacto: nombre completo, teléfono o WhatsApp, correo electrónico y ciudad/estado de residencia."
              : "Identification and contact details: full name, phone/WhatsApp number, email address, and city/state of residence."}
          </li>
          <li>
            {language === "es"
              ? "Información sobre interés inmobiliario, orientación jurídica notarial o consulta informativa de pensión IMSS / Infonavit proporcionada voluntariamente en su mensaje."
              : "Real estate preferences, notarial legal inquiries, or IMSS/Infonavit consultation details voluntarily provided in your message."}
          </li>
          <li>
            {language === "es"
              ? "No recabamos datos financieros, números de tarjetas bancarias ni datos personales sensibles a través de este portal web."
              : "We do not collect payment card numbers or sensitive personal data through this website."}
          </li>
        </ul>
      </div>

      <div className="space-y-2">
        <h3 className="font-bold text-[#101B24]">
          {language === "es" ? "Finalidades primarias y secundarias:" : "Primary and secondary purposes:"}
        </h3>
        <p>
          {language === "es"
            ? "Finalidades primarias (necesarias para el servicio): (a) atender su solicitud de asesoría patrimonial, inmobiliaria, notarial o previsional; (b) agendar llamadas o videollamadas con asesores autorizados; y (c) dar seguimiento a trámites expresamente solicitados por usted. Finalidades secundarias: envío informativo sobre nuevas propiedades verificadas cuando usted lo solicite (puede oponerse en cualquier momento). No vendemos ni cedemos sus datos personales a terceros ajenos al servicio."
            : "Primary purposes: responding to your real estate, legal, or pension inquiry, scheduling consultations with authorized advisors, and following up on services you explicitly request. We never sell your personal data to third parties."}
        </p>
      </div>

      <div className="space-y-2">
        <h3 className="font-bold text-[#101B24]">
          {language === "es"
            ? "Uso de Cookies y Tecnologías de Atención:"
            : "Cookies & Support Technologies:"}
        </h3>
        <p>
          {language === "es"
            ? "Este sitio utiliza almacenamiento técnico de sesión indispensable para su funcionamiento e integra herramientas de gestión de atención al cliente (HubSpot CRM) para dar seguimiento oportuno a formularios enviados. Usted puede deshabilitar cookies de terceros desde la configuración de privacidad de su navegador sin afectar la consulta de nuestro catálogo."
            : "This website uses essential technical session storage and customer support tools (HubSpot CRM) to follow up on submitted inquiries. You may disable third-party cookies in your browser settings at any time."}
        </p>
      </div>

      <div className="space-y-2 bg-[#F7F8FA] p-4 rounded-2xl border border-[#DFE5EA]">
        <h3 className="font-bold text-[#101B24]">
          {language === "es"
            ? "Ejercicio de Derechos ARCO y Revocación (Art. 29 LFPDPPP):"
            : "ARCO Rights & Consent Revocation (Art. 29 LFPDPPP):"}
        </h3>
        <p>
          {language === "es"
            ? "Usted puede acceder, rectificar, cancelar u oponerse al tratamiento de sus datos personales, así como revocar su consentimiento, enviando una solicitud con su nombre completo, medio para recibir respuesta, copia de identificación oficial y descripción clara de los datos respecto de los que busca ejercer sus derechos al correo oficial:"
            : "You may exercise your ARCO privacy rights or revoke consent at any time by sending your full name, proof of identity, and a clear description of your request to:"}{" "}
          <a
            href={`mailto:${CONTACT_EMAIL}`}
            className="font-bold text-[#1B4965] underline break-all"
          >
            {CONTACT_EMAIL}
          </a>{" "}
          {language === "es"
            ? `o llamando sin costo desde EE. UU. al ${CALL_US_DISPLAY} y en México al ${CALL_MX_DISPLAY}. Su solicitud será resuelta en un plazo máximo de 20 días hábiles conforme al artículo 32 de la LFPDPPP.`
            : `or calling toll-free from the US at ${CALL_US_DISPLAY} and Mexico at ${CALL_MX_DISPLAY}. Requests are answered within 20 business days under LFPDPPP.`}
        </p>
      </div>
    </section>
  );

  const termsSection = (
    <section className="bg-white rounded-3xl border border-[#DFE5EA] p-4 sm:p-6 md:p-10 shadow-sm space-y-5 text-sm leading-relaxed text-[#334155]">
      <div className="flex items-center gap-2.5 text-[#1B4965]">
        <Scale className="w-5 h-5 shrink-0" />
        <h2 className="font-heading font-bold text-lg sm:text-xl text-[#101B24]">
          {language === "es"
            ? "Información Comercial Inmobiliaria (NOM-247-SE-2021) y Términos de Uso"
            : "Real Estate Disclosures (NOM-247-SE-2021) & Terms of Use"}
        </h2>
      </div>

      <ul className="list-disc pl-5 space-y-2.5">
        <li>
          <strong>
            {language === "es" ? "Precios y Moneda:" : "Pricing & Currency:"}
          </strong>{" "}
          {language === "es"
            ? "Los precios mostrados en dólares estadounidenses (USD) tienen carácter orientativo para residentes en el extranjero. En operaciones de compraventa celebradas en la República Mexicana, el precio total y su liquidación se determinan en Moneda Nacional (MXN) al tipo de cambio vigente en la fecha de pago conforme al Banco de México o lo pactado en el instrumento notarial respectivo."
            : "Prices displayed in US Dollars (USD) are for reference. Real estate closings in Mexico are formalized in Mexican Pesos (MXN) according to the applicable exchange rate agreed upon in the notarial deed."}
        </li>
        <li>
          <strong>
            {language === "es"
              ? "Gastos de Escrituración e Impuestos:"
              : "Closing Costs & Taxes:"}
          </strong>{" "}
          {language === "es"
            ? "Conforme a la NOM-247-SE-2021, los precios publicados de los inmuebles NO incluyen gastos notariales, impuestos sobre adquisición de inmuebles (ISAI), derechos de Registro Público de la Propiedad, avalúos ni costos derivados de créditos hipotecarios, los cuales se cotizan de manera desglosada por escrito antes de cualquier firma."
            : "Published property prices exclude notary fees, property acquisition taxes (ISAI), public registry fees, appraisals, and mortgage origination costs, which are itemized in writing prior to closing."}
        </li>
        <li>
          <strong>
            {language === "es"
              ? "Sin Cobros ni Apartados Automáticos en Línea (NOM-247):"
              : "No Online Deposits & Consumer Rights (NOM-247):"}
          </strong>{" "}
          {language === "es"
            ? "Este portal web es estrictamente informativo y NO solicita anticipos, apartados ni transferencias electrónicas automáticas. Cualquier operación formal requiere revisión registral previa y contrato por escrito conforme a la legislación aplicable. En caso de pactarse un apartado formal por escrito, el consumidor cuenta con los plazos y derechos de devolución íntegra previstos en la NOM-247-SE-2021 y la Ley Federal de Protección al Consumidor ante PROFECO."
            : "This website is informational and never collects online reservation fees or wire transfers automatically. Any formal transaction requires prior title verification and written agreements protected under NOM-247-SE-2021 and PROFECO consumer regulations."}
        </li>
        <li>
          <strong>
            {language === "es"
              ? "Disponibilidad e Imágenes:"
              : "Availability & Imagery:"}
          </strong>{" "}
          {language === "es"
            ? "La disponibilidad, superficies, colindancias y equipamiento de cada inmueble están sujetos a verificación documental, catastral y registral previa a cualquier promesa de compraventa o arrendamiento."
            : "Property availability, dimensions, and features are subject to prior cadastral, title, and registry verification."}
        </li>
        <li>
          <strong>
            {language === "es"
              ? "Alcance Informativo IMSS / Infonavit / Notarial:"
              : "IMSS / Infonavit / Legal Advisory Scope:"}
          </strong>{" "}
          {language === "es"
            ? "Tus Raíces MX es una firma privada de asesoría patrimonial e inmobiliaria independiente; no forma parte ni representa a dependencias gubernamentales (IMSS, Infonavit, SRE). En materia de Continuación Voluntaria en el Régimen Obligatorio (Modalidad 40, Art. 218 LSS), se informa que dicha modalidad cotiza para los seguros de Cesantía en Edad Avanzada, Vejez, Invalidez y Vida, sin incluir servicio médico clínico durante la etapa activa de cotización (el cual se adquiere al pensionarse o mediante Modalidad 33). Todo acto notarial se otorga exclusivamente ante Notario Público titular o Cónsul de México en funciones."
            : "Tus Raíces MX is an independent private real estate and patrimonial advisory firm and is not affiliated with government agencies (IMSS, Infonavit, SRE). Modalidad 40 (Art. 218 LSS) builds weeks and salary average for retirement/invalidity pensions and does not include active clinical healthcare until pension award (or separate Modalidad 33 enrollment). All notarial acts are executed before an authorized Mexican Notary Public or Mexican Consulate."}
        </li>
      </ul>
    </section>
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F8FA] text-[#101B24]">
      <Header />
      <main className="flex-1 container mx-auto px-4 py-10 md:py-16 max-w-4xl space-y-8">
        <div className="bg-[#1B4965] text-white rounded-3xl p-5 sm:p-8 md:p-10 shadow-lg space-y-4">
          <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-300 bg-white/10 px-3 py-1 rounded-full">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>
              {language === "es"
                ? "Cumplimiento Normativo México y EE. UU."
                : "Legal & Privacy Compliance"}
            </span>
          </div>
          <h1 className="font-heading font-extrabold text-2xl sm:text-3xl md:text-4xl leading-tight">
            {isTermsTab
              ? language === "es"
                ? "Términos de Uso y Aviso Normativo NOM-247-SE-2021"
                : "Terms of Use & NOM-247 Real Estate Disclosure"
              : language === "es"
                ? "Aviso de Privacidad Integral (LFPDPPP)"
                : "Comprehensive Privacy Policy (LFPDPPP)"}
          </h1>
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <Link
              to="/privacidad"
              className={`px-3.5 py-2 min-h-[44px] inline-flex items-center rounded-xl text-xs font-bold transition-colors ${
                !isTermsTab
                  ? "bg-white text-[#1B4965]"
                  : "bg-white/10 text-white hover:bg-white/20"
              }`}
            >
              {language === "es" ? "Aviso de Privacidad" : "Privacy Policy"}
            </Link>
            <Link
              to="/terminos"
              className={`px-3.5 py-2 min-h-[44px] inline-flex items-center rounded-xl text-xs font-bold transition-colors ${
                isTermsTab
                  ? "bg-white text-[#1B4965]"
                  : "bg-white/10 text-white hover:bg-white/20"
              }`}
            >
              {language === "es" ? "Términos y NOM-247" : "Terms & NOM-247"}
            </Link>
          </div>
          <p className="text-xs md:text-sm text-slate-200">
            {language === "es"
              ? "Vigencia y actualización: 2026 • Tus Raíces MX"
              : "Effective & updated: 2026 • Tus Raíces MX"}
          </p>
        </div>

        {isTermsTab ? (
          <>
            {termsSection}
            {privacySection}
          </>
        ) : (
          <>
            {privacySection}
            {termsSection}
          </>
        )}
      </main>
      <Footer />
    </div>
  );
}
