import { AIPlanExtraction, ResultadoValidacion, EstadoPreliminar } from './types';

export class MotorValidacionMunicipal {
  private readonly UMBRAL_RECHAZO = 30;
  private readonly UMBRAL_OBSERVACION = 60;
  private readonly PUNTAJE_BASE = 50;

  validar(extraccion: AIPlanExtraction): ResultadoValidacion {
    const razones: string[] = [];
    let puntuacion = this.PUNTAJE_BASE;

    const validaciones = this.ejecutarReglas(extraccion);

    for (const v of validaciones) {
      puntuacion += v.puntaje;
      if (!v.cumple && v.razon) {
        razones.push(v.razon);
      }
    }

    puntuacion = Math.max(0, Math.min(100, puntuacion));

    const estado = this.determinarEstado(puntuacion, razones);

    return {
      estado,
      razones,
      puntuacion_confianza: puntuacion,
    };
  }

  private ejecutarReglas(extraccion: AIPlanExtraction): ReglaResult[] {
    const { elementos } = extraccion;

    return [
      // R1: Rutas de evacuación
      {
        cumple: elementos.rutas_evacuacion_detectadas,
        puntaje: elementos.rutas_evacuacion_detectadas ? 20 : -30,
        razon: elementos.rutas_evacuacion_detectadas
          ? undefined
          : 'Ruta de evacuación obligatoria no detectada. Art. 28 del Reglamento de Seguridad.',
      },
      // R2: Puertas principales
      {
        cumple: elementos.puertas_principales >= 1,
        puntaje: elementos.puertas_principales >= 1 ? 15 : -25,
        razon: elementos.puertas_principales >= 1
          ? undefined
          : 'Debe haber al menos una (1) puerta principal visible en el plano.',
      },
      // R3: Extintores (al menos 1)
      {
        cumple: elementos.cantidad_extintores >= 1,
        puntaje: elementos.cantidad_extintores >= 1 ? 10 : -15,
        razon: elementos.cantidad_extintores >= 1
          ? undefined
          : 'No se detectaron extintores. Se requiere al menos un (1) extintor según Norma INDECOPI.',
      },
      // R4: Ancho de puerta (mínimo 0.90m según norma peruana)
      {
        cumple:
          elementos.ancho_puerta_estimado_metros === null ||
          elementos.ancho_puerta_estimado_metros >= 0.9,
        puntaje:
          elementos.ancho_puerta_estimado_metros !== null &&
          elementos.ancho_puerta_estimado_metros >= 0.9
            ? 10
            : elementos.ancho_puerta_estimado_metros !== null
              ? -15
              : 0,
        razon:
          elementos.ancho_puerta_estimado_metros !== null &&
          elementos.ancho_puerta_estimado_metros < 0.9
            ? `El ancho de puerta estimado (${elementos.ancho_puerta_estimado_metros}m) es menor al mínimo requerido de 0.90m.`
            : undefined,
      },
      // R5: Firmas o sellos (bonus de confianza)
      {
        cumple: true,
        puntaje: elementos.tiene_firmas_o_sellos ? 15 : -5,
        razon: elementos.tiene_firmas_o_sellos
          ? undefined
          : 'No se detectaron firmas o sellos de autorización. Se recomienda verificar la validez del documento.',
      },
    ];
  }

  private determinarEstado(
    puntuacion: number,
    razones: string[]
  ): EstadoPreliminar {
    if (puntuacion < this.UMBRAL_RECHAZO) {
      return 'RECHAZADO';
    }
    if (puntuacion < this.UMBRAL_OBSERVACION || razones.length > 0) {
      return 'OBSERVADO_AUTOMATICO';
    }
    return 'APROBADO_PRELIMINAR';
  }
}

interface ReglaResult {
  cumple: boolean;
  puntaje: number;
  razon?: string;
}
