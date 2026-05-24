'use client';

import { useState } from 'react';
import {
  CheckCircle2,
  XCircle,
  AlertTriangle,
  DoorOpen,
  Flame,
  Route,
  Ruler,
  Stamp,
  Lightbulb,
  ShieldCheck,
  ShieldX,
  ShieldAlert,
  Loader2,
} from 'lucide-react';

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

interface PanelAnalisisIAProps {
  metadata_ia: AIPlanExtraction | null;
  estado_preliminar: EstadoPreliminar | null;
  documentoUrl?: string;
}

const estadoConfig: Record<
  EstadoPreliminar,
  { label: string; icon: React.ReactNode; color: string; bg: string }
> = {
  APROBADO_PRELIMINAR: {
    label: 'Aprobado Preliminar',
    icon: <ShieldCheck className="w-5 h-5" />,
    color: 'text-emerald-700',
    bg: 'bg-emerald-50 border-emerald-200',
  },
  OBSERVADO_AUTOMATICO: {
    label: 'Observado Automático',
    icon: <ShieldAlert className="w-5 h-5" />,
    color: 'text-orange-700',
    bg: 'bg-orange-50 border-orange-200',
  },
  RECHAZADO: {
    label: 'Rechazado por IA',
    icon: <ShieldX className="w-5 h-5" />,
    color: 'text-rose-700',
    bg: 'bg-rose-50 border-rose-200',
  },
};

function CircularScore({ score }: { score: number }) {
  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (score / 100) * circumference;
  const color =
    score >= 80
      ? 'stroke-emerald-500'
      : score >= 60
      ? 'stroke-amber-500'
      : score >= 30
      ? 'stroke-orange-500'
      : 'stroke-rose-500';

  return (
    <div className="flex flex-col items-center">
      <svg width="140" height="140" className="transform -rotate-90">
        <circle
          cx="70"
          cy="70"
          r={radius}
          fill="none"
          stroke="#e5e7eb"
          strokeWidth="10"
        />
        <circle
          cx="70"
          cy="70"
          r={radius}
          fill="none"
          strokeWidth="10"
          strokeLinecap="round"
          className={`${color} transition-all duration-1000 ease-out`}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
        />
      </svg>
      <div className="absolute flex flex-col items-center justify-center">
        <span
          className={`text-3xl font-black ${
            score >= 80
              ? 'text-emerald-600'
              : score >= 60
              ? 'text-amber-600'
              : score >= 30
              ? 'text-orange-600'
              : 'text-rose-600'
          }`}
        >
          {score}%
        </span>
        <span className="text-[10px] uppercase tracking-widest text-gray-400 font-semibold">
          Confianza
        </span>
      </div>
    </div>
  );
}

function ElementoChecklist({
  label,
  cumple,
  detalle,
  icon: Icon,
}: {
  label: string;
  cumple: boolean;
  detalle?: string;
  icon: React.ElementType;
}) {
  return (
    <div className="flex items-start gap-3 p-3 rounded-lg bg-gray-50 border border-gray-100">
      <div
        className={`p-1.5 rounded-full shrink-0 ${
          cumple ? 'bg-emerald-100' : 'bg-rose-100'
        }`}
      >
        {cumple ? (
          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
        ) : (
          <XCircle className="w-4 h-4 text-rose-500" />
        )}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <Icon className="w-3.5 h-3.5 text-gray-400 shrink-0" />
          <span className="text-sm font-medium text-gray-700">{label}</span>
          {cumple ? (
            <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-600 ml-auto">
              OK
            </span>
          ) : (
            <span className="text-[10px] font-bold uppercase tracking-wider text-rose-500 ml-auto">
              Pendiente
            </span>
          )}
        </div>
        {detalle && (
          <p className="text-xs text-gray-400 mt-0.5">{detalle}</p>
        )}
      </div>
    </div>
  );
}

export default function PanelAnalisisIA({
  metadata_ia,
  estado_preliminar,
}: PanelAnalisisIAProps) {
  const [confirmOverride, setConfirmOverride] = useState(false);
  const [accionCargando, setAccionCargando] = useState<string | null>(null);

  if (!metadata_ia) {
    return (
      <div className="card flex flex-col items-center justify-center py-16 text-center">
        <Lightbulb className="w-12 h-12 text-gray-300 mb-4" />
        <p className="text-sm font-medium text-gray-400">
          No hay análisis de IA disponible para este documento.
        </p>
        <p className="text-xs text-gray-300 mt-1">
          Sube un plano arquitectónico para generar el análisis automático.
        </p>
      </div>
    );
  }

  const elementos = metadata_ia.elementos;

  const checklistItems = [
    {
      label: 'Rutas de evacuación',
      cumple: elementos.rutas_evacuacion_detectadas,
      icon: Route,
    },
    {
      label: 'Extintores',
      cumple: elementos.cantidad_extintores >= 1,
      detalle: `${elementos.cantidad_extintores} detectado${elementos.cantidad_extintores !== 1 ? 's' : ''}`,
      icon: Flame,
    },
    {
      label: 'Puertas principales',
      cumple: elementos.puertas_principales >= 1,
      detalle: `${elementos.puertas_principales} detectada${elementos.puertas_principales !== 1 ? 's' : ''}`,
      icon: DoorOpen,
    },
    {
      label: 'Ancho de puerta ≥ 0.90m',
      cumple:
        elementos.ancho_puerta_estimado_metros === null ||
        elementos.ancho_puerta_estimado_metros >= 0.9,
      detalle:
        elementos.ancho_puerta_estimado_metros !== null
          ? `${elementos.ancho_puerta_estimado_metros.toFixed(2)}m estimados`
          : 'No disponible',
      icon: Ruler,
    },
    {
      label: 'Firmas / Sellos',
      cumple: elementos.tiene_firmas_o_sellos,
      icon: Stamp,
    },
  ];

  const score = metadata_ia.nivel_confianza;

  const handleAccion = async (accion: string) => {
    setAccionCargando(accion);
    await new Promise((r) => setTimeout(r, 800));
    setAccionCargando(null);
  };

  const mostrarConfirmacionOverride =
    estado_preliminar === 'RECHAZADO' && confirmOverride;

  return (
    <div className="flex flex-col h-full">
      {/* Estado preliminar badge */}
      {estado_preliminar && (
        <div
          className={`flex items-center gap-2 px-4 py-3 rounded-lg border mb-5 ${
            estadoConfig[estado_preliminar].bg
          }`}
        >
          <span className={estadoConfig[estado_preliminar].color}>
            {estadoConfig[estado_preliminar].icon}
          </span>
          <span
            className={`text-sm font-bold ${estadoConfig[estado_preliminar].color}`}
          >
            {estadoConfig[estado_preliminar].label}
          </span>
        </div>
      )}

      {/* Score circular */}
      <div className="card mb-4 flex justify-center py-6">
        <div className="relative flex items-center justify-center">
          <CircularScore score={score} />
        </div>
      </div>

      {/* Checklist */}
      <div className="card mb-4">
        <h3 className="text-xs uppercase tracking-widest text-gray-400 font-semibold mb-3">
          Elementos detectados
        </h3>
        <div className="space-y-2">
          {checklistItems.map((item) => (
            <ElementoChecklist
              key={item.label}
              label={item.label}
              cumple={item.cumple}
              detalle={item.detalle}
              icon={item.icon}
            />
          ))}
        </div>
      </div>

      {/* Observaciones técnicas */}
      {metadata_ia.observaciones_tecnicas.length > 0 && (
        <div className="card mb-4">
          <h3 className="text-xs uppercase tracking-widest text-gray-400 font-semibold mb-3 flex items-center gap-2">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
            Observaciones técnicas
          </h3>
          <ul className="space-y-2">
            {metadata_ia.observaciones_tecnicas.map((obs, i) => (
              <li
                key={i}
                className="text-sm text-gray-600 bg-amber-50 border border-amber-100 rounded-lg px-3 py-2 flex items-start gap-2"
              >
                <span className="text-amber-400 font-bold mt-0.5 shrink-0">
                  {i + 1}.
                </span>
                <span>{obs}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Spacer para empujar el panel de decisión al fondo */}
      <div className="flex-1" />

      {/* Panel de Decisión Final */}
      <div className="sticky bottom-0 bg-white border-t border-gray-200 rounded-xl shadow-lg p-4 mt-4 space-y-3">
        <h3 className="text-xs uppercase tracking-widest text-gray-400 font-semibold">
          Decisión del Inspector
        </h3>

        {mostrarConfirmacionOverride ? (
          <div className="space-y-2 animate-fade-in">
            <p className="text-xs text-rose-600 font-medium bg-rose-50 p-2 rounded-lg border border-rose-200">
              La IA rechazó este documento. Confirma el override manual para
              aprobar:
            </p>
            <div className="flex gap-2">
              <button
                onClick={() => handleAccion('aprobar')}
                disabled={accionCargando === 'aprobar'}
                className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-2.5 px-4 rounded-lg transition text-sm disabled:opacity-50"
              >
                {accionCargando === 'aprobar' ? (
                  <Loader2 className="w-4 h-4 animate-spin mx-auto" />
                ) : (
                  '✓ Confirmar Aprobación'
                )}
              </button>
              <button
                onClick={() => setConfirmOverride(false)}
                className="px-3 py-2.5 text-gray-500 hover:text-gray-700 text-sm font-medium"
              >
                Cancelar
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-2">
            <button
              onClick={() => {
                if (estado_preliminar === 'RECHAZADO') {
                  setConfirmOverride(true);
                } else {
                  handleAccion('aprobar');
                }
              }}
              disabled={
                accionCargando === 'aprobar' || accionCargando === 'observar'
              }
              className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-3 px-5 rounded-lg transition text-sm disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {accionCargando === 'aprobar' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <CheckCircle2 className="w-4 h-4" />
              )}
              Aprobar Licencia
            </button>

            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => handleAccion('observar')}
                disabled={accionCargando !== null}
                className="bg-white border-2 border-orange-400 text-orange-600 hover:bg-orange-50 font-bold py-2.5 px-4 rounded-lg transition text-sm disabled:opacity-50 flex items-center justify-center gap-1.5"
              >
                {accionCargando === 'observar' ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <AlertTriangle className="w-4 h-4" />
                )}
                Observar
              </button>
              <button
                onClick={() => handleAccion('segunda_visita')}
                disabled={accionCargando !== null}
                className="bg-white border-2 border-blue-400 text-blue-600 hover:bg-blue-50 font-bold py-2.5 px-4 rounded-lg transition text-sm disabled:opacity-50 flex items-center justify-center gap-1.5"
              >
                {accionCargando === 'segunda_visita' ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Route className="w-4 h-4" />
                )}
                2ª Visita
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
