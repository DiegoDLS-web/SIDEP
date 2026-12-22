-- Hoja de vida: sanciones, felicitaciones y cursos del voluntario

CREATE TABLE IF NOT EXISTS "antecedente_voluntario" (
  "id" VARCHAR(36) NOT NULL,
  "usuario_rut" VARCHAR(20) NOT NULL,
  "tipo" VARCHAR(20) NOT NULL,
  "fecha" DATE NOT NULL,
  "titulo" VARCHAR(200) NOT NULL,
  "detalle" TEXT NOT NULL,
  "gravedad" VARCHAR(20),
  "otorgado_por" VARCHAR(200),
  "archivo_url" TEXT,
  "archivo_public_id" VARCHAR(255),
  "registrado_por_rut" VARCHAR(20) NOT NULL,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "antecedente_voluntario_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "curso_voluntario" (
  "id" VARCHAR(36) NOT NULL,
  "usuario_rut" VARCHAR(20) NOT NULL,
  "nombre" VARCHAR(200) NOT NULL,
  "institucion" VARCHAR(200),
  "fecha_inicio" DATE,
  "fecha_termino" DATE,
  "horas" INTEGER,
  "estado" VARCHAR(20) NOT NULL DEFAULT 'CURSANDO',
  "archivo_url" TEXT,
  "archivo_public_id" VARCHAR(255),
  "creado_por_rut" VARCHAR(20) NOT NULL,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "curso_voluntario_pkey" PRIMARY KEY ("id")
);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'antecedente_voluntario_usuario_rut_fkey'
  ) THEN
    ALTER TABLE "antecedente_voluntario"
      ADD CONSTRAINT "antecedente_voluntario_usuario_rut_fkey"
      FOREIGN KEY ("usuario_rut") REFERENCES "usuario"("rut")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'antecedente_voluntario_registrado_por_rut_fkey'
  ) THEN
    ALTER TABLE "antecedente_voluntario"
      ADD CONSTRAINT "antecedente_voluntario_registrado_por_rut_fkey"
      FOREIGN KEY ("registrado_por_rut") REFERENCES "usuario"("rut")
      ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'curso_voluntario_usuario_rut_fkey'
  ) THEN
    ALTER TABLE "curso_voluntario"
      ADD CONSTRAINT "curso_voluntario_usuario_rut_fkey"
      FOREIGN KEY ("usuario_rut") REFERENCES "usuario"("rut")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'curso_voluntario_creado_por_rut_fkey'
  ) THEN
    ALTER TABLE "curso_voluntario"
      ADD CONSTRAINT "curso_voluntario_creado_por_rut_fkey"
      FOREIGN KEY ("creado_por_rut") REFERENCES "usuario"("rut")
      ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS "antecedente_voluntario_usuario_rut_tipo_fecha_idx"
  ON "antecedente_voluntario"("usuario_rut", "tipo", "fecha");

CREATE INDEX IF NOT EXISTS "curso_voluntario_usuario_rut_estado_idx"
  ON "curso_voluntario"("usuario_rut", "estado");
