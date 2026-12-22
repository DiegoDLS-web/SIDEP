import crypto from 'crypto';
import prisma from '../../../prisma';
import { StorageService } from '../../../shared/storage';
import { mapUsuarioToDto } from './rrhh.service';
import type {
  ActualizarAntecedenteDto,
  ActualizarCursoDto,
  CrearAntecedenteDto,
  CrearCursoDto,
} from '../dtos/hoja-vida.dto';

const ROLES_OFICIAL = new Set(['ADMIN', 'CAPITAN', 'TENIENTE']);
const TIPOS_ANTECEDENTE = new Set(['SANCION', 'FELICITACION']);
const GRAVEDADES = new Set(['AMONESTACION', 'SUSPENSION', 'OTRA']);
const ESTADOS_CURSO = new Set(['CURSANDO', 'APROBADO', 'REPROBADO']);

export class HojaVidaError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export type ActorHojaVida = { rut: string; rol: string; oficial: boolean };

export async function cargarActor(rut: string): Promise<ActorHojaVida> {
  const usuario = await prisma.usuario.findUnique({
    where: { rut },
    include: { rol: true },
  });
  if (!usuario) throw new HojaVidaError(401, 'Usuario no encontrado');
  const rol = (usuario.rol?.codigo || '').toUpperCase();
  return { rut: usuario.rut, rol, oficial: ROLES_OFICIAL.has(rol) };
}

function assertVer(actor: ActorHojaVida, usuarioRut: string) {
  if (!actor.oficial && actor.rut !== usuarioRut) {
    throw new HojaVidaError(403, 'Solo puedes ver tu propia hoja de vida');
  }
}

function assertOficial(actor: ActorHojaVida) {
  if (!actor.oficial) {
    throw new HojaVidaError(403, 'Solo la oficialidad puede registrar este antecedente');
  }
}

function parseFecha(valor: string | null | undefined, obligatoria: boolean): Date | null {
  const raw = (valor ?? '').trim();
  if (!raw) {
    if (obligatoria) throw new HojaVidaError(400, 'La fecha es obligatoria');
    return null;
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    throw new HojaVidaError(400, 'Fecha inválida (AAAA-MM-DD)');
  }
  const d = new Date(`${raw}T12:00:00.000Z`);
  if (Number.isNaN(d.getTime())) throw new HojaVidaError(400, 'Fecha inválida');
  return d;
}

function isoFecha(d: Date | null | undefined): string | null {
  if (!d) return null;
  return d.toISOString().slice(0, 10);
}

async function borrarArchivo(publicId: string | null | undefined, url: string | null | undefined) {
  if (!publicId) return;
  const tipo = url?.includes('/raw/') ? 'raw' : 'image';
  await StorageService.deleteFile(publicId, tipo);
}

const includeUsuarioFicha = {
  rol: true,
  cargo: true,
  tipoVoluntario: true,
  estadoVoluntario: true,
  grupoSanguineo: true,
} as const;

function mapAntecedente(a: {
  id: string;
  usuarioRut: string;
  tipo: string;
  fecha: Date;
  titulo: string;
  detalle: string;
  gravedad: string | null;
  otorgadoPor: string | null;
  archivoUrl: string | null;
  registradoPorRut: string;
  createdAt: Date;
  updatedAt: Date;
  registradoPor?: { nombres: string; apellidoPaterno: string; apellidoMaterno: string } | null;
}) {
  const reg = a.registradoPor;
  return {
    id: a.id,
    usuarioRut: a.usuarioRut,
    tipo: a.tipo,
    fecha: isoFecha(a.fecha),
    titulo: a.titulo,
    detalle: a.detalle,
    gravedad: a.gravedad,
    otorgadoPor: a.otorgadoPor,
    archivoUrl: a.archivoUrl,
    registradoPorRut: a.registradoPorRut,
    registradoPorNombre: reg
      ? `${reg.nombres} ${reg.apellidoPaterno} ${reg.apellidoMaterno}`.trim()
      : null,
    createdAt: a.createdAt.toISOString(),
    updatedAt: a.updatedAt.toISOString(),
  };
}

function mapCurso(c: {
  id: string;
  usuarioRut: string;
  nombre: string;
  institucion: string | null;
  fechaInicio: Date | null;
  fechaTermino: Date | null;
  horas: number | null;
  estado: string;
  archivoUrl: string | null;
  creadoPorRut: string;
  createdAt: Date;
  updatedAt: Date;
  creadoPor?: { nombres: string; apellidoPaterno: string; apellidoMaterno: string } | null;
}) {
  const autor = c.creadoPor;
  return {
    id: c.id,
    usuarioRut: c.usuarioRut,
    nombre: c.nombre,
    institucion: c.institucion,
    fechaInicio: isoFecha(c.fechaInicio),
    fechaTermino: isoFecha(c.fechaTermino),
    horas: c.horas,
    estado: c.estado,
    archivoUrl: c.archivoUrl,
    creadoPorRut: c.creadoPorRut,
    creadoPorNombre: autor
      ? `${autor.nombres} ${autor.apellidoPaterno} ${autor.apellidoMaterno}`.trim()
      : null,
    editablePorVoluntario: true,
    createdAt: c.createdAt.toISOString(),
    updatedAt: c.updatedAt.toISOString(),
  };
}

async function existeVoluntario(rut: string) {
  const u = await prisma.usuario.findUnique({ where: { rut }, select: { rut: true } });
  if (!u) throw new HojaVidaError(404, 'Voluntario no encontrado');
}

export async function obtenerHojaVida(actor: ActorHojaVida, usuarioRut: string) {
  assertVer(actor, usuarioRut);
  const now = new Date();
  const startOfYear = new Date(Date.UTC(now.getUTCFullYear(), 0, 1));
  const startOfMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));

  const usuario = await prisma.usuario.findUnique({
    where: { rut: usuarioRut },
    include: includeUsuarioFicha,
  });
  if (!usuario) throw new HojaVidaError(404, 'Voluntario no encontrado');

  const [
    antecedentes,
    cursos,
    emergenciasTotal,
    emergenciasAnio,
    emergenciasMes,
    emergencias,
    cuartelTotal,
    cuartelAnio,
    cuartelMes,
    cuartelAsiste,
    cuartelNoAsiste,
    cuartel,
  ] = await Promise.all([
    prisma.antecedenteVoluntario.findMany({
      where: { usuarioRut },
      orderBy: [{ fecha: 'desc' }, { createdAt: 'desc' }],
      include: { registradoPor: true },
    }),
    prisma.cursoVoluntario.findMany({
      where: { usuarioRut },
      orderBy: [{ fechaInicio: 'desc' }, { createdAt: 'desc' }],
      include: { creadoPor: true },
    }),
    prisma.asistenciaPersonal.count({ where: { usuarioRut } }),
    prisma.asistenciaPersonal.count({
      where: { usuarioRut, parte: { fechaEmergencia: { gte: startOfYear } } },
    }),
    prisma.asistenciaPersonal.count({
      where: { usuarioRut, parte: { fechaEmergencia: { gte: startOfMonth } } },
    }),
    prisma.asistenciaPersonal.findMany({
      where: { usuarioRut },
      take: 30,
      orderBy: { parte: { fechaEmergencia: 'desc' } },
      include: { parte: { include: { clave: true, estado: true } } },
    }),
    prisma.asistenciaCuartelero.count({ where: { usuarioRut } }),
    prisma.asistenciaCuartelero.count({ where: { usuarioRut, fecha: { gte: startOfYear } } }),
    prisma.asistenciaCuartelero.count({ where: { usuarioRut, fecha: { gte: startOfMonth } } }),
    prisma.asistenciaCuartelero.count({
      where: { usuarioRut, estadoAsistencia: { in: ['ASISTE', 'REEMPLAZA'] } },
    }),
    prisma.asistenciaCuartelero.count({
      where: { usuarioRut, estadoAsistencia: 'NO_ASISTE' },
    }),
    prisma.asistenciaCuartelero.findMany({
      where: { usuarioRut },
      take: 40,
      orderBy: [{ fecha: 'desc' }, { tipoTurno: 'asc' }],
    }),
  ]);

  const sanciones = antecedentes.filter((a) => a.tipo === 'SANCION');
  const felicitaciones = antecedentes.filter((a) => a.tipo === 'FELICITACION');

  return {
    voluntario: mapUsuarioToDto(usuario),
    puedeGestionarAntecedentes: actor.oficial,
    resumen: {
      sanciones: sanciones.length,
      felicitaciones: felicitaciones.length,
      cursos: cursos.length,
      cursosAprobados: cursos.filter((c) => c.estado === 'APROBADO').length,
      emergenciasTotal,
      emergenciasAnio,
      emergenciasMes,
      cuartelTotal,
      cuartelAnio,
      cuartelMes,
      cuartelAsiste,
      cuartelNoAsiste,
    },
    sanciones: sanciones.map(mapAntecedente),
    felicitaciones: felicitaciones.map(mapAntecedente),
    cursos: cursos.map((c) => ({
      ...mapCurso(c),
      editablePorVoluntario: c.creadoPorRut === actor.rut || actor.oficial,
    })),
    asistencia: {
      emergencias: emergencias.map((ap) => ({
        id: ap.parte.id,
        correlativo: ap.parte.correlativo,
        fecha: ap.parte.fechaEmergencia.toISOString(),
        clave: ap.parte.clave?.nombre || '—',
        direccion: ap.parte.direccion,
        estado: ap.parte.estado?.nombre || '—',
      })),
      cuartel: cuartel.map((a) => ({
        id: a.id,
        fecha: isoFecha(a.fecha),
        tipoTurno: a.tipoTurno,
        estadoAsistencia: a.estadoAsistencia,
        horaEntrada: a.horaEntrada,
        horaSalida: a.horaSalida,
        observaciones: a.observaciones,
      })),
    },
  };
}

function validarAntecedente(datos: CrearAntecedenteDto | ActualizarAntecedenteDto, parcial: boolean) {
  if (!parcial || datos.tipo !== undefined) {
    if (!datos.tipo || !TIPOS_ANTECEDENTE.has(datos.tipo)) {
      throw new HojaVidaError(400, 'Tipo de antecedente inválido');
    }
  }
  const tipo = datos.tipo;
  if (tipo === 'SANCION' && datos.gravedad && !GRAVEDADES.has(datos.gravedad)) {
    throw new HojaVidaError(400, 'Gravedad inválida');
  }
  if (tipo === 'FELICITACION' && datos.gravedad) {
    throw new HojaVidaError(400, 'Las felicitaciones no llevan gravedad');
  }
}

export async function crearAntecedente(
  actor: ActorHojaVida,
  usuarioRut: string,
  datos: CrearAntecedenteDto,
) {
  assertOficial(actor);
  await existeVoluntario(usuarioRut);
  validarAntecedente(datos, false);
  if (datos.tipo === 'SANCION' && !datos.gravedad) {
    throw new HojaVidaError(400, 'Indica la gravedad de la sanción');
  }
  const creado = await prisma.antecedenteVoluntario.create({
    data: {
      id: crypto.randomUUID(),
      usuarioRut,
      tipo: datos.tipo,
      fecha: parseFecha(datos.fecha, true)!,
      titulo: datos.titulo.trim(),
      detalle: datos.detalle.trim(),
      gravedad: datos.tipo === 'SANCION' ? datos.gravedad ?? null : null,
      otorgadoPor: datos.otorgadoPor?.trim() || null,
      registradoPorRut: actor.rut,
    },
    include: { registradoPor: true },
  });
  return mapAntecedente(creado);
}

export async function actualizarAntecedente(
  actor: ActorHojaVida,
  id: string,
  datos: ActualizarAntecedenteDto,
) {
  assertOficial(actor);
  const actual = await prisma.antecedenteVoluntario.findUnique({ where: { id } });
  if (!actual) throw new HojaVidaError(404, 'Antecedente no encontrado');
  const tipo = datos.tipo ?? actual.tipo;
  validarAntecedente({ ...datos, tipo: tipo as 'SANCION' | 'FELICITACION' }, false);
  const gravedad =
    tipo === 'SANCION' ? (datos.gravedad !== undefined ? datos.gravedad : actual.gravedad) : null;
  if (tipo === 'SANCION' && !gravedad) {
    throw new HojaVidaError(400, 'Indica la gravedad de la sanción');
  }
  const actualizado = await prisma.antecedenteVoluntario.update({
    where: { id },
    data: {
      tipo,
      fecha: datos.fecha ? parseFecha(datos.fecha, true)! : actual.fecha,
      titulo: datos.titulo?.trim() ?? actual.titulo,
      detalle: datos.detalle?.trim() ?? actual.detalle,
      gravedad,
      otorgadoPor: datos.otorgadoPor !== undefined ? datos.otorgadoPor?.trim() || null : actual.otorgadoPor,
    },
    include: { registradoPor: true },
  });
  return mapAntecedente(actualizado);
}

export async function eliminarAntecedente(actor: ActorHojaVida, id: string) {
  assertOficial(actor);
  const actual = await prisma.antecedenteVoluntario.findUnique({ where: { id } });
  if (!actual) throw new HojaVidaError(404, 'Antecedente no encontrado');
  await prisma.antecedenteVoluntario.delete({ where: { id } });
  await borrarArchivo(actual.archivoPublicId, actual.archivoUrl);
  return { ok: true };
}

async function assertCursoEditable(actor: ActorHojaVida, creadoPorRut: string) {
  if (actor.oficial) return;
  if (actor.rut !== creadoPorRut) {
    throw new HojaVidaError(403, 'Solo puedes modificar los cursos que tú registraste');
  }
}

function validarCurso(datos: CrearCursoDto | ActualizarCursoDto) {
  if (datos.estado && !ESTADOS_CURSO.has(datos.estado)) {
    throw new HojaVidaError(400, 'Estado de curso inválido');
  }
  const ini = datos.fechaInicio ? parseFecha(datos.fechaInicio, false) : null;
  const fin = datos.fechaTermino ? parseFecha(datos.fechaTermino, false) : null;
  if (ini && fin && fin < ini) {
    throw new HojaVidaError(400, 'La fecha de término no puede ser anterior al inicio');
  }
}

export async function crearCurso(actor: ActorHojaVida, usuarioRut: string, datos: CrearCursoDto) {
  if (!actor.oficial && actor.rut !== usuarioRut) {
    throw new HojaVidaError(403, 'Solo puedes registrar cursos en tu propia hoja de vida');
  }
  await existeVoluntario(usuarioRut);
  validarCurso(datos);
  const creado = await prisma.cursoVoluntario.create({
    data: {
      id: crypto.randomUUID(),
      usuarioRut,
      nombre: datos.nombre.trim(),
      institucion: datos.institucion?.trim() || null,
      fechaInicio: parseFecha(datos.fechaInicio, false),
      fechaTermino: parseFecha(datos.fechaTermino, false),
      horas: datos.horas ?? null,
      estado: datos.estado ?? 'CURSANDO',
      creadoPorRut: actor.rut,
    },
    include: { creadoPor: true },
  });
  return { ...mapCurso(creado), editablePorVoluntario: true };
}

export async function actualizarCurso(actor: ActorHojaVida, id: string, datos: ActualizarCursoDto) {
  const actual = await prisma.cursoVoluntario.findUnique({ where: { id } });
  if (!actual) throw new HojaVidaError(404, 'Curso no encontrado');
  await assertCursoEditable(actor, actual.creadoPorRut);
  validarCurso(datos);
  const actualizado = await prisma.cursoVoluntario.update({
    where: { id },
    data: {
      nombre: datos.nombre?.trim() ?? actual.nombre,
      institucion: datos.institucion !== undefined ? datos.institucion?.trim() || null : actual.institucion,
      fechaInicio: datos.fechaInicio !== undefined ? parseFecha(datos.fechaInicio, false) : actual.fechaInicio,
      fechaTermino: datos.fechaTermino !== undefined ? parseFecha(datos.fechaTermino, false) : actual.fechaTermino,
      horas: datos.horas !== undefined ? datos.horas : actual.horas,
      estado: datos.estado ?? actual.estado,
    },
    include: { creadoPor: true },
  });
  return {
    ...mapCurso(actualizado),
    editablePorVoluntario: actualizado.creadoPorRut === actor.rut || actor.oficial,
  };
}

export async function eliminarCurso(actor: ActorHojaVida, id: string) {
  const actual = await prisma.cursoVoluntario.findUnique({ where: { id } });
  if (!actual) throw new HojaVidaError(404, 'Curso no encontrado');
  await assertCursoEditable(actor, actual.creadoPorRut);
  await prisma.cursoVoluntario.delete({ where: { id } });
  await borrarArchivo(actual.archivoPublicId, actual.archivoUrl);
  return { ok: true };
}

export async function adjuntarAntecedente(
  actor: ActorHojaVida,
  usuarioRut: string,
  id: string,
  archivo: { url: string; publicId: string },
) {
  assertOficial(actor);
  const actual = await prisma.antecedenteVoluntario.findUnique({ where: { id } });
  if (!actual || actual.usuarioRut !== usuarioRut) {
    throw new HojaVidaError(404, 'Antecedente no encontrado');
  }
  const actualizado = await prisma.antecedenteVoluntario.update({
    where: { id },
    data: { archivoUrl: archivo.url, archivoPublicId: archivo.publicId },
    include: { registradoPor: true },
  });
  await borrarArchivo(actual.archivoPublicId, actual.archivoUrl);
  return mapAntecedente(actualizado);
}

export async function adjuntarCurso(
  actor: ActorHojaVida,
  usuarioRut: string,
  id: string,
  archivo: { url: string; publicId: string },
) {
  const actual = await prisma.cursoVoluntario.findUnique({ where: { id } });
  if (!actual || actual.usuarioRut !== usuarioRut) {
    throw new HojaVidaError(404, 'Curso no encontrado');
  }
  if (!actor.oficial && actor.rut !== usuarioRut) {
    throw new HojaVidaError(403, 'No puedes adjuntar archivos a esta hoja de vida');
  }
  await assertCursoEditable(actor, actual.creadoPorRut);
  const actualizado = await prisma.cursoVoluntario.update({
    where: { id },
    data: { archivoUrl: archivo.url, archivoPublicId: archivo.publicId },
    include: { creadoPor: true },
  });
  await borrarArchivo(actual.archivoPublicId, actual.archivoUrl);
  return {
    ...mapCurso(actualizado),
    editablePorVoluntario: actualizado.creadoPorRut === actor.rut || actor.oficial,
  };
}
