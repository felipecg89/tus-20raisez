# Política y Arquitectura de Seguridad — Tus Raíces MX

## 1. Inventario de Credenciales y Ubicación

| Variable | Ubicación permitida | Nivel de riesgo | Quién tiene acceso |
|---|---|---|---|
| `VITE_SUPABASE_URL` | Frontend (build) y Backend | Público | Propietario / Responsable de despliegue |
| `VITE_SUPABASE_ANON_KEY` | Frontend (build) | Público (protegido por RLS estricto) | Propietario / Responsable de despliegue |
| `SUPABASE_SERVICE_KEY` | **Exclusivo Servidor** (`.env` privado) | **CRÍTICO** (omite RLS) | Único propietario / Admin maestro |
| `SMTP_USER` / `SMTP_PASS` | **Exclusivo Servidor** (`/home/<usuario>/.env` fuera de `public_html`) | **ALTO** | Único propietario / Admin maestro |
| `VITE_PRIVATE_LOGIN_PATH` / `VITE_PRIVATE_ADMIN_PATH` | Frontend (build) | Bajo (ofuscación adicional; la seguridad real reside en Auth + RLS) | Propietario / Responsable de despliegue |

## 2. Reglas Inquebrantables de Operación

1. **Cero secretos en Git o en código fuente:** Ninguna clave (`service_role`, `anon`, `SMTP_PASS`, tokens de terceros) puede escribirse como valor por defecto en archivos `.ts`, `.tsx`, `.php` o `.md`.
2. **Aislamiento en Hostinger:** El archivo `.env` productivo debe residir un nivel **arriba** de `public_html` (`/home/<usuario>/.env`) para que jamás quede dentro de la raíz web pública, además del bloqueo `<FilesMatch "^\.">` en `.htaccess`.
3. **RLS obligatorio en 100% de las tablas:** Ninguna tabla en `public` ni en `storage.objects` puede operar con RLS desactivado. El trigger `trg_prevent_role_escalation` impide que cualquier usuario modifique su columna `role`.
4. **Cuentas administrativas:** El registro público está deshabilitado (`403`). Toda cuenta con rol `admin` requiere contraseña única de mínimo 12 caracteres y autenticación multifactor (2FA / MFA TOTP) activa en Supabase.
5. **Pagos futuros:** Si se habilitan cobros o apartados en línea, deben procesarse exclusivamente mediante **Stripe Checkout** validando la firma criptográfica del webhook en servidor (`stripe.webhooks.constructEvent`) y usando `Idempotency-Key`. Prohibido tocar o almacenar datos de tarjetas.

## 3. Procedimiento de Respaldo y Recuperación (Backups)

1. **Automático diario:** Mantener activos los respaldos diarios automáticos en *Supabase Dashboard → Database → Backups*.
2. **Respaldo externo mensual:** Exportar catálogo (`products`, `product_media`, `legal_articles`, `site_content`, `contact_messages`) a almacenamiento cifrado fuera del hosting (sin guardarlo dentro del repositorio Git).
3. **Prueba de restauración:** Verificar trimestralmente la restauración del respaldo en un entorno aislado de pruebas antes de darlo por válido.

## 4. Protocolo de Revocación ante Incidentes (< 10 minutos)

1. **Exposición de llave de Supabase (`anon` o `service_role`):**
   - Entrar a *Supabase Dashboard → Project Settings → API*.
   - Ejecutar rotación (*Roll API Keys*).
   - Actualizar `.env` local/servidor con las nuevas llaves, recompilar `pnpm build` y redesplegar `dist/spa`.
2. **Compromiso o abuso de buzón SMTP:**
   - Entrar a *Hostinger hPanel → Correos electrónicos*.
   - Cambiar inmediatamente la contraseña del buzón oficial y actualizar `SMTP_PASS` en `/home/<usuario>/.env`.
   - Revisar registros DNS `SPF`, `DKIM` y `DMARC`.
3. **Compromiso de cuenta de Agente o Administrador:**
   - Entrar a *Supabase Dashboard → Authentication → Users*, cerrar sesiones activas, restablecer contraseña y verificar en `public.user_profiles` que no existan roles `admin` no autorizados.
