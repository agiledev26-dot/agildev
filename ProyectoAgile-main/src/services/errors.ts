export class InvalidDocumentError extends Error {
  public readonly codigo: string;
  public readonly nivelConfianza: number;
  public readonly observaciones: string[];

  constructor(nivelConfianza: number, observaciones: string[]) {
    super(
      `El documento no es un plano arquitectónico válido. Confianza: ${nivelConfianza}%.`
    );
    this.name = 'InvalidDocumentError';
    this.codigo = 'DOCUMENTO_NO_VALIDO';
    this.nivelConfianza = nivelConfianza;
    this.observaciones = observaciones;
  }
}
