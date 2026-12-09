/**
 * Autoprueba del lector `qr.ts` contra `qrcode` [TW-CESARROEL · B3]: textos de
 * varios largos y modos, con y sin margen, deben volver idénticos.
 *   node --no-warnings supabase/pruebas/b3_cuestionarios/qr_autoprueba.ts
 */
import QRCode from 'qrcode'
import { decodificarQr, matrizDeSvg } from './qr.ts'
let ok = 0, mal = 0
const textos = ['http://localhost:3000/c/7K3M9QXR2TVW', 'https://summit-app-git-roel-cuestionarios-xyz.vercel.app/c/0123456789AB', 'HOLA 123', '12345678901234', 'https://app.summit-sphere.com/c/ZZZZYYYYXXXX', 'a'.repeat(200), 'Ñandú ✓ 3000/c/AB']
for (const t of textos) for (const margin of [0, 4]) {
  const svg = await QRCode.toString(t, { type: 'svg', errorCorrectionLevel: 'M', margin })
  try { const d = decodificarQr(matrizDeSvg(svg)); if (d === t) ok++; else { mal++; console.log('DISTINTO', t, '→', d) } } catch (e) { mal++; console.log('ERROR', t.slice(0,40), (e as Error).message) }
}
// Un módulo de datos cambiado tiene que hacer fallar la comprobación Reed–Solomon.
const tocada = matrizDeSvg(await QRCode.toString(textos[0], { type: 'svg', errorCorrectionLevel: 'M', margin: 0 }))
tocada[tocada.length - 1][tocada.length - 1] = !tocada[tocada.length - 1][tocada.length - 1]
try { decodificarQr(tocada); mal++; console.log('FALLA un QR alterado se leyó sin error') } catch { ok++ }
console.log(`== Lector QR: ${ok} OK · ${mal} FALLA`)
process.exit(mal === 0 ? 0 : 1)
