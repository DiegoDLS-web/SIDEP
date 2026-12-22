import { Request, Response } from 'express';
import { ZodError } from 'zod';
import * as hojaVida from '../services/hoja-vida.service';
import { HojaVidaError } from '../services/hoja-vida.service';
import {
  actualizarAntecedenteDto,
  actualizarCursoDto,
  crearAntecedenteDto,
  crearCursoDto,
} from '../dtos/hoja-vida.dto';

async function actorDe(req: Request) {
  const rut = (req as any).user?.rut as string | undefined;
  if (!rut) throw new HojaVidaError(401, 'No autorizado');
  return hojaVida.cargarActor(rut);
}

function responderError(res: Response, error: unknown, fallback: string) {
  if (error instanceof ZodError) {
    const msg = error.issues.map((i) => i.message).join('. ') || 'Datos inválidos';
    return res.status(400).json({ success: false, message: msg });
  }
  if (error instanceof HojaVidaError) {
    return res.status(error.status).json({ success: false, message: error.message });
  }
  console.error('🔥 ERROR HOJA DE VIDA:', error);
  const message = error instanceof Error ? error.message : fallback;
  return res.status(500).json({ success: false, message });
}

function archivoDe(req: Request): { url: string; publicId: string } | null {
  if (!req.file) return null;
  const file = req.file as any;
  const url = file.path as string | undefined;
  const publicId = file.filename as string | undefined;
  if (!url || !publicId) return null;
  return { url, publicId };
}

export const getHojaVida = async (req: Request, res: Response) => {
  try {
    const actor = await actorDe(req);
    const data = await hojaVida.obtenerHojaVida(actor, String(req.params.rut));
    return res.status(200).json(data);
  } catch (error) {
    return responderError(res, error, 'Error al obtener la hoja de vida');
  }
};

export const postAntecedente = async (req: Request, res: Response) => {
  try {
    const actor = await actorDe(req);
    const datos = crearAntecedenteDto.parse(req.body);
    const creado = await hojaVida.crearAntecedente(actor, String(req.params.rut), datos);
    return res.status(201).json(creado);
  } catch (error) {
    return responderError(res, error, 'Error al registrar el antecedente');
  }
};

export const patchAntecedente = async (req: Request, res: Response) => {
  try {
    const actor = await actorDe(req);
    const datos = actualizarAntecedenteDto.parse(req.body);
    const actualizado = await hojaVida.actualizarAntecedente(actor, String(req.params.id), datos);
    return res.status(200).json(actualizado);
  } catch (error) {
    return responderError(res, error, 'Error al actualizar el antecedente');
  }
};

export const deleteAntecedente = async (req: Request, res: Response) => {
  try {
    const actor = await actorDe(req);
    const data = await hojaVida.eliminarAntecedente(actor, String(req.params.id));
    return res.status(200).json(data);
  } catch (error) {
    return responderError(res, error, 'Error al eliminar el antecedente');
  }
};

export const postArchivoAntecedente = async (req: Request, res: Response) => {
  try {
    const actor = await actorDe(req);
    const archivo = archivoDe(req);
    if (!archivo) return res.status(400).json({ success: false, message: 'Adjunta un PDF o una imagen' });
    const data = await hojaVida.adjuntarAntecedente(
      actor,
      String(req.params.rut),
      String(req.params.id),
      archivo,
    );
    return res.status(200).json(data);
  } catch (error) {
    return responderError(res, error, 'Error al adjuntar el archivo');
  }
};

export const postCurso = async (req: Request, res: Response) => {
  try {
    const actor = await actorDe(req);
    const datos = crearCursoDto.parse(req.body);
    const creado = await hojaVida.crearCurso(actor, String(req.params.rut), datos);
    return res.status(201).json(creado);
  } catch (error) {
    return responderError(res, error, 'Error al registrar el curso');
  }
};

export const patchCurso = async (req: Request, res: Response) => {
  try {
    const actor = await actorDe(req);
    const datos = actualizarCursoDto.parse(req.body);
    const actualizado = await hojaVida.actualizarCurso(actor, String(req.params.id), datos);
    return res.status(200).json(actualizado);
  } catch (error) {
    return responderError(res, error, 'Error al actualizar el curso');
  }
};

export const deleteCurso = async (req: Request, res: Response) => {
  try {
    const actor = await actorDe(req);
    const data = await hojaVida.eliminarCurso(actor, String(req.params.id));
    return res.status(200).json(data);
  } catch (error) {
    return responderError(res, error, 'Error al eliminar el curso');
  }
};

export const postArchivoCurso = async (req: Request, res: Response) => {
  try {
    const actor = await actorDe(req);
    const archivo = archivoDe(req);
    if (!archivo) return res.status(400).json({ success: false, message: 'Adjunta un PDF o una imagen' });
    const data = await hojaVida.adjuntarCurso(actor, String(req.params.rut), String(req.params.id), archivo);
    return res.status(200).json(data);
  } catch (error) {
    return responderError(res, error, 'Error al adjuntar el certificado');
  }
};
