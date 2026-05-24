import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { onDocumentosCargados } from '@/lib/tramite-machine';
import { AIService } from '@/services/ai.service';
import { MotorValidacionMunicipal } from '@/services/rules.service';
import { InvalidDocumentError } from '@/services/errors';
import { DocumentoUploadResult } from '@/services/types';

export async function POST(request: NextRequest) {
  const { createClient } = await import('@supabase/supabase-js');
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );

  const formData = await request.formData();
  const file = formData.get('file') as File | null;
  const tramiteId = formData.get('tramiteId') as string;
  const tipo = formData.get('tipo') as string;

  if (!file || !tramiteId) {
    return NextResponse.json(
      { error: 'Archivo y tramiteId son requeridos.' },
      { status: 400 }
    );
  }

  const tiposPermitidos = ['application/pdf', 'image/png', 'image/jpeg', 'image/jpg'];
  if (!tiposPermitidos.includes(file.type)) {
    return NextResponse.json(
      { error: 'Solo se aceptan archivos PDF, PNG o JPG.' },
      { status: 400 }
    );
  }

  if (file.size > 10 * 1024 * 1024) {
    return NextResponse.json(
      { error: 'El archivo no debe superar 10 MB.' },
      { status: 400 }
    );
  }

  const tramite = await prisma.tramite.findUnique({
    where: { id: tramiteId },
    include: { negocio: true },
  });

  if (!tramite) {
    return NextResponse.json(
      { error: 'Trámite no encontrado.' },
      { status: 404 }
    );
  }

  // Subir a Supabase Storage
  const fileExt = file.name.split('.').pop();
  const fileName = `tramites/${tramiteId}/${tipo}_${Date.now()}.${fileExt}`;
  const fileBuffer = await file.arrayBuffer();

  const { data: uploadData, error: uploadError } = await supabase.storage
    .from('documentos')
    .upload(fileName, fileBuffer, {
      contentType: file.type,
      upsert: true,
    });

  if (uploadError) {
    console.error('[UPLOAD] Error Supabase Storage:', uploadError);
    return NextResponse.json(
      { error: 'Error al subir el archivo.' },
      { status: 500 }
    );
  }

  const { data: urlData } = supabase.storage
    .from('documentos')
    .getPublicUrl(fileName);
  const url = urlData.publicUrl;

  // FASE 1: Extracción Multimodal con IA
  let extraccionIa = null;
  let resultadoValidacion = null;
  let iaError = null;

  try {
    const aiService = new AIService();
    extraccionIa = await aiService.extractPlanData(fileBuffer, file.type);

    // FASE 2: Motor de Reglas de Negocio
    const motor = new MotorValidacionMunicipal();
    resultadoValidacion = motor.validar(extraccionIa);
  } catch (error) {
    if (error instanceof InvalidDocumentError) {
      iaError = {
        codigo: error.codigo,
        mensaje: error.message,
        nivelConfianza: error.nivelConfianza,
        observaciones: error.observaciones,
      };
    } else {
      console.error('[UPLOAD] Error en análisis IA:', error);
      iaError = {
        codigo: 'ERROR_IA',
        mensaje: 'Error interno al analizar el documento con IA.',
        nivelConfianza: 0,
        observaciones: [],
      };
    }
  }

  // Persistir en BD con metadata enriquecida
  await prisma.documento.create({
    data: {
      tramiteId,
      tipo: tipo as 'PLANO_LOCAL' | 'ACTA_INSPECCION' | 'OTRO',
      url,
      nombre: file.name,
      mimeType: file.type,
      tamanio: file.size,
      vigente: true,
      metadataIa: (extraccionIa ?? undefined) as any,
      estadoPreliminar: resultadoValidacion?.estado ?? undefined,
    },
  });

  // Avanzar estado del trámite si viene de INICIADO
  if (tramite.estado === 'INICIADO') {
    await onDocumentosCargados(tramiteId);
  }

  const responsePayload: DocumentoUploadResult & { iaError?: typeof iaError } = {
    url,
    nombre: file.name,
    extraccion_ia: extraccionIa ?? {
      es_plano_arquitectonico: false,
      nivel_confianza: 0,
      elementos: {
        rutas_evacuacion_detectadas: false,
        cantidad_extintores: 0,
        puertas_principales: 0,
        ancho_puerta_estimado_metros: null,
        tiene_firmas_o_sellos: false,
      },
      observaciones_tecnicas: [],
    },
    validacion: resultadoValidacion ?? {
      estado: 'RECHAZADO',
      razones: ['No se pudo completar la validación automática.'],
      puntuacion_confianza: 0,
    },
  };

  if (iaError) {
    (responsePayload as any).iaError = iaError;
  }

  return NextResponse.json(responsePayload);
}
