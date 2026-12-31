/** Los roles dentro de una empresa cliente, dichos para ella. La lista la fija `usuarios_organizaciones.rol_cliente`. */
export const ROLES_EMPRESA: readonly { clave: string; etiqueta: string; ayuda: string }[] = [
  { clave: 'responsable', etiqueta: 'Responsable', ayuda: 'Ve los avances, hallazgos, vencimientos, documentos e informes de la empresa.' },
  { clave: 'colaborador', etiqueta: 'Colaborador', ayuda: 'Ve los documentos vigentes y las acciones que le tocan. No ve hallazgos ni informes.' },
  { clave: 'administrador', etiqueta: 'Administrador', ayuda: 'Ve todo lo de la empresa y decide quién entra. Necesita un código de su teléfono cada vez que entra.' },
]

/** Uno que no se conoce se enseña como viene: nunca tumba la lista. */
export function etiquetaRolEmpresa(rol: string | null | undefined): string {
  return rol ? ROLES_EMPRESA.find((r) => r.clave === rol)?.etiqueta ?? rol : 'Sin rol'
}
