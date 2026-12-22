import { Router } from 'express';
import { protect } from '../../../middlewares/auth.middleware';
import { uploadHojaVida } from '../../../shared/storage';
import {
  deleteAntecedente,
  deleteCurso,
  getHojaVida,
  patchAntecedente,
  patchCurso,
  postAntecedente,
  postArchivoAntecedente,
  postArchivoCurso,
  postCurso,
} from '../controllers/hoja-vida.controller';

const router = Router();

router.get('/:rut', protect, getHojaVida);

router.post('/:rut/antecedentes', protect, postAntecedente);
router.patch('/antecedentes/:id', protect, patchAntecedente);
router.delete('/antecedentes/:id', protect, deleteAntecedente);
router.post(
  '/:rut/antecedentes/:id/archivo',
  protect,
  uploadHojaVida.single('archivo'),
  postArchivoAntecedente,
);

router.post('/:rut/cursos', protect, postCurso);
router.patch('/cursos/:id', protect, patchCurso);
router.delete('/cursos/:id', protect, deleteCurso);
router.post('/:rut/cursos/:id/archivo', protect, uploadHojaVida.single('archivo'), postArchivoCurso);

export default router;
