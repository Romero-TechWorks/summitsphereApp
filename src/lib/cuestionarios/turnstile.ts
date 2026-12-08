/**
 * La `action` del widget de Turnstile en la pantalla pública de cuestionarios
 * [TW-CESARROEL · B2]. La pone el widget de `/c/[token]` y la exige la API de
 * envío (`envio.ts`), para que un token sacado en `/login` (mismo widget, sin
 * esta `action`) no sirva aquí. Archivo aparte para que el navegador lo importe
 * sin arrastrar código de servidor.
 *
 * Cloudflare: hasta 32 caracteres, letras, números, `-` y `_`.
 */
export const ACCION_TURNSTILE = 'cuestionario'
