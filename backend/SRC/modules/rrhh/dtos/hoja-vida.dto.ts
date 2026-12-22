import { z } from 'zod';

const fecha = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Fecha inválida (AAAA-MM-DD)');
const fechaOpcional = z.preprocess(
  (v) => (v === '' || v === undefined ? null : v),
  fecha.nullable(),
);
const horasOpcional = z.preprocess(
  (v) => (v === '' || v === undefined || v === null ? null : v),
  z.coerce.number().int().min(0).max(10000).nullable(),
);

export const crearAntecedenteDto = z.object({
  tipo: z.enum(['SANCION', 'FELICITACION']),
  fecha,
  titulo: z.string().trim().min(3).max(200),
  detalle: z.string().trim().min(3).max(4000),
  gravedad: z.enum(['AMONESTACION', 'SUSPENSION', 'OTRA']).optional().nullable(),
  otorgadoPor: z.string().trim().max(200).optional().nullable(),
});

export const actualizarAntecedenteDto = crearAntecedenteDto.partial();

export const crearCursoDto = z.object({
  nombre: z.string().trim().min(3).max(200),
  institucion: z.string().trim().max(200).optional().nullable(),
  fechaInicio: fechaOpcional.optional(),
  fechaTermino: fechaOpcional.optional(),
  horas: horasOpcional.optional(),
  estado: z.enum(['CURSANDO', 'APROBADO', 'REPROBADO']).optional(),
});

export const actualizarCursoDto = crearCursoDto.partial();

export type CrearAntecedenteDto = z.infer<typeof crearAntecedenteDto>;
export type ActualizarAntecedenteDto = z.infer<typeof actualizarAntecedenteDto>;
export type CrearCursoDto = z.infer<typeof crearCursoDto>;
export type ActualizarCursoDto = z.infer<typeof actualizarCursoDto>;
