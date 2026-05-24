export interface AIPlanExtraction {
  es_plano_arquitectonico: boolean;
  nivel_confianza: number;
  elementos: {
    rutas_evacuacion_detectadas: boolean;
    cantidad_extintores: number;
    puertas_principales: number;
    ancho_puerta_estimado_metros: number | null;
    tiene_firmas_o_sellos: boolean;
  };
  observaciones_tecnicas: string[];
}

export type EstadoPreliminar =
  | 'APROBADO_PRELIMINAR'
  | 'OBSERVADO_AUTOMATICO'
  | 'RECHAZADO';

export interface ResultadoValidacion {
  estado: EstadoPreliminar;
  razones: string[];
  puntuacion_confianza: number;
}

export interface DocumentoUploadResult {
  url: string;
  nombre: string;
  extraccion_ia: AIPlanExtraction;
  validacion: ResultadoValidacion;
}
