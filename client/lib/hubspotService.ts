import { PRIVATE_ROUTES } from "@/lib/routes";

export const HUBSPOT_PORTAL_ID =
  (import.meta.env.VITE_HUBSPOT_PORTAL_ID as string | undefined)?.trim() || "50812699";

const HUBSPOT_DEFAULT_FORM_ID =
  (import.meta.env.VITE_HUBSPOT_FORM_ID as string | undefined)?.trim() || "";

export interface HubSpotContact {
  email: string;
  firstname?: string;
  lastname?: string;
  name?: string;
  whatsapp?: string;
  city?: string;
  message?: string;
}

export interface ContactFormData {
  name?: string;
  whatsapp?: string;
  email: string;
  city?: string;
  message?: string;
}

export async function submitHubSpotForm(
  data: ContactFormData
): Promise<{ success: boolean }>;
export async function submitHubSpotForm(
  formId: string,
  data: HubSpotContact
): Promise<boolean>;
export async function submitHubSpotForm(
  formIdOrData: string | ContactFormData,
  data?: HubSpotContact
): Promise<{ success: boolean } | boolean> {
  if (typeof formIdOrData === "string") {
    return submitToHubSpotForm(formIdOrData, data || { email: "" });
  }

  if (!HUBSPOT_DEFAULT_FORM_ID) {
    return { success: false };
  }

  const formData = formIdOrData;
  try {
    const contact: HubSpotContact = {
      email: formData.email,
      firstname: formData.name,
      message: `WhatsApp: ${formData.whatsapp || ""} - Ciudad: ${formData.city || ""} - Mensaje: ${formData.message || ""}`,
    };
    const ok = await submitToHubSpotForm(HUBSPOT_DEFAULT_FORM_ID, contact);
    return { success: ok };
  } catch {
    return { success: false };
  }
}

export async function submitToHubSpotForm(
  formId: string,
  data: HubSpotContact
): Promise<boolean> {
  if (!formId || formId === "default") {
    return false;
  }

  try {
    const response = await fetch(
      `https://api.hsforms.com/submissions/v3/integration/submit/${encodeURIComponent(HUBSPOT_PORTAL_ID)}/${encodeURIComponent(formId)}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          fields: [
            { name: "email", value: data.email },
            { name: "firstname", value: data.firstname || data.name || "" },
            { name: "lastname", value: data.lastname || "" },
            { name: "message", value: data.message || "" },
          ],
        }),
      }
    );

    return response.ok;
  } catch {
    return false;
  }
}

export function initializeHubSpot(): void {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  const pathname = window.location.pathname || "/";
  const isPrivateRoute =
    pathname === PRIVATE_ROUTES.login ||
    pathname.startsWith(`${PRIVATE_ROUTES.login}/`) ||
    pathname === PRIVATE_ROUTES.admin ||
    pathname.startsWith(`${PRIVATE_ROUTES.admin}/`);

  if (isPrivateRoute) return;
  if (document.getElementById("hs-script-loader")) return;

  const portalId = encodeURIComponent(HUBSPOT_PORTAL_ID);
  const script = document.createElement("script");
  script.type = "text/javascript";
  script.id = "hs-script-loader";
  script.async = true;
  script.defer = true;
  script.src = `https://js.hs-scripts.com/${portalId}.js`;
  document.head.appendChild(script);
}

export function trackPageView(path?: string): void {
  const currentPath = path || (typeof window !== "undefined" ? window.location.pathname : "");
  if (typeof window !== "undefined" && Array.isArray((window as any)._hsq)) {
    (window as any)._hsq.push(["setPath", currentPath]);
    (window as any)._hsq.push(["trackPageView"]);
  }
}

export function identifyUser(email: string, properties?: Record<string, unknown>): void {
  // Prohibido imprimir email o PII en console.log
  if (typeof window !== "undefined" && Array.isArray((window as any)._hsq)) {
    (window as any)._hsq.push(["identify", { email, ...properties }]);
  }
}
