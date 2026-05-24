import { GoogleGenerativeAI } from '@google/generative-ai';
import { AIPlanExtraction } from './types';
import { InvalidDocumentError } from './errors';

const SYSTEM_PROMPT = `Eres un analizador óptico arquitectónico de planos para la Municipalidad Provincial de Trujillo.
Tu función es examinar el documento proporcionado y determinar si es un plano arquitectónico válido.

Debes seguir ESTRICTAMENTE estas reglas:
1. Identifica si el documento es un plano arquitectónico (es_plano_arquitectonico).
2. Asigna un nivel de confianza del 0 al 100 basado en la claridad del documento.
3. Detecta elementos clave de seguridad y estructura.
4. Si el documento NO es un plano arquitectónico, marca es_plano_arquitectonico como false.
5. Responde ÚNICAMENTE con el objeto JSON, sin texto adicional.`;

const responseSchema = {
  type: 'object' as const,
  properties: {
    es_plano_arquitectonico: {
      type: 'boolean' as const,
      description: 'Indica si el documento es un plano arquitectónico válido',
    },
    nivel_confianza: {
      type: 'number' as const,
      description: 'Nivel de confianza del 0 al 100',
    },
    elementos: {
      type: 'object' as const,
      properties: {
        rutas_evacuacion_detectadas: {
          type: 'boolean' as const,
          description: 'Indica si se detectaron rutas de evacuación en el plano',
        },
        cantidad_extintores: {
          type: 'number' as const,
          description: 'Cantidad de extintores detectados en el plano',
        },
        puertas_principales: {
          type: 'number' as const,
          description: 'Número de puertas principales identificadas',
        },
        ancho_puerta_estimado_metros: {
          type: 'number' as const,
          description: 'Ancho estimado de la puerta principal en metros, null si no se puede determinar',
          nullable: true,
        },
        tiene_firmas_o_sellos: {
          type: 'boolean' as const,
          description: 'Indica si el plano contiene firmas o sellos de autorización',
        },
      },
      required: [
        'rutas_evacuacion_detectadas',
        'cantidad_extintores',
        'puertas_principales',
        'ancho_puerta_estimado_metros',
        'tiene_firmas_o_sellos',
      ],
    },
    observaciones_tecnicas: {
      type: 'array' as const,
      items: {
        type: 'string' as const,
      },
      description: 'Lista de observaciones técnicas sobre el plano analizado',
    },
  },
  required: ['es_plano_arquitectonico', 'nivel_confianza', 'elementos', 'observaciones_tecnicas'],
} as any;

export class AIService {
  private model;

  constructor() {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error('GEMINI_API_KEY no está configurada en las variables de entorno');
    }
    const genAI = new GoogleGenerativeAI(apiKey);
    this.model = genAI.getGenerativeModel({
      model: 'gemini-1.5-flash',
      generationConfig: {
        temperature: 0.1,
        topP: 0.95,
        topK: 40,
        maxOutputTokens: 8192,
        responseMimeType: 'application/json',
        responseSchema,
      },
      systemInstruction: SYSTEM_PROMPT,
    });
  }

  async extractPlanData(
    fileBuffer: ArrayBuffer,
    mimeType: string
  ): Promise<AIPlanExtraction> {
    const base64Data = Buffer.from(fileBuffer).toString('base64');

    const result = await this.model.generateContent([
      {
        inlineData: {
          mimeType,
          data: base64Data,
        },
      },
      {
        text: 'Analiza este documento y determina si es un plano arquitectónico válido. Extrae toda la información técnica disponible.',
      },
    ]);

    const responseText = result.response.text();
    let extraction: AIPlanExtraction;

    try {
      extraction = JSON.parse(responseText) as AIPlanExtraction;
    } catch {
      throw new InvalidDocumentError(
        0,
        ['No se pudo analizar el documento. La respuesta de la IA no fue JSON válido.']
      );
    }

    if (!extraction.es_plano_arquitectonico) {
      throw new InvalidDocumentError(
        extraction.nivel_confianza ?? 0,
        extraction.observaciones_tecnicas ?? [
          'El documento no fue reconocido como un plano arquitectónico.',
        ]
      );
    }

    return extraction;
  }
}
