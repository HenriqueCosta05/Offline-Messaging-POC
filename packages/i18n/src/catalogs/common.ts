const en = {
  continue: 'Continue',
  finish: 'Done',
  retry: 'Try again',
  allow: 'Allow',
  cancel: 'Cancel',
  ok: 'OK',
};

const ptBR: Record<keyof typeof en, string> = {
  continue: 'Continuar',
  finish: 'Concluir',
  retry: 'Tentar de novo',
  allow: 'Permitir',
  cancel: 'Cancelar',
  ok: 'OK',
};

const es: Record<keyof typeof en, string> = {
  continue: 'Continuar',
  finish: 'Listo',
  retry: 'Intentar de nuevo',
  allow: 'Permitir',
  cancel: 'Cancelar',
  ok: 'Aceptar',
};

export const common = { en, 'pt-BR': ptBR, es };
