import { Link } from "react-router-dom";
import {
  Facebook,
  MessageCircle,
  Music,
  Mail,
  Phone,
  MapPin,
} from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";
import { translations } from "@/translations";
import { getWhatsAppUrl } from "@/lib/contact";

export const Footer = () => {
  const { language } = useLanguage();
  const t = translations[language];

  return (
    <footer className="bg-[#101B24] text-white border-t border-[#DFE5EA]/20">
      <div className="container mx-auto px-4 py-12 md:py-16">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 mb-10">
          {/* Column 0: Brand & Identity */}
          <div className="space-y-4">
            <Link to="/" className="inline-block hover:opacity-90 transition-opacity">
              <div className="space-y-1">
                <span className="font-heading font-extrabold text-2xl tracking-tight text-white block">
                  Tus Raíces <span className="text-emerald-400">MX</span>
                </span>
                <span className="inline-block text-[11px] font-bold text-amber-400 tracking-wider uppercase">
                  Invierte · Protege · Regresa
                </span>
              </div>
            </Link>
            <p className="text-xs text-slate-400 leading-relaxed max-w-xs">
              {language === "es"
                ? "Conectamos los sueños de la comunidad hispana en EE. UU. con su patrimonio en México con certeza jurídica y fe notarial."
                : "Connecting US Latino dreams with their heritage in Mexico with absolute legal certainty and notary backup."}
            </p>
          </div>

          {/* Column 1: Información */}
          <div>
            <h3 className="font-heading font-bold text-base mb-4 text-white">{t.footer.informacion}</h3>
            <ul className="space-y-2 text-xs md:text-sm text-slate-300">
              <li>
                <Link to="/" className="hover:text-white transition-colors">
                  {t.header.inicio}
                </Link>
              </li>
              <li>
                <Link to="/casas" className="hover:text-white transition-colors">
                  {t.header.casas}
                </Link>
              </li>
              <li>
                <Link to="/imss" className="hover:text-white transition-colors">
                  {t.header.imssInfonavit}
                </Link>
              </li>
              <li>
                <Link to="/legal" className="hover:text-white transition-colors">
                  {t.header.asesoriaLegal}
                </Link>
              </li>
              <li>
                <Link to="/rentals" className="hover:text-white transition-colors">
                  {language === "es" ? "Alquileres" : "Rentals"}
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 2: Soporte */}
          <div>
            <h3 className="font-heading font-bold text-base mb-4 text-white">{t.footer.soporte}</h3>
            <ul className="space-y-3 text-xs text-slate-300">
              <li className="flex flex-col gap-0.5">
                <div className="flex items-center gap-2">
                  <span className="text-sm">🇺🇸</span>
                  <a
                    href="tel:+18884312431"
                    className="hover:text-white transition-colors font-bold text-sm text-white py-1 inline-block"
                  >
                    +1 (888) 431-2431
                  </a>
                </div>
                <span className="text-[11px] font-semibold text-emerald-400 pl-6">
                  {language === "es"
                    ? "✓ Llamada 100% Gratuita (Toll-Free USA sin costo)"
                    : "✓ 100% Toll-Free Call from anywhere in the US"}
                </span>
              </li>
              <li className="flex flex-col gap-0.5 pt-1">
                <div className="flex items-center gap-2">
                  <span className="text-sm">🇲🇽</span>
                  <a
                    href="tel:+528004610316"
                    className="hover:text-white transition-colors font-bold text-sm text-white py-1 inline-block"
                  >
                    +52 (800) 461-0316
                  </a>
                </div>
                <span className="text-[11px] font-semibold text-emerald-400 pl-6">
                  {language === "es"
                    ? "✓ Lada 800 Gratuita Nacional (Llamada sin costo en todo México)"
                    : "✓ Mexico Nationwide Toll-Free 800 Line"}
                </span>
              </li>
              <li className="flex items-center gap-2 pt-1 min-w-0">
                <Mail className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                <a
                  href="mailto:asesor-patrimonial@tusraices.click"
                  className="hover:text-white transition-colors break-all py-1"
                >
                  asesor-patrimonial@tusraices.click
                </a>
              </li>
              <li className="flex items-center gap-2 text-slate-400">
                <Phone className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                <span>{t.contactForm.hours}</span>
              </li>
            </ul>
          </div>

          {/* Column 3: Empresa y Legal */}
          <div>
            <h3 className="font-heading font-bold text-base mb-4 text-white">{t.footer.empresa}</h3>
            <ul className="space-y-2 text-xs md:text-sm text-slate-300">
              <li>
                <Link to="/#respaldo" className="hover:text-white transition-colors py-1 inline-block">
                  {language === "es" ? "Respaldo Notarial" : "Notary Assurance"}
                </Link>
              </li>
              <li>
                <Link to="/#contacto" className="hover:text-white transition-colors py-1 inline-block">
                  {t.header.contacto}
                </Link>
              </li>
              <li>
                <Link to="/privacidad" className="hover:text-emerald-300 transition-colors py-1 inline-block">
                  {language === "es" ? "Aviso de Privacidad (LFPDPPP)" : "Privacy Policy"}
                </Link>
              </li>
              <li>
                <Link to="/terminos" className="hover:text-emerald-300 transition-colors py-1 inline-block">
                  {language === "es" ? "Términos y Aviso NOM-247" : "Terms & NOM-247 Notice"}
                </Link>
              </li>
            </ul>
          </div>
        </div>

        {/* Aviso Normativo NOM-247-SE-2021 y Protección de Datos */}
        <div className="border-t border-white/10 pt-6 pb-6 text-[11px] text-slate-400 leading-relaxed space-y-1.5">
          <p>
            {language === "es"
              ? "Aviso Normativo NOM-247-SE-2021: Los precios publicados en USD son referenciales; toda compraventa en México se formaliza en MXN al tipo de cambio aplicable y NO incluye impuestos (ISAI), derechos registrales, avalúos ni gastos de escrituración notarial. Tus Raíces MX es una asesoría privada independiente sin afiliación gubernamental con IMSS o Infonavit."
              : "NOM-247-SE-2021 Disclosure: Published USD prices are for reference; closings in Mexico are formalized in MXN and exclude closing costs, notary fees, appraisals, and acquisition taxes. Tus Raíces MX is an independent private advisory firm."}
          </p>
        </div>

        {/* Official Contact Channels and Copyright */}
        <div className="border-t border-white/10 pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400">
          <div className="flex gap-3">
            <a
              href={getWhatsAppUrl()}
              target="_blank"
              rel="noopener noreferrer"
              className="p-2.5 min-h-[44px] min-w-[44px] flex items-center justify-center bg-white/10 rounded-xl hover:bg-[#25D366] hover:text-white transition-colors"
              aria-label="WhatsApp Oficial"
            >
              <MessageCircle className="w-4 h-4" />
            </a>
            <a
              href="mailto:asesor-patrimonial@tusraices.click"
              className="p-2.5 min-h-[44px] min-w-[44px] flex items-center justify-center bg-white/10 rounded-xl hover:bg-[#1B4965] hover:text-white transition-colors"
              aria-label="Correo Oficial"
            >
              <Mail className="w-4 h-4" />
            </a>
          </div>
          <p className="text-center sm:text-right">© {new Date().getFullYear()} Tus Raíces MX. {language === "es" ? "Todos los derechos reservados. Invierte · Protege · Regresa." : "All rights reserved."}</p>
        </div>
      </div>
    </footer>
  );
};
